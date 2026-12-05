import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SERVICE = "pr_svc_unit_service_key_0123456789";
const API = "http://prior.test";
const TTL_MS = 900_000;

let calls: { url: string; init: RequestInit }[] = [];

function mockUpstream(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  });
}

let minted = 0;
const sessionKey = (ttlSeconds = 900) => {
  minted += 1;
  return new Response(JSON.stringify({ token: `pr_ses_${minted}`, key_id: `key_${minted}`, expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString() }), {
    status: 201,
    headers: { "content-type": "application/json" },
  });
};

async function load() {
  vi.resetModules();
  return import("@/lib/api/server/session-keys");
}

const q = { userId: "usr_1", accountId: "acct_1", agentId: "ag_1" };

beforeEach(() => {
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_SERVICE_KEY", SERVICE);
  minted = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("session keys", () => {
  it("mints with the service key and the agent's account", async () => {
    mockUpstream(() => sessionKey());
    const { getSessionKey } = await load();
    const key = await getSessionKey(q);
    expect(key.token).toBe("pr_ses_1");
    expect(key.keyId).toBe("key_1");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`${API}/v1/provision/session-keys`);
    expect(new Headers(calls[0]!.init.headers).get("authorization")).toBe(`Bearer ${SERVICE}`);
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ account_id: "acct_1", agent_id: "ag_1", ttl_seconds: 900 });
  });

  it("mints once under concurrency and reuses the answer for the second caller", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    mockUpstream(async () => {
      await gate;
      return sessionKey();
    });
    const { getSessionKey } = await load();
    const a = getSessionKey(q);
    const b = getSessionKey(q);
    release();
    const [first, second] = await Promise.all([a, b]);
    expect(calls).toHaveLength(1);
    expect(second.token).toBe(first.token);
    expect(second.keyId).toBe("key_1");
  });

  it("reuses a key until its last fifth of life, then mints again", async () => {
    mockUpstream(() => sessionKey());
    const { getSessionKey } = await load();
    await getSessionKey(q);
    vi.setSystemTime(Date.now() + TTL_MS * 0.7);
    await getSessionKey(q);
    expect(calls).toHaveLength(1);
    vi.setSystemTime(Date.now() + TTL_MS * 0.15);
    expect((await getSessionKey(q)).token).toBe("pr_ses_2");
    expect(calls).toHaveLength(2);
  });

  it("keys one user's agent apart from another's", async () => {
    mockUpstream(() => sessionKey());
    const { getSessionKey } = await load();
    await getSessionKey(q);
    await getSessionKey({ ...q, agentId: "ag_2" });
    await getSessionKey({ ...q, userId: "usr_2" });
    expect(calls).toHaveLength(3);
    expect((await getSessionKey(q)).token).toBe("pr_ses_1");
  });

  it("surfaces a refused mint without caching anything", async () => {
    mockUpstream(() => new Response(JSON.stringify({ error: { type: "forbidden_scope", message: "no" } }), { status: 403 }));
    const { getSessionKey, _sessionKeyCacheSize } = await load();
    await expect(getSessionKey(q)).rejects.toMatchObject({ status: 403, type: "session_key_refused" });
    expect(_sessionKeyCacheSize()).toBe(0);
  });

  it("revokes every cached key for a user on sign out and forgets them", async () => {
    mockUpstream(() => sessionKey());
    const { getSessionKey, revokeUserSessionKeys, _sessionKeyCacheSize } = await load();
    await getSessionKey(q);
    await getSessionKey({ ...q, agentId: "ag_2" });
    await getSessionKey({ ...q, userId: "usr_2" });
    mockUpstream(() => new Response("{}", { status: 200 }));
    await revokeUserSessionKeys("usr_1");
    expect(calls.map((c) => c.url)).toEqual([`${API}/v1/provision/session-keys/key_1/revoke`, `${API}/v1/provision/session-keys/key_2/revoke`]);
    expect(calls.every((c) => new Headers(c.init.headers).get("authorization") === `Bearer ${SERVICE}`)).toBe(true);
    expect(_sessionKeyCacheSize()).toBe(1);
  });

  it("never puts the token in an error message", async () => {
    mockUpstream(() => new Response(JSON.stringify({ error: { type: "bad_body", message: "nope" } }), { status: 502 }));
    const { getSessionKey } = await load();
    await expect(getSessionKey(q)).rejects.toSatisfy((e: { message: string }) => !e.message.includes("pr_"));
  });
});
