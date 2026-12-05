import "server-only";
import { readGuest } from "@/lib/auth/guest";
import { isMultiAuth } from "@/lib/auth/mode";
import { getSession } from "@/lib/auth/session";
import { PriorApiError } from "../errors";
import { guestSandboxState, getSessionKey } from "./session-keys";

/**
 * Who a Prior call is made for.
 *
 * single: local dev and e2e. One server key serves every request (AUTH_MODE=single).
 * multi:  production. The cookie session names the user, user_tenant names their account and active
 *         agent, and the call goes out with that agent's short-lived session key.
 * guest:  a demo visitor with a signed guest cookie and no account. The call goes out with the key of
 *         that guest's own sandbox agent, so their writes stay off the demo agent and off everyone
 *         else's sandbox.
 * guest_demo: the same visitor while their sandbox is still being built. The call goes out with the
 *         console's own key and reads the shared demo agent; the proxy refuses every write.
 */
export type Access =
  | { mode: "single"; token: string; scope: "" }
  | { mode: "multi"; token: string; scope: string; userId: string; accountId: string; agentId: string }
  | { mode: "guest"; token: string; scope: string; guestId: string; agentId: string }
  | { mode: "guest_demo"; token: string; scope: ""; guestId: string };

const configured = (value: string | undefined) => (value ?? "").trim().length > 0;

export async function resolveAccess(): Promise<Access> {
  if (!isMultiAuth()) {
    const url = process.env.PRIOR_API_URL || process.env.NEXT_PUBLIC_PRIOR_API_URL;
    if (!configured(url) || !configured(process.env.PRIOR_API_KEY)) {
      throw new PriorApiError(503, "not_configured", "PRIOR_API_URL (or NEXT_PUBLIC_PRIOR_API_URL) and PRIOR_API_KEY are not set");
    }
    return { mode: "single", token: process.env.PRIOR_API_KEY!, scope: "" };
  }

  const session = await getSession();
  if (!session?.user) {
    const guest = await readGuest();
    if (!guest) throw new PriorApiError(401, "unauthorized", "Sign in to use the console");
    const sandbox = guestSandboxState(guest.id);
    if (sandbox.state === "warming") {
      if (!configured(process.env.PRIOR_API_KEY)) {
        throw new PriorApiError(503, "not_configured", "PRIOR_API_KEY is not set");
      }
      return { mode: "guest_demo", token: process.env.PRIOR_API_KEY!, scope: "", guestId: guest.id };
    }
    return { mode: "guest", token: sandbox.sandbox.token, scope: sandbox.sandbox.agentId, guestId: guest.id, agentId: sandbox.sandbox.agentId };
  }
  const { readTenant } = await import("./tenant");
  const tenant = await readTenant(session.user.id);
  if (!tenant?.accountId || !tenant.activeAgentId) {
    throw new PriorApiError(409, "setup_incomplete", "Finish setting up your agent first");
  }
  const key = await getSessionKey({ userId: session.user.id, accountId: tenant.accountId, agentId: tenant.activeAgentId });
  return {
    mode: "multi",
    token: key.token,
    scope: tenant.activeAgentId,
    userId: session.user.id,
    accountId: tenant.accountId,
    agentId: tenant.activeAgentId,
  };
}
