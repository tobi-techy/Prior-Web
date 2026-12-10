"use client";

import { useEffect, useState } from "react";
import { isLive } from "@/lib/api/config";
import type { RuleNet } from "@/lib/rule-net";

interface Payload {
  available: boolean;
  rules?: Record<string, RuleNet>;
}

/** One fetch per console session: every rule panel reads from the same bounded aggregate. */
let shared: Payload | null = null;

export function useRuleNet(handle: string | null): RuleNet | null {
  const [data, setData] = useState<Payload | null>(shared);

  useEffect(() => {
    if (!isLive || !handle || shared) return;
    let alive = true;
    fetch("/api/rules/net")
      .then((r) => (r.ok ? (r.json() as Promise<Payload>) : { available: false }))
      .then((p) => {
        shared = p;
        if (alive) setData(p);
      })
      .catch(() => {
        if (alive) setData({ available: false });
      });
    return () => {
      alive = false;
    };
  }, [handle]);

  if (!handle || !data?.available) return null;
  return data.rules?.[handle] ?? null;
}
