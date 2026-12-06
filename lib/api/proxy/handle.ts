import "server-only";
import { PriorApiError } from "../errors";
import { resolveAccess, type Access } from "../server/access";
import type { CacheState, Entry } from "../server/cache";
import { logLine } from "../server/log";
import { claimGuestSandbox, forgetGuestSandbox, forgetSessionKey, getSessionKey } from "../server/session-keys";
import { callWithState, type CallOptions } from "../server/upstream";
import { warmOnce } from "../server/warm";
import { guestAllows, policyFor, singleModeAllows, writesEnabled } from "./policy";

const MAX_BODY = 64 * 1024;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/**
 * One call upstream with the caller's token, scoped to their agent's cache. A 401 means the key was
 * refused (spent, or its sandbox reaped): forget it, get one fresh and retry once. A second 401 is
 * passed through.
 */
async function forward(path: string, init: CallOptions, access: Access): Promise<[Entry, CacheState]> {
  const first = await callWithState(path, init);
  if (first[0].status !== 401) return first;
  if (access.mode === "guest" || access.mode === "guest_demo") {
    forgetGuestSandbox(access.guestId);
    const sandbox = await claimGuestSandbox(access.guestId);
    // Still warming: hand the refusal back as it came, the guest reads on the demo agent meanwhile.
    return sandbox.state === "ready" ? callWithState(path, { ...init, token: sandbox.sandbox.token, scope: sandbox.sandbox.agentId }) : first;
  }
  if (access.mode !== "multi") return first;
  forgetSessionKey(access.userId, access.agentId);
  const key = await getSessionKey({ userId: access.userId, accountId: access.accountId, agentId: access.agentId });
  return callWithState(path, { ...init, token: key.token });
}

/**
 * Forwards one browser call to the Prior API with the caller's own authority.
 * Signed out answers 401 JSON without reaching the API; mid-onboarding answers 409 JSON; a guest
 * asking for anything beyond reads, recall and the rule gate answers 403 without reaching the API,
 * and so does a guest whose sandbox is still warming.
 * Passes the query string and the upstream status and JSON body through; adds Cache-Control per path.
 * Never forwards browser headers (cookies, Authorization) upstream, and never echoes upstream headers back.
 */
export async function proxy(req: Request, segments: string[]): Promise<Response> {
  const started = Date.now();
  const method = req.method === "POST" ? "POST" : "GET";
  const path = `/${segments.map(encodeURIComponent).join("/")}`;
  // Path only: query strings can carry subject ids and are left out of logs.
  const log = (status: number, cache: string, error?: string) =>
    logLine({ msg: "proxy", method, path, status, ms: Date.now() - started, cache, ...(error ? { error } : {}) });

  const policy = policyFor(method, path);
  if (!policy) {
    log(404, "none", "not_allowed");
    return json(404, { error: { type: "not_found", message: "this path is not available through the console" } });
  }
  warmOnce();

  let access: Access;
  try {
    access = await resolveAccess();
  } catch (e) {
    if (e instanceof PriorApiError) {
      log(e.status, "none", e.type);
      return json(e.status, { error: { type: e.type, message: e.message } });
    }
    throw e;
  }

  // Single mode is one server key for the whole deployment: read-only until writes are enabled.
  if (access.mode === "single" && !singleModeAllows(method, path, writesEnabled())) {
    log(403, "none", "writes_disabled");
    return json(403, { error: { type: "writes_disabled", message: "This console is read only; set CONSOLE_ALLOW_WRITES=1 to allow writes" } });
  }
  // Warming is read-only: the demo agent is shared, so even the rule gate waits for the sandbox.
  if (access.mode === "guest_demo" && method !== "GET") {
    log(403, "none", "guest_read_only");
    return json(403, { error: { type: "guest_read_only", message: "Your own copy is still starting; sign in to change this now" } });
  }
  if (access.mode === "guest" && !guestAllows(method, path)) {
    log(403, "none", "guest_read_only");
    return json(403, { error: { type: "guest_read_only", message: "Sign in to change this on your own agent" } });
  }

  let body: string | undefined;
  if (method === "POST") {
    const text = await req.text();
    if (text.length > MAX_BODY) {
      log(413, "none", "body_too_large");
      return json(413, { error: { type: "invalid_request", message: "body too large" } });
    }
    body = text || "{}";
  }
  try {
    const [res, cache] = await forward(
      `${path}${new URL(req.url).search}`,
      { method, body, signal: req.signal, token: access.token, scope: access.scope },
      access,
    );
    const ok = res.status >= 200 && res.status < 300;
    log(res.status, cache);
    return new Response(res.body, {
      status: res.status,
      headers: { "Content-Type": res.contentType, "Cache-Control": ok ? policy.cacheControl : "no-store" },
    });
  } catch (e) {
    if (e instanceof PriorApiError) {
      log(e.status, "none", e.type);
      return json(e.status, { error: { type: e.type, message: e.message } });
    }
    log(502, "none", "upstream_unreachable");
    return json(502, { error: { type: "upstream_unreachable", message: "Prior API is unreachable" } });
  }
}
