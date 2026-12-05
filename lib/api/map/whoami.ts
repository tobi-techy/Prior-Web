import { WhoAmISchema, type ApiWhoAmI } from "../schemas";
import type { Account } from "@/lib/types";

/** Parses GET /v1/whoami. */
export const parseWhoAmI = (json: unknown): ApiWhoAmI => WhoAmISchema.parse(json);

/** The console's account card: who the key is, which agent it reads, and which server answered. */
export function mapWhoAmI(w: ApiWhoAmI): Account {
  return {
    keyName: w.key.name,
    keyPrefix: w.key.prefix,
    env: w.key.env,
    scopes: w.key.scopes,
    agentId: w.agent.id,
    agentName: w.agent.name,
    agentCases: w.agent.cases,
    agentFirstCaseAt: w.agent.first_case_at,
    agentLastCaseAt: w.agent.last_case_at,
    ownerName: w.owner?.name ?? null,
    ownerEmail: w.owner?.email ?? null,
    planName: w.plan.name,
    serverVersion: w.server.version,
    asOf: w.server.as_of,
  };
}
