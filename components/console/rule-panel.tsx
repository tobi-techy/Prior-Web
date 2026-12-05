"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { Coin } from "@/components/ui/coin";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { R14_EVIDENCE } from "@/lib/data/rules";
import type { Rule } from "@/lib/types";
import { EdgeTrack } from "@/components/charts/edge-track";
import { OUTCOME_TONE } from "./case-panel";

type Tab = "overview" | "evidence" | "versions" | "json" | "api";
const STATUS = { active: ["Active", "live"], proposed: ["Proposed", "review"], paused: ["Paused", "warn"] } as const;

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
  const [tab, setTab] = useState<Tab>("overview");
  const [api, setApi] = useState<"0" | "1" | "2">("0");
  const [toast, setToast] = useState("");
  if (!rule) return <SlideOver open={false} onClose={onClose} title="">{null}</SlideOver>;
  const [stLabel, stTone] = STATUS[rule.status];
  const isR14 = rule.id === "R-14";
  const fired = rule.fires7d.reduce((a, b) => a + b, 0);
  const rec = isR14
    ? [
        { l: "Fired", v: "63", c: "this week" },
        { l: "Saved", v: "$412", c: "dumps avoided 21", tone: "win" as const },
        { l: "Missed", v: "$35", c: "runners missed 3" },
        { l: "Hit rate", v: "87%", c: "settled fires" },
      ]
    : [
        { l: "Fired", v: String(fired), c: rule.status === "proposed" ? "seen in shadow" : "this week" },
        { l: "Saved", v: rule.savedUsd ? `$${rule.savedUsd}` : "—", c: "this week", tone: rule.savedUsd ? ("win" as const) : undefined },
        { l: "Missed", v: "—", c: "not settled yet" },
        { l: "Hit rate", v: "—", c: "not settled yet" },
      ];
  const approveId = rule.status === "proposed" ? rule.id : "R-21";
  const apiCode = [
    `from prior import Prior\np = Prior()\n\nrule = p.rules.get("${rule.id}")\np.rules.approve("${approveId}")`,
    `curl https://api.prior.dev/v1/rules/${rule.id} \\\n  -H "Authorization: Bearer $PRIOR_KEY"\n\ncurl -X POST https://api.prior.dev/v1/rules/${approveId}/approve \\\n  -H "Authorization: Bearer $PRIOR_KEY"`,
    `prior_rules({"id": "${rule.id}"})\nprior_approve_rule({"id": "${approveId}"})`,
  ];
  const json = {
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
  const act = (msg: string) => setToast(msg);
  const close = () => (setTab("overview"), setToast(""), onClose());

  return (
    <SlideOver
      open={open}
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
        <Tabs<Tab>
          label="Rule view"
          value={tab}
          onChange={setTab}
          items={[
            { id: "overview", label: "Overview" },
            { id: "evidence", label: "Evidence" },
            { id: "versions", label: "Versions" },
            { id: "json", label: "JSON" },
            { id: "api", label: "API" },
          ]}
        />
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
          {rule.status === "active" ? (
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
      {tab === "overview" ? (
        <>
          <div className="stats bg-transparent">
            {rec.map((r) => (
              <Stat key={r.l} label={r.l} value={r.v} context={r.c} tone={r.tone} />
            ))}
          </div>
          <div className="mt-[22px]">
            <p className="lab mb-1.5">Condition</p>
            <code className="block rounded-md border border-ln bg-soft px-3 py-2 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-ink">{rule.condition}</code>
          </div>
          <div className="mt-[22px]">
            <p className="lab mb-1.5">Effect</p>
            <code className="block rounded-md border border-ln bg-soft px-3 py-2 font-mono text-xs leading-5 text-ink">{rule.effect}</code>
          </div>
          <div className="mt-[22px]">
            <p className="lab mb-1.5">Why it exists</p>
            <p className="text-ink">{rule.status === "proposed" ? `Proposed from ${rule.n} settled cases. It stays off until you approve it.` : rule.why}</p>
            <p className="mt-1 font-mono text-xs text-sub">
              n={rule.n} · 95% CI {rule.ci[0].toFixed(2).replace("-", "−")}–{rule.ci[1].toFixed(2)}
            </p>
          </div>
          <div className="mt-[22px]">
            <p className="lab mb-1.5">Safety</p>
            {rule.status === "active" ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-tx">
                  <span className="size-[7px] rounded-full bg-win" />
                  <b className="font-medium text-ink">Armed</b> · {isR14 ? "30-day excess +2.4%, " : ""}pauses below 0% after 10 fires
                </p>
                {isR14 ? <EdgeTrack value={rule.excess30d} /> : null}
              </>
            ) : rule.status === "paused" ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-tx">
                  <span className="size-[7px] rounded-full bg-warn" />
                  <b className="font-medium text-ink">Tripped</b> · {rule.pausedNote}
                </p>
                <EdgeTrack value={rule.excess30d} />
              </>
            ) : (
              <p className="flex flex-wrap items-center gap-2 text-tx">
                <span className="size-[7px] rounded-full bg-sub" />
                <b className="font-medium text-ink">Not armed</b> · arms on approval, pauses below 0% after 10 fires
              </p>
            )}
          </div>
        </>
      ) : null}
      {tab === "evidence" ? (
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
        ) : (
          <EmptyState title={`n=${rule.n} · 95% CI ${rule.ci[0].toFixed(2)}–${rule.ci[1].toFixed(2)}`}>The settled cases behind {rule.id} are in Cases.</EmptyState>
        )
      ) : null}
      {tab === "versions" ? (
        <ol>
          {rule.versions.map((v, i) => {
            const prev = rule.versions[i + 1];
            return (
              <li key={v.version} className="relative pb-[22px] pl-[26px] last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:top-4 [&:not(:last-child)]:before:bottom-0 [&:not(:last-child)]:before:left-[5px] [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-ln">
                <span className={`absolute top-[5px] left-0 size-[9px] rounded-full border ${v.current ? "border-ink bg-ink" : "border-sub bg-soft"}`} />
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <b className="font-mono text-xs leading-5 font-medium text-ink">{v.version}</b>
                  <Badge tone={v.current ? stTone : "neutral"}>{v.current ? (rule.status === "active" ? "Current" : stLabel) : "Superseded"}</Badge>
                  <span className="font-mono text-xs text-sub">known_at {v.knownAt}</span>
                </div>
                <p className={v.current ? "text-ink" : "text-sub"}>{v.text}</p>
                <p>
                  <code className="my-1.5 inline-block rounded bg-soft px-2 py-0.5 font-mono text-xs leading-5 text-ink">
                    {prev ? (
                      <>
                        <s className="text-sub">{prev.text.replace(/^.*(>\s*\d+%).*$/, "$1")}</s> → {v.text.replace(/^.*(>\s*\d+%).*$/, "$1")}
                      </>
                    ) : (
                      `new · ${rule.condition}`
                    )}
                  </code>
                </p>
                <p className="font-mono text-xs text-sub">promoted by {v.promotedBy}</p>
              </li>
            );
          })}
        </ol>
      ) : null}
      {tab === "json" ? <CodeBlock label="Rule object" code={JSON.stringify(json, null, 2)} /> : null}
      {tab === "api" ? (
        <div>
          <Tabs label="Language" size="sm" value={api} onChange={setApi} items={["Python", "cURL", "MCP"].map((l, i) => ({ id: String(i) as "0" | "1" | "2", label: l }))} className="mb-3" />
          <CodeBlock label={["Python", "cURL", "MCP"][Number(api)]!} code={apiCode[Number(api)]!} />
        </div>
      ) : null}
    </SlideOver>
  );
}
