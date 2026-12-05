/**
 * Browser client for the Prior API. It only ever calls the console's own proxy at /api/prior,
 * which adds the server-held key; the key is never in the bundle or in a response.
 */
import { PROXY_BASE } from "./config";
import { errorFrom, PriorApiError } from "./errors";
import type { Transport } from "./transport";

export const priorClient: Transport = async (path, init) => {
  const res = await fetch(`${PROXY_BASE}${path}`, {
    method: init?.method ?? "GET",
    headers: init?.body !== undefined ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
    // The proxy answers with a short max-age; the console always asks it again, so a write's own refresh
    // is not served from the browser cache.
    cache: "no-store",
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw errorFrom(res.status, body);
  if (body === null) throw new PriorApiError(res.status, "bad_body", "Prior API answered with no JSON");
  return body;
};
