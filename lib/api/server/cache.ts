import "server-only";
import { keepAlive } from "./runtime";

/**
 * In-process stale-while-revalidate cache for Prior API reads.
 *
 * Every console viewer reads with the same server key, so one answer serves them all. A fresh entry
 * is returned as is; a stale one is returned at once while a single background call refreshes it;
 * concurrent misses for one path share a single upstream call. This keeps slow endpoints (overview
 * replays every case) from blocking page loads or stampeding the API.
 *
 * On Cloudflare Workers the cache lives per isolate: each isolate keeps its own copy and loses it
 * when evicted. That is fine for a read-through cache; it is bounded by entry count and total bytes
 * so it stays well inside the isolate's 128 MB.
 */
export interface Entry {
  status: number;
  contentType: string;
  body: string;
  at: number;
}

const MAX_ENTRIES = 500;
/** Total cached body size (UTF-16 chars, roughly bytes for JSON). Oldest entries go first. */
const MAX_CHARS = 24 * 1024 * 1024;
/** A single answer bigger than this is served but not kept. */
const MAX_ENTRY_CHARS = 4 * 1024 * 1024;
/** How long past freshness a stale answer may still be served while it refreshes. */
const STALE_MS = 10 * 60_000;

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry>>();
let chars = 0;

function forget(k: string) {
  const old = entries.get(k);
  if (!old) return;
  chars -= old.body.length;
  entries.delete(k);
}

function remember(k: string, e: Entry) {
  forget(k);
  if (e.body.length > MAX_ENTRY_CHARS) return;
  entries.set(k, e);
  chars += e.body.length;
  while (entries.size > MAX_ENTRIES || chars > MAX_CHARS) forget(entries.keys().next().value!);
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
  // Other requests may join this call; on Workers it must outlive the request that started it.
  keepAlive(p);
  return p;
}

/** How a read was answered: from a fresh entry, a stale one (refreshing behind it), a shared in-flight call, or upstream. */
export type CacheState = "hit" | "stale" | "join" | "miss" | "bypass";

/** Reads `k` through the cache and says how it was answered. `freshMs` 0 bypasses it entirely. */
export async function cachedWithState(k: string, freshMs: number, fetcher: () => Promise<Entry>): Promise<[Entry, CacheState]> {
  if (freshMs <= 0) return [await fetcher(), "bypass"];
  const hit = entries.get(k);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < freshMs) return [hit, "hit"];
  if (hit && age < freshMs + STALE_MS) {
    load(k, fetcher).catch(() => {}); // refresh in the background (kept alive by load); serve the stale answer
    return [hit, "stale"];
  }
  const joined = inflight.has(k);
  return [await load(k, fetcher), joined ? "join" : "miss"];
}

/** Reads `k` through the cache. `freshMs` 0 bypasses it entirely. */
export async function cached(k: string, freshMs: number, fetcher: () => Promise<Entry>): Promise<Entry> {
  return (await cachedWithState(k, freshMs, fetcher))[0];
}

/** Drops every cached read, e.g. after a write that changes them (approve, revoke). */
export function invalidateAll() {
  entries.clear();
  chars = 0;
}

/** For tests. */
export const _cacheSize = () => entries.size;
export const _cacheChars = () => chars;
