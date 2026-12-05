import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "pr_test_unit_secret_key_0123456789";
const API = "http://prior.test";
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_API_KEY", KEY);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("request log", () => {
  it("writes one JSON line per proxy request with path, status, ms and cache state, never the key or query", async () => {
    vi.stubGlobal("fetch", async () => ok({ items: [] }));
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((s: string) => void lines.push(s));
    const { proxy } = await import("@/lib/api/proxy/handle");
    const r = (p: string) => new Request(`http://console.test/api/prior${p}`);
    await proxy(r("/v1/rules?subject=sub_secret"), ["v1", "rules"]);
    await proxy(r("/v1/rules?subject=sub_secret"), ["v1", "rules"]);
    await proxy(r("/v1/mcp"), ["v1", "mcp"]);
    expect(lines).toHaveLength(3);
    const [a, b, c] = lines.map((l) => JSON.parse(l));
    expect(a).toMatchObject({ msg: "proxy", method: "GET", path: "/v1/rules", status: 200, cache: "miss" });
    expect(typeof a.ms).toBe("number");
    expect(b.cache).toBe("hit");
    expect(c).toMatchObject({ status: 404, error: "not_allowed" });
    for (const l of lines) {
      expect(l).not.toContain(KEY);
      expect(l).not.toContain("sub_secret");
    }
  });
});

describe("read cache bounds", () => {
  it("does not keep a single oversized answer and stays within its byte budget", async () => {
    const { cached, _cacheSize, _cacheChars } = await import("@/lib/api/server/cache");
    const big = "x".repeat(5 * 1024 * 1024);
    await cached("", "big", 60_000, async () => ({ status: 200, contentType: "application/json", body: big, at: Date.now() }));
    expect(_cacheSize()).toBe(0);
    const mb = "y".repeat(3 * 1024 * 1024);
    for (let i = 0; i < 12; i++) await cached("", `k${i}`, 60_000, async () => ({ status: 200, contentType: "application/json", body: mb, at: Date.now() }));
    expect(_cacheChars()).toBeLessThanOrEqual(24 * 1024 * 1024);
    expect(_cacheSize()).toBe(8);
  });
});

describe("env check", () => {
  it("names missing settings without their values", async () => {
    vi.stubEnv("PRIOR_API_KEY", "");
    vi.stubEnv("PRIOR_API_URL", "not a url");
    const { envProblems } = await import("@/lib/api/server/env");
    expect(envProblems()).toEqual(["PRIOR_API_URL is not an http(s) URL", "PRIOR_API_KEY is not set"]);
  });
});

describe("/api/healthz", () => {
  it("reports the API reachable without leaking the key or URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_PRIOR_DATA", "live");
    const seen: RequestInit[] = [];
    vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => (seen.push(init), ok({ status: "ok", version: "0.1.0" })));
    const { GET } = await import("@/app/api/healthz/route");
    const res = await GET();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ status: "ok", mode: "live", api: { reachable: true, version: "0.1.0" } });
    expect(text).not.toContain(KEY);
    expect(text).not.toContain(API);
    expect(new Headers(seen[0]!.headers).get("authorization")).toBeNull();
  });

  it("answers 503 when the API is down or the console is misconfigured", async () => {
    vi.stubEnv("NEXT_PUBLIC_PRIOR_DATA", "live");
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    const { GET } = await import("@/app/api/healthz/route");
    const down = await GET();
    expect(down.status).toBe(503);
    expect((await down.json()).api.reachable).toBe(false);
    vi.stubEnv("PRIOR_API_KEY", "");
    const bad = await GET();
    expect(bad.status).toBe(503);
    expect((await bad.json()).status).toBe("misconfigured");
  });
});
