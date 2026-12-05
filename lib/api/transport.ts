/** Reads one Prior API path ("/v1/cases?limit=50") and returns parsed JSON. Implemented by the browser client and the server upstream. */
export type Transport = (path: string, init?: { method?: "GET" | "POST"; body?: unknown; signal?: AbortSignal }) => Promise<unknown>;
