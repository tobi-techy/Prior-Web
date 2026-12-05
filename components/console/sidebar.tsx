"use client";

/* eslint-disable @next/next/no-img-element -- small local venue logos */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { isLive } from "@/lib/api/config";
import { Kbd } from "@/components/ui/kbd";
import { AGENTS } from "@/lib/data/agents";
import { useWhoAmI } from "@/lib/hooks/data";
import { DEV_NAV, NAV, type NavItem } from "@/lib/nav";
import { useConsole } from "@/lib/state/console-context";
import { useThemeMode } from "./theme-toggle";
import { useDismiss } from "./use-dismiss";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.hint ? `${item.label} · ${item.hint}` : undefined}
      className={`flex h-[30px] w-full items-center gap-2 rounded-md px-2 whitespace-nowrap transition-colors hover:bg-soft ${active ? "bg-soft font-medium text-ink [&>svg]:text-ink" : "text-tx [&>svg]:text-sub"}`}
    >
      <Icon name={item.icon} />
      {item.label}
      {item.count && !isLive ? <span className="ml-auto font-mono text-xs text-sub">{item.count}</span> : null}
    </Link>
  );
}

export function Sidebar() {
  const path = usePathname();
  const { setPaletteOpen } = useConsole();
  const [open, setOpen] = useState(false);
  const [appearOpen, setAppearOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setAppearOpen(false);
  }, []);
  useDismiss(ref, open, close);
  const theme = useThemeMode();
  const who = useWhoAmI().data;
  // Live: the agent name and the account come from GET /v1/whoami; until it answers, no name is shown.
  const agent = isLive ? { ...AGENTS[0]!, name: who ? who.agentName || who.agentId : "This agent" } : AGENTS[0]!;
  const accountName = isLive ? (who ? (who.ownerName ?? who.keyName) : null) : "Tobiloba Omotade";
  const initials = accountName
    ? accountName
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "·";

  return (
    <aside className="relative flex min-h-0 flex-col gap-0.5 border-r border-ln bg-[var(--side)] px-2.5 py-3" aria-label="Console">
      <div ref={ref} className="relative">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-8 w-full items-center gap-2 rounded-md px-2 font-medium text-ink hover:bg-soft ${open ? "bg-soft" : ""}`}
        >
          <i className="grid size-[18px] flex-none place-items-center rounded-[5px] border border-ln bg-surface">
            <img src={agent.logo} alt="" width={12} height={12} />
          </i>
          {agent.name}
          <Icon name="down" size={14} className="ml-auto text-sub" />
        </button>
        {open ? (
          <div role="menu" className="pop top-10 right-[-30px] left-0">
            {(isLive ? [agent] : AGENTS).map((a, i) => (
              <button key={a.id} type="button" role="menuitem" className={`mi ${i === 0 ? "bg-soft" : ""}`}>
                <img src={a.logo} alt="" width={16} height={16} className="rounded-full" />
                {a.name}
                {i === 0 ? <Icon name="check" size={14} className="ck" /> : null}
              </button>
            ))}
            <div className="p-1">
              <Link href="/onboarding" className="btn w-full justify-center" onClick={close}>
                + Create agent
              </Link>
            </div>
            <hr />
            <Link href="/console/settings" role="menuitem" className="mi text-tx" onClick={close}>
              Settings
            </Link>
            <Link href="/console/usage" role="menuitem" className="mi text-tx" onClick={close}>
              Usage
            </Link>
            <button type="button" role="menuitem" className="mi text-tx">
              Invite members
            </button>
            <div className="relative">
              <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={appearOpen} className="mi text-tx" onClick={() => setAppearOpen((o) => !o)}>
                Appearance
                <span className="ck font-mono text-xs text-sub">{theme.name}</span>
              </button>
              {appearOpen ? (
                <div role="menu" aria-label="Appearance" className="pop top-[-4px] left-[calc(100%+8px)] min-w-40">
                  {theme.modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="menuitemradio"
                      aria-checked={theme.mode === m}
                      className={`mi ${theme.mode === m ? "font-medium" : ""}`}
                      onClick={(e) => {
                        theme.setMode(m, e.currentTarget);
                        close();
                      }}
                    >
                      {theme.names[m]}
                      <Icon name="check" size={14} className={`ck ${theme.mode === m ? "" : "invisible"}`} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <Link href="/sign-in" role="menuitem" className="mi text-tx">
              Log out
            </Link>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="my-1.5 mb-2 flex h-[30px] items-center gap-2 rounded-md border border-ln bg-surface px-2 text-sub hover:border-strong"
        aria-label="Search (⌘K)"
      >
        <Icon name="search" size={14} />
        Search…
        <Kbd className="ml-auto">⌘K</Kbd>
      </button>

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map((n) => (
          <NavLink key={n.key} item={n} active={path.startsWith(n.href)} />
        ))}
        <p className="lab px-2 pt-3.5 pb-1">Developer</p>
        {DEV_NAV.map((n) => (
          <NavLink key={n.key} item={n} active={path.startsWith(n.href)} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5">
        <Link href="/console/setup" className="mb-1.5 flex h-8 w-full items-center gap-2 rounded-full border border-ln bg-surface px-2.5 font-medium text-ink" title="Getting started">
          <svg viewBox="0 0 16 16" className="size-4 -rotate-90" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ln)" strokeWidth="2" />
            <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="18.85 37.7" />
          </svg>
          Getting started
          <span className="ml-auto font-mono text-xs text-sub">2/4</span>
        </Link>
        <a href="https://docs.prior.dev" target="_blank" rel="noopener noreferrer" className="flex h-[30px] items-center gap-2 rounded-md px-2 text-tx hover:bg-soft [&>svg]:text-sub">
          <Icon name="docs" />
          Docs
          <span className="ml-auto font-mono text-xs text-sub">↗</span>
        </a>
        <Link
          href="/console/settings"
          className="flex h-[30px] items-center gap-2 rounded-md px-2 text-tx hover:bg-soft"
          aria-label={accountName ? `Account: ${accountName}` : "Account"}
          title={who ? `${who.keyName} · ${who.keyPrefix}… · ${who.env}` : isLive ? "Reading GET /v1/whoami" : undefined}
        >
          <span className="size-5 flex-none rounded-full bg-ink text-center text-xs leading-5 font-medium text-on-ink">{initials}</span>
          <span className="truncate">{accountName ?? (isLive ? "Account" : "—")}</span>
          <span className="ml-auto font-mono text-xs text-sub">{who?.env ?? "⋯"}</span>
        </Link>
      </div>
    </aside>
  );
}
