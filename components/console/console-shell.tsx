"use client";

import type { ReactNode } from "react";
import { ConsoleProvider, useConsole } from "@/lib/state/console-context";
import { GuestProvider, useGuest } from "@/lib/state/guest-context";
import { ViewModeProvider } from "@/lib/view-mode";
import { ApiDrawer } from "./api-drawer";
import { AskPrior } from "./ask-prior";
import { CommandPalette } from "./command-palette";
import { PanelHost } from "./panel-host";
import { GuestBar } from "./guest-bar";
import { Sidebar, type SidebarAgent, type SidebarUser } from "./sidebar";
import { AsOfBar, TopBar } from "./top-bar";

interface ShellProps {
  writes?: boolean;
  user: SidebarUser | null;
  agents: SidebarAgent[];
  activeAgentId: string | null;
  guestWarming: boolean;
}

function Frame({ children, user, agents, activeAgentId, guestWarming }: { children: ReactNode } & ShellProps) {
  const { askOpen, apiOpen } = useConsole();
  const guest = useGuest();
  return (
    <div
      className={`fixed inset-0 grid h-screen overflow-hidden bg-bg text-tx max-[640px]:grid-cols-[200px_minmax(0,1fr)] ${askOpen ? "grid-cols-[220px_minmax(0,1fr)_400px] max-[900px]:grid-cols-[220px_minmax(0,1fr)]" : "grid-cols-[220px_minmax(0,1fr)]"}`}
    >
      <Sidebar user={user} agents={agents} activeAgentId={activeAgentId} />
      <div className="relative flex min-h-0 min-w-0 flex-col">
        {guest ? <GuestBar warming={guestWarming} /> : null}
        <TopBar />
        <AsOfBar />
        <div id="view" className={`min-h-0 flex-1 overflow-auto px-8 pt-6 pb-8 max-[640px]:px-3 max-[640px]:py-4 ${apiOpen ? "pb-[240px]" : ""}`}>
          {children}
        </div>
        <ApiDrawer />
      </div>
      <AskPrior />
      <PanelHost />
      <CommandPalette />
    </div>
  );
}

export function ConsoleShell({
  children,
  user = null,
  agents = [],
  activeAgentId = null,
  guest = false,
  guestWarming = false,
  writes = true,
}: { children: ReactNode; guest?: boolean } & Partial<ShellProps>) {
  return (
    <GuestProvider guest={guest}>
      <ConsoleProvider writes={writes}>
        <ViewModeProvider>
          <Frame user={user} agents={agents} activeAgentId={activeAgentId} guestWarming={guestWarming}>
            {children}
          </Frame>
        </ViewModeProvider>
      </ConsoleProvider>
    </GuestProvider>
  );
}
