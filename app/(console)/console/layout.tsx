import type { Metadata } from "next";
import { myAgents } from "@/app/actions/console";
import { ConsoleShell } from "@/components/console/console-shell";
import type { SidebarAgent, SidebarUser } from "@/components/console/sidebar";
import { guestSandboxState } from "@/lib/api/server/session-keys";
import { readGuest } from "@/lib/auth/guest";
import { isMultiAuth } from "@/lib/auth/mode";
import { requireConsoleAccess } from "@/lib/auth/session";
import { ConfigError } from "@/components/console/config-error";
import { isLive } from "@/lib/api/config";
import { authProblems, reportProblemsOnce, settingsProblems } from "@/lib/api/server/env";
import { consoleWrites } from "@/lib/api/proxy/policy";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Prior console" },
  robots: { index: false, follow: false },
};

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

/**
 * The switcher and account menu read the tenant on every request; a failed agent list degrades to
 * none. A guest has no tenant to read: their sandbox agent is named by the API, not by the sidebar.
 * While that sandbox is still being cloned, the banner is told so it can poll and refresh.
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Checked per request: on Workers the settings only exist inside a request.
  const problems = isLive ? settingsProblems() : authProblems();
  reportProblemsOnce(problems);
  if (problems.length) return <ConfigError problems={problems} />;
  const session = await requireConsoleAccess();
  const guestSession = session === null && isMultiAuth() ? await readGuest() : null;
  const guest = guestSession !== null;
  const guestWarming = guestSession !== null && guestSandboxState(guestSession.id).state === "warming";
  let user: SidebarUser | null = null;
  let agents: SidebarAgent[] = [];
  let activeAgentId: string | null = null;

  if (session) {
    user = { name: session.user.name ?? null, email: session.user.email ?? null };
    const listed = await myAgents();
    if (listed.ok) {
      agents = listed.data.agents.map((a) => ({ id: a.id, name: a.name }));
      activeAgentId = listed.data.activeAgentId;
    }
  }

  const writes = consoleWrites({ multi: isMultiAuth(), signedIn: session !== null });

  return (
    <ConsoleShell user={user} agents={agents} activeAgentId={activeAgentId} guest={guest} guestWarming={guestWarming} writes={writes}>
      {children}
    </ConsoleShell>
  );
}
