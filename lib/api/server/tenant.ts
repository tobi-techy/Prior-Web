import "server-only";
import { eq } from "drizzle-orm";
import { database } from "@/db/index";
import { userTenant } from "@/db/schema";

/** The Prior account and agent a signed-in console user works as. */
export interface Tenant {
  userId: string;
  accountId: string;
  activeAgentId: string | null;
}

/** The user's row in user_tenant, or null before their first onboarding step finished. */
export async function readTenant(userId: string): Promise<Tenant | null> {
  const [row] = await database().select().from(userTenant).where(eq(userTenant.userId, userId)).limit(1);
  if (!row) return null;
  return { userId: row.userId, accountId: row.priorAccountId, activeAgentId: row.activeAgentId ?? null };
}

/** Upserts the user's tenant row (a console user has exactly one Prior account). */
export async function writeTenant(tenant: Tenant): Promise<void> {
  await database()
    .insert(userTenant)
    .values({ userId: tenant.userId, priorAccountId: tenant.accountId, activeAgentId: tenant.activeAgentId })
    .onConflictDoUpdate({
      target: userTenant.userId,
      set: { priorAccountId: tenant.accountId, activeAgentId: tenant.activeAgentId },
    });
}

/** Points the user at another agent inside their own account. */
export async function setActiveAgent(userId: string, accountId: string, agentId: string): Promise<void> {
  await database()
    .update(userTenant)
    .set({ priorAccountId: accountId, activeAgentId: agentId })
    .where(eq(userTenant.userId, userId));
}
