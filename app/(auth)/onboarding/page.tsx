import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreateAgent } from "@/components/auth/create-agent";
import { isMultiAuth } from "@/lib/auth/mode";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your agent" };

/**
 * First-run setup. Signed-in users without an agent get the three-step wizard; an account that already
 * has one goes straight to the console. Single-tenant mode has exactly one agent, the one PRIOR_API_KEY
 * belongs to, and no account to create another in, so it goes straight to that agent's console too
 * (the wizard's first step needs a signed-in account and would only fail there).
 */
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  if (!isMultiAuth()) redirect("/console");
  const session = await getSession();
  if (!session?.user) redirect("/sign-in");
  const { readTenant } = await import("@/lib/api/server/tenant");
  const tenant = await readTenant(session.user.id);
  if (tenant?.accountId && tenant.activeAgentId) redirect("/console");
  return <CreateAgent account={session.user.email || session.user.name || null} />;
}
