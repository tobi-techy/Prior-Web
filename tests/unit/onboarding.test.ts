import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FirstCaseCheck, KeyStep, AgentSetup } from "@/components/onboarding/agent-setup";
import {
  DEFAULT_KEY,
  POLL_TIMEOUT_MS,
  agentNameOrDefault,
  apiHost,
  firstCaseFrom,
  makeKey,
  mcpSnippet,
  pythonSnippet,
  sameKeySettings,
  snippetFor,
  stepLabel,
  typescriptSnippet,
  waitForFirstCase,
  type CreatedKey,
  type SetupDeps,
} from "@/lib/onboarding/setup";

const KEY: CreatedKey = { id: "key_1", token: "pr_test_abcdefghijklmnopqrstuvwx", env: "test", scopes: ["record", "recall", "read"] };

function deps(over: Partial<SetupDeps> = {}): SetupDeps {
  return {
    createAgent: vi.fn(async () => ({ ok: true as const })),
    createKey: vi.fn(async ({ env, scopes }) => ({ ...KEY, env, scopes })),
    revokeKey: vi.fn(async () => undefined),
    latestCase: vi.fn(async () => null),
    ...over,
  };
}

/** A clock the poll can advance without waiting. */
function fakeClock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("the first key", () => {
  it("defaults to record, recall and read on a test key, with no admin", async () => {
    expect(DEFAULT_KEY).toEqual({ name: "first-key", env: "test", scopes: ["record", "recall", "read"] });
    const d = deps();
    const res = await makeKey(d);
    expect(res.ok).toBe(true);
    expect(d.createKey).toHaveBeenCalledWith({ name: "first-key", env: "test", scopes: ["record", "recall", "read"] });
    expect(d.revokeKey).not.toHaveBeenCalled();
  });

  it("replaces a key by making the new one first, then revoking the old", async () => {
    const order: string[] = [];
    const d = deps({
      createKey: vi.fn(async ({ env, scopes }) => (order.push("create"), { ...KEY, id: "key_2", env, scopes })),
      revokeKey: vi.fn(async (id: string) => void order.push(`revoke ${id}`)),
    });
    const res = await makeKey(d, { env: "live", scopes: ["admin", "record"] }, KEY);
    expect(order).toEqual(["create", "revoke key_1"]);
    expect(d.createKey).toHaveBeenCalledWith({ name: "first-key", env: "live", scopes: ["record", "admin"] });
    expect(res).toMatchObject({ ok: true, key: { id: "key_2", env: "live" } });
  });

  it("keeps the old key when the new one fails, and says so plainly", async () => {
    const d = deps({ createKey: vi.fn(async () => Promise.reject(Object.assign(new Error("x"), { plain: "This key cannot create keys." }))) });
    expect(await makeKey(d, { env: "live", scopes: ["record"] }, KEY)).toEqual({ ok: false, error: "This key cannot create keys." });
    expect(d.revokeKey).not.toHaveBeenCalled();
  });

  it("warns when the old key could not be revoked", async () => {
    const d = deps({ revokeKey: vi.fn(async () => Promise.reject(new Error("down"))) });
    expect(await makeKey(d, { env: "live", scopes: ["record"] }, KEY)).toMatchObject({ ok: true, warning: "The earlier key is still active. Revoke it from Keys." });
  });

  it("only offers a replacement when env or scopes changed", () => {
    expect(sameKeySettings({ env: "test", scopes: ["read", "record", "recall"] }, KEY)).toBe(true);
    expect(sameKeySettings({ env: "live", scopes: KEY.scopes }, KEY)).toBe(false);
    expect(sameKeySettings({ env: "test", scopes: ["record"] }, KEY)).toBe(false);
  });
});

describe("the key step", () => {
  const props = { agentName: "Momentum scout", keyed: KEY, busy: false, error: "", onRetry: () => {}, onReplace: () => {}, onNext: () => {} };

  it("shows the key once with Copy, and hides scopes behind Advanced", () => {
    const html = renderToStaticMarkup(createElement(KeyStep, props));
    expect(html).toContain(KEY.token);
    expect(html).toContain("Copy key");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Scopes");
    expect(html).not.toContain('type="checkbox"');
  });

  it("opens Advanced with the defaults ticked and admin off", () => {
    const html = renderToStaticMarkup(createElement(KeyStep, { ...props, initialAdvanced: true }));
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain("Scopes");
    const ticked = [...html.matchAll(/<input type="checkbox"( checked="")?\/><span class="au-mono au-check__id">(\w+)</g)].map((m) => [m[2], Boolean(m[1])]);
    expect(ticked).toEqual([
      ["record", true],
      ["recall", true],
      ["read", true],
      ["admin", false],
    ]);
    expect(html).toContain('role="radio" aria-checked="true" class="au-seg__opt">Test');
    expect(html).not.toContain("Replace with");
  });

  it("offers to try again when the key was not made", () => {
    const html = renderToStaticMarkup(createElement(KeyStep, { ...props, keyed: null, error: "The key was not created." }));
    expect(html).toContain("The key was not created.");
    expect(html).toContain("Create the key again");
  });
});

describe("the flow", () => {
  it("starts on step 1 of 3 with a sensible default name", () => {
    const html = renderToStaticMarkup(createElement(AgentSetup, { deps: deps(), context: "first", finish: { href: "/console/overview" } }));
    expect(html).toContain("1 of 3");
    expect(html).toContain('value="My agent"');
    expect(html).toContain("Create agent and key");
    expect(stepLabel(3)).toBe("3 of 3");
    expect(agentNameOrDefault("   ")).toBe("My agent");
    expect(agentNameOrDefault("x".repeat(60))).toHaveLength(40);
  });

  it("connects with TypeScript first, then Python, Claude Code and MCP", () => {
    const html = renderToStaticMarkup(
      createElement(AgentSetup, { deps: deps(), context: "first", finish: { href: "/console/overview" }, initial: { step: 3, agentName: "Momentum scout", key: KEY } }),
    );
    const tabs = [...html.matchAll(/role="tab"[^>]*aria-selected="(true|false)"[^>]*>([^<]+)</g)].map((m) => [m[2], m[1]]);
    expect(tabs).toEqual([
      ["TypeScript", "true"],
      ["Python", "false"],
      ["Claude Code", "false"],
      ["MCP", "false"],
    ]);
    expect(html).toContain("npm i prior-sdk");
    expect(html).toContain(`export PRIOR_API_KEY=${KEY.token}`);
    expect(html).toContain("Waiting for your agent&#x27;s first case");
    expect(html).toContain("Skip, I&#x27;ll connect later");
  });
});

describe("snippets", () => {
  it("use the real packages, a /v1 base URL and asOf on recall", () => {
    const ts = typescriptSnippet("pr_test_x", "https://prior-api.fly.dev");
    expect(ts.code).toContain('import { Prior } from "prior-sdk"');
    expect(ts.code).toContain('baseUrl: "https://prior-api.fly.dev/v1"');
    expect(ts.code).toMatch(/prior\.recall\(\{ asOf: seenAt, facts, seenAt \}\)/);
    expect(ts.code).toContain("recordedAt");
    const py = pythonSnippet(null, "https://prior-api.fly.dev");
    expect(py.install).toContain("pip install prior-sdk");
    expect(py.code).toContain("from prior import Prior");
    expect(py.code).toContain("as_of=seen_at");
    expect(mcpSnippet("pr_test_x", "https://prior-api.fly.dev").code).toContain('"url": "https://prior-api.fly.dev/mcp"');
    for (const tab of ["TypeScript", "Python", "Claude Code", "MCP"] as const) expect(JSON.stringify(snippetFor(tab, null))).not.toContain("mcp.prior.dev");
  });

  it("print the deployment's own API host when it has one", () => {
    expect(apiHost("https://api.example.test/")).toBe("https://api.example.test");
    expect(apiHost("")).toBe("https://prior-api.fly.dev");
  });
});

describe("waiting for the first case", () => {
  it("polls until a case arrives and names it", async () => {
    const clock = fakeClock();
    const rows = [null, null, { id: "case_8f3a21", symbol: "MOODENG", action: "buy" }];
    const latest = vi.fn(async () => rows.shift() ?? null);
    const res = await waitForFirstCase({ latest, intervalMs: 4000, ...clock });
    expect(res).toEqual({ status: "arrived", firstCase: { id: "case_8f3a21", symbol: "MOODENG", action: "buy" } });
    expect(latest).toHaveBeenCalledTimes(3);
    expect(clock.now()).toBe(8000);
  });

  it("keeps going through a failed read", async () => {
    const clock = fakeClock();
    let n = 0;
    const latest = vi.fn(async () => {
      n += 1;
      if (n === 1) throw new Error("503");
      return { id: "case_1", symbol: "WIF", action: "skip" };
    });
    expect(await waitForFirstCase({ latest, ...clock })).toMatchObject({ status: "arrived" });
  });

  it("times out after the wait, without asking again past it", async () => {
    const clock = fakeClock();
    const latest = vi.fn(async () => null);
    const res = await waitForFirstCase({ latest, intervalMs: 4000, timeoutMs: POLL_TIMEOUT_MS, ...clock });
    expect(res).toEqual({ status: "timeout" });
    expect(latest).toHaveBeenCalledTimes(POLL_TIMEOUT_MS / 4000 + 1);
    expect(clock.now()).toBeLessThanOrEqual(POLL_TIMEOUT_MS);
  });

  it("stops when the step goes away", async () => {
    const ctl = new AbortController();
    ctl.abort();
    expect(await waitForFirstCase({ latest: async () => null, signal: ctl.signal })).toEqual({ status: "stopped" });
  });

  it("reads the newest row of a case page", () => {
    expect(firstCaseFrom({ items: [] })).toBeNull();
    expect(firstCaseFrom({ items: [{ id: "case_2", action: "sell", instrument: { symbol: "BONK" } }] })).toEqual({ id: "case_2", symbol: "BONK", action: "sell" });
  });

  it("says what arrived and offers Overview", () => {
    const html = renderToStaticMarkup(
      createElement(FirstCaseCheck, {
        latest: async () => null,
        finish: { href: "/console/overview" },
        initial: { status: "arrived", firstCase: { id: "case_8f3a21", symbol: "MOODENG", action: "buy" } },
      }),
    );
    expect(html).toMatch(/First case arrived: <span class="au-mono">MOODENG<\/span> buy/);
    expect(html).toContain('href="/console/overview"');
    expect(html).toContain("Open Overview");
  });

  it("says plainly when nothing came, and offers to keep waiting", () => {
    const html = renderToStaticMarkup(createElement(FirstCaseCheck, { latest: async () => null, finish: { onFinish: () => {} }, initial: { status: "timeout" } }));
    expect(html).toContain("No case yet after 3 minutes");
    expect(html).toContain("Keep waiting");
  });
});
