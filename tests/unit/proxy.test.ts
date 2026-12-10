import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "pr_test_unit_secret_key_0123456789";
const API = "http://prior.test";

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;
let calls: { url: string; init: RequestInit }[] = [];

function mockUpstream(handler: Handler) {
  calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  });
}

/** A fresh module graph per test, so the server read cache starts empty. */
async function load() {
  vi.resetModules();
  return import("@/lib/api/proxy/handle");
}

const req = (path: string, init?: RequestInit) => new Request(`http://console.test/api/prior${path}`, init);
const segs = (path: string) => path.split("?")[0]!.split("/").filter(Boolean);
const ok = (body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", ...headers } });

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {}); // request log lines (covered in production.test.ts)
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_API_KEY", KEY);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("proxy", () => {
  it("injects the server key upstream and passes the query through", async () => {
    mockUpstream(() => ok({ items: [], next_cursor: null }));
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases?limit=50&cursor=abc"), segs("/v1/cases"));
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`${API}/v1/cases?limit=50&cursor=abc`);
    expect(new Headers(calls[0]!.init.headers).get("authorization")).toBe(`Bearer ${KEY}`);
  });

  it("forwards the case detail sub-routes and still refuses unlisted paths", async () => {
    mockUpstream(() => ok({ items: [], next_cursor: null, trace_id: "tr_1" }));
    const { proxy } = await load();
    for (const path of ["/v1/cases/case_1/similar", "/v1/cases/case_1/trace", "/v1/cases/case_1/lineage"]) {
      expect((await proxy(req(path), segs(path))).status).toBe(200);
    }
    const refused = await proxy(req("/v1/cases/case_1/forget"), segs("/v1/cases/case_1/forget"));
    expect(refused.status).toBe(404);
    expect(calls).toHaveLength(3);
  });

  it("never forwards browser credentials and never echoes the key or upstream headers", async () => {
    mockUpstream(() => ok({ ok: true }, { "x-debug-auth": `Bearer ${KEY}`, "set-cookie": "s=1" }));
    const { proxy } = await load();
    const res = await proxy(req("/v1/overview?window=7d", { headers: { Authorization: "Bearer browser", Cookie: "c=1" } }), segs("/v1/overview"));
    const sent = new Headers(calls[0]!.init.headers);
    expect(sent.get("authorization")).toBe(`Bearer ${KEY}`);
    expect(sent.get("cookie")).toBeNull();
    const text = await res.text();
    expect(text).not.toContain(KEY);
    for (const [, v] of res.headers) expect(v).not.toContain(KEY);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("x-debug-auth")).toBeNull();
  });

  it("passes API errors through with their status and envelope, uncached", async () => {
    const envelope = { error: { type: "forbidden_scope", message: "needs admin" } };
    mockUpstream(() => new Response(JSON.stringify(envelope), { status: 403, headers: { "content-type": "application/json" } }));
    const { proxy } = await load();
    const res = await proxy(req("/v1/rules"), segs("/v1/rules"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual(envelope);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it.each([
    ["GET", "/v1/mcp"],
    ["POST", "/mcp"],
    ["POST", "/v1/cases"],
    ["GET", "/v1/cases/a/b/c"],
    ["GET", "/v1/keys/../admin"],
    ["GET", "/v1/cases/.."],
    ["POST", "/v1/rules/../approve"],
  ])("answers 404 for %s %s without calling the API", async (method, path) => {
    mockUpstream(() => ok({}));
    const { proxy } = await load();
    const res = await proxy(req(path, { method, body: method === "POST" ? "{}" : undefined }), segs(path));
    expect(res.status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("marks keys no-store and reads with a private max-age", async () => {
    mockUpstream(() => ok({ items: [], next_cursor: null }));
    const { proxy } = await load();
    expect((await proxy(req("/v1/keys"), segs("/v1/keys"))).headers.get("cache-control")).toBe("no-store");
    expect((await proxy(req("/v1/cases"), segs("/v1/cases"))).headers.get("cache-control")).toMatch(/^private, max-age=15/);
  });

  it("serves repeat reads from the server cache, shares in-flight calls, never caches keys", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    mockUpstream(async () => {
      await gate;
      return ok({ v: 1 });
    });
    const { proxy } = await load();
    const a = proxy(req("/v1/overview?window=7d"), segs("/v1/overview"));
    const b = proxy(req("/v1/overview?window=7d"), segs("/v1/overview"));
    release();
    await Promise.all([a, b]);
    await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"));
    expect(calls).toHaveLength(1);
    await proxy(req("/v1/keys"), segs("/v1/keys"));
    await proxy(req("/v1/keys"), segs("/v1/keys"));
    expect(calls).toHaveLength(3);
  });

  it("clears cached reads after a successful write", async () => {
    vi.stubEnv("CONSOLE_ALLOW_WRITES", "1"); // single mode refuses writes unless the console opts in
    mockUpstream(() => ok({ ok: true }));
    const { proxy } = await load();
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    await proxy(req("/v1/rules/r1/approve", { method: "POST", body: "{}" }), segs("/v1/rules/r1/approve"));
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    expect(calls.map((c) => c.init.method)).toEqual(["GET", "POST", "GET"]);
  });

  it("answers 503 not_configured without a key, and 502 when the API is down", async () => {
    mockUpstream(() => {
      throw new TypeError("fetch failed");
    });
    vi.stubEnv("PRIOR_API_KEY", "");
    let { proxy } = await load();
    expect((await proxy(req("/v1/cases"), segs("/v1/cases"))).status).toBe(503);
    vi.stubEnv("PRIOR_API_KEY", KEY);
    ({ proxy } = await load());
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(502);
    expect((await res.json()).error.type).toBe("upstream_unreachable");
    expect(calls).toHaveLength(3); // GETs retry a refused connection twice
  });

  it("does not retry a timeout", async () => {
    vi.stubEnv("PRIOR_API_TIMEOUT_MS", "50");
    mockUpstream((_, init) => new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason))));
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(504);
    expect(calls).toHaveLength(1);
  });

  it("refuses bodies over 64 KB", async () => {
    mockUpstream(() => ok({}));
    const { proxy } = await load();
    const res = await proxy(req("/v1/recall", { method: "POST", body: "x".repeat(70_000) }), segs("/v1/recall"));
    expect(res.status).toBe(413);
    expect(calls).toHaveLength(0);
  });
});
