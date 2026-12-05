import "server-only";

/**
 * In-process stale-while-revalidate cache for Prior API reads.
 *
 * Every console viewer reads with the same server key, so one answer serves them all. A fresh entry
 * is returned as is; a stale one is returned at once while a single background call refreshes it;
 * concurrent misses for one path share a single upstream call. This keeps slow endpoints (overview
 * replays every case) from blocking page loads or stampeding the API.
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

/** Reads `k` through the cache. `freshMs` 0 bypasses it entirely. */
export async function cached(k: string, freshMs: number, fetcher: () => Promise<Entry>): Promise<Entry> {
  if (freshMs <= 0) return fetcher();
  const hit = entries.get(k);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < freshMs) return hit;
  if (hit && age < freshMs + STALE_MS) {
    load(k, fetcher).catch(() => {}); // refresh in the background; keep serving the stale answer
    return hit;
  }
  return load(k, fetcher);
}

/** Drops every cached read, e.g. after a write that changes them (approve, revoke). */
export function invalidateAll() {
  entries.clear();
}

/** For tests. */
export const _cacheSize = () => entries.size;
