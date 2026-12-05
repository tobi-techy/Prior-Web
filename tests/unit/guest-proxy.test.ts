import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API = "http://prior.test";
const SERVICE = "pr_svc_unit_service_key_0123456789";
const ADMIN = "pr_test_unit_admin_key";

/** Any Prior token, of any kind: none may ever reach a guest's browser. */
const TOKEN = /\bpr_(?:test|live|ses|svc|user|boot|guest)_[A-Za-z0-9_-]{8,}/;

const h = vi.hoisted(() => ({
  guest: null as { id: string } | null,
  calls: [] as { url: string; init: RequestInit }[],
}));

vi.mock("@/lib/auth/session", () => ({ getSession: async () => null }));
vi.mock("@/lib/auth/guest", () => ({ readGuest: async () => h.guest }));

function mockUpstream(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  h.calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    h.calls.push({ url, init });
    return handler(url, init);
  });
}

const sandboxCalls = () => h.calls.filter((c) => c.url.includes("/v1/provision/guest-sandbox"));
const dataCalls = () => h.calls.filter((c) => !c.url.includes("/v1/provision/"));
const bearer = (c: { init: RequestInit }) => new Headers(c.init.headers).get("authorization");

let clones = 0;
const propose = (): Response => {
  clones += 1;
  return new Response(
    JSON.stringify({ token: `pr_ses_guest_key_${clones}`, key_id: `key_guest_${clones}`, expires_at: new Date(Date.now() + 3_600_000).toISOString(), agent_id: `guest_${clones}` }),
    { status: 201, headers: { "content-type": "application/json" } },
  );
};
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

async function load() {
  vi.resetModules();
  return import("@/lib/api/proxy/handle");
}

/** The click's claim: the console asks the pool once before the guest ever reads a page. */
async function claim(guestId = "gst_1") {
  return import("@/lib/api/server/session-keys").then((m) => m.claimGuestSandbox(guestId));
}

const req = (path: string, init?: RequestInit) => new Request(`http://console.test/api/prior${path}`, init);
const segs = (path: string) => path.split("?")[0]!.split("/").filter(Boolean);
const post = (path: string, body: unknown = {}) => req(path, { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  vi.stubEnv("PRIOR_API_URL", API);
  vi.stubEnv("PRIOR_API_KEY", ADMIN);
  vi.stubEnv("PRIOR_SERVICE_KEY", SERVICE);
  vi.stubEnv("AUTH_MODE", "multi");
  vi.stubEnv("GUEST_MODE", "on");
  h.guest = { id: "gst_1" };
  clones = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("proxy for a guest", () => {
  it("reads through the guest's own sandbox key, scoped to the sandbox agent", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? propose() : ok({ window: "7d", cases: [] })));
    const { proxy } = await load();
    await claim();
    const res = await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ window: "7d", cases: [] });
    expect(sandboxCalls()).toHaveLength(1);
    expect(sandboxCalls()[0]!.url).toBe(`${API}/v1/provision/guest-sandbox`);
    expect(bearer(sandboxCalls()[0]!)).toBe(`Bearer ${SERVICE}`);
    expect(sandboxCalls()[0]!.init.method).toBe("POST");
    expect(JSON.parse(String(sandboxCalls()[0]!.init.body))).toEqual({});
    expect(bearer(dataCalls()[0]!)).toBe("Bearer pr_ses_guest_key_1");
  });

  it("clones one sandbox per guest and none for a second read", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? propose() : ok({ items: [] })));
    const { proxy } = await load();
    await claim();
    await proxy(req("/v1/cases"), segs("/v1/cases"));
    await proxy(req("/v1/rules"), segs("/v1/rules"));
    expect(sandboxCalls()).toHaveLength(1);
  });

  it("gives two guests separate sandboxes and separate cache scopes", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? propose() : ok({ items: ["shared-body"] })));
    const { proxy } = await load();
    await claim();
    await proxy(req("/v1/cases"), segs("/v1/cases"));
    h.guest = { id: "gst_2" };
    await claim("gst_2");
    await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(sandboxCalls()).toHaveLength(2);
    expect(bearer(dataCalls()[1]!)).toBe("Bearer pr_ses_guest_key_2");
  });

  it("allows recall and the rule gate, and sends them to the guest's own agent", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? propose() : ok({ decision: "refuse", neighbours: [] })));
    const { proxy } = await load();
    await claim();

    const recall = await proxy(post("/v1/recall", { subject: "SOL" }), segs("/v1/recall"));
    expect(recall.status).toBe(200);
    expect((await recall.json()).decision).toBe("refuse");

    for (const verb of ["approve", "reject", "pause"]) {
      const res = await proxy(post(`/v1/rules/R-14/${verb}`), segs(`/v1/rules/R-14/${verb}`));
      expect(res.status).toBe(200);
    }
    expect(sandboxCalls()).toHaveLength(1);
    expect(dataCalls().every((c) => bearer(c) === "Bearer pr_ses_guest_key_1")).toBe(true);
  });

  it("refuses every other write with 403 guest_read_only and never reaches the API", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? propose() : ok({})));
    const { proxy } = await load();

    const refused: [string, 403][] = [
      ["/v1/keys", 403],
      ["/v1/keys/key_1/revoke", 403],
      ["/v1/cases/c_1/replay", 403],
    ];
    for (const [path] of refused) {
      const res = await proxy(post(path), segs(path));
      expect(res.status).toBe(403);
      expect((await res.json()).error.type).toBe("guest_read_only");
    }
    expect(dataCalls()).toHaveLength(0);
  });

  it("never leaks a token in a response body or header, including the 403", async () => {
    mockUpstream((url) =>
      url.includes("/provision/")
        ? propose()
        : new Response(JSON.stringify({ items: [], next_cursor: null }), {
            status: 200,
            headers: { "content-type": "application/json", "x-debug-auth": "Bearer pr_ses_guest_key_1", "set-cookie": "s=1" },
          }),
    );
    const { proxy } = await load();
    const bodies: string[] = [];
    for (const [path, init] of [
      ["/v1/overview", undefined],
      ["/v1/recall", { method: "POST", body: "{}" }],
      ["/v1/keys", { method: "POST", body: "{}" }],
    ] as const) {
      const res = await proxy(req(path, init as RequestInit | undefined), segs(path));
      bodies.push(await res.text());
      expect(JSON.stringify(Object.fromEntries(res.headers))).not.toMatch(TOKEN);
    }
    expect(bodies.join("\n")).not.toMatch(TOKEN);
  });

  it("clones a fresh sandbox after the API refuses the first key", async () => {
    let served = 0;
    mockUpstream((url) => {
      if (url.includes("/provision/")) return propose();
      served += 1;
      return served === 1
        ? new Response(JSON.stringify({ error: { type: "unauthorized" } }), { status: 401, headers: { "content-type": "application/json" } })
        : ok({ items: [], next_cursor: null });
    });
    const { proxy } = await load();
    await claim();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(200);
    expect(sandboxCalls()).toHaveLength(2);
    expect(bearer(dataCalls()[1]!)).toBe("Bearer pr_ses_guest_key_2");
  });

  it("reads the demo agent with the console's own key while the sandbox is warming", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? new Response(JSON.stringify({ status: "warming" }), { status: 202 }) : ok({ window: "7d", cases: [] })));
    const { proxy } = await load();
    const res = await proxy(req("/v1/overview?window=7d"), segs("/v1/overview"));
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).not.toMatch(TOKEN);
    expect(JSON.parse(body)).toEqual({ window: "7d", cases: [] });
    expect(bearer(dataCalls()[0]!)).toBe(`Bearer ${ADMIN}`);
  });

  it("refuses every write while warming, including the rule gate", async () => {
    mockUpstream((url) => (url.includes("/provision/") ? new Response(JSON.stringify({ status: "warming" }), { status: 202 }) : ok({})));
    const { proxy } = await load();
    for (const path of ["/v1/rules/R-14/approve", "/v1/recall", "/v1/keys"]) {
      const res = await proxy(post(path), segs(path));
      expect(res.status).toBe(403);
      expect((await res.json()).error.type).toBe("guest_read_only");
    }
    expect(dataCalls()).toHaveLength(0);
  });

  it("swaps the demo agent for the sandbox once the pool has it, with no restart", async () => {
    let ready = false;
    mockUpstream((url) => {
      if (!url.includes("/provision/")) return ok({ items: [] });
      return ready ? propose() : new Response(JSON.stringify({ status: "warming" }), { status: 202 });
    });
    const { proxy } = await load();
    await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(bearer(dataCalls()[0]!)).toBe(`Bearer ${ADMIN}`);

    ready = true;
    await expect(claim()).resolves.toMatchObject({ state: "ready" });
    await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(bearer(dataCalls().at(-1)!)).toBe("Bearer pr_ses_guest_key_1");
  });

  it("is an ordinary 401 when there is no guest session, even with guest mode on", async () => {
    mockUpstream(() => ok({}));
    h.guest = null;
    const { proxy } = await load();
    const res = await proxy(req("/v1/cases"), segs("/v1/cases"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.type).toBe("unauthorized");
    expect(h.calls).toHaveLength(0);
  });
});
