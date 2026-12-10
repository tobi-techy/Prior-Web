"use client";

import Link from "next/link";
import { useState } from "react";
import { DailyBars } from "@/components/charts/daily-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { Coin } from "@/components/ui/coin";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { Gate } from "@/components/data/screen-state";
import { isLive } from "@/lib/api/config";
import { signedPct } from "@/lib/api/map/common";
import { useEvalReport, useOverview } from "@/lib/hooks/data";
import { evidenceSentence, summariseEvidence } from "@/lib/overview-evidence";
import type { OverviewData } from "@/lib/types";
import { useConsole } from "@/lib/state/console-context";

type Range = "24h" | "7d" | "30d";
const STATS = ["Trades taken", "Trades skipped", "Win rate", "Losses avoided"];
const tone = (t?: string) => (t === "g" ? "text-win" : t === "r" ? "text-loss" : t === "b" ? "text-check" : t === "a" ? "text-warn" : "");

function OvButton({ children, primary, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex h-8 items-center rounded-lg border border-ln px-3 text-sm leading-none font-medium whitespace-nowrap transition-[background,opacity] max-[640px]:min-h-11 ${primary ? "border-ink bg-ink text-on-ink hover:opacity-90" : "bg-transparent text-ink hover:bg-soft"}`}
      {...rest}
    >
      {children}
    </button>
  );
}

function OvCard({ children, className = "", ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={`min-w-0 rounded-xl border border-ln p-6 max-[640px]:p-4 ${className}`} {...rest}>
      {children}
    </section>
  );
}

const H2 = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <h2 id={id} className="flex items-center gap-2 text-base leading-6 font-semibold tracking-[-0.2px] text-ink">
    {children}
  </h2>
);

/** Overview: calm by design. Stat strip, daily bars, health ring, what needs you, what changed, recent decisions. */
export function Overview() {
  const [range, setRange] = useState<Range>("7d");
  const r = useOverview(range);
  return <Gate r={r} title="Overview">{(o) => <OverviewView o={o} range={range} setRange={setRange} />}</Gate>;
}

function OverviewView({ o, range, setRange }: { o: OverviewData; range: Range; setRange: (r: Range) => void }) {
  const { openPanel, setAskOpen } = useConsole();
  const [approved, setApproved] = useState(false);
  const k = o.kpis;
  const needs = o.needs.map((n) =>
    n.id === "r21" && approved
      ? {
          ...n,
          title: "R-21 approved (sample)",
          detail: "Now active: skip coins with fewer than 500 holders after 10 min. Sample mode does not write this to an API.",
          actions: [{ label: "Open in Memory", action: "rule:R-21" }],
          done: true,
        }
      : { ...n, done: false },
  );
  const open = needs.filter((n) => !n.done).length;
  const evalReport = useEvalReport();
  const evidence = summariseEvidence(evalReport.data ?? null);
  const run = (a?: { action?: string }) => {
    if (!a?.action) return;
    if (a.action === "approve-r21") return setApproved(true);
    const [kind, id] = a.action.split(":");
    if (kind === "case" || kind === "rule") openPanel(kind, id!);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 pt-2 text-sm leading-5 tracking-[-0.1px] text-ink">
      <div className="stagger contents">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl leading-8 font-semibold tracking-[-0.4px] text-ink">
              Overview
            </h1>
            <p className="mt-1 text-sub">How your agent is doing over the {k.when}, and what needs you.</p>
          </div>
          <Tabs<Range>
            variant="sans"
            label="Range"
            value={range}
            onChange={setRange}
            items={[
              { id: "24h", label: "24H" },
              { id: "7d", label: "7D" },
              { id: "30d", label: "30D" },
            ]}
          />
        </div>

        <section aria-label="Key numbers" className="grid grid-cols-4 rounded-xl border border-ln max-[1080px]:grid-cols-2 max-[640px]:grid-cols-1">
          {STATS.map((s, i) => {
            const d = k.deltas?.[i];
            return (
              <div key={s} className="flex min-w-0 flex-col gap-2 border-ln p-6 max-[640px]:p-4 [&+&]:border-l max-[1080px]:[&:nth-child(3)]:border-l-0 max-[1080px]:[&:nth-child(n+3)]:border-t max-[640px]:[&+&]:border-t max-[640px]:[&+&]:border-l-0">
                <p className="text-sub">{s}</p>
                <p className="text-[32px] leading-10 font-semibold tracking-[-0.8px] tabular-nums">{k.values[i]}</p>
                <p className="flex justify-between gap-2 text-xs leading-4 text-sub">
                  <span>{k.when}</span>
                  {d ? <span className={`font-mono whitespace-nowrap ${d.good ? "text-win" : ""}`}>{d.text}</span> : null}
                </p>
              </div>
            );
          })}
        </section>

        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 max-[1080px]:grid-cols-1">
          <OvCard aria-labelledby="ovsv">
            <H2 id="ovsv">Money saved by skipping</H2>
            <p className="mt-1 text-sub">Each bar is one day: what the trades Prior told you to skip would have lost.</p>
            <p className="mt-4 text-[32px] leading-10 font-semibold tracking-[-0.8px] tabular-nums">{o.savedTotal}</p>
            <p className="font-mono text-xs text-win">{o.savedDelta}</p>
            {o.bars.length ? (
            <DailyBars
              data={o.bars}
              label={`Money saved per day: ${o.bars.map((b) => `${b.day} $${b.usd}`).join(", ")}`}
              tip={(d) => `${d.day} · $${d.usd} saved`}
            />
            ) : (
              <p className="mt-4 rounded-lg border border-dashed border-ln px-4 py-6 text-center text-sub">No skipped trade has settled in this window yet, so nothing is counted as saved.</p>
            )}
          </OvCard>
          <OvCard aria-labelledby="ovmh">
            <H2 id="ovmh">Memory health</H2>
            <div className="mt-4 flex items-center gap-5">
              {o.health.score != null ? <HealthRing score={o.health.score} /> : null}
              <div>
                <p className="text-base leading-6 font-semibold" title={o.health.scoreNote}>{o.health.label}</p>
                <p className="mt-1 text-sub">
                  {o.health.rulesActive} rules active · {approved ? 0 : o.health.waiting} waiting for you
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/console/memory" className="inline-flex h-8 items-center rounded-lg border border-ink bg-ink px-3 text-sm font-medium text-on-ink hover:opacity-90">
                Review rules
              </Link>
              {isLive ? null : <OvButton onClick={() => setAskOpen(true)}>Ask Prior</OvButton>}
            </div>
            <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 border-t border-dashed border-ln pt-4">
              {o.healthFacts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-sub">{f.label}</dt>
                  <dd className={`text-right tabular-nums ${f.tone === "warn" ? "text-warn" : ""}`}>{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 border-t border-dashed border-ln pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="lab">Evidence from Evals</p>
                <Link href="/console/evals" className="text-xs font-medium text-ink hover:underline hover:underline-offset-[3px]">
                  See the eval →
                </Link>
              </div>
              <p className="mt-1.5 text-ink">{evidenceSentence(evidence)}</p>
              {evidence.priorMean != null ? (
                <p className="mt-1 font-mono text-xs text-sub">
                  {evidence.scope === "holdout" ? "held out" : "all arms"} · Prior {signedPct(evidence.priorMean, 2)}
                  {evidence.baselineLabel && evidence.baselineMean != null ? ` vs ${evidence.baselineLabel} ${signedPct(evidence.baselineMean, 2)}` : ""}
                  {evidence.cases != null ? ` · n ${evidence.cases.toLocaleString("en-US")}` : ""}
                </p>
              ) : null}
            </div>
          </OvCard>
        </div>

        <div className="grid grid-cols-2 gap-6 max-[1080px]:grid-cols-1">
          <OvCard aria-label="Needs your input">
            <H2>
              <Icon name="warn" className="text-warn" />
              {open ? `${open} need your input` : "Nothing needs you"}
            </H2>
            <ul className="mt-2">
              {needs.map((n) => (
                <li key={n.id} className="border-ln py-4 last:pb-0 [&+li]:border-t">
                  <b className={`block font-semibold ${n.done ? "text-win" : ""}`}>{n.title}</b>
                  <p className="mt-0.5 text-sub">{n.detail}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {n.actions.map((a) =>
                      "href" in a && a.href ? (
                        <Link key={a.label} href={a.href} className="inline-flex h-8 items-center rounded-lg border border-ln px-3 text-sm font-medium hover:bg-soft">
                          {a.label}
                        </Link>
                      ) : (
                        <OvButton
                          key={a.label}
                          primary={"primary" in a ? a.primary : false}
                          title={a.action === "approve-r21" ? "Sample action: this console does not write to an API" : undefined}
                          onClick={() => run(a)}
                        >
                          {a.label}
                        </OvButton>
                      ),
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </OvCard>
          <OvCard aria-label="What's changed">
            <H2>
              <Icon name="list" className="text-check" />
              What&apos;s changed
            </H2>
            {o.changes.length ? null : <p className="mt-3 text-sub">No rule changed in this window.</p>}
            <ul className="mt-2">
              {o.changes.map((c) => (
                <li key={c.label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-4 border-ln py-4 last:pb-0 max-[640px]:grid-cols-1 max-[640px]:gap-0.5 [&+li]:border-t">
                  <span className="text-sub">{c.label}</span>
                  <p>{c.text}</p>
                </li>
              ))}
            </ul>
          </OvCard>
        </div>

        <section aria-labelledby="ovrd" className="min-w-0 rounded-xl border border-ln">
          <div className="px-6 pt-6 pb-4 max-[640px]:px-4">
            <H2 id="ovrd">Recent decisions</H2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_td:last-child]:text-right [&_th:first-child]:pl-6 [&_th:last-child]:pr-6 [&_th:last-child]:text-right">
              <thead>
                <tr>
                  {["Coin", "Decision", "Rule", "Result", "Time"].map((h) => (
                    <th key={h} scope="col" className="h-10 border-y border-ln px-4 text-left text-[13px] leading-none font-medium whitespace-nowrap text-sub">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {o.recent.map((r) => (
                  <tr key={r.id ?? r.token + r.time} className={`hover:bg-soft ${r.id ? "cursor-pointer" : ""}`} onClick={r.id ? () => openPanel("case", r.id!) : undefined}>
                    <td className="h-[52px] border-b border-ln px-4 whitespace-nowrap">
                      <span className="flex items-center gap-2.5 font-medium">
                        <Coin coin={r.coin} size={20} />${r.token}
                      </span>
                    </td>
                    <td className="h-[52px] border-b border-ln px-4">
                      <span
                        className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-medium ${r.decision === "Bought" ? "bg-win-bg text-sub" : r.decision === "Sized down" ? "bg-warn-bg text-sub" : "bg-soft text-sub"}`}
                      >
                        {r.decision}
                      </span>
                    </td>
                    <td className="h-[52px] border-b border-ln px-4">{r.rule ? <span className="chip">{r.rule}</span> : <span className="text-sub">none</span>}</td>
                    <td className="h-[52px] border-b border-ln px-4">
                      <span className={`font-mono text-[13px] tabular-nums ${tone(r.tone)}`}>{r.result}</span>
                    </td>
                    <td className="h-[52px] border-b border-ln px-4">
                      <span className="font-mono text-[13px] tabular-nums">{r.time}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-4 px-6 py-2 text-sub max-[640px]:px-4">
            <span>{o.totalDecisions} decisions</span>
            <Link href="/console/cases" className="min-h-8 text-sm leading-8 font-medium text-ink hover:underline hover:underline-offset-[3px]">
              View all cases →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
