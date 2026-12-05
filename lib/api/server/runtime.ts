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

/** OpenNext keeps the current request's Cloudflare context on this global symbol. */
const CONTEXT = Symbol.for("__cloudflare-context__");

/**
 * Keeps `p` running after the response is sent. On Workers a promise left dangling when the
 * response finishes is cancelled, so background work (a stale-while-revalidate refresh, the warm-up,
 * a shared upstream call another request is waiting on) must be handed to ctx.waitUntil. On Node it
 * simply runs.
 */
export function keepAlive(p: Promise<unknown>): void {
  const ctx = (globalThis as Record<symbol, { ctx?: WaitUntilCtx } | undefined>)[CONTEXT]?.ctx;
  const quiet = p.catch(() => {});
  try {
    ctx?.waitUntil(quiet);
  } catch {
    // outside a request (build, tests): nothing to extend
  }
}
