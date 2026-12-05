"use client";

import { useEffect, useState } from "react";
import { priorFetch, useSample } from "@/lib/api/client";
import type { Resource } from "@/lib/types";

/**
 * Reads one resource. With sample mode on it returns the bundled sample synchronously;
 * otherwise it fetches `path` and falls back to the sample if the request fails.
 */
export function useResource<T>(path: string, sample: T): Resource<T> {
  const [state, setState] = useState<Resource<T>>({
    data: sample,
    isSample: true,
    loading: !useSample,
    error: null,
  });

  useEffect(() => {
    if (useSample) return;
    let alive = true;
    priorFetch<T>(path)
      .then((data) => alive && setState({ data, isSample: false, loading: false, error: null }))
      .catch((e: unknown) =>
        alive && setState({ data: sample, isSample: true, loading: false, error: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      alive = false;
    };
  }, [path, sample]);

  return state;
}
