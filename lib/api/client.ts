/**
 * Typed fetcher for the Prior API.
 * Base URL comes from NEXT_PUBLIC_PRIOR_API_URL. While `useSample` is on (the default, or whenever
 * no base URL is set) every screen reads bundled sample data instead, and shows a "Sample data" chip.
 */

export const API_BASE = (process.env.NEXT_PUBLIC_PRIOR_API_URL ?? "").replace(/\/$/, "");
export const useSample = !API_BASE || process.env.NEXT_PUBLIC_PRIOR_USE_SAMPLE !== "false";

export class PriorApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "PriorApiError";
  }
}

export async function priorFetch<T>(path: string, init?: RequestInit & { key?: string }): Promise<T> {
  if (!API_BASE) throw new PriorApiError(0, "NEXT_PUBLIC_PRIOR_API_URL is not set");
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (init?.key) headers.set("Authorization", `Bearer ${init.key}`);
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) throw new PriorApiError(res.status, `${res.status} ${res.statusText} on ${path}`);
  return (await res.json()) as T;
}

/** Endpoint map. Every data hook names its path here so wiring to the live API is one place. */
export const endpoints = {
  overview: (range: string) => `/v1/stats?range=${range}`,
  cases: "/v1/cases",
  case: (id: string) => `/v1/cases/${id}`,
  rules: "/v1/memory",
  subjects: "/v1/subjects",
  checkBacks: "/v1/check-backs",
  keys: "/v1/keys",
  venues: "/v1/adapters",
  evals: "/v1/evals",
} as const;
