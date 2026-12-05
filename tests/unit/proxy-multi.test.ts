import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API = "http://prior.test";
const SERVICE = "pr_svc_unit_service_key";
const SINGLE = "pr_test_unit_single_key";

const h = vi.hoisted(() => ({
  session: null as { user: { id: string; email?: string; name?: string } } | null,
  tenants: new Map<string, { userId: string; accountId: string | null; activeAgentId: string | null }>(),
  calls: [] as { url: string; init: RequestInit }[],
}));

vi.mock("@/lib/auth/session", () => ({ getSession: async () => h.session }));
vi.mock("@/lib/api/server/tenant", () => ({ readTenant: async (userId: string) => h.tenants.get(userId) ?? null }));

/** Upstream plus the provision route the proxy uses to mint session keys. */
function mockUpstream(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  h.calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    h.calls.push({ url, init });
    return handler(url, init);
  });
}

const dataCalls = () => h.calls.filter((c) => !c.url.includes("/v1/provision/"));
const mintCalls = () => h.calls.filter((c) => c.url.includes("/v1/provision/session-keys"));
const bearer = (c: { init: RequestInit }) => new Headers(c.init.headers).get("authorization");

let minted = 0;
const mint = (): Response => {
  minted += 1;
  return new Response(JSON.stringify({ token: `pr_ses_${minted}`, key_id: `key_${minted}`, expires_at: new Date(Date.now() + 900_000).toISOString() }), {
    status: 201,
    headers: { "content-type": "application/json" },
  });
};
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

async function load() {
  vi.resetModules();
  return import("@/lib/api/proxy/handle");
}

const req = (path: string, init?: RequestInit) => new Request(`http://console.test/api/prior${path}`, init);
const segs = (path: string) => path.split("?")[0]!.split("/").filter(Boolean);

function signIn(userId: string, agentId: string) {
  h.session = { user: { id: userId, email: `${userId}@example.com`, name: userId } };
  h.tenants.set(userId, { userId, accountId: `acct_${userId}`, activeAgentId: agentId });
}

beforeEach(() => {
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_API_KEY", SINGLE);
  vi.stubEnv("PRIOR_SERVICE_KEY", SERVICE);
  vi.stubEnv("AUTH_MODE", "multi");
  h.session = null;
  h.tenants.clear();
  minted = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("proxy in multi mode", () => {
  it("answers 401 JSON without a session and never calls the API", async () => {
    mockUpstream(() => ok({}));
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.type).toBe("unauthorized");
    expect(h.calls).toHaveLength(0);
  });

  it("answers 409 while onboarding has not named an agent yet", async () => {
    mockUpstream(() => ok({}));
    h.session = { user: { id: "usr_new" } };
    h.tenants.set("usr_new", { userId: "usr_new", accountId: "acct_new", activeAgentId: null });
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(409);
    expect((await res.json()).error.type).toBe("setup_incomplete");
    expect(h.calls).toHaveLength(0);
  });

  it("calls the API with the caller's session key, never the single-tenant key", async () => {
    mockUpstream((url) => (url.includes("/v1/provision/") ? mint() : ok({ items: [] })));
    signIn("usr_a", "ag_a");
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases?limit=5"), segs("/v1/cases"));
    expect(res.status).toBe(200);
    expect(bearer(dataCalls()[0]!)).toBe("Bearer pr_ses_1");
    expect(mintCalls()).toHaveLength(1);
    expect(bearer(mintCalls()[0]!)).toBe(`Bearer ${SERVICE}`);
    const text = await res.text();
    expect(text).not.toContain("pr_ses_");
    expect([...res.headers.values()].join(" ")).not.toContain("pr_ses_");
  });

  it("keeps one agent's cached body away from another agent", async () => {
    mockUpstream((url, init) => {
      if (url.includes("/v1/provision/")) return mint();
      return ok({ for: new Headers(init.headers).get("authorization") });
    });
    const { proxy } = await load();
    signIn("usr_a", "ag_a");
    const first = await (await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"))).json();
    signIn("usr_b", "ag_b");
    const second = await (await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"))).json();
    expect(first.for).toBe("Bearer pr_ses_1");
    expect(second.for).toBe("Bearer pr_ses_2");
    signIn("usr_a", "ag_a");
    const again = await (await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"))).json();
    expect(again.for).toBe("Bearer pr_ses_1");
    expect(dataCalls()).toHaveLength(2);
  });

  it("clears only that agent's cached reads after a write", async () => {
    mockUpstream((url) => (url.includes("/v1/provision/") ? mint() : ok({ tag: url })));
    const { proxy } = await load();
    signIn("usr_a", "ag_a");
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    signIn("usr_b", "ag_b");
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    signIn("usr_a", "ag_a");
    await proxy(req("/v1/rules/r1/approve", { method: "POST", body: "{}" }), segs("/v1/rules/r1/approve"));
    const before = dataCalls().length;
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    signIn("usr_b", "ag_b");
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    expect(dataCalls().length - before).toBe(1);
  });

  it("mints one fresh key after an upstream 401 and retries once", async () => {
    mockUpstream((url, init) => {
      if (url.includes("/v1/provision/")) return mint();
      return bearer({ init }) === "Bearer pr_ses_1" ? new Response(JSON.stringify({ error: { type: "unauthorized", message: "expired" } }), { status: 401 }) : ok({ fine: true });
    });
    signIn("usr_a", "ag_a");
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ fine: true });
    expect(dataCalls().map(bearer)).toEqual(["Bearer pr_ses_1", "Bearer pr_ses_2"]);
    expect(mintCalls()).toHaveLength(2);
  });

  it("passes a second 401 through instead of looping", async () => {
    mockUpstream((url) => (url.includes("/v1/provision/") ? mint() : new Response(JSON.stringify({ error: { type: "unauthorized", message: "no" } }), { status: 401 })));
    signIn("usr_a", "ag_a");
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(401);
    expect(dataCalls()).toHaveLength(2);
    expect((await res.text())).not.toContain("pr_ses_");
  });

  it("still refuses paths outside the policy before any auth work", async () => {
    mockUpstream(() => ok({}));
    signIn("usr_a", "ag_a");
    const { proxy } = await load();
    const res = await proxy(req("/v1/mcp"), segs("/v1/mcp"));
    expect(res.status).toBe(404);
    expect(h.calls).toHaveLength(0);
  });
});
