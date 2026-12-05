import type { Metadata } from "next";
import { myAgents } from "@/app/actions/console";
import { ConsoleShell } from "@/components/console/console-shell";
import type { SidebarAgent, SidebarUser } from "@/components/console/sidebar";
import { requireConsoleAccess } from "@/lib/auth/session";
import { ConfigError } from "@/components/console/config-error";
import { isLive } from "@/lib/api/config";
import { envProblems } from "@/lib/api/server/env";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Prior console" },
  robots: { index: false, follow: false },
};

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

/** The switcher and account menu read the tenant on every request; a failed agent list degrades to none. */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Checked per request: on Workers the settings only exist inside a request.
  const problems = isLive ? envProblems() : [];
  if (problems.length) return <ConfigError problems={problems} />;
  const session = await requireConsoleAccess();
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

  return (
    <ConsoleShell user={user} agents={agents} activeAgentId={activeAgentId}>
      {children}
    </ConsoleShell>
  );
}
