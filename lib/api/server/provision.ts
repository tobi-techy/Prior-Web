import "server-only";
import { errorFrom, PriorApiError } from "../errors";
import { ProvisionAccountSchema, ProvisionAgentPageSchema, ProvisionAgentSchema, ProvisionReplaySchema, type ProvisionAccount, type ProvisionAgent, type ProvisionReplay } from "../schemas/provision";
import { provisionConfig } from "./upstream";

/**
 * The console's own authority over tenancy: create accounts, list and create their agents.
 * These run on the service key (scope "provision"), which cannot read or write trading data.
 */
const TIMEOUT_MS = 15_000;
/** Replaying the demo dataset writes thousands of rows, which outlasts an ordinary call. */
const REPLAY_TIMEOUT_MS = 60_000;

async function provisionFetch(path: string, init: { method: "GET" | "POST"; body?: unknown }, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const config = provisionConfig();
  if (!config) throw new PriorApiError(503, "not_configured", "PRIOR_API_URL and PRIOR_SERVICE_KEY are not set");
  let res: Response;
  try {
    res = await fetch(`${config.url}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new PriorApiError(502, "upstream_unreachable", "Prior API is unreachable");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw errorFrom(res.status, body);
  return body;
}

/** POST /v1/provision/accounts. Idempotent on external_id, so a retried onboarding reuses the account. */
export async function provisionAccount(input: { externalId: string; email: string | null; name: string | null }): Promise<ProvisionAccount> {
  const email = input.email?.trim();
  const name = input.name?.trim();
  const body = await provisionFetch("/v1/provision/accounts", {
    method: "POST",
    body: { external_id: input.externalId, ...(email ? { email } : {}), ...(name ? { name } : {}) },
  });
  return ProvisionAccountSchema.parse(body);
}

/** GET /v1/provision/accounts/{id}/agents. */
/**
 * POST /v1/provision/accounts/{id}/agents/{agent_id}/replay. Copies the demo replay onto one of the
 * account's own agents, so a console with no recorded cases has cases, rules and a report to read.
 */
export async function loadReplay(accountId: string, agentId: string): Promise<ProvisionReplay> {
  const body = await provisionFetch(
    `/v1/provision/accounts/${encodeURIComponent(accountId)}/agents/${encodeURIComponent(agentId)}/replay`,
    { method: "POST", body: {} },
    REPLAY_TIMEOUT_MS,
  );
  return ProvisionReplaySchema.parse(body);
}

export async function listAgents(accountId: string): Promise<ProvisionAgent[]> {
  const body = await provisionFetch(`/v1/provision/accounts/${encodeURIComponent(accountId)}/agents`, { method: "GET" });
  return ProvisionAgentPageSchema.parse(body).items;
}

/** POST /v1/provision/accounts/{id}/agents. Five per account; past that the API answers 409. */
export async function createAgent(accountId: string, name: string): Promise<ProvisionAgent> {
  try {
    const body = await provisionFetch(`/v1/provision/accounts/${encodeURIComponent(accountId)}/agents`, { method: "POST", body: { name } });
    return ProvisionAgentSchema.parse(body);
  } catch (e) {
    if (e instanceof PriorApiError && e.status === 409) throw new PriorApiError(409, "agent_limit", "An account can have five agents.");
    throw e;
  }
}
