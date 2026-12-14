/**
 * Data mode for the console. `live` reads the Prior API through the server proxy at /api/prior;
 * `sample` reads bundled sample data and shows the Sample data chip.
 * NEXT_PUBLIC_PRIOR_DATA is fixed at build time; next.config.ts defaults it to `live` when either host URL is set.
 */
export type DataMode = "live" | "sample";

export const DATA_MODE: DataMode = process.env.NEXT_PUBLIC_PRIOR_DATA === "sample" ? "sample" : process.env.NEXT_PUBLIC_PRIOR_DATA === "live" ? "live" : "sample";
export const isLive = DATA_MODE === "live";

/** Base path of the server proxy. The browser only ever talks to this, never to the Prior API. */
export const PROXY_BASE = "/api/prior";

/**
 * Host printed in the console's cURL snippets: the same Prior API the console reads, set at build time from
 * NEXT_PUBLIC_PRIOR_API_URL (or PRIOR_API_URL). Public by design; the key never leaves the server,
 * so the snippets print `$PRIOR_KEY`. Falls back to a shell variable rather than inventing a host.
 */
export const API_BASE = process.env.NEXT_PUBLIC_PRIOR_API_URL?.replace(/\/+$/, "") || "$PRIOR_API_URL";

/** Largest page the API returns (prior/api/routes/common.py caps limit at 200). */
export const PAGE_LIMIT = 200;
/** Client-side cap while the API has no sort order or server-side search: at most this many rows per list. */
export const LIST_CAP = 2000;
/** How many cases the memory graph asks for: the newest ones, plus the older evidence a live rule still cites. */
export const GRAPH_CASE_LIMIT = 90;
