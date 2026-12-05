import "server-only";
import { errorFrom, PriorApiError } from "../errors";
import type { Transport } from "../transport";

/**
 * Server-only access to the Prior API. Holds PRIOR_API_URL and PRIOR_API_KEY, which never leave the server.
 * Node's fetch (undici) keeps connections alive by default, so repeated calls reuse sockets.
 */
const GET_TIMEOUT_MS = Number(process.env.PRIOR_API_TIMEOUT_MS ?? 6000);
const POST_TIMEOUT_MS = Number(process.env.PRIOR_API_POST_TIMEOUT_MS ?? 15000);
const RETRIES = 2;
const RETRYABLE = new Set([502, 503, 504]);

export function upstreamConfig(): { url: string; key: string } | null {
  const url = (process.env.PRIOR_API_URL ?? "").replace(/\/$/, "");
  const key = process.env.PRIOR_API_KEY ?? "";
  return url && key ? { url, key } : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One call upstream with a timeout and, for GETs only, up to two retries on network errors and 502/503/504.
 * Returns the raw Response; throws PriorApiError for config, network and timeout failures.
 */
export async function upstream(path: string, init: { method?: "GET" | "POST"; body?: string; signal?: AbortSignal } = {}): Promise<Response> {
  const config = upstreamConfig();
  if (!config) throw new PriorApiError(503, "not_configured", "PRIOR_API_URL and PRIOR_API_KEY are not set");
  const method = init.method ?? "GET";
  const attempts = method === "GET" ? RETRIES + 1 : 1;
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const timeout = AbortSignal.timeout(method === "GET" ? GET_TIMEOUT_MS : POST_TIMEOUT_MS);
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
      if (init.signal?.aborted) break;
      if (attempt < attempts - 1) await sleep(150 * (attempt + 1));
    }
  }
  const timedOut = last instanceof DOMException && (last.name === "TimeoutError" || last.name === "AbortError");
  throw new PriorApiError(timedOut ? 504 : 502, timedOut ? "upstream_timeout" : "upstream_unreachable", timedOut ? "Prior API timed out" : "Prior API is unreachable");
}

/** Server transport for React Server Components: same contract as the browser one, no proxy hop. */
export const serverTransport: Transport = async (path, init) => {
  const res = await upstream(path, { method: init?.method, body: init?.body !== undefined ? JSON.stringify(init.body) : undefined, signal: init?.signal });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw errorFrom(res.status, body);
  return body;
};
