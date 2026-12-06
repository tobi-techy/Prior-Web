/**
 * Shared logic for setting up an agent, used by the first-run page (/onboarding) and the console's
 * New agent dialog. Kept free of React and of the network so it is unit-testable: the components pass
 * in the calls (SetupDeps) and this file decides defaults, snippets and the first-case wait.
 */

export type KeyEnv = "test" | "live";
export type KeyScope = "record" | "recall" | "read" | "admin";

export const DEFAULT_AGENT_NAME = "My agent";
export const AGENT_NAME_MAX = 40;

/** The first key: enough to record and recall, and to read the console. Sandbox until the dev says otherwise. */
export const DEFAULT_KEY: { name: string; env: KeyEnv; scopes: KeyScope[] } = {
  name: "first-key",
  env: "test",
  scopes: ["record", "recall", "read"],
};

export const SCOPES: { id: KeyScope; help: string }[] = [
  { id: "record", help: "Write Cases after each decision" },
  { id: "recall", help: "Read memory before a trade" },
  { id: "read", help: "Dashboards and exports" },
  { id: "admin", help: "Manage keys and Rules for this agent" },
];

export const ENV_HELP: Record<KeyEnv, string> = {
  test: "Sandbox memory. Nothing here mixes with live Cases.",
  live: "Records real fills. Live Cases feed Rules and Playbooks.",
};

/** Steps are counted for the dev as "1 of 3". */
export type SetupStep = 1 | 2 | 3;
export const STEP_COUNT = 3;
export const stepLabel = (step: SetupStep) => `${step} of ${STEP_COUNT}`;

export const agentNameOrDefault = (raw: string) => raw.trim().slice(0, AGENT_NAME_MAX) || DEFAULT_AGENT_NAME;

/** Same scope set and env as the key on screen, so Advanced only offers a replacement when something changed. */
export function sameKeySettings(a: { env: KeyEnv; scopes: KeyScope[] }, b: { env: KeyEnv; scopes: KeyScope[] }) {
  if (a.env !== b.env || a.scopes.length !== b.scopes.length) return false;
  return a.scopes.every((s) => b.scopes.includes(s));
}

/** Scopes kept in the order the API documents them, whatever order they were ticked in. */
export const orderScopes = (scopes: KeyScope[]) => SCOPES.map((s) => s.id).filter((id) => scopes.includes(id));

/* ---------------------------------------------------------------- snippets */

/**
 * The hosted Prior API the snippets point at. A deployment that sets NEXT_PUBLIC_PRIOR_API_URL prints
 * its own host; otherwise the Fly host prior/deploy/README.md documents. The SDKs' paths start at
 * /v1 (`/recall`, `/cases`), so the base URL carries it.
 */
export const DEFAULT_API_HOST = "https://prior-api.fly.dev";
export function apiHost(env: string | undefined = process.env.NEXT_PUBLIC_PRIOR_API_URL): string {
  return (env ?? "").replace(/\/+$/, "") || DEFAULT_API_HOST;
}

export const CONNECT_TABS = ["TypeScript", "Python", "Claude Code", "MCP"] as const;
export type ConnectTab = (typeof CONNECT_TABS)[number];

export interface Snippet {
  /** Shell lines: install and the key. */
  install: string;
  /** What goes in the agent. */
  code: string;
  codeLabel: string;
  note: string;
}

const KEY_PLACEHOLDER = "pr_test_…";

/** prior-sdk on npm (sdk/README.md). recall needs asOf; record needs synthetic, seenAt, decidedAt and recordedAt. */
export function typescriptSnippet(token: string | null, host = apiHost()): Snippet {
  return {
    install: `npm i prior-sdk\nexport PRIOR_API_KEY=${token ?? KEY_PLACEHOLDER}`,
    codeLabel: "agent.ts",
    code: `import { Prior } from "prior-sdk";

const prior = new Prior({
  apiKey: process.env.PRIOR_API_KEY ?? "",
  baseUrl: "${host}/v1",
});

// Before the trade: what does memory say at this moment?
const seenAt = new Date().toISOString();
const facts = { top10_holders_pct: 41.2 };
const memory = await prior.recall({ asOf: seenAt, facts, seenAt });

// After the decision: record it as a Case, skips included.
await prior.record({
  action: "buy",
  synthetic: false,
  instrument: { mint: "<mint>", symbol: "MOODENG", venue: "jupiter" },
  facts,
  seenAt,
  decidedAt: new Date().toISOString(),
  recordedAt: new Date().toISOString(),
  reasoning: "Liquidity above the floor",
  recall: memory,
});`,
    note: "recall needs asOf. It is never filled in with the current time for you.",
  };
}

/** prior-sdk on PyPI (pyproject.toml); the import package is still `prior` (RELEASING.md). */
export function pythonSnippet(token: string | null, host = apiHost()): Snippet {
  return {
    install: `pip install prior-sdk\nexport PRIOR_API_KEY=${token ?? KEY_PLACEHOLDER}`,
    codeLabel: "agent.py",
    code: `import os
from datetime import datetime, timezone
from prior import Prior

prior = Prior(api_key=os.environ["PRIOR_API_KEY"], base_url="${host}/v1")

# Before the trade: what does memory say at this moment?
seen_at = datetime.now(timezone.utc)
facts = {"top10_holders_pct": 41.2}
memory = prior.recall(as_of=seen_at, facts=facts, seen_at=seen_at)

# After the decision: record it as a Case, skips included.
prior.record(
    "buy",
    instrument={"mint": "<mint>", "symbol": "MOODENG", "venue": "jupiter"},
    facts=facts,
    seen_at=seen_at,
    decided_at=datetime.now(timezone.utc),
    reasoning="Liquidity above the floor",
    recall=memory,
)`,
    note: "Python 3.11 or newer. The package is prior-sdk, the import is prior.",
  };
}

export function claudeCodeSnippet(token: string | null, host = apiHost()): Snippet {
  return {
    install: `export PRIOR_API_KEY=${token ?? KEY_PLACEHOLDER}`,
    codeLabel: "Prompt",
    code: `Add Prior to this trading agent so it has memory and a paper trail.

1. Install prior-sdk (npm i prior-sdk, or pip install prior-sdk for Python) and read the key from PRIOR_API_KEY.
2. Create the client with base URL ${host}/v1.
3. Before every trade, call prior.recall with asOf set to the moment the agent saw the market, plus the facts it saw. Follow the Rules and Playbooks it returns.
4. After every buy, sell or skip, call prior.record with the action, instrument, facts, seenAt, decidedAt and recordedAt, and pass the recall result.

Keep my strategy logic as it is. Prior only adds memory, Rules and traces.`,
    note: "Paste this into Claude Code in your agent's repo.",
  };
}

/** Hosted MCP over streamable HTTP at /mcp, bearer pr_ key (prior/mcp/http.py, deploy/README.md). */
export function mcpSnippet(token: string | null, host = apiHost()): Snippet {
  return {
    install: `claude mcp add --transport http prior ${host}/mcp \\\n  --header "Authorization: Bearer ${token ?? KEY_PLACEHOLDER}"`,
    codeLabel: ".mcp.json",
    code: `{
  "mcpServers": {
    "prior": {
      "type": "http",
      "url": "${host}/mcp",
      "headers": { "Authorization": "Bearer ${token ?? KEY_PLACEHOLDER}" }
    }
  }
}`,
    note: "For Claude, Cursor or any MCP client that speaks streamable HTTP.",
  };
}

export function snippetFor(tab: ConnectTab, token: string | null, host = apiHost()): Snippet {
  switch (tab) {
    case "TypeScript":
      return typescriptSnippet(token, host);
    case "Python":
      return pythonSnippet(token, host);
    case "Claude Code":
      return claudeCodeSnippet(token, host);
    case "MCP":
      return mcpSnippet(token, host);
  }
}

/* ---------------------------------------------------------------- first case */

export interface FirstCase {
  id: string;
  symbol: string;
  action: string;
}

export type WaitResult = { status: "arrived"; firstCase: FirstCase } | { status: "timeout" } | { status: "stopped" };

export const POLL_INTERVAL_MS = 4_000;
export const POLL_TIMEOUT_MS = 3 * 60_000;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });

/**
 * Asks for the newest Case every few seconds until one shows up, the wait runs out, or the caller
 * stops it. A failed read is not the end: the agent may record its first Case on the next tick.
 */
export async function waitForFirstCase({
  latest,
  intervalMs = POLL_INTERVAL_MS,
  timeoutMs = POLL_TIMEOUT_MS,
  signal,
  now = Date.now,
  sleep = wait,
}: {
  latest: () => Promise<FirstCase | null>;
  intervalMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<WaitResult> {
  const started = now();
  for (;;) {
    if (signal?.aborted) return { status: "stopped" };
    try {
      const found = await latest();
      if (signal?.aborted) return { status: "stopped" };
      if (found) return { status: "arrived", firstCase: found };
    } catch {
      /* try again on the next tick */
    }
    if (now() - started + intervalMs > timeoutMs) return { status: "timeout" };
    await sleep(intervalMs, signal);
  }
}

/** The first row of GET /v1/cases?fields=summary, as the live check names it. */
export function firstCaseFrom(page: { items: { id: string; action: string; instrument: { symbol: string } }[] }): FirstCase | null {
  const row = page.items[0];
  return row ? { id: row.id, symbol: row.instrument.symbol, action: row.action } : null;
}

/* ---------------------------------------------------------------- calls */

export interface CreatedKey {
  id: string;
  token: string;
  env: KeyEnv;
  scopes: KeyScope[];
}

/** What the flow needs from the outside world. The page and the dialog pass different createAgent calls. */
export interface SetupDeps {
  createAgent: (name: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  createKey: (input: { name: string; env: KeyEnv; scopes: KeyScope[] }) => Promise<CreatedKey>;
  revokeKey: (id: string) => Promise<void>;
  latestCase: () => Promise<FirstCase | null>;
}

const plainError = (e: unknown, fallback: string) =>
  e && typeof e === "object" && "plain" in e && typeof (e as { plain: unknown }).plain === "string" ? (e as { plain: string }).plain : fallback;

export type KeyOutcome = { ok: true; key: CreatedKey; warning?: string } | { ok: false; error: string };

/** Makes a key with the given settings. Replacing one retires the old key only after the new one exists. */
export async function makeKey(deps: SetupDeps, settings: { env: KeyEnv; scopes: KeyScope[] } = DEFAULT_KEY, replacing: CreatedKey | null = null): Promise<KeyOutcome> {
  let key: CreatedKey;
  try {
    key = await deps.createKey({ name: DEFAULT_KEY.name, env: settings.env, scopes: orderScopes(settings.scopes) });
  } catch (e) {
    return { ok: false, error: plainError(e, "The key was not created.") };
  }
  if (!replacing) return { ok: true, key };
  try {
    await deps.revokeKey(replacing.id);
    return { ok: true, key };
  } catch {
    return { ok: true, key, warning: "The earlier key is still active. Revoke it from Keys." };
  }
}
