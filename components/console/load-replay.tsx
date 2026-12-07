"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { loadDemoReplay } from "@/app/actions/console";

/**
 * Copies the demo replay onto the console's active agent, so a brand-new account has cases,
 * check-backs, rules and one report to read before its own agent records anything. The API refuses
 * an agent that already holds cases, so this never overwrites real work.
 */
export function LoadReplay({ label = "Fill this agent from the demo replay", hint }: { label?: string; hint?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cases, setCases] = useState<number | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await loadDemoReplay();
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setCases(res.data.cases);
    await mutate(() => true);
    router.refresh();
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" className="btn" onClick={() => void run()} disabled={busy}>
        {busy ? "Copying the replay" : label}
      </button>
      {cases != null ? <p className="text-sub">{cases.toLocaleString("en-US")} cases copied. This page now reads them.</p> : null}
      {error ? (
        <p className="text-sub" role="alert">
          {error}
        </p>
      ) : null}
      {hint && cases == null && !error ? <p className="text-xs text-sub">{hint}</p> : null}
    </div>
  );
}
