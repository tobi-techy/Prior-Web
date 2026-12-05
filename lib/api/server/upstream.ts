import "server-only";
import { errorFrom, PriorApiError } from "../errors";
import { policyFor } from "../proxy/policy";
import type { Transport } from "../transport";
import { cachedWithState, invalidateAll, type CacheState, type Entry } from "./cache";

/**
 * Server-only access to the Prior API. Reads the base URL from PRIOR_API_URL, or from NEXT_PUBLIC_PRIOR_API_URL
 * when only the public one is set, plus PRIOR_API_KEY. The key never leaves the server.
 * Uses the platform's global fetch: Node's (undici) keeps sockets alive by default, and Cloudflare
 * Workers pool upstream connections themselves. Everything is read from process.env per call, never
 * at module load: on Workers, vars and secrets populate process.env (nodejs_compat) only per request.
 */
const timeoutMs = (method: "GET" | "POST") =>
  method === "GET" ? Number(process.env.PRIOR_API_TIMEOUT_MS) || 30_000 : Number(process.env.PRIOR_API_POST_TIMEOUT_MS) || 15_000;
const RETRIES = 2;
const RETRYABLE = new Set([502, 503, 504]);

export function upstreamConfig(): { url: string; key: string } | null {
  const url = (process.env.PRIOR_API_URL || process.env.NEXT_PUBLIC_PRIOR_API_URL || "").replace(/\/$/, "");
  const key = process.env.PRIOR_API_KEY ?? "";
  return url && key ? { url, key } : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isTimeout = (e: unknown) => e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError");

/**
 * One call upstream with a timeout. GETs retry up to twice on a refused or reset connection and on
 * 502/503/504; a timeout is not retried, since a slow endpoint would only be asked again.
 * Throws PriorApiError for config, network and timeout failures.
 */
export async function upstream(path: string, init: { method?: "GET" | "POST"; body?: string; signal?: AbortSignal } = {}): Promise<Response> {
  const config = upstreamConfig();
  if (!config) throw new PriorApiError(503, "not_configured", "PRIOR_API_URL or NEXT_PUBLIC_PRIOR_API_URL, and PRIOR_API_KEY, are not set");
  const method = init.method ?? "GET";
  const attempts = method === "GET" ? RETRIES + 1 : 1;
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const timeout = AbortSignal.timeout(timeoutMs(method));
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    try {
      const res = await fetch(`${config.url}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${config.key}`,
          Accept: "application/json",
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: init.body,
        signal,
        cache: "no-store",
      });
      if (method === "GET" && RETRYABLE.has(res.status) && attempt < attempts - 1) {
        await sleep(150 * (attempt + 1));
        continue;
      }
      return res;
    } catch (e) {
      last = e;
      if (init.signal?.aborted || isTimeout(e)) break;
      if (attempt < attempts - 1) await sleep(150 * (attempt + 1));
    }
  }
  if (isTimeout(last)) throw new PriorApiError(504, "upstream_timeout", "Prior API timed out");
  throw new PriorApiError(502, "upstream_unreachable", "Prior API is unreachable");
}

async function toEntry(res: Response): Promise<Entry> {
  return { status: res.status, contentType: res.headers.get("content-type") ?? "application/json", body: await res.text(), at: Date.now() };
}

/**
 * A read (path with query) through the shared server cache, or a write straight through.
 * A successful write clears cached reads, since approve, revoke and create change what they show.
 * Also says how the read was answered, for the request log.
 */
export async function callWithState(
  path: string,
  init: { method?: "GET" | "POST"; body?: string; signal?: AbortSignal } = {},
): Promise<[Entry, CacheState]> {
  const method = init.method ?? "GET";
  if (method === "POST") {
    const entry = await toEntry(await upstream(path, init));
    if (entry.status < 300) invalidateAll();
    return [entry, "bypass"];
  }
  const freshMs = policyFor("GET", path.split("?")[0]!)?.freshMs ?? 0;
  // A shared read is not tied to one viewer's request, so their abort does not cancel it for others.
  return cachedWithState(path, freshMs, async () => toEntry(await upstream(path, freshMs > 0 ? {} : { signal: init.signal })));
}

export async function call(path: string, init: { method?: "GET" | "POST"; body?: string; signal?: AbortSignal } = {}): Promise<Entry> {
  return (await callWithState(path, init))[0];
}

/** Server transport for React Server Components: same contract as the browser one, no proxy hop. */
export const serverTransport: Transport = async (path, init) => {
  const entry = await call(path, { method: init?.method, body: init?.body !== undefined ? JSON.stringify(init.body) : undefined, signal: init?.signal });
  let body: unknown = null;
  try {
    body = JSON.parse(entry.body);
  } catch {}
  if (entry.status >= 300) throw errorFrom(entry.status, body);
  return body;
};
