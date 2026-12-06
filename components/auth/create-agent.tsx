"use client";

import { useMemo } from "react";
import { finishOnboarding } from "@/app/actions/console";
import { AgentSetup, type AgentSetupState } from "@/components/onboarding/agent-setup";
import { liveSetupDeps } from "@/lib/onboarding/client-deps";
import type { SetupDeps } from "@/lib/onboarding/setup";
import { Mark } from "./mark";

/** The first-run page: a quiet top bar with who is signed in, and the shared three-step setup. */
export function SetupPage({ account, deps, initial }: { account: string | null; deps: SetupDeps; initial?: Partial<AgentSetupState> }) {
  return (
    <div className="au-root au-page">
      <header className="au-top">
        <Mark />
        {account ? <span className="au-top__who">{account}</span> : null}
      </header>
      <main className="au-wrap">
        <AgentSetup deps={deps} context="first" finish={{ href: "/console/overview" }} initial={initial} />
      </main>
    </div>
  );
}

/** First sign-in: makes the Prior account and its first agent, then the key, then waits for a Case. */
export function CreateAgent({ account }: { account: string | null }) {
  const deps = useMemo(
    () =>
      liveSetupDeps(async (name) => {
        const res = await finishOnboarding(name);
        return res.ok ? { ok: true } : { ok: false, error: res.error };
      }),
    [],
  );
  return <SetupPage account={account} deps={deps} />;
}
