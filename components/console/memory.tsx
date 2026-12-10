"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Gate, ScreenSkeleton } from "@/components/data/screen-state";
import { isLive } from "@/lib/api/config";
import { SparkBars } from "@/components/charts/spark-bars";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { Icon } from "@/components/ui/icon";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { useMemoryGraph, useRules } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import type { Rule } from "@/lib/types";
import { evidenceWords } from "@/lib/evidence";
import { memoryHygiene } from "@/lib/memory-hygiene";
import { HygieneNotice } from "./hygiene-notice";
import { useViewMode } from "@/lib/view-mode";

/** The graph is the heaviest client module on this screen; it loads only when the Graph view opens. */
const MemoryGraph = dynamic(() => import("./memory-graph").then((m) => m.MemoryGraph), { ssr: false, loading: () => <ScreenSkeleton rows={3} label="Loading graph" /> });
import { ViewModeToggle } from "./view-mode-toggle";

type State = "all" | "review" | "active" | "paused";
type Scope = "all" | "Personal" | "Network" | "Agent";
const COLS = "grid grid-cols-[56px_minmax(160px,1fr)_88px_104px_96px_170px_72px_max-content] min-[1440px]:grid-cols-[56px_minmax(240px,1fr)_88px_104px_96px_minmax(170px,200px)_72px_minmax(0,180px)] items-center gap-3 max-[1100px]:flex max-[1100px]:flex-wrap";

function Row({ r, onOpen, done, onDecide }: { r: Rule; onOpen: () => void; done?: string; onDecide: (msg: string) => void }) {
  const fires = r.fires7d ? r.fires7d.reduce((a, b) => a + b, 0) : r.firesTotal;
  const { dev } = useViewMode();
  const { writes } = useConsole();
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${r.id}`}
      onClick={onOpen}
      onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      className={`${COLS} min-h-[52px] cursor-pointer border-b border-ln p-2 transition-colors hover:bg-soft`}
    >
      <span className="font-mono text-xs text-ink">{r.id}</span>
      <span className="min-w-0 text-ink max-[1100px]:flex-[1_1_calc(100%-72px)]">{r.sentence}</span>
      <span className="justify-self-start rounded-md border border-ln px-[7px] py-1 font-mono text-xs leading-none whitespace-nowrap text-tx">{r.scope}</span>
      <span>
        <Badge tone={r.status === "proposed" ? "review" : r.status === "paused" ? "warn" : "live"}>{r.status === "proposed" ? "Proposed" : r.status === "paused" ? "Paused" : "Active"}</Badge>
      </span>
      <span className="inline-flex items-center gap-2 font-mono text-xs whitespace-nowrap text-sub">
        {r.fires7d ? <SparkBars values={r.fires7d} label={`${r.status === "proposed" ? "Seen" : "Fired"} ${fires} times over 7 days`} /> : null}
        {r.status === "proposed" ? `seen ${fires}` : r.firesTotal}
      </span>
      {dev ? (
        <span className="font-mono text-xs whitespace-nowrap text-sub">
          n={r.n}
          {r.ci ? ` · 95% CI ${r.ci[0].toFixed(2).replace("-", "−")}–${r.ci[1].toFixed(2)}` : ""}
        </span>
      ) : (
        <span className="text-xs whitespace-nowrap text-sub">
          {r.fdr != null ? <><span className="text-tx">{evidenceWords(r.fdr).label}</span> · </> : null}<span className="font-mono">{r.n}</span> cases
        </span>
      )}
      <span className={`justify-self-end text-right font-mono text-xs ${r.savedUsd ? "font-medium text-win" : "text-sub"}`}>{r.savedUsd ? `$${r.savedUsd}` : "—"}</span>
      <span className="flex justify-end gap-1.5 justify-self-end" onClick={(e) => e.stopPropagation()}>
        {r.status === "proposed" && writes ? (
          done ? (
            <span className="text-xs text-sub">{done}</span>
          ) : (
            <>
              <button type="button" className="btn btn-ink" aria-label={`Approve ${r.id}`} onClick={() => onDecide("Approved")}>
                Approve<span className="max-[1439px]:hidden"> {r.id}</span>
              </button>
              <button type="button" className="btn" aria-label={`Reject ${r.id}`} onClick={() => onDecide("Rejected")}>
                Reject
              </button>
            </>
          )
        ) : r.status === "proposed" ? (
          done ? <span className="text-xs text-sub">{done}</span> : null
        ) : null}
      </span>
    </div>
  );
}

/** Memory: rules and playbooks grouped by state, sorted by money saved, with a graph view. */
export function Memory() {
  const r = useRules();
  return <Gate r={r} title="Memory">{(rules) => <MemoryView rules={rules} />}</Gate>;
}

/** Graph view, fed by rules plus their evidence cases in live mode. */
function GraphView({ onOpen }: { onOpen: (kind: "rule" | "case", id: string) => void }) {
  const g = useMemoryGraph();
  return <Gate r={g} title="Memory graph">{(graph) => (graph.nodes.length ? <MemoryGraph onOpen={onOpen} graph={graph} timeline={!isLive} /> : <p className="card px-6 py-10 text-center text-sub">No rules yet, so there is nothing to draw. Rules appear after the gate accepts its first proposal.</p>)}</Gate>;
}

function MemoryView({ rules }: { rules: Rule[] }) {
  const { openPanel, asOf } = useConsole();
  const [type, setType] = useState<"rules" | "playbooks">("rules");
  const [view, setView] = useState<"list" | "graph">("list");
  const [state, setState] = useState<State>("all");
  const [scope, setScope] = useState<Scope>("all");
  const [q, setQ] = useState("");
  const [pausedOpen, setPausedOpen] = useState(false);
  const [decided, setDecided] = useState<Record<string, string>>({});
  const [toast, setToast] = useState("");

  const asOfBefore = !isLive && asOf && asOf < "2026-12-01T09:12";
  const shown = rules
    .map((r) => (asOfBefore && r.id === "R-14" ? { ...r, sentence: "v2 · Skips launches where the top 10 holders own more than 45%" } : r))
    .filter((r) => (scope === "all" || r.scope === scope) && (!q || `${r.id} ${r.sentence}`.toLowerCase().includes(q.toLowerCase())));
  const groups: { key: State; label: string; rows: Rule[] }[] = [
    { key: "review", label: "Needs review", rows: shown.filter((r) => r.status === "proposed") },
    { key: "active", label: "Active", rows: shown.filter((r) => r.status === "active").sort((a, b) => (b.savedUsd ?? 0) - (a.savedUsd ?? 0)) },
  ];
  const paused = shown.filter((r) => r.status === "paused");
  const ruleRows = rules.filter((r) => r.kind === "rule");
  const playbookRows = rules.filter((r) => r.kind === "playbook");
  const active = rules.filter((r) => r.status === "active");
  const proposed = rules.filter((r) => r.status === "proposed");
  const pausedAll = rules.filter((r) => r.status === "paused");
  const top = [...active].sort((a, b) => (b.savedUsd ?? 0) - (a.savedUsd ?? 0))[0];
  const savedAll = Math.round(rules.reduce((a, r) => a + (r.savedUsd ?? 0), 0));
  const firesAll = rules.reduce((a, r) => a + r.firesTotal, 0);
  const scopes: Scope[] = ["all", ...([...new Set(rules.map((r) => r.scope))] as Scope[])];
  const hygiene = memoryHygiene(rules);

  return (
    <div className="mx-auto w-full max-w-[1200px] pt-3">
      <p className="flex flex-wrap items-center gap-2 text-xl leading-7 font-medium tracking-[-0.3px] text-sub">
        <span>
          <b className="font-medium text-ink">{ruleRows.length} rules</b> and <b className="font-medium text-ink">{playbookRows.length} playbooks</b>.{" "}
          {top?.savedUsd ? (
            <>
              <b className="font-medium text-ink">{top.id}</b> saved the most: <b className="font-medium text-ink">${top.savedUsd.toLocaleString("en-US")}</b> across <b className="font-medium text-ink">{top.firesTotal} fires</b>.
            </>
          ) : proposed.length ? (
            <>
              <b className="font-medium text-ink">{proposed.length}</b> {proposed.length === 1 ? "waits" : "wait"} for your review. No active rule has saved money on a settled case yet.
            </>
          ) : (
            "No active rule has saved money on a settled case yet."
          )}
        </span>
      </p>
      <HygieneNotice hygiene={hygiene} onOpen={(id) => openPanel("rule", id)} />
      <section aria-label="Memory at a glance" className="stats mt-4 mb-5 bg-transparent">
        <Stat label="Active" value={String(active.length)} context={`of ${rules.length}`} />
        <Stat label="Proposed" tag={proposed.length ? <span className="inline-flex h-[18px] items-center rounded-full bg-review-bg px-1.5 font-mono text-xs text-review">needs review</span> : undefined} value={String(proposed.length)} tone={proposed.length ? "review" : undefined} context={proposed.length ? "approve or leave off" : "nothing waiting"} />
        <Stat label="Paused" value={String(pausedAll.length)} tone={pausedAll.length ? "warn" : undefined} context={pausedAll.length ? "kill switch or by hand" : "none tripped"} />
        <Stat label="Saved by rules" value={`$${savedAll.toLocaleString("en-US")}`} tone={savedAll ? "win" : undefined} context={`across ${firesAll} fires`} />
      </section>
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Tabs label="Memory type" value={type} onChange={setType} items={[{ id: "rules", label: `Rules · ${ruleRows.length}` }, { id: "playbooks", label: `Playbooks · ${playbookRows.length}` }]} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <ViewModeToggle />
          <Tabs label="View" value={view} onChange={setView} items={[{ id: "list", label: "List" }, { id: "graph", label: "Graph" }]} />
        </span>
      </div>
      {view === "graph" ? (
        <>
          <p className="mb-2.5 text-sub">
            Each dot is something Prior remembers. Coloured rings are the signals it reads, filled dots are rules, squares are playbooks, and small dots are the trades that taught them. Bigger means more evidence.
          </p>
          <GraphView onOpen={(kind, id) => openPanel(kind, id)} />
        </>
      ) : type === "playbooks" && isLive ? (
        <div className="card px-6 py-10 text-center">
          <p className="h">{playbookRows.length ? `${playbookRows.length} playbooks` : "No playbooks yet"}</p>
          <p className="text-sub">Playbooks appear here once consolidation groups related rules. The rules list shows every rule meanwhile.</p>
        </div>
      ) : type === "playbooks" ? (
        <div className="card px-6 py-10 text-center">
          <p className="h">Playbooks are consolidated weekly</p>
          <p className="mb-4 text-sub">P-02 is live. Group related rules into more playbooks with one command.</p>
          <CodeBlock className="mx-auto max-w-[520px] text-left" label="Fix" code="prior memory consolidate --agent launch-scout" prompt />
        </div>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <Tabs label="Filter by state" value={state} onChange={setState} items={[{ id: "all", label: "All" }, { id: "review", label: "Needs review" }, { id: "active", label: "Active" }, { id: "paused", label: "Paused" }]} />
            <span className="inline-flex gap-1" role="group" aria-label="Scope">
              {scopes.map((s) => (
                <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className="h-7 rounded-full border border-ln px-2.5 font-medium text-sub transition-colors hover:text-ink aria-pressed:border-sub aria-pressed:bg-soft aria-pressed:text-ink max-[640px]:min-h-11">
                  {s === "all" ? "All" : s}
                </button>
              ))}
            </span>
            <label className="field">
              <Icon name="search" size={14} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rules…" aria-label="Search rules" autoComplete="off" />
            </label>
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-sub">
              <Icon name="sort" size={14} />
              Sorted by money saved
            </span>
          </div>
          {toast ? (
            <p role="status" className="mb-1.5 flex items-center gap-1.5 text-xs text-tx">
              <Icon name="check" size={14} className="text-win" />
              {toast}
            </p>
          ) : null}
          <div className="stagger border-t border-ln">
            <div aria-hidden="true" className={`${COLS} lab min-h-8 px-2 max-[1100px]:hidden`}>
              <span>Id</span>
              <span>Rule</span>
              <span>Scope</span>
              <span>Status</span>
              <span>Fires 7d</span>
              <span>Evidence</span>
              <span className="justify-self-end">Saved</span>
              <span />
            </div>
            {groups
              .filter((gr) => state === "all" || state === gr.key)
              .map((gr) =>
                gr.rows.length ? (
                  <div key={gr.key}>
                    <p className="lab flex items-center gap-2 border-b border-ln px-2 pt-4 pb-1.5">
                      {gr.label} · <b className="font-medium text-ink">{gr.rows.length}</b>
                    </p>
                    {gr.rows.map((r) => (
                      <Row
                        key={r.id}
                        r={r}
                        done={decided[r.id]}
                        onOpen={() => openPanel("rule", r.id)}
                        onDecide={(m) => {
                          setDecided((d) => ({ ...d, [r.id]: m }));
                          setToast(m === "Approved" ? `${r.id} approved and armed.` : `${r.id} rejected. It returns only with new evidence.`);
                        }}
                      />
                    ))}
                  </div>
                ) : null,
              )}
            {(state === "all" || state === "paused") && paused.length ? (
              <>
                <button type="button" aria-expanded={pausedOpen || state === "paused"} onClick={() => setPausedOpen((o) => !o)} className="lab mt-2 flex min-h-10 w-full items-center gap-2 border-b border-ln p-2 text-left transition-colors hover:bg-soft">
                  <Icon name="down" className={`text-sub transition-transform ${pausedOpen || state === "paused" ? "" : "-rotate-90"}`} />
                  Paused · <b className="font-medium text-ink">{paused.length}</b>
                  <span className="ml-auto tracking-normal text-sub normal-case">{paused.map((p) => p.id).join(", ")}</span>
                </button>
                {pausedOpen || state === "paused" ? paused.map((r) => <Row key={r.id} r={r} onOpen={() => openPanel("rule", r.id)} onDecide={() => {}} />) : null}
              </>
            ) : null}
          </div>
          <p className="px-2 py-2.5 text-xs text-sub">Showing {shown.length} of {rules.length}.</p>
        </>
      )}
    </div>
  );
}
