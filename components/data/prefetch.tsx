import "server-only";
import { Suspense, type ReactNode } from "react";
import { ScreenSkeleton } from "./screen-state";
import { SWRConfig } from "swr";
import { isLive } from "@/lib/api/config";
import { fetchKey } from "@/lib/api/resources";
import { serverTransport } from "@/lib/api/server/upstream";

/**
 * Server prefetch for a screen: fetches its resources in parallel on the server and hands them to SWR
 * as fallback, so the first paint already has live data. A failed fetch is left out; the client hook
 * then retries and shows the error state.
 */
export async function Prefetch({ keys, children }: { keys: string[]; children: ReactNode }) {
  if (!isLive) return <>{children}</>;
  const settled = await Promise.allSettled(keys.map((k) => fetchKey(k, serverTransport)));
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
