"use client";

import { useState } from "react";
import { useSWRConfig } from "swr";
import { priorClient } from "@/lib/api/client";
import { API_BASE, isLive } from "@/lib/api/config";
import { PriorApiError } from "@/lib/api/errors";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { Coin } from "@/components/ui/coin";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { Term } from "@/components/ui/term";
import { R14_EVIDENCE } from "@/lib/data/rules";
import { evidenceWords, usd } from "@/lib/evidence";
import { useRuleNet } from "@/lib/hooks/rule-net";
import type { Rule, RuleVersion } from "@/lib/types";
import { useConsole } from "@/lib/state/console-context";
import { useViewMode } from "@/lib/view-mode";
import { ViewModeToggle } from "./view-mode-toggle";
import { EdgeTrack } from "@/components/charts/edge-track";
import { OUTCOME_TONE } from "./case-panel";

type Tab = "overview" | "evidence" | "versions" | "json" | "api";
const STATUS = { active: ["Active", "live"], proposed: ["Proposed", "review"], paused: ["Paused", "warn"] } as const;
const KIND: Record<NonNullable<RuleVersion["kind"]>, string> = { created: "Created", tightened: "Tightened", loosened: "Loosened", resized: "Resized" };

function Section({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-[22px]">
      <p className="lab mb-1.5">{label}</p>
      {children}
    </section>
  );
}

function EvidenceTable({ rows, onOpen }: { rows: readonly { coin: string; token: string; decision: string; outcome: string; excess: string; settled: string; note?: string; caseId?: string }[]; onOpen?: (id: string) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="t [&_td]:h-10 [&_th]:static">
        <thead>
          <tr>
            <th>Token</th>
            <th>Decision</th>
            <th>Outcome</th>
            <th>Excess vs SOL</th>
            <th>Settled</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.token} className={c.caseId && onOpen ? "is-link" : ""} onClick={c.caseId && onOpen ? () => onOpen(c.caseId!) : undefined}>
              <td>
                <div className="flex items-center gap-2.5">
                  <Coin coin={c.coin} />
                  <div>
                    <b className="block leading-[18px] font-medium text-ink">${c.token}</b>
                    {c.note ? <small className="block text-xs leading-4 text-sub">{c.note}</small> : null}
                  </div>
                </div>
              </td>
              <td>{c.decision}</td>
              <td>
                <Badge tone={OUTCOME_TONE[c.outcome] === "miss" ? "miss" : c.outcome === "Loss" ? "loss" : "win"}>{c.outcome}</Badge>
              </td>
              <td>
                <span className="m text-ink">{c.excess}</span>
              </td>
              <td>
                <span className="m">{c.settled}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Rule slide-over: record, condition, effect, why, safety, evidence, versions, JSON and API. */
export function RulePanel({ rule, open, onClose, onOpenCase }: { rule: Rule | null; open: boolean; onClose: () => void; onOpenCase: (id: string) => void }) {
  const { dev } = useViewMode();
  const { writes } = useConsole();
  const [tab, setTab] = useState<Tab>("overview");
  const [api, setApi] = useState<"0" | "1" | "2">("0");
  const [toast, setToast] = useState("");
  const { mutate } = useSWRConfig();
  // Before the early return: a hook may not be skipped when the panel is closed.
  const netAfter = useRuleNet(isLive && rule ? rule.id : null);
  if (!rule) return <SlideOver open={false} onClose={onClose} title="">{null}</SlideOver>;
  const [stLabel, stTone] = STATUS[rule.status];
  const t: Tab = !dev && (tab === "json" || tab === "api") ? "overview" : tab;
  const ev = rule.fdr != null ? evidenceWords(rule.fdr) : null;
  const armed = rule.status !== "proposed";
  const net = (rule.savedUsd ?? 0) - rule.missedUsd;
  const latest = rule.versions[0];
  // The hand-written R-14 record and evidence are sample data: never applied to a live rule that shares the handle.
  const isR14 = !isLive && rule.id === "R-14";
  const fired = rule.fires7d ? rule.fires7d.reduce((a, b) => a + b, 0) : rule.firesTotal;
  const rec = [
    { l: rule.status === "proposed" ? "Seen in shadow" : "Fired", v: String(isR14 ? 63 : rule.status === "proposed" ? fired : rule.firesTotal), c: isLive ? "on recorded cases" : rule.status === "proposed" ? "would have fired, this week" : "this week" },
    { l: "Saved", v: armed && rule.savedUsd ? usd(rule.savedUsd, false) : "—", c: armed ? (rule.dumpsAvoided ? `${rule.dumpsAvoided} dumps avoided` : rule.kind === "playbook" ? "ahead of SOL" : "settled fires") : "not armed yet", tone: armed && rule.savedUsd ? ("win" as const) : undefined },
    { l: "Missed", v: armed ? usd(rule.missedUsd, false) : "—", c: armed ? `${rule.runnersMissed} runner${rule.runnersMissed === 1 ? "" : "s"} missed` : "not armed yet" },
    { l: "Net effect", v: armed ? usd(net) : "—", c: armed ? `before fees · hit rate ${isLive ? Math.round(rule.hitRate * 100) : rule.hitRate}%` : "arms on approval", tone: armed && net > 0 ? ("win" as const) : undefined },
  ];
  const approveId = rule.status === "proposed" || isLive ? rule.id : "R-21";
  const apiCode = [
    `from prior import Prior\np = Prior()\n\nrule = p.rules.get("${rule.id}")\np.rules.approve("${approveId}")`,
    `curl "${API_BASE}/v1/rules/${rule.id}" \\\n  -H "Authorization: Bearer $PRIOR_KEY"\n\ncurl -X POST "${API_BASE}/v1/rules/${approveId}/approve" \\\n  -H "Authorization: Bearer $PRIOR_KEY"`,
    `prior_rules({"id": "${rule.id}"})\nprior_approve_rule({"id": "${approveId}"})`,
  ];
  const json = rule.json ?? {
    id: rule.id,
    scope: rule.scope.toLowerCase(),
    status: rule.status,
    version: Number(rule.versions[0]?.version.slice(1) ?? 1),
    condition: rule.condition,
    effect: rule.effect,
    known_at: rule.versions[0]?.knownAt,
    evidence_ids: isR14 ? R14_EVIDENCE.support.map((c) => c.caseId) : [],
    record: isR14 ? { fired: 63, saved_usd: 412, dumps_avoided: 21, missed_usd: 35, runners_missed: 3, hit_rate: 0.87 } : { fired, saved_usd: rule.savedUsd, n: rule.n },
  };
  /** Sample mode only: the toast says so rather than claiming a write that never happened. */
  const act = (msg: string) => setToast(`Sample: ${msg}`);
  /** Live rule actions: POST /v1/rules/{id}/approve or /pause (admin scope), then refresh every rules list. */
  const run = async (verb: "approve" | "pause") => {
    setToast(verb === "approve" ? "Approving…" : "Pausing…");
    try {
      await priorClient(`/v1/rules/${encodeURIComponent(rule.id)}/${verb}`, { method: "POST", body: {} });
      await mutate((k) => typeof k === "string" && (k.startsWith("rules|") || k.startsWith("overview|") || k.startsWith("memoryGraph|")));
      setToast(verb === "approve" ? `${rule.id} approved. A new current version is in the record.` : `${rule.id} paused. It stops firing until a new version is approved.`);
    } catch (e) {
      setToast(e instanceof PriorApiError ? e.plain : "That did not go through.");
    }
  };
  const close = () => (setTab("overview"), setToast(""), onClose());

  return (
    <SlideOver
      open={open}
      attribution
      onClose={close}
      width="side"
      title={`${rule.id} ${rule.sentence.charAt(0).toLowerCase()}${rule.sentence.slice(1)}.`}
      meta={
        <>
          <span className="chip">{rule.id}</span>
          <span className="chip font-sans">{rule.scope}</span>
          <Badge tone={stTone}>{stLabel}</Badge>
          <span className="font-mono text-xs text-sub">
            {rule.versions[0]?.version} · {rule.status === "proposed" ? "proposed" : "current since"} {rule.versions[0]?.knownAt.replace(/:\d\d WAT$/, " WAT")}
          </span>
        </>
      }
      tabs={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs<Tab>
            label="Rule view"
            value={t}
            onChange={setTab}
            items={[
              { id: "overview", label: "Overview" },
              { id: "evidence", label: "Evidence" },
              { id: "versions", label: `History · ${rule.versions.length}` },
              ...(dev
                ? [
                    { id: "json" as const, label: "JSON" },
                    { id: "api" as const, label: "API" },
                  ]
                : []),
            ]}
          />
          <ViewModeToggle size="sm" />
        </div>
      }
      footer={
        <>
          <p role="status" className="mr-auto flex min-h-5 min-w-0 flex-[1_1_200px] items-center gap-1.5 text-xs text-tx">
            {toast ? (
              <>
                <Icon name="check" size={14} className="text-win" />
                {toast}
              </>
            ) : null}
          </p>
          {!writes ? (
            <span className="text-xs text-sub">Read only: rule changes are disabled here.</span>
          ) : isLive ? (
            rule.status === "active" ? (
              <button type="button" className="btn" onClick={() => void run("pause")}>
                Pause {rule.id}
              </button>
            ) : rule.status === "proposed" ? (
              <button type="button" className="btn btn-ink" onClick={() => void run("approve")}>
                Approve {rule.id}
              </button>
            ) : null
          ) : rule.status === "active" ? (
            <>
              <button type="button" className="btn" onClick={() => act(`${rule.id} paused. It stops firing until you resume it.`)}>
                Pause rule
              </button>
              <button type="button" className="btn" onClick={() => act("Replay matched the last fire.")}>
                Replay last fire
              </button>
              <button type="button" className="btn" onClick={() => act(`${rule.id} revoked. Old versions stay in the record.`)}>
                Revoke
              </button>
            </>
          ) : rule.status === "proposed" ? (
            <>
              <button type="button" className="btn btn-ink" onClick={() => act(`${rule.id} approved and armed.`)}>
                Approve {rule.id}
              </button>
              <button type="button" className="btn" onClick={() => act(`${rule.id} rejected. It returns only with new evidence.`)}>
                Reject
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-ink" onClick={() => act(`${rule.id} resumed.`)}>
              Resume rule
            </button>
          )}
        </>
      }
    >
      {t === "overview" ? (
        <>
          <p className="text-[15px] leading-[22px] tracking-[-0.2px] text-ink">{rule.plain}</p>
          <div className="stats mt-4 bg-transparent">
            {rec.map((r) => (
              <Stat key={r.l} label={r.l} value={r.v} context={r.c} tone={r.tone} />
            ))}
          </div>
          {netAfter ? (
            <p className="mt-2 text-xs text-sub">
              After fees:{" "}
              <span className={`font-mono ${netAfter.netUsd >= 0 ? "text-win" : "text-loss"}`}>{usd(netAfter.netUsd)}</span> across {netAfter.cases} attributed case
              {netAfter.cases === 1 ? "" : "s"}
              {netAfter.feesUsd ? ` · ${usd(netAfter.feesUsd, false)} in execution fees` : ""}
              {netAfter.missingFees ? ` · ${netAfter.missingFees} with no fee record, so this is a lower bound` : ""}
            </p>
          ) : null}
          <Section label="How sure Prior is">
            {ev && rule.fdr != null ? (
              <p className="text-ink">
                <b className="font-medium">{ev.label}.</b> <Term k="fdr">FDR</Term> <span className="font-mono">{Math.round(rule.fdr * 100)}%</span>: about a 1 in {Math.max(2, Math.round(1 / rule.fdr))} chance this rule only looks good by luck.
              </p>
            ) : (
              <p className="text-ink">The API does not report this rule&apos;s false discovery rate or confidence interval yet.</p>
            )}
            <p className="mt-1 text-sub">
              Based on <span className="font-mono text-tx">{rule.n}</span> settled cases.{" "}
              {rule.holdout ? (
                <>
                  On <span className="font-mono text-tx">{rule.holdout.n}</span> <Term k="holdout">holdout</Term> cases it never learned from,{" "}
                  {rule.holdout.excess == null ? (
                    <>the API reported no mean edge for that slice.</>
                  ) : (
                    <>
                      it {rule.holdout.excess >= 0 ? "beat" : "trailed"} SOL by{" "}
                      <span className={`font-mono ${rule.holdout.excess >= 0 ? "text-win" : "text-loss"}`}>{Math.abs(rule.holdout.excess).toFixed(1)}%</span>.
                    </>
                  )}
                </>
              ) : (
                <>Not tested on <Term k="holdout">holdout</Term> cases yet.</>
              )}
            </p>
            {dev ? (
              <p className="mt-1 font-mono text-xs text-sub">
                n={rule.n}
                {rule.ci ? ` · 95% CI ${rule.ci[0].toFixed(2).replace("-", "−")}–${rule.ci[1].toFixed(2)}` : ""}
                {rule.fdr != null ? ` · fdr=${rule.fdr.toFixed(2)}` : ""}
                {rule.holdout ? ` · holdout n=${rule.holdout.n} excess=${rule.holdout.excess == null ? "—" : rule.holdout.excess.toFixed(1)}%` : ""}
              </p>
            ) : null}
          </Section>
          {latest?.change ? (
            <Section label="Latest change">
              <p className="flex flex-wrap items-center gap-2 text-ink">
                <Badge tone={latest.kind === "loosened" ? "check" : "neutral"}>{KIND[latest.kind ?? "created"]}</Badge>
                {latest.change}
                <span className="font-mono text-xs text-sub">{latest.knownAt.replace(/:\d\d WAT$/, " WAT")}</span>
              </p>
              <p className="mt-1 text-sub">{latest.reason}</p>
              {rule.versions.length > 1 ? (
                <button type="button" className="btn mt-2" onClick={() => setTab("versions")}>
                  See all {rule.versions.length} versions
                </button>
              ) : null}
            </Section>
          ) : null}
          <Section label={<Term k="scope">Scope</Term>}>
            <p className="text-ink">
              <b className="font-medium">{rule.scope}.</b>{" "}
              {rule.scope === "Personal" ? "Applies to one subject only. Other subjects never see it." : rule.scope === "Agent" ? "Applies to every decision this agent records." : "Learns from every agent that opted in to the network. Your trades count as one voice."}
            </p>
          </Section>
          <Section label={<Term k="kill switch">Kill switch</Term>}>
            {rule.status === "active" ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-tx">
                  <span className="size-[7px] rounded-full bg-win" />
                  <b className="font-medium text-ink">Armed</b> ·{" "}
                  {rule.excess30d != null ? `30-day result vs SOL ${rule.excess30d >= 0 ? "+" : "−"}${Math.abs(rule.excess30d)}%. Pauses itself if that drops below 0% after 10 fires.` : "30-day result vs SOL is not reported by the API yet."}
                </p>
                {rule.excess30d != null ? <EdgeTrack value={rule.excess30d} /> : null}
              </>
            ) : rule.status === "paused" ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-tx">
                  <span className="size-[7px] rounded-full bg-warn" />
                  <b className="font-medium text-ink">Tripped</b> · {rule.pausedNote}
                </p>
                {rule.excess30d != null ? <EdgeTrack value={rule.excess30d} /> : null}
              </>
            ) : (
              <p className="flex flex-wrap items-center gap-2 text-tx">
                <span className="size-[7px] rounded-full bg-sub" />
                <b className="font-medium text-ink">Not armed</b> · arms on approval, pauses itself below 0% after 10 fires
              </p>
            )}
          </Section>
          {dev ? (
            <>
              <Section label="Condition">
                <code className="block rounded-md border border-ln bg-soft px-3 py-2 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-ink">{rule.condition}</code>
              </Section>
              <Section label="Effect">
                <code className="block rounded-md border border-ln bg-soft px-3 py-2 font-mono text-xs leading-5 text-ink">{rule.effect}</code>
              </Section>
            </>
          ) : (
            <Section label="Where it came from">
              <p className="text-ink">{rule.status === "proposed" ? `Proposed from ${rule.n} settled cases. It stays off until you approve it.` : rule.why}</p>
            </Section>
          )}
        </>
      ) : null}
      {t === "evidence" ? (
        isR14 ? (
          <>
            <p className="lab mb-1.5">Supporting cases · 6</p>
            <EvidenceTable rows={R14_EVIDENCE.support} onOpen={onOpenCase} />
            <p className="lab mt-6 mb-1.5">Counter-evidence: 3 runners it skipped</p>
            <EvidenceTable rows={R14_EVIDENCE.counter} />
            <button type="button" className="btn mt-4">
              View all {rule.n}
            </button>
          </>
        ) : rule.evidenceIds?.length ? (
          <>
            <p className="lab mb-1.5">Evidence · {rule.evidenceIds.length} settled cases</p>
            <ul className="font-mono text-xs">
              {rule.evidenceIds.slice(0, 100).map((id) => (
                <li key={id} className="border-b border-ln">
                  <button type="button" className="min-h-9 w-full text-left text-tx hover:text-ink" onClick={() => onOpenCase(id)}>
                    {id}
                  </button>
                </li>
              ))}
            </ul>
            {rule.evidenceIds.length > 100 ? <p className="mt-2 text-xs text-sub">Showing 100 of {rule.evidenceIds.length}.</p> : null}
          </>
        ) : (
          <EmptyState title={`n=${rule.n}${rule.ci ? ` · 95% CI ${rule.ci[0].toFixed(2)}–${rule.ci[1].toFixed(2)}` : ""}`}>The settled cases behind {rule.id} are in Cases.</EmptyState>
        )
      ) : null}
      {t === "versions" ? (
        <>
          <p className="mb-4 text-sub">Every version stays in the record. Cases decided under an old version are judged against that version.</p>
          <ol>
            {rule.versions.map((v) => (
              <li key={v.version} className="relative pb-[22px] pl-[26px] last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:top-4 [&:not(:last-child)]:before:bottom-0 [&:not(:last-child)]:before:left-[5px] [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-ln">
                <span className={`absolute top-[5px] left-0 size-[9px] rounded-full border ${v.current ? "border-ink bg-ink" : "border-sub bg-soft"}`} />
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <b className="font-mono text-xs leading-5 font-medium text-ink">{v.version}</b>
                  <Badge tone={v.current ? stTone : "neutral"}>{v.current ? (rule.status === "active" ? "Current" : stLabel) : "Superseded"}</Badge>
                  {v.kind ? <Badge tone={v.kind === "loosened" ? "check" : "neutral"}>{KIND[v.kind]}</Badge> : null}
                  <span className="font-mono text-xs text-sub">
                    {dev ? "known_at " : ""}
                    {v.knownAt}
                  </span>
                </div>
                <p className={v.current ? "text-ink" : "text-tx"}>{v.change ?? v.text}</p>
                {v.reason ? (
                  <p className="mt-1 text-sub">
                    <span className="text-tx">Why: </span>
                    {v.reason}
                  </p>
                ) : null}
                {dev ? (
                  <p>
                    <code className="my-1.5 inline-block rounded bg-soft px-2 py-0.5 font-mono text-xs leading-5 text-ink">{v.text}</code>
                  </p>
                ) : null}
                <p className="text-xs text-sub">
                  {v.promotedBy.endsWith("@") ? "Changed by hand by " : "Promoted by consolidation run "}
                  <span className="font-mono">{v.promotedBy}</span>
                </p>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {t === "json" ? <CodeBlock label="Rule object" code={JSON.stringify(json, null, 2)} /> : null}
      {t === "api" ? (
        <div>
          <Tabs label="Language" size="sm" value={api} onChange={setApi} items={["Python", "cURL", "MCP"].map((l, i) => ({ id: String(i) as "0" | "1" | "2", label: l }))} className="mb-3" />
          <CodeBlock label={["Python", "cURL", "MCP"][Number(api)]!} code={apiCode[Number(api)]!} />
        </div>
      ) : null}
    </SlideOver>
  );
}
