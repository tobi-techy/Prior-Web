/**
 * A stand-in Prior API for the guest console suite: it mints one sandbox per guest at
 * POST /v1/provision/guest-sandbox and answers the reads the console makes from the payload shapes
 * captured in tests/fixtures. Rule decisions land in that sandbox's own overlay, so an approval in
 * one guest's console never shows in another's.
 *
 * PRIOR's own guest-sandbox route is not on main yet; this file is the seam the suite runs against
 * until it is. Only the shapes and the sandbox isolation are modelled here, not PRIOR's logic.
 *
 * Two things a real warm pool does are modelled too: a claim it has not served yet answers 202, and
 * reads made with the console's own key see the shared demo agent. POST /__warm {"claims": n} makes
 * the next n claims answer 202, which is how the suite proves the swap from demo to sandbox.
 *
 * Usage: node e2e/guest/stub-prior.mjs [port]
 */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const PORT = Number(process.argv[2] ?? process.env.E2E_GUEST_API_PORT ?? 3111);
const SERVICE_KEY = process.env.PRIOR_SERVICE_KEY ?? "pr_svc_console_local";
const DEMO_KEY = process.env.PRIOR_API_KEY ?? "pr_test_console_admin";
const TTL_SECONDS = 3600;

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../tests/fixtures/${name}.json`, import.meta.url), "utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));

const base = {
  overview: fixture("overview"),
  cases: fixture("cases"),
  rules: fixture("rules"),
  recall: fixture("recall"),
  keys: fixture("keys"),
  memory: fixture("memory"),
  subjects: fixture("subjects"),
  checkbacks: fixture("checkbacks"),
  usage: fixture("usage"),
  adapters: fixture("adapters"),
  evals: fixture("eval"),
  replay: fixture("replay"),
  lineage: fixture("lineage"),
  health: fixture("health"),
};

/** Every sandbox starts from the fixture store's rule statuses and keeps its own from there. */
const sandboxes = new Map();
let minted = 0;

function mint() {
  minted += 1;
  const id = `guest_${minted}`;
  const sandbox = {
    id,
    agentId: `ag_guest_${minted}`,
    token: `pr_ses_guest${randomBytes(12).toString("hex")}`,
    keyId: `key_guest_${minted}`,
    expiresAt: new Date(Date.now() + TTL_SECONDS * 1000).toISOString(),
    rules: new Map(base.rules.items.map((r) => [r.id, r.status])),
  };
  sandboxes.set(sandbox.token, sandbox);
  return sandbox;
}

/** The demo agent itself: what a guest reads while their own sandbox is still being built. */
const demo = { id: "demo", agentId: "ag_demo", token: DEMO_KEY, rules: new Map(base.rules.items.map((r) => [r.id, r.status])) };

/** Claims the API has accepted but not served yet, as a warm pool reports them. */
let warmClaims = Number(process.env.E2E_GUEST_WARM_CLAIMS ?? 0);

const send = (res, status, body, headers = {}) => {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(text), ...headers });
  res.end(text);
};
const noStore = { "cache-control": "no-store" };

function ruleWithStatus(sandbox, rule) {
  const status = sandbox.rules.get(rule.id) ?? rule.status;
  const latest = rule.versions[rule.versions.length - 1];
  return {
    ...clone(rule),
    status,
    agent_id: sandbox.agentId,
    versions: rule.versions.map((v) => ({ ...clone(v), status: v === latest ? status : "replaced" })),
  };
}

function rulesFor(sandbox) {
  return { ...clone(base.rules), items: base.rules.items.map((r) => ruleWithStatus(sandbox, r)) };
}

function recallFor(sandbox) {
  return { ...clone(base.recall), agent_id: sandbox.agentId, similar_cases: base.recall.similar_cases.map((c) => ({ ...clone(c), agent_id: sandbox.agentId })) };
}

async function body(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = req.method ?? "GET";
  const auth = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");

  if (path === "/__health") return send(res, 200, { ok: true, sandboxes: sandboxes.size });

  if (path === "/__warm" && method === "POST") {
    const payload = await body(req);
    warmClaims = Number(payload.claims ?? 0);
    return send(res, 200, { warmClaims }, noStore);
  }

  if (path === "/v1/provision/guest-sandbox" && method === "POST") {
    const payload = await body(req);
    if (auth !== SERVICE_KEY) return send(res, 401, { error: { type: "unauthorized", message: "service key required" } });
    if (payload.ttl_seconds != null && !(Number(payload.ttl_seconds) > 0)) return send(res, 422, { error: { type: "bad_request", message: "ttl_seconds" } });
    if (warmClaims > 0) {
      warmClaims -= 1;
      return send(res, 202, { status: "warming" }, noStore);
    }
    const sandbox = mint();
    return send(res, 201, { token: sandbox.token, key_id: sandbox.keyId, expires_at: sandbox.expiresAt, agent_id: sandbox.agentId }, noStore);
  }

  const sandbox = sandboxes.get(auth) ?? (auth === DEMO_KEY ? demo : undefined);
  if (process.env.E2E_GUEST_API_LOG) console.log(`[guest-api] ${method} ${path} sandbox=${sandbox?.id ?? "none"} token=${auth.slice(0, 18)}`);
  if (!sandbox) return send(res, 401, { error: { type: "unauthorized", message: "unknown key" } });

  const ruleDecision = path.match(/^\/v1\/rules\/([^/]+)\/(approve|pause|reject)$/);
  if (ruleDecision && method === "POST") {
    const [, id, verb] = ruleDecision;
    const rule = base.rules.items.find((r) => r.id === id || r.handle === id);
    if (!rule) return send(res, 404, { error: { type: "not_found", message: id } });
    sandbox.rules.set(rule.id, verb === "approve" ? "current" : verb === "pause" ? "paused" : "revoked");
    return send(res, 200, { id: rule.id, status: sandbox.rules.get(rule.id) });
  }

  const recall = path === "/v1/recall";
  if (recall) {
    if (method !== "POST") return send(res, 405, { error: { type: "method_not_allowed", message: path } });
    await body(req);
    return send(res, 200, recallFor(sandbox), noStore);
  }

  if (method !== "GET") return send(res, 405, { error: { type: "method_not_allowed", message: path } });

  const ruleOne = path.match(/^\/v1\/rules\/([^/]+)$/);
  if (ruleOne) {
    const rule = base.rules.items.find((r) => r.id === ruleOne[1] || r.handle === ruleOne[1]);
    if (!rule) return send(res, 404, { error: { type: "not_found", message: ruleOne[1] } });
    return send(res, 200, ruleWithStatus(sandbox, rule), noStore);
  }

  const caseOne = path.match(/^\/v1\/cases\/([^/]+)(\/replay|\/lineage)?$/);
  if (caseOne) {
    if (caseOne[2] === "/replay") return send(res, 200, base.replay, noStore);
    if (caseOne[2] === "/lineage") return send(res, 200, base.lineage, noStore);
    const found = base.cases.items.find((c) => c.id === caseOne[1]);
    return found ? send(res, 200, found, noStore) : send(res, 404, { error: { type: "not_found", message: caseOne[1] } });
  }

  const subjectOne = path.match(/^\/v1\/subjects\/([^/]+)$/);
  if (subjectOne) {
    const found = base.subjects.items.find((s) => s.id === subjectOne[1] || s.handle === subjectOne[1]);
    return found ? send(res, 200, found, noStore) : send(res, 404, { error: { type: "not_found", message: subjectOne[1] } });
  }

  const tables = {
    "/v1/overview": () => ({ ...clone(base.overview), agent_id: sandbox.agentId }),
    "/v1/cases": () => clone(base.cases),
    "/v1/rules": () => rulesFor(sandbox),
    "/v1/keys": () => clone(base.keys),
    "/v1/memory": () => clone(base.memory),
    "/v1/subjects": () => clone(base.subjects),
    "/v1/checkbacks": () => clone(base.checkbacks),
    "/v1/usage": () => clone(base.usage),
    "/v1/adapters": () => clone(base.adapters),
    "/v1/evals/latest": () => clone(base.evals),
    "/v1/health": () => clone(base.health),
    "/health": () => clone(base.health),
  };
  const table = tables[path];
  if (!table) return send(res, 404, { error: { type: "not_found", message: path } });
  return send(res, 200, table(), noStore);
});

server.listen(PORT, "127.0.0.1", () => console.log(`[guest-api] listening on http://127.0.0.1:${PORT}`));
