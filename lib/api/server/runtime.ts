import "server-only";

/**
 * The few places the server code differs between Node (`next start`) and Cloudflare Workers (OpenNext).
 * Nothing here runs at module load: Workers allow no I/O or timers outside a request.
 */

/** True inside the Workers runtime (workerd), including `wrangler dev` / `opennextjs-cloudflare preview`. */
export const onWorkers = () => typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

interface WaitUntilCtx {
  waitUntil(p: Promise<unknown>): void;
}

interface Hyperdrive {
  connectionString: string;
}

/** The subset of a Workers KV namespace the magic-link quota uses. */
export interface KvBinding {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** OpenNext keeps the current request's Cloudflare context on this global symbol. */
const CONTEXT = Symbol.for("__cloudflare-context__");

interface CloudflareContext {
  env?: Record<string, unknown>;
  ctx?: WaitUntilCtx;
}

const cloudflareContext = () => (globalThis as Record<symbol, CloudflareContext | undefined>)[CONTEXT];

/**
 * Identifies the request being served on Workers, or undefined on Node. OpenNext builds a fresh
 * context object per request and keeps it in AsyncLocalStorage, so caches keyed by it live exactly
 * one request — which is how a connection gets scoped to the request that opened it.
 */
export function requestScope(): object | undefined {
  return cloudflareContext();
}

/**
 * The KV namespace used for shared magic-link counters, when the deployment binds one. Absent on Node
 * and in a Worker without the binding, where the quota falls back to per-process memory.
 */
export function authKv(): KvBinding | undefined {
  const binding = cloudflareContext()?.env?.AUTH_KV as KvBinding | undefined;
  return binding && typeof binding.get === "function" && typeof binding.put === "function" ? binding : undefined;
}

/** The Hyperdrive connection string for this request, or undefined on Node and before the binding exists. */
export function hyperdriveUrl(): string | undefined {
  const binding = cloudflareContext()?.env?.HYPERDRIVE as Hyperdrive | undefined;
  return typeof binding?.connectionString === "string" && binding.connectionString ? binding.connectionString : undefined;
}

/** Whether Postgres is reachable at all: a Hyperdrive binding on Workers, DATABASE_URL on Node. */
export const databaseConfigured = () => Boolean(hyperdriveUrl() ?? process.env.DATABASE_URL);

/**
 * Keeps `p` running after the response is sent. On Workers a promise left dangling when the
 * response finishes is cancelled, so background work (a stale-while-revalidate refresh, the warm-up,
 * a shared upstream call another request is waiting on) must be handed to ctx.waitUntil. On Node it
 * simply runs.
 */
export function keepAlive(p: Promise<unknown>): void {
  const ctx = cloudflareContext()?.ctx;
  const quiet = p.catch(() => {});
  try {
    ctx?.waitUntil(quiet);
  } catch {
    // outside a request (build, tests): nothing to extend
  }
}
