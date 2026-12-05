/**
 * Data mode for the console. `live` reads the Prior API through the server proxy at /api/prior;
 * `sample` reads bundled sample data and shows the Sample data chip.
 * NEXT_PUBLIC_PRIOR_DATA is fixed at build time; next.config.ts defaults it to `live` when PRIOR_API_URL is set.
 */
export type DataMode = "live" | "sample";

export const DATA_MODE: DataMode = process.env.NEXT_PUBLIC_PRIOR_DATA === "sample" ? "sample" : process.env.NEXT_PUBLIC_PRIOR_DATA === "live" ? "live" : "sample";
export const isLive = DATA_MODE === "live";

/** Base path of the server proxy. The browser only ever talks to this, never to the Prior API. */
export const PROXY_BASE = "/api/prior";

/** Largest page the API returns (prior/api/routes/common.py caps limit at 200). */
export const PAGE_LIMIT = 200;
/** Client-side cap while the API has no sort order or server-side search: at most this many rows per list. */
export const LIST_CAP = 2000;
