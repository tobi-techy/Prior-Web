"use client";

import useSWR, { type SWRConfiguration } from "swr";
import { priorClient } from "@/lib/api/client";
import { PriorApiError } from "@/lib/api/errors";
import { fetchKey, type Fetched } from "@/lib/api/resources";

/** Shared SWR defaults: dedupe, keep showing the last answer while revalidating, no refetch on focus. */
export const SWR_DEFAULTS: SWRConfiguration = {
  revalidateOnFocus: false,
  dedupingInterval: 10_000,
  keepPreviousData: true,
  errorRetryCount: 2,
  shouldRetryOnError: (e: unknown) => !(e instanceof PriorApiError && e.status < 500),
};

/** The SWR fetcher for any resource key: one key in, one proxied API answer out. */
export const fetcher = (k: string) => fetchKey(k, priorClient);

/** One live resource by key. Pass null to skip (sample mode, or a panel that is closed). */
export function useLive<T>(k: string | null, opts?: SWRConfiguration) {
  return useSWR<Fetched<T>, unknown>(k, fetcher as (k: string) => Promise<Fetched<T>>, { ...SWR_DEFAULTS, ...opts });
}

/** Plain sentence for any failure: API envelope, network, or a response that failed its schema. */
export function errorText(e: unknown): string | null {
  if (!e) return null;
  if (e instanceof PriorApiError) return e.plain;
  if (e instanceof Error && e.name === "ZodError") return "The Prior API answered in a shape this console does not understand. Update the console or the API.";
  return e instanceof Error ? e.message : String(e);
}
