"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConsoleProvider, useConsole } from "@/lib/state/console-context";
import { GuestProvider, useGuest } from "@/lib/state/guest-context";
import { ViewModeProvider } from "@/lib/view-mode";
import { GO_PREFIX, GO_PREFIX_MS, goTarget, isEditableTarget } from "@/lib/shortcuts";
import { CoinGeckoAttribution } from "@/components/ui/coingecko-attribution";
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

/**
 * `g` then a screen key, matching the hints the sidebar prints. One listener for the whole console,
 * ignored while a field has focus so typing a plan name never navigates away.
 */
function useGoShortcuts() {
  const router = useRouter();
  useEffect(() => {
    let prefixAt = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target as HTMLElement | null)) return;
      // A slide-over or the command palette owns the keyboard while it is open.
      if (document.querySelector('[role="dialog"][aria-modal="true"]:not([aria-hidden="true"])')) return;
      const key = e.key.toLowerCase();
      const now = Date.now();
      if (prefixAt && now - prefixAt < GO_PREFIX_MS && key !== GO_PREFIX) {
        const href = goTarget(key);
        prefixAt = 0;
        if (href) {
          e.preventDefault();
          router.push(href);
        }
        return;
      }
      if (key === GO_PREFIX) prefixAt = now;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

function Frame({ children, user, agents, activeAgentId, guestWarming }: { children: ReactNode } & ShellProps) {
  const { askOpen, apiOpen, navOpen, closeNav } = useConsole();
  const guest = useGuest();
  useGoShortcuts();

  // The drawer is a phone affordance only; Escape closes it like any other overlay.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeNav();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen, closeNav]);

  return (
    <div
      className={`fixed inset-0 grid h-screen overflow-hidden bg-bg text-tx max-[640px]:grid-cols-1 ${askOpen ? "grid-cols-[220px_minmax(0,1fr)_400px] max-[900px]:grid-cols-[220px_minmax(0,1fr)]" : "grid-cols-[220px_minmax(0,1fr)]"}`}
    >
      <Sidebar user={user} agents={agents} activeAgentId={activeAgentId} />
      {navOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-[var(--dim)] min-[641px]:hidden"
          onClick={closeNav}
        />
      ) : null}
      <div className="relative flex min-h-0 min-w-0 flex-col">
        {guest ? <GuestBar warming={guestWarming} /> : null}
        <TopBar />
        <AsOfBar />
        <div id="view" className={`min-h-0 flex-1 overflow-auto px-8 pt-6 pb-8 max-[640px]:px-3 max-[640px]:py-4 ${apiOpen ? "pb-[240px]" : ""}`}>
          {children}
          <footer className="mx-auto mt-10 flex w-full max-w-[1200px] justify-end">
            <CoinGeckoAttribution />
          </footer>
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
