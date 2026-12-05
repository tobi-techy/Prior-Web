import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreateAgent } from "@/components/auth/create-agent";
import { isMultiAuth } from "@/lib/auth/mode";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your agent · prior" };

/**
 * First-run setup. Signed-in users without an agent get the three-step wizard; an account that already
 * has one goes straight to the console. Single-tenant mode renders the wizard, as it always has.
 */
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  if (isMultiAuth()) {
    const session = await getSession();
    if (!session?.user) redirect("/sign-in");
    const { readTenant } = await import("@/lib/api/server/tenant");
    const tenant = await readTenant(session.user.id);
    if (tenant?.accountId && tenant.activeAgentId) redirect("/console");
  }
  return <CreateAgent />;
}
