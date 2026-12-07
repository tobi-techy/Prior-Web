"use server";

/**
 * Console mutations that need the service key: onboarding, agent switching, creating an agent, and
 * revoking session keys on sign out. The browser never reaches /v1/provision (the proxy refuses it),
 * so these run here, on the server, and answer a plain result object the client can render.
 */
import { revalidatePath } from "next/cache";
import { PriorApiError } from "@/lib/api/errors";
import { AGENT_LIMIT } from "@/lib/agents";
import { createAgent, listAgents, loadReplay, provisionAccount } from "@/lib/api/server/provision";
import { revokeUserSessionKeys } from "@/lib/api/server/session-keys";
import { readTenant, setActiveAgent, writeTenant } from "@/lib/api/server/tenant";
import type { ProvisionAgent, ProvisionReplay } from "@/lib/api/schemas/provision";
import { getSession } from "@/lib/auth/session";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; type: string; error: string };

export interface AgentList {
  agents: ProvisionAgent[];
  activeAgentId: string | null;
}

const failure = (e: unknown): ActionResult<never> => {
  if (!(e instanceof PriorApiError)) return { ok: false, type: "unexpected", error: "Something went wrong. Try again." };
  switch (e.type) {
    case "agent_limit":
      return { ok: false, type: e.type, error: `One account holds ${AGENT_LIMIT} agents. Use one of those.` };
    case "not_configured":
      return { ok: false, type: e.type, error: "The console has no service key, so it cannot manage accounts. Set PRIOR_SERVICE_KEY." };
    case "unauthorized":
      return { ok: false, type: e.type, error: "Your session expired. Sign in again." };
    case "setup_incomplete":
      return { ok: false, type: e.type, error: "Finish setting up your agent first." };
    default:
      return { ok: false, type: e.type, error: e.plain };
  }
};

const plainName = (raw: string, fallback: string) => raw.trim().slice(0, 40) || fallback;

/** The user's tenant row, or the 401/409 the caller should see instead. */
async function tenantFor(userId: string): Promise<{ accountId: string; activeAgentId: string | null }> {
  const tenant = await readTenant(userId);
  if (!tenant?.accountId) throw new PriorApiError(409, "setup_incomplete", "Finish setting up your agent first");
  return { accountId: tenant.accountId, activeAgentId: tenant.activeAgentId };
}

/** Every agent on the signed-in user's account, with the one the console is acting as. */
export async function myAgents(): Promise<ActionResult<AgentList>> {
  const session = await getSession();
  if (!session?.user) return { ok: false, type: "unauthorized", error: "Sign in to manage agents." };
  try {
    const tenant = await readTenant(session.user.id);
    if (!tenant?.accountId) return { ok: true, data: { agents: [], activeAgentId: null } };
    const agents = await listAgents(tenant.accountId);
    return { ok: true, data: { agents, activeAgentId: tenant.activeAgentId } };
  } catch (e) {
    return failure(e);
  }
}

/**
 * First sign-in: create (or reuse) the user's Prior account, then their first agent, then remember
 * both. Idempotent, so a retried onboarding reuses the account and the agent it already made.
 */
export async function finishOnboarding(rawName: string): Promise<ActionResult<{ accountId: string; agentId: string }>> {
  const session = await getSession();
  if (!session?.user) return { ok: false, type: "unauthorized", error: "Sign in to set up an agent." };
  try {
    const account = await provisionAccount({ externalId: session.user.id, email: session.user.email ?? null, name: session.user.name ?? null });
    const existing = await listAgents(account.id);
    const agent = existing[0] ?? (await createAgent(account.id, plainName(rawName, "My agent")));
    await writeTenant({ userId: session.user.id, accountId: account.id, activeAgentId: agent.id });
    return { ok: true, data: { accountId: account.id, agentId: agent.id } };
  } catch (e) {
    return failure(e);
  }
}

/** Switches the console's active agent. The id must be on this user's own account. */
export async function switchAgent(agentId: string): Promise<ActionResult<AgentList>> {
  const session = await getSession();
  if (!session?.user) return { ok: false, type: "unauthorized", error: "Sign in to switch agents." };
  try {
    const tenant = await tenantFor(session.user.id);
    const agents = await listAgents(tenant.accountId);
    if (!agents.some((a) => a.id === agentId)) return { ok: false, type: "not_found", error: "That agent is not on your account." };
    await setActiveAgent(session.user.id, tenant.accountId, agentId);
    revalidatePath("/console", "layout");
    return { ok: true, data: { agents, activeAgentId: agentId } };
  } catch (e) {
    return failure(e);
  }
}

/** Adds an agent and switches to it, so the console acts as the agent it just named. */
export async function createNewAgent(rawName: string): Promise<ActionResult<AgentList>> {
  const session = await getSession();
  if (!session?.user) return { ok: false, type: "unauthorized", error: "Sign in to create an agent." };
  try {
    const tenant = await tenantFor(session.user.id);
    const agents = await listAgents(tenant.accountId);
    if (agents.length >= AGENT_LIMIT) return { ok: false, type: "agent_limit", error: `One account holds ${AGENT_LIMIT} agents. Use one of those.` };
    const created = await createAgent(tenant.accountId, plainName(rawName, "My agent"));
    await setActiveAgent(session.user.id, tenant.accountId, created.id);
    revalidatePath("/console", "layout");
    return { ok: true, data: { agents: [...agents, created], activeAgentId: created.id } };
  } catch (e) {
    return failure(e);
  }
}

/**
 * Fills the console's active agent from the demo replay, so a brand-new account has cases, check-backs,
 * rules and a report to read before its own agent records anything. Refused once the agent holds cases.
 */
export async function loadDemoReplay(): Promise<ActionResult<ProvisionReplay>> {
  const session = await getSession();
  if (!session?.user) return { ok: false, type: "unauthorized", error: "Sign in to fill this agent." };
  try {
    const tenant = await tenantFor(session.user.id);
    if (!tenant.activeAgentId) throw new PriorApiError(409, "setup_incomplete", "Finish setting up your agent first");
    const replay = await loadReplay(tenant.accountId, tenant.activeAgentId);
    revalidatePath("/console", "layout");
    return { ok: true, data: replay };
  } catch (e) {
    if (e instanceof PriorApiError && e.status === 409) return { ok: false, type: "conflict", error: "This agent already holds cases of its own, so the demo replay was not copied." };
    return failure(e);
  }
}

/** Sign out, step one: the console's session keys for this user stop working before the cookie goes. */
export async function revokeCachedSessionKeys(): Promise<ActionResult<null>> {
  const session = await getSession();
  if (!session?.user) return { ok: true, data: null };
  await revokeUserSessionKeys(session.user.id);
  return { ok: true, data: null };
}
