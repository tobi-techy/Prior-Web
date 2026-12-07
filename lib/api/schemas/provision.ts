import { z } from "zod";

/** POST /v1/provision/session-keys, 201. The token is the only place it ever appears. */
export const ProvisionSessionKeySchema = z.object({
  token: z.string().startsWith("pr_"),
  key_id: z.string(),
  expires_at: z.string(),
});

/** POST /v1/provision/guest-sandbox, 201. A fresh agent cloned from the demo one, plus its key. */
export const ProvisionGuestSandboxSchema = ProvisionSessionKeySchema.extend({ agent_id: z.string().min(1) });

/**
 * POST /v1/provision/guest-sandbox, 202: the claim is accepted and a sandbox is being built behind
 * it. `agent_id` is the handle to poll; there is no separate poll URL.
 */
export const ProvisionGuestSandboxPendingSchema = z.object({
  agent_id: z.string().min(1),
  status: z.string(),
  poll_after_ms: z.number().positive().optional(),
});

/** POST /v1/provision/accounts, 200 (idempotent upsert on external_id). */
export const ProvisionAccountSchema = z.object({
  id: z.string(),
  external_id: z.string(),
  email: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  created_at: z.string(),
});

/** GET /v1/provision/accounts/{id}/agents, 200. */
export const ProvisionAgentSchema = z.object({
  id: z.string(),
  name: z.string(),
  created_at: z.string(),
  cases: z.number().optional().default(0),
});
export const ProvisionAgentPageSchema = z.object({ items: z.array(ProvisionAgentSchema) });

/** POST /v1/provision/accounts/{id}/agents/{agent_id}/replay, 200. The demo replay copied onto the agent. */
export const ProvisionReplaySchema = z.object({
  id: z.string(),
  base_agent_id: z.string(),
  cases: z.number(),
  rules: z.number(),
  evals: z.number(),
});

export type ProvisionSessionKey = z.infer<typeof ProvisionSessionKeySchema>;
export type ProvisionGuestSandbox = z.infer<typeof ProvisionGuestSandboxSchema>;
export type ProvisionGuestSandboxPending = z.infer<typeof ProvisionGuestSandboxPendingSchema>;
export type ProvisionAccount = z.infer<typeof ProvisionAccountSchema>;
export type ProvisionAgent = z.infer<typeof ProvisionAgentSchema>;
export type ProvisionReplay = z.infer<typeof ProvisionReplaySchema>;
