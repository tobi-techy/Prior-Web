import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "pr_test_unit_secret_key_0123456789";
const API = "http://prior.test";

let calls: { url: string; init: RequestInit }[] = [];

function mockUpstream(body: unknown = { items: [], next_cursor: null }) {
  calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  });
}

async function load() {
  vi.resetModules();
  return import("@/lib/api/proxy/handle");
}

const { consoleWrites, policyFor, singleModeAllows, writesEnabled } = await import("@/lib/api/proxy/policy");

const req = (path: string, init?: RequestInit) => new Request(`http://console.test/api/prior${path}`, init);
const segs = (path: string) => path.split("?")[0]!.split("/").filter(Boolean);
const post = (path: string, body: unknown = {}) => req(path, { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_API_KEY", KEY);
  vi.stubEnv("AUTH_MODE", "single");
  vi.stubEnv("CONSOLE_ALLOW_WRITES", "");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("single-mode policy", () => {
  it("allows every policy read and recall, nothing else, while writes are off", () => {
    expect(singleModeAllows("GET", "/v1/cases", false)).toBe(true);
    expect(singleModeAllows("GET", "/v1/keys", false)).toBe(true);
    expect(singleModeAllows("POST", "/v1/recall", false)).toBe(true);
    expect(singleModeAllows("POST", "/v1/keys", false)).toBe(false);
    expect(singleModeAllows("POST", "/v1/keys/key_1/revoke", false)).toBe(false);
    expect(singleModeAllows("POST", "/v1/cases/case_1/replay", false)).toBe(false);
    expect(singleModeAllows("POST", "/v1/rules/rule_1/approve", false)).toBe(false);
  });

  it("allows the write paths once CONSOLE_ALLOW_WRITES is set", () => {
    expect(singleModeAllows("POST", "/v1/keys/key_1/revoke", true)).toBe(true);
    expect(singleModeAllows("POST", "/v1/cases/case_1/replay", true)).toBe(true);
    // Recall stays a policy-gated POST, so an unlisted path is still refused.
    expect(policyFor("POST", "/v1/cases")).toBeNull();
  });

  it("reads CONSOLE_ALLOW_WRITES only when it means yes", () => {
    for (const v of ["1", "true", "yes", "on", " TRUE "]) {
      vi.stubEnv("CONSOLE_ALLOW_WRITES", v);
      expect(writesEnabled()).toBe(true);
    }
    for (const v of ["", "0", "false", "no", "off", "readme"]) {
      vi.stubEnv("CONSOLE_ALLOW_WRITES", v);
      expect(writesEnabled()).toBe(false);
    }
  });
});

describe("single-mode console proxy", () => {
  it("refuses a key revoke with 403 writes_disabled and never calls the API", async () => {
    mockUpstream();
    const { proxy } = await load();
    const res = await proxy(post("/v1/keys/key_1/revoke", { confirm: "key_1" }), segs("/v1/keys/key_1/revoke"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: { type: "writes_disabled", message: expect.stringContaining("CONSOLE_ALLOW_WRITES") },
    });
    expect(calls).toHaveLength(0);
  });

  it("still refuses keys, replay and the rule gate", async () => {
    mockUpstream();
    const { proxy } = await load();
    for (const path of ["/v1/keys", "/v1/cases/case_1/replay", "/v1/rules/rule_1/approve"]) {
      expect((await proxy(post(path), segs(path))).status).toBe(403);
    }
    expect(calls).toHaveLength(0);
  });

  it("forwards recall and every read so the console still works", async () => {
    mockUpstream({ items: [], next_cursor: null });
    const { proxy } = await load();
    expect((await proxy(req("/v1/cases"), segs("/v1/cases"))).status).toBe(200);
    expect((await proxy(post("/v1/recall", { subject: "tok_1" }), segs("/v1/recall"))).status).toBe(200);
    expect(calls.map((c) => c.init.method ?? "GET")).toEqual(["GET", "POST"]);
    expect(calls[1]!.url).toBe(`${API}/v1/recall`);
  });

  it("forwards the write paths once CONSOLE_ALLOW_WRITES=1", async () => {
    vi.stubEnv("CONSOLE_ALLOW_WRITES", "1");
    mockUpstream({ key_id: "key_1", revoked_at: "2026-12-07T00:00:00Z" });
    const { proxy } = await load();
    const res = await proxy(post("/v1/keys/key_1/revoke", { confirm: "key_1" }), segs("/v1/keys/key_1/revoke"));
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`${API}/v1/keys/key_1/revoke`);
    expect(new Headers(calls[0]!.init.headers).get("authorization")).toBe(`Bearer ${KEY}`);
  });
});

describe("console write controls", () => {
  it("are on for a signed in dev in multi mode, whose own key decides by scope", async () => {
    expect(consoleWrites({ multi: true, signedIn: true })).toBe(true);
  });

  it("stay off for a guest in multi mode", async () => {
    expect(consoleWrites({ multi: true, signedIn: false })).toBe(false);
  });

  it("follow CONSOLE_ALLOW_WRITES in single mode, where one deployment key serves everyone", async () => {
    expect(consoleWrites({ multi: false, signedIn: false })).toBe(false);
    vi.stubEnv("CONSOLE_ALLOW_WRITES", "1");
    expect(consoleWrites({ multi: false, signedIn: false })).toBe(true);
  });
});
