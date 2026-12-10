"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isLive } from "@/lib/api/config";
import { Icon } from "@/components/ui/icon";
import { Kbd } from "@/components/ui/kbd";
import { Tabs } from "@/components/ui/tabs";
import { asOfToDay, dayLabel } from "@/lib/as-of";
import { AS_OF_PRESETS } from "@/lib/data/agents";
import { SUBJECT_FILTERS } from "@/lib/data/subjects";
import { SampleChip } from "@/components/ui/chip";
import { useWhoAmI } from "@/lib/hooks/data";
import { TITLES } from "@/lib/nav";
import { useConsole, type Env } from "@/lib/state/console-context";
import { Dropdown } from "./dropdown";
import { LiveStatus } from "./live-status";
import { ThemeToggle } from "./theme-toggle";

export function TopBar() {
  const path = usePathname();
  const seg = path.split("/")[2] ?? "overview";
  const { env, setEnv, asOf, setAsOf, subject, setSubject, askOpen, toggleAsk, apiOpen, setApiOpen, navOpen, toggleNav } = useConsole();
  const [range, setRange] = useState<"24h" | "7d" | "30d">("7d");
  const presets = useAsOfPresets();
  const preset = presets.find((p) => p.id === asOf);
  const who = useWhoAmI();
  // Live: the agent behind the key (the active agent's session key in multi mode), from GET /v1/whoami. Never a person's name.
  const agent = who.data ? who.data.agentName || who.data.agentId : who.error ? "Prior console" : null;
  const agentTitle = who.data ? `${who.data.agentId} · ${who.data.keyName} · ${who.data.env}` : undefined;
  const custom = asOf && !preset ? (isLive ? asOf.replace("T", " ") : dayLabel(asOfToDay(asOf), false).replace(" WAT", "")) : null;

  if (isLive)
    return (
      <header className="flex h-12 flex-none items-center gap-3 border-b border-ln px-5 max-[640px]:h-auto max-[640px]:min-h-14 max-[640px]:flex-wrap max-[640px]:px-3 max-[640px]:py-1.5">
        <button
          type="button"
          className="more min-[641px]:hidden"
          aria-label="Open navigation"
          aria-expanded={navOpen}
          onClick={toggleNav}
        >
          <Icon name="cases" size={16} />
        </button>
        <span className="whitespace-nowrap text-sub max-[1100px]:hidden">
          {agent ? <span title={agentTitle}>{agent} / </span> : null}
          <b className="font-medium text-ink">{TITLES[seg] ?? "Console"}</b>
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-sub max-[900px]:hidden">
          · As of
          <Dropdown menuLabel="As of" label={preset?.short ?? custom ?? "Now"} value={asOf} onChange={setAsOf} options={[...presets.map((p) => ({ id: p.id, label: p.label })), ...(custom ? [{ id: asOf, label: `${custom} WAT` }] : [])]} />
        </span>
        <span className="ml-auto flex items-center gap-3">
          <LiveStatus />
          <ThemeToggle />
          <button type="button" className={`btn gap-1.5 ${askOpen ? "is-on" : ""}`} aria-pressed={askOpen} aria-controls="ask" title="Ask Prior · ⌘J" onClick={toggleAsk}>
            <Icon name="sparkle" size={14} className="text-d1" />
            <span className="max-[900px]:hidden">Ask Prior</span>
            <Kbd className="max-[900px]:hidden">⌘J</Kbd>
          </button>
          <button type="button" className={`btn ${apiOpen ? "is-on" : ""}`} aria-pressed={apiOpen} title="API for this screen · Esc closes" onClick={() => setApiOpen(!apiOpen)}>
            <span className="m">&lt;/&gt; API</span>
          </button>
        </span>
      </header>
    );

  return (
    <header className="flex h-12 flex-none items-center gap-3 border-b border-ln px-5 max-[640px]:h-auto max-[640px]:min-h-14 max-[640px]:flex-wrap max-[640px]:px-3 max-[640px]:py-1.5">
      <button
        type="button"
        className="more min-[641px]:hidden"
        aria-label="Open navigation"
        aria-expanded={navOpen}
        onClick={toggleNav}
      >
        <Icon name="cases" size={16} />
      </button>
      <span className="flex items-center gap-2 whitespace-nowrap text-sub max-[1100px]:hidden">
        <span>
          Launch scout / <b className="font-medium text-ink">{TITLES[seg] ?? "Console"}</b>
        </span>
        <SampleChip show />
      </span>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-sub max-[900px]:hidden">
        <b className="font-medium text-ink">Launch scout</b> ·
        <Tabs<Env>
          label="Environment"
          size="sm"
          value={env}
          onChange={setEnv}
          items={[
            { id: "test", label: "Test" },
            { id: "live", label: "Live" },
          ]}
        />
        · As of
        <Dropdown
          menuLabel="As of"
          label={preset?.short ?? custom ?? "Now"}
          value={asOf}
          onChange={setAsOf}
          options={[...presets.map((p) => ({ id: p.id, label: p.label })), ...(custom ? [{ id: asOf, label: `${custom} WAT` }] : [])]}
        />
        ·
        <Dropdown
          menuLabel="Subjects"
          label={subject || "All subjects"}
          value={subject}
          onChange={setSubject}
          options={[{ id: "", label: "All subjects" }, ...SUBJECT_FILTERS.map((s) => ({ id: s, label: s }))]}
        />
      </span>
      <span className="ml-auto flex items-center gap-3">
        {seg === "cases" ? (
          <Tabs
            label="Range"
            value={range}
            onChange={setRange}
            items={[
              { id: "24h", label: "24h" },
              { id: "7d", label: "7d" },
              { id: "30d", label: "30d" },
            ]}
          />
        ) : null}
        <ThemeToggle />
        <button type="button" className={`btn gap-1.5 ${askOpen ? "is-on" : ""}`} aria-pressed={askOpen} aria-controls="ask" title="Ask Prior · ⌘J" onClick={toggleAsk}>
          <Icon name="sparkle" size={14} className="text-d1" />
          Ask Prior
          <Kbd className="max-[900px]:hidden">⌘J</Kbd>
        </button>
        <button type="button" className={`btn ${apiOpen ? "is-on" : ""}`} aria-pressed={apiOpen} title="API for this screen · Esc closes" onClick={() => setApiOpen(!apiOpen)}>
          <span className="m">&lt;/&gt; API</span>
        </button>
      </span>
    </header>
  );
}

/** WAT wall-clock "YYYY-MM-DDTHH:00" for now minus `hours`. */
function watAgo(hours: number): string {
  const d = new Date(Date.now() - hours * 3_600_000 + 3_600_000);
  return d.toISOString().slice(0, 13) + ":00";
}

type Preset = { id: string; label: string; short?: string; banner?: string };

/** As-of presets. Live mode offers cutoffs relative to now, computed after mount so server and client agree. */
function useAsOfPresets(): Preset[] {
  const [live, setLive] = useState<Preset[]>([{ id: "", label: "Now" }]);
  useEffect(() => {
    if (!isLive) return;
    setLive([
      { id: "", label: "Now" },
      { id: watAgo(24), label: "24 hours ago", short: "24h ago" },
      { id: watAgo(24 * 7), label: "7 days ago", short: "7d ago" },
      { id: watAgo(24 * 30), label: "30 days ago", short: "30d ago" },
    ]);
  }, []);
  return isLive ? live : AS_OF_PRESETS;
}

export function AsOfBar() {
  const { asOf, setAsOf } = useConsole();
  const presets = useAsOfPresets();
  const preset = presets.find((p) => p.id === asOf);
  if (!asOf) return null;
  const banner = preset?.banner || (isLive ? `Viewing as of ${asOf.replace("T", " ")} WAT. The API hides every case, outcome and rule version known after it.` : `Viewing as of ${dayLabel(asOfToDay(asOf))}. Later cases, outcomes and rule versions are hidden.`);
  return (
    <div role="status" className="relative flex min-h-7 flex-none items-center gap-3 border-b border-ln bg-raise py-1 pr-[140px] pl-5 text-xs leading-4 text-ink [[data-theme=light]_&]:bg-ink [[data-theme=light]_&]:text-on-ink">
      <span>{banner}</span>
      <button type="button" className="ml-auto whitespace-nowrap underline underline-offset-2" onClick={() => setAsOf("")}>
        Back to now
      </button>
      <span aria-hidden="true" className="absolute inset-y-0 right-0 w-[120px] bg-[repeating-linear-gradient(135deg,var(--sub)_0_1px,var(--soft)_1px_6px)]" />
    </div>
  );
}
