import type { Metadata } from "next";
import { myAgents } from "@/app/actions/console";
import { ConsoleShell } from "@/components/console/console-shell";
import type { SidebarAgent, SidebarUser } from "@/components/console/sidebar";
import { readGuest } from "@/lib/auth/guest";
import { isMultiAuth } from "@/lib/auth/mode";
import { requireConsoleAccess } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Prior console" };

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

/**
 * The switcher and account menu read the tenant on every request; a failed agent list degrades to
 * none. A guest has no tenant to read: their sandbox agent is named by the API, not by the sidebar.
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const session = await requireConsoleAccess();
  const guest = session === null && isMultiAuth() ? (await readGuest()) !== null : false;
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
    <ConsoleShell user={user} agents={agents} activeAgentId={activeAgentId} guest={guest}>
      {children}
    </ConsoleShell>
  );
}
