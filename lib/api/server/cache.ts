import "server-only";

/**
 * In-process stale-while-revalidate cache for Prior API reads.
 *
 * Every entry lives in one agent's namespace (`scope`), because in multi-tenant mode each request
 * reads with that agent's session key: one agent's cached body must never answer another's.
 * A fresh entry is returned as is; a stale one is returned at once while a single background call
 * refreshes it; concurrent misses for one path share a single upstream call. This keeps slow
 * endpoints (overview replays every case) from blocking page loads or stampeding the API.
 */
export interface Entry {
  status: number;
  contentType: string;
  body: string;
  at: number;
}

const MAX_ENTRIES = 500;
/** How long past freshness a stale answer may still be served while it refreshes. */
const STALE_MS = 10 * 60_000;

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry>>();

const keyOf = (scope: string, k: string) => `${scope}\u0000${k}`;

function remember(k: string, e: Entry) {
  entries.delete(k);
  entries.set(k, e);
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);
}

function load(k: string, fetcher: () => Promise<Entry>): Promise<Entry> {
  const running = inflight.get(k);
  if (running) return running;
  const p = fetcher()
    .then((e) => {
      if (e.status >= 200 && e.status < 300) remember(k, e);
      return e;
    })
    .finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

/** Reads `k` in `scope` through the cache. `freshMs` 0 bypasses it entirely. */
export async function cached(scope: string, k: string, freshMs: number, fetcher: () => Promise<Entry>): Promise<Entry> {
  if (freshMs <= 0) return fetcher();
  const id = keyOf(scope, k);
  const hit = entries.get(id);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < freshMs) return hit;
  if (hit && age < freshMs + STALE_MS) {
    load(id, fetcher).catch(() => {}); // refresh in the background; keep serving the stale answer
    return hit;
  }
  return load(id, fetcher);
}

/** Drops every cached read in one scope (after that agent's write), or all scopes when none is given. */
export function invalidate(scope?: string) {
  if (scope === undefined) {
    entries.clear();
    return;
  }
  const prefix = `${scope}\u0000`;
  for (const k of [...entries.keys()]) if (k.startsWith(prefix)) entries.delete(k);
  for (const k of [...inflight.keys()]) if (k.startsWith(prefix)) inflight.delete(k);
}

/** Drops every cached read, e.g. after a write in single-tenant mode. */
export function invalidateAll() {
  invalidate();
}

/** For tests. */
export const _cacheSize = () => entries.size;
