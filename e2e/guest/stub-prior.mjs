/**
 * A stand-in Prior API for the guest console suite: it mints one sandbox per guest at
 * POST /v1/provision/guest-sandbox and answers the reads the console makes from the payload shapes
 * captured in tests/fixtures. Rule decisions land in that sandbox's own overlay, so an approval in
 * one guest's console never shows in another's.
 *
 * The claim contract is PRIOR#102's: 201 with the key when a prepared sandbox is claimed, and 202
 * {agent_id, status: "building", poll_after_ms} when the pool is empty, which the console polls at
 * GET /v1/provision/guest-sandbox/{agent_id} until it answers 201 (or 409 if another claim took it).
 * Reads made with the console's own key see the shared demo agent. The pool is warm by default, so a
 * claim answers 201 at once; POST /__build {"claims": n} makes the next n claims answer 202 and finish
 * building after BUILD_MS — which is how the suite proves the swap from demo to sandbox.
 *
 * Only the shapes and the sandbox isolation are modelled, not PRIOR's logic.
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

/** Claims that must build before they are served: how a test proves the 202 and the swap it drives. */
let builds = Number(process.env.E2E_GUEST_BUILD_CLAIMS ?? 0);
/** Sandboxes reserved for a claim that is still building: agent id -> the sandbox and when it lands. */
const building = new Map();
const POLL_MS = 1500;
/** How long a forced build takes, comfortably inside the poll the pool asks a console to wait. */
const BUILD_MS = 600;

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

  if (path === "/__build" && method === "POST") {
    const payload = await body(req);
    builds = Number(payload.claims ?? 0);
    return send(res, 200, { builds }, noStore);
  }

  if (path === "/v1/provision/guest-sandbox" && method === "POST") {
    await body(req);
    if (auth !== SERVICE_KEY) return send(res, 401, { error: { type: "unauthorized", message: "service key required" } });
    const reserved = mint();
    if (builds > 0) {
      builds -= 1;
      building.set(reserved.agentId, { sandbox: reserved, readyAt: Date.now() + BUILD_MS });
      return send(res, 202, { agent_id: reserved.agentId, status: "building", poll_after_ms: POLL_MS }, noStore);
    }
    return send(res, 201, { token: reserved.token, key_id: reserved.keyId, expires_at: reserved.expiresAt, agent_id: reserved.agentId }, noStore);
  }

  // What the console polls after a 202: still building, the key at last, or taken by another claim.
  const sandboxStatus = path.match(/^\/v1\/provision\/guest-sandbox\/([^/]+)$/);
  if (sandboxStatus && method === "GET") {
    if (auth !== SERVICE_KEY) return send(res, 401, { error: { type: "unauthorized", message: "service key required" } });
    const agentId = decodeURIComponent(sandboxStatus[1]);
    const reserved = building.get(agentId);
    if (!reserved) return send(res, 409, { error: { type: "conflict", message: `${agentId} is already claimed` } });
    if (Date.now() < reserved.readyAt) return send(res, 202, { agent_id: agentId, status: "building", poll_after_ms: POLL_MS }, noStore);
    building.delete(agentId);
    const { sandbox } = reserved;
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
    // Guest keys are hidden from the list (PRIOR#102), so a sandbox's own key list is empty.
    "/v1/keys": () => (sandbox === demo ? clone(base.keys) : { ...clone(base.keys), items: [] }),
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
