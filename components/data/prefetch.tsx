import "server-only";
import { Suspense, type ReactNode } from "react";
import { ScreenSkeleton } from "./screen-state";
import { SWRConfig } from "swr";
import { isLive } from "@/lib/api/config";
import { fetchKey } from "@/lib/api/resources";
import { serverTransport } from "@/lib/api/server/upstream";
import { warmOnce } from "@/lib/api/server/warm";

/** How long the server waits for data before streaming the screen without it. */
const BUDGET_MS = 1200;

const withinBudget = <T,>(p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("over budget")), BUDGET_MS))]);

/**
 * Server prefetch for a screen: fetches its resources in parallel on the server and hands them to SWR
 * as fallback, so the first paint already has live data. A fetch that fails or is still running after
 * BUDGET_MS is left out; the client hook then asks the proxy, which joins the call already in flight.
 */
export async function Prefetch({ keys, children }: { keys: string[]; children: ReactNode }) {
  if (!isLive) return <>{children}</>;
  warmOnce();
  const settled = await Promise.allSettled(keys.map((k) => withinBudget(fetchKey(k, serverTransport))));
  const fallback: Record<string, unknown> = {};
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") fallback[keys[i]!] = r.value;
  });
  // The server answer is fresh for this request, so the client does not refetch it on mount.
  return <SWRConfig value={{ fallback, revalidateIfStale: false }}>{children}</SWRConfig>;
}

/** A console screen: skeleton streams first, then the screen with its data prefetched on the server. */
export function ServerScreen({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <Prefetch keys={keys}>{children}</Prefetch>
    </Suspense>
  );
}
