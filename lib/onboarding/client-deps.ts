/**
 * The real calls behind the setup flow. The key and the case read go through the console's own proxy
 * (/api/prior), which acts as the signed-in user's active agent; creating the agent is a server action
 * the caller picks (first agent on the account, or one more).
 */
import { priorClient } from "@/lib/api/client";
import { parseCaseSummaryPage } from "@/lib/api/map/cases";
import { mapCreatedKey } from "@/lib/api/map/keys";
import { firstCaseFrom, orderScopes, type SetupDeps } from "./setup";

export function liveSetupDeps(createAgent: SetupDeps["createAgent"]): SetupDeps {
  return {
    createAgent,
    async createKey({ name, env, scopes }) {
      const made = mapCreatedKey(await priorClient("/v1/keys", { method: "POST", body: { name, env, scopes: orderScopes(scopes), synthetic: false } }));
      return { id: made.row.id, token: made.token, env, scopes: orderScopes(scopes) };
    },
    async revokeKey(id) {
      await priorClient(`/v1/keys/${encodeURIComponent(id)}/revoke`, { method: "POST", body: {} });
    },
    async latestCase() {
      return firstCaseFrom(parseCaseSummaryPage(await priorClient("/v1/cases?fields=summary&sort=decided_at_desc&limit=1")));
    },
  };
}
