"use client";

/* eslint-disable @next/next/no-img-element -- small local venue logos */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { createNewAgent, finishOnboarding, revokeCachedSessionKeys, switchAgent } from "@/app/actions/console";
import { Icon } from "@/components/ui/icon";
import { isLive } from "@/lib/api/config";
import { Kbd } from "@/components/ui/kbd";
import { AGENT_LIMIT } from "@/lib/agents";
import { authClient } from "@/lib/auth/client";
import { liveSetupDeps } from "@/lib/onboarding/client-deps";
import { AGENTS } from "@/lib/data/agents";
import { useSetupProgress, useWhoAmI } from "@/lib/hooks/data";
import { DEV_NAV, NAV, type NavItem } from "@/lib/nav";
import { useConsole } from "@/lib/state/console-context";
import { useGuest } from "@/lib/state/guest-context";
import { NewAgentDialog } from "./new-agent-dialog";
import { useThemeMode } from "./theme-toggle";
import { useDismiss } from "./use-dismiss";

export interface SidebarAgent {
  id: string;
  name: string;
}

export interface SidebarUser {
  name: string | null;
  email: string | null;
}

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

/**
 * The agent switcher: every agent on the signed-in user's account, switching the one the console acts
 * as. Single-tenant mode (local dev, e2e) has no account, so it keeps the sample agent's name and menu.
 */
/** `signedIn` is false in single mode, where the one agent is the server key's and none can be created. */
function AgentSwitcher({ agents, activeAgentId, signedIn }: { agents: SidebarAgent[]; activeAgentId: string | null; signedIn: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const triggerEl = useCallback(() => trigger.current, []);
  const close = useCallback(() => {
    setOpen(false);
    setErr("");
  }, []);
  useDismiss(ref, open, close);

  const live = agents.length > 0;
  const active = agents.find((a) => a.id === activeAgentId) ?? agents[0];
  const who = useWhoAmI().data;
  // Single-mode live: the agent name comes from GET /v1/whoami; until it answers, no name is shown.
  const label = live ? (active?.name ?? agents[0]!.name) : isLive ? (who ? who.agentName || who.agentId : "This agent") : AGENTS[0]!.name;
  const full = agents.length >= AGENT_LIMIT;

  const pick = async (id: string) => {
    if (id === activeAgentId) return close();
    setBusy(true);
    setErr("");
    const res = await switchAgent(id);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    close();
    router.refresh();
  };

  // An account with no agent yet gets its first one the way setup makes it; otherwise one more.
  const deps = useMemo(
    () =>
      liveSetupDeps(async (agentName) => {
        const res = live ? await createNewAgent(agentName) : await finishOnboarding(agentName);
        return res.ok ? { ok: true } : { ok: false, error: res.error };
      }),
    [live],
  );
  const startAdding = () => {
    close();
    setAdding(true);
  };
  const stopAdding = useCallback(
    (created: boolean) => {
      setAdding(false);
      if (created) router.refresh();
    },
    [router],
  );

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Agent: ${label}`}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-8 w-full items-center gap-2 rounded-md px-2 font-medium text-ink hover:bg-soft ${open ? "bg-soft" : ""}`}
      >
        <i className="grid size-[18px] flex-none place-items-center rounded-[5px] border border-ln bg-surface">
          <img src={AGENTS[0]!.logo} alt="" width={12} height={12} />
        </i>
        <span className="truncate">{label}</span>
        <Icon name="down" size={14} className="ml-auto text-sub" />
      </button>
      {open ? (
        <div role="menu" className="pop top-10 right-[-30px] left-0">
          {live
            ? agents.map((a) => (
                <button key={a.id} type="button" role="menuitemradio" aria-checked={a.id === activeAgentId} className={`mi ${a.id === activeAgentId ? "bg-soft" : ""}`} disabled={busy} onClick={() => void pick(a.id)}>
                  <img src={AGENTS[0]!.logo} alt="" width={16} height={16} className="rounded-full" />
                  <span className="truncate">{a.name}</span>
                  {a.id === activeAgentId ? <Icon name="check" size={14} className="ck" /> : null}
                </button>
              ))
            : (isLive ? [{ id: "this", name: label, logo: AGENTS[0]!.logo }] : AGENTS).map((a) => (
                <button key={a.id} type="button" role="menuitemradio" aria-checked={a.id === (isLive ? "this" : AGENTS[0]!.id)} className={`mi ${a.id === (isLive ? "this" : AGENTS[0]!.id) ? "bg-soft" : ""}`}>
                  <img src={a.logo} alt="" width={16} height={16} className="rounded-full" />
                  {a.name}
                  {a.id === (isLive ? "this" : AGENTS[0]!.id) ? <Icon name="check" size={14} className="ck" /> : null}
                </button>
              ))}
          {live ? (
            <div className="p-1">
              <button type="button" role="menuitem" className="btn w-full justify-center" disabled={full} title={full ? `One account holds ${AGENT_LIMIT} agents` : undefined} onClick={startAdding}>
                + New agent
              </button>
              {full ? <p className="px-1 pt-1 text-xs text-sub">{AGENT_LIMIT} of {AGENT_LIMIT} agents used</p> : null}
            </div>
          ) : signedIn ? (
            <div className="p-1">
              <button type="button" role="menuitem" className="btn w-full justify-center" onClick={startAdding}>
                + Create agent
              </button>
            </div>
          ) : null}
          {err ? (
            <p role="alert" className="px-2 py-1 text-xs text-loss">
              {err}
            </p>
          ) : null}
          <hr />
          <Link href="/console/settings" role="menuitem" className="mi text-tx" onClick={close}>
            Settings
          </Link>
          <Link href="/console/usage" role="menuitem" className="mi text-tx" onClick={close}>
            Usage
          </Link>
        </div>
      ) : null}
      {adding ? (
        <NewAgentDialog
          deps={deps}
          context={live ? "another" : "first"}
          onClose={stopAdding}
          returnFocusTo={triggerEl}
          onFinish={() => {
            setAdding(false);
            router.refresh();
            router.push("/console/overview");
          }}
        />
      ) : null}
    </div>
  );
}

/** Name, email and Sign out. Signing out revokes this user's session keys before the cookie is dropped. */
function AccountMenu({ user }: { user: SidebarUser | null }) {
  const router = useRouter();
  const guest = useGuest();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const who = useWhoAmI().data;
  // Signed in: the account's own name. Single-mode live: the key's owner from GET /v1/whoami. A guest: "Guest". Sample: a neutral label.
  const name = user?.name || user?.email || (guest ? "Guest" : isLive ? (who ? (who.ownerName ?? who.keyName) : "Account") : "Sample account");
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const signOut = async () => {
    setBusy(true);
    await revokeCachedSessionKeys();
    await authClient.signOut();
    close();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Account: ${name}`} title={who ? `${who.keyName} · ${who.keyPrefix}… · ${who.env}` : undefined} className="flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-tx hover:bg-soft" onClick={() => setOpen((o) => !o)}>
        <span className="size-5 flex-none rounded-full bg-ink text-center text-xs leading-5 font-medium text-on-ink">{initials || "·"}</span>
        <span className="truncate">{name}</span>
        <span className="ml-auto font-mono text-xs text-sub">{who?.env ?? "⋯"}</span>
      </button>
      {open ? (
        <div role="menu" className="pop bottom-full left-0 mb-1 min-w-full">
          <div className="px-2 py-1.5">
            <b className="block truncate text-sm font-medium text-ink">{name}</b>
            {user?.email && user.email !== name ? <span className="block truncate text-xs text-sub">{user.email}</span> : null}
          </div>
          <hr />
          <Link href="/console/settings" role="menuitem" className="mi text-tx" onClick={close}>
            Account settings
          </Link>
          {user ? (
            <button type="button" role="menuitem" className="mi text-tx" disabled={busy} onClick={() => void signOut()}>
              {busy ? "Signing out…" : "Sign out"}
            </button>
          ) : (
            <Link href="/sign-in" role="menuitem" className="mi text-tx" onClick={close}>
              Log out
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function Sidebar({ user, agents, activeAgentId }: { user: SidebarUser | null; agents: SidebarAgent[]; activeAgentId: string | null }) {
  const path = usePathname();
  const { setPaletteOpen, navOpen, closeNav } = useConsole();
  const [appearOpen, setAppearOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setAppearOpen(false), []);
  useDismiss(ref, appearOpen, close);
  const theme = useThemeMode();
  const setup = useSetupProgress();

  return (
    <aside
      className={`relative flex min-h-0 flex-col gap-0.5 border-r border-ln bg-[var(--side)] px-2.5 py-3 max-[640px]:fixed max-[640px]:inset-y-0 max-[640px]:left-0 max-[640px]:z-40 max-[640px]:w-[248px] max-[640px]:transition-[transform,visibility] max-[640px]:duration-200 ${navOpen ? "max-[640px]:visible max-[640px]:translate-x-0" : "max-[640px]:invisible max-[640px]:-translate-x-full"}`}
      aria-label="Console"
    >
      <AgentSwitcher agents={agents} activeAgentId={activeAgentId} signedIn={user !== null} />

      <button
        type="button"
        onClick={() => {
          setPaletteOpen(true);
          closeNav();
        }}
        className="my-1.5 mb-2 flex h-[30px] items-center gap-2 rounded-md border border-ln bg-surface px-2 text-sub hover:border-strong"
        aria-label="Search (⌘K)"
      >
        <Icon name="search" size={14} />
        Search…
        <Kbd className="ml-auto">⌘K</Kbd>
      </button>

      <nav aria-label="Main" className="flex flex-col gap-0.5" onClick={closeNav}>
        {NAV.map((n) => (
          <NavLink key={n.key} item={n} active={path.startsWith(n.href)} />
        ))}
        <p className="lab px-2 pt-3.5 pb-1">Developer</p>
        {DEV_NAV.map((n) => (
          <NavLink key={n.key} item={n} active={path.startsWith(n.href)} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5">
        <Link href="/console/setup" onClick={closeNav} className="mb-1.5 flex h-8 w-full items-center gap-2 rounded-full border border-ln bg-surface px-2.5 font-medium text-ink" title="Getting started">
          <svg viewBox="0 0 16 16" className="size-4 -rotate-90" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ln)" strokeWidth="2" />
            <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray={`${(((setup.done ?? 0) / setup.total) * 37.7).toFixed(2)} 37.7`} />
          </svg>
          Getting started
          <span className="ml-auto font-mono text-xs text-sub">{setup.done == null ? "⋯" : `${setup.done}/${setup.total}`}</span>
        </Link>
        <a href="https://docs.prior.dev" target="_blank" rel="noopener noreferrer" className="flex h-[30px] items-center gap-2 rounded-md px-2 text-tx hover:bg-soft [&>svg]:text-sub">
          <Icon name="docs" />
          Docs
          <span className="ml-auto font-mono text-xs text-sub">↗</span>
        </a>
        <div ref={ref} className="relative">
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={appearOpen} className="flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-tx hover:bg-soft" onClick={() => setAppearOpen((o) => !o)}>
            <Icon name="moon" />
            Appearance
            <span className="ml-auto font-mono text-xs text-sub">{theme.name}</span>
          </button>
          {appearOpen ? (
            <div role="menu" aria-label="Appearance" className="pop bottom-full left-0 mb-1 min-w-40">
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
        <AccountMenu user={user} />
      </div>
    </aside>
  );
}
