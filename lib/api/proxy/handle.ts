import "server-only";
import { PriorApiError } from "../errors";
import { call } from "../server/upstream";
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
  warmOnce();
  const method = req.method === "POST" ? "POST" : "GET";
  const path = `/${segments.map(encodeURIComponent).join("/")}`;
  const policy = policyFor(method, path);
  if (!policy) return json(404, { error: { type: "not_found", message: "this path is not available through the console" } });

  let body: string | undefined;
  if (method === "POST") {
    const text = await req.text();
    if (text.length > MAX_BODY) return json(413, { error: { type: "invalid_request", message: "body too large" } });
    body = text || "{}";
  }
  try {
    const res = await call(`${path}${new URL(req.url).search}`, { method, body, signal: req.signal });
    const ok = res.status >= 200 && res.status < 300;
    return new Response(res.body, {
      status: res.status,
      headers: { "Content-Type": res.contentType, "Cache-Control": ok ? policy.cacheControl : "no-store" },
    });
  } catch (e) {
    if (e instanceof PriorApiError) return json(e.status, { error: { type: e.type, message: e.message } });
    return json(502, { error: { type: "upstream_unreachable", message: "Prior API is unreachable" } });
  }
}
