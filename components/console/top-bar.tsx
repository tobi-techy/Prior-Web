"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Kbd } from "@/components/ui/kbd";
import { Tabs } from "@/components/ui/tabs";
import { asOfToDay, dayLabel } from "@/lib/as-of";
import { AS_OF_PRESETS } from "@/lib/data/agents";
import { SUBJECT_FILTERS } from "@/lib/data/subjects";
import { TITLES } from "@/lib/nav";
import { useConsole, type Env } from "@/lib/state/console-context";
import { Dropdown } from "./dropdown";
import { ThemeToggle } from "./theme-toggle";

export function TopBar() {
  const path = usePathname();
  const seg = path.split("/")[2] ?? "overview";
  const { env, setEnv, asOf, setAsOf, subject, setSubject, askOpen, toggleAsk, apiOpen, setApiOpen } = useConsole();
  const [range, setRange] = useState<"24h" | "7d" | "30d">("7d");
  const preset = AS_OF_PRESETS.find((p) => p.id === asOf);
  const custom = asOf && !preset ? dayLabel(asOfToDay(asOf), false).replace(" WAT", "") : null;

  return (
    <header className="flex h-12 flex-none items-center gap-3 border-b border-ln px-5 max-[640px]:h-auto max-[640px]:min-h-14 max-[640px]:flex-wrap max-[640px]:px-3 max-[640px]:py-1.5">
      <span className="whitespace-nowrap text-sub max-[1100px]:hidden">
        Launch scout / <b className="font-medium text-ink">{TITLES[seg] ?? "Console"}</b>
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
          options={[...AS_OF_PRESETS.map((p) => ({ id: p.id, label: p.label })), ...(custom ? [{ id: asOf, label: `${custom} WAT` }] : [])]}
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

export function AsOfBar() {
  const { asOf, setAsOf } = useConsole();
  const preset = AS_OF_PRESETS.find((p) => p.id === asOf);
  if (!asOf) return null;
  const banner = preset?.banner ?? `Viewing as of ${dayLabel(asOfToDay(asOf))}. Later cases, outcomes and rule versions are hidden.`;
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
