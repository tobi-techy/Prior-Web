"use client";

import { AuthForm, type requestLink } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { SetupPage } from "@/components/auth/create-agent";
import { ConsoleShell } from "@/components/console/console-shell";
import { NewAgentDialog } from "@/components/console/new-agent-dialog";
import { Overview } from "@/components/console/overview";
import type { AgentSetupState } from "@/components/onboarding/agent-setup";
import type { CreatedKey, SetupDeps } from "@/lib/onboarding/setup";

export type Shot = "sign-in" | "sign-in-sent" | "sign-up" | "step-1" | "step-2" | "step-3" | "first-case" | "modal-1" | "modal-2" | "modal-3";

const KEY: CreatedKey = { id: "key_01HZX4", token: "pr_test_7Kq2mVx9LrT4nW8bZc1HsJ5dFy3PqA", env: "test", scopes: ["record", "recall", "read"] };

const deps: SetupDeps = {
  createAgent: async () => ({ ok: true }),
  createKey: async ({ env, scopes }) => ({ ...KEY, env, scopes }),
  revokeKey: async () => undefined,
  latestCase: async () => null,
};

const send: typeof requestLink = async () => ({ ok: true });

const STATES: Partial<Record<Shot, Partial<AgentSetupState>>> = {
  "step-2": { step: 2, agentName: "Momentum scout", key: KEY },
  "step-3": { step: 3, agentName: "Momentum scout", key: KEY },
  "first-case": { step: 3, agentName: "Momentum scout", key: KEY, check: { status: "arrived", firstCase: { id: "case_8f3a21", symbol: "MOODENG", action: "buy" } } },
  "modal-2": { step: 2, agentName: "Breakout desk", key: KEY },
  "modal-3": { step: 3, agentName: "Breakout desk", key: KEY },
};

export function Preview({ shot }: { shot: Shot }) {
  if (shot === "sign-in" || shot === "sign-up" || shot === "sign-in-sent")
    return (
      <AuthShell>
        <AuthForm
          intent={shot === "sign-up" ? "sign-up" : "sign-in"}
          next="/console/overview"
          github
          guest
          send={send}
          initial={shot === "sign-in-sent" ? { phase: "sent", email: "tobi@northline.xyz", sentAt: Date.now() - 8_000 } : undefined}
        />
      </AuthShell>
    );
  if (shot.startsWith("modal"))
    return (
      <ConsoleShell
        user={{ name: "Tobiloba Omotade", email: "tobi@northline.xyz" }}
        agents={[{ id: "ag_1", name: "Momentum scout" }]}
        activeAgentId="ag_1"
        guestWarming={false}
      >
        <Overview />
        <NewAgentDialog deps={deps} context="another" initial={STATES[shot]} onClose={() => {}} onFinish={() => {}} />
      </ConsoleShell>
    );
  return <SetupPage account="tobi@northline.xyz" deps={deps} initial={STATES[shot]} />;
}
