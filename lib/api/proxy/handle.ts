import "server-only";
import { PriorApiError } from "../errors";
import { upstream } from "../server/upstream";
import { policyFor } from "./policy";

const MAX_BODY = 64 * 1024;

const json = (status: number, body: unknown, cache = "no-store") =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": cache } });

/**
 * Forwards one browser call to the Prior API with the server-held key.
 * Passes the query string and the upstream status and JSON body through; adds Cache-Control per path.
 * Never forwards browser headers (cookies, Authorization) upstream, and never echoes upstream headers back.
 */
export async function proxy(req: Request, segments: string[]): Promise<Response> {
  const method = req.method === "POST" ? "POST" : "GET";
  const path = `/${segments.map(encodeURIComponent).join("/")}`;
  const cache = policyFor(method, path);
  if (cache === null) return json(404, { error: { type: "not_found", message: "this path is not available through the console" } });

  let body: string | undefined;
  if (method === "POST") {
    const text = await req.text();
    if (text.length > MAX_BODY) return json(413, { error: { type: "invalid_request", message: "body too large" } });
    body = text || "{}";
  }
  const query = new URL(req.url).search;
  try {
    const res = await upstream(`${path}${query}`, { method, body, signal: req.signal });
    const text = await res.text();
    return new Response(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
        "Cache-Control": res.ok ? cache : "no-store",
      },
    });
  } catch (e) {
    if (e instanceof PriorApiError) return json(e.status, { error: { type: e.type, message: e.message } });
    return json(502, { error: { type: "upstream_unreachable", message: "Prior API is unreachable" } });
  }
}
