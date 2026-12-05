import "server-only";
import { PriorApiError } from "../errors";
import { logLine } from "../server/log";
import { callWithState } from "../server/upstream";
import { warmOnce } from "../server/warm";
import { policyFor } from "./policy";

const MAX_BODY = 64 * 1024;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/**
 * Forwards one browser call to the Prior API with the server-held key.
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
    const [res, cache] = await callWithState(`${path}${new URL(req.url).search}`, { method, body, signal: req.signal });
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
