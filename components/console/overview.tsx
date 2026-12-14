"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Coin } from "@/components/ui/coin";
import { CoinGeckoAttribution } from "@/components/ui/coingecko-attribution";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { Gate } from "@/components/data/screen-state";
import { priorClient } from "@/lib/api/client";
import { isLive, PAGE_LIMIT } from "@/lib/api/config";
import { PriorApiError } from "@/lib/api/errors";
import { money, signedPct } from "@/lib/api/map/common";
import { OVERVIEW_SAMPLE_CASES, SAMPLE_NOW, sampleChecks } from "@/lib/data/overview-sample";
import { useAgentName, useCases, useCheckBacks, useEvalReport, useHealth, useOverview, useRules } from "@/lib/hooks/data";
import { evidenceSentence, summariseEvidence, type EvidenceSummary } from "@/lib/overview-evidence";
import { RANGE_MS, RANGE_WORDS, buildModel, checkIndex, toTimelineCase, watDm, watHm, type Bucket, type OverviewModel, type TimelineCase } from "@/lib/overview/derive";
import { useConsole } from "@/lib/state/console-context";
import { asOfToIso, relative } from "@/lib/time";
import type { CheckBack, HealthStatus, OverviewData, OverviewRange, Resource, Rule, WindowExecutionQuality } from "@/lib/types";
import { DecisionTimeline, HATCH } from "./overview-timeline";
import { useDismiss } from "./use-dismiss";

/* ---------- data ---------- */

/** Live "now", set after mount so server and browser render the same first frame; the as-of cutoff wins when set. */
function useNow(asOf: string): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  if (asOf) return Date.parse(asOfToIso(asOf));
  return isLive ? now : SAMPLE_NOW;
}

interface Bundle {
  o: OverviewData;
  all: TimelineCase[];
  pageFull: boolean;
  now: number;
}

/** Overview's own data: the API overview for the range plus the case rows and check-backs the timeline is drawn from. */
function useBundle(range: OverviewRange): Resource<Bundle> {
  const { asOf } = useConsole();
  const o = useOverview(range);
  const cases = useCases(isLive);
  const cbs = useCheckBacks(isLive);
  const now = useNow(asOf);
  const all = useMemo(() => {
    if (!isLive) {
      const checks = sampleChecks(checkIndex(cbs.data?.all ?? []));
      return OVERVIEW_SAMPLE_CASES.map((c) => toTimelineCase(c, checks.get(c.id) ?? null)).filter((c): c is TimelineCase => !!c);
    }
    if (!cases.data) return undefined;
    // Check-backs only add detail; without them the cases still draw.
    const checks = checkIndex(cbs.data?.all ?? []);
    return cases.data.map((c) => toTimelineCase(c, checks.get(c.id) ?? null)).filter((c): c is TimelineCase => !!c);
  }, [cases.data, cbs.data]);
  const data = o.data && all && now != null ? { o: o.data, all, now, pageFull: isLive && (cases.data?.length ?? 0) >= PAGE_LIMIT } : undefined;
  return { data, isSample: o.isSample, loading: o.loading || cases.loading, error: o.error ?? cases.error, retry: () => (o.retry?.(), cases.retry?.()) };
}

/** Overview: what Prior decided in the window, how it turned out, and what needs you next. */
export function Overview() {
  const [range, setRange] = useState<OverviewRange>("30d");
  const r = useBundle(range);
  return <Gate r={r} title="Overview">{(b) => <OverviewView b={b} range={range} setRange={setRange} />}</Gate>;
}

/* ---------- small parts ---------- */

const num = (s: string | undefined) => {
  const n = Number((s ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const fmt = (n: number) => n.toLocaleString("en-US");
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const SHORT: Record<OverviewRange, string> = { "24h": "24h", "7d": "7d", "30d": "30d" };

const btn = "inline-flex h-9 items-center gap-2 rounded-lg border border-ln px-3 text-sm font-medium whitespace-nowrap text-ink transition-colors hover:bg-soft max-[640px]:min-h-11";
const card = "min-w-0 rounded-2xl border border-ln";

function StatusPill({ health, sample, empty }: { health: Resource<HealthStatus>; sample: boolean; empty: boolean }) {
  let tone = "bg-soft text-sub";
  let dot = "bg-sub";
  let text: string | null = null;
  if (sample) text = "Sample data";
  else if (health.error) [text, tone, dot] = ["API not answering", "bg-warn-bg text-warn", "bg-warn"];
  else if (health.data) {
    const h = health.data;
    if (h.casesRecorded === 0 || empty) text = "No data";
    else if (h.workerAlive) [text, tone, dot] = ["Loop running", "bg-win-bg text-win", "bg-win"];
    else [text, tone, dot] = ["Worker stale", "bg-warn-bg text-warn", "bg-warn"];
  }
  if (!text) return null;
  return (
    <span role="status" className={`inline-flex h-7 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-medium ${tone}`}>
      <i aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {text}
    </span>
  );
}

function Overflow({ onAsk }: { onAsk?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  return (
    <span ref={ref} className="relative">
      <button type="button" aria-label="More" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${btn} w-9 justify-center px-0 text-sub max-[640px]:w-11`}>
        <Icon name="dots" />
      </button>
      {open ? (
        <span role="menu" aria-label="More" className="pop top-[calc(100%+4px)] right-0 block w-48">
          <Link role="menuitem" href="/console/check-backs" className="mi">
            <Icon name="clock" className="text-sub" /> Open check-backs
          </Link>
          <Link role="menuitem" href="/console/memory" className="mi">
            <Icon name="memory" className="text-sub" /> Open memory
          </Link>
          {onAsk ? (
            <button role="menuitem" type="button" className="mi w-full" onClick={() => (close(), onAsk())}>
              <Icon name="sparkle" className="text-sub" /> Ask Prior
            </button>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <b className="font-semibold text-ink">{children}</b>;

function Headline({ m, skippedApi }: { m: OverviewModel; skippedApi: number | null }) {
  const words = RANGE_WORDS[m.range];
  if (!m.cases.length && !(skippedApi ?? 0)) return <>No trade reached Prior in the {words}.</>;
  const skipped = skippedApi ?? m.skipped;
  if (skipped > 0) {
    const settledSkips = m.avoided + m.missed;
    return (
      <>
        Prior skipped <B>{fmt(skipped)} {skipped === 1 ? "trade" : "trades"}</B> in the {words}.{" "}
        {m.avoided ? (
          <>
            <B>{fmt(m.avoided)}</B> would have lost.
          </>
        ) : settledSkips ? (
          <>
            None would have lost; <B>{fmt(m.missed)}</B> went up.
          </>
        ) : (
          <>
            <B>None</B> has settled yet.
          </>
        )}
      </>
    );
  }
  const s = m.counts.win + m.counts.loss;
  return (
    <>
      Prior took <B>{fmt(m.taken)} {m.taken === 1 ? "trade" : "trades"}</B> in the {words}.{" "}
      {s ? (
        <>
          <B>
            {fmt(m.counts.win)} of {fmt(s)}
          </B>{" "}
          settled as wins.
        </>
      ) : (
        <>
          <B>None</B> has settled yet.
        </>
      )}
    </>
  );
}

function Row({ lead, title, detail, meta, metaTone = "text-sub", onOpen, href, children, label }: { lead?: React.ReactNode; title: React.ReactNode; detail?: React.ReactNode; meta?: React.ReactNode; metaTone?: string; onOpen?: () => void; href?: string; children?: React.ReactNode; label: string }) {
  const body = (
    <>
      {lead ? <span className="mt-0.5 shrink-0">{lead}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink">{title}</span>
        {detail ? <span className="mt-0.5 block text-sub">{detail}</span> : null}
      </span>
      {meta ? <span className={`shrink-0 text-right font-mono text-xs leading-5 whitespace-nowrap ${metaTone}`}>{meta}</span> : null}
      <Icon name="right" className="mt-0.5 shrink-0 text-sub" />
    </>
  );
  const cls = "flex w-full min-h-14 items-start gap-3 px-6 py-3.5 text-left transition-colors hover:bg-soft focus-visible:bg-soft focus-visible:outline-none max-[640px]:px-4";
  return (
    <li className="border-t border-ln first:border-t-0">
      {href ? (
        <Link href={href} className={cls} aria-label={label}>
          {body}
        </Link>
      ) : (
        <button type="button" className={cls} onClick={onOpen} aria-label={label}>
          {body}
        </button>
      )}
      {children ? <div className="flex flex-wrap items-center justify-end gap-2 px-6 pb-4 max-[640px]:px-4">{children}</div> : null}
    </li>
  );
}

const Dot = ({ tone }: { tone: string }) => <i aria-hidden="true" className={`mt-1.5 block h-2 w-2 rounded-full ${tone}`} />;

/* ---------- needs you, recent, changed ---------- */

type Tab = "needs" | "recent" | "changed";

function ActivityCard({ b, m, rules, checkbacks }: { b: Bundle; m: OverviewModel; rules: Rule[]; checkbacks: CheckBack[] }) {
  const { openPanel, writes } = useConsole();
  const { mutate } = useSWRConfig();
  const [tab, setTab] = useState<Tab>("needs");
  const [decided, setDecided] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const proposed = rules.filter((r) => r.status === "proposed");
  const review = b.all.filter((c) => c.needsReview && c.decidedMs <= b.now).sort((a, z) => z.decidedMs - a.decidedMs).slice(0, 4);
  const late = checkbacks.filter((c) => c.status === "Overdue").length || m.overdue;
  const apiNeeds = isLive ? b.o.needs.filter((n) => !/rule|check-?back/i.test(n.title)) : [];
  const needsCount = proposed.filter((r) => !decided[r.id]).length + review.length + (late ? 1 : 0) + apiNeeds.length;

  const decide = async (r: Rule, verb: "approve" | "reject") => {
    if (!isLive) return setDecided((d) => ({ ...d, [r.id]: verb === "approve" ? "Approved, now active" : "Denied" }));
    setBusy(r.id);
    try {
      await priorClient(`/v1/rules/${encodeURIComponent(r.id)}/${verb}`, { method: "POST", body: {} });
      setDecided((d) => ({ ...d, [r.id]: verb === "approve" ? "Approved, now active" : "Denied" }));
      await mutate((k) => typeof k === "string" && (k.startsWith("rules|") || k.startsWith("overview|") || k.startsWith("memoryGraph|")));
    } catch (e) {
      setDecided((d) => ({ ...d, [r.id]: e instanceof PriorApiError ? e.plain : "That did not go through" }));
    } finally {
      setBusy(null);
    }
  };

  const recent = [...m.cases].reverse().slice(0, 8);
  const summary =
    tab === "needs"
      ? needsCount
        ? `${needsCount} ${needsCount === 1 ? "thing needs" : "things need"} you, newest first.`
        : "Nothing needs you right now."
      : tab === "recent"
        ? `Newest ${recent.length} of ${fmt(m.cases.length)} decisions in the ${RANGE_WORDS[m.range]}.`
        : "How memory moved in this window.";

  return (
    <section aria-label="Activity" className={`${card} flex flex-col`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-4 max-[640px]:px-4">
        <p className="min-w-0 text-sub">{summary}</p>
        <Tabs<Tab>
          variant="sans"
          label="Activity"
          value={tab}
          onChange={setTab}
          className="max-[640px]:[&>button]:min-h-11"
          items={[
            { id: "needs", label: needsCount ? `Needs you · ${needsCount}` : "Needs you" },
            { id: "recent", label: "Recent decisions" },
            { id: "changed", label: "What changed" },
          ]}
        />
      </div>
      <div className="border-t border-ln" role="tabpanel" aria-label={tab === "needs" ? "Needs you" : tab === "recent" ? "Recent decisions" : "What changed"}>
        {tab === "needs" ? (
          needsCount || Object.keys(decided).length ? (
            <ul>
              {proposed.map((r) => {
                const done = decided[r.id];
                return (
                  <Row
                    key={r.id}
                    label={`Open rule ${r.id}`}
                    lead={<Dot tone={done ? "bg-win" : "bg-review"} />}
                    title={done ? `${r.id} · ${done}` : `Approve ${r.id}?`}
                    detail={r.sentence}
                    meta={done ? null : writes ? `${fmt(r.n)} cases` : "Approve in CLI"}
                    onOpen={() => openPanel("rule", r.id)}
                  >
                    {writes && !done ? (
                      <>
                        <button type="button" disabled={busy === r.id} onClick={() => void decide(r, "reject")} className={btn}>
                          Deny
                        </button>
                        <button type="button" disabled={busy === r.id} onClick={() => void decide(r, "approve")} className={`${btn} border-ink bg-ink text-on-ink hover:bg-ink hover:opacity-90`}>
                          <Icon name="check" size={14} /> Approve {r.id}
                        </button>
                      </>
                    ) : null}
                  </Row>
                );
              })}
              {review.map((c) => (
                <Row
                  key={c.id}
                  label={`Open case ${c.token}`}
                  lead={<Dot tone="bg-review" />}
                  title={`$${c.token} needs review`}
                  detail={`${c.taken ? "Taken" : "Skipped"} ${c.check?.handle ? `under ${c.check.handle}` : "with no rule"}; open the case to see what was flagged.`}
                  meta={`${watDm(c.decidedMs)} ${watHm(c.decidedMs)}`}
                  onOpen={() => openPanel("case", c.id)}
                />
              ))}
              {late ? (
                <Row
                  label="Open check-backs"
                  lead={<Dot tone="bg-warn" />}
                  title={`${late} ${late === 1 ? "check-back is" : "check-backs are"} running late`}
                  detail="They retry on their own; open them to see why."
                  meta="Overdue"
                  metaTone="text-warn"
                  href="/console/check-backs"
                />
              ) : null}
              {apiNeeds.map((n) => (
                <Row key={n.id} label={n.title} lead={<Dot tone="bg-sub" />} title={n.title} detail={n.detail} href={n.actions[0]?.href ?? "/console/cases"} />
              ))}
            </ul>
          ) : (
            <p className="px-6 py-8 text-sub max-[640px]:px-4">Prior flags a proposed rule to approve or a case to review here. Nothing is waiting.</p>
          )
        ) : null}
        {tab === "recent" ? (
          recent.length ? (
            <ul>
              {recent.map((c) => {
                const loss = c.bucket === "loss" || c.skip === "missed";
                const pend = c.bucket === "pending";
                const res = pend ? "Checking back" : c.skip === "avoided" ? `Avoided ${c.pnlUsd != null ? usd(Math.abs(c.pnlUsd)) : ""}` : c.skip === "missed" ? `Missed ${c.pnlUsd != null ? usd(Math.abs(c.pnlUsd)) : ""}` : c.pnlUsd != null ? `${c.pnlUsd >= 0 ? "+" : "−"}${usd(Math.abs(c.pnlUsd))}` : c.outcome;
                return (
                  <Row
                    key={c.id}
                    label={`Open case ${c.token}`}
                    lead={<Coin coin={c.coin} size={20} />}
                    title={`${c.taken ? (c.decision === "Sized down" ? "Sized down" : "Took") : "Skipped"} $${c.token}`}
                    detail={c.check?.handle ? `Decided by ${c.check.handle}` : "No rule fired"}
                    meta={
                      <>
                        {res.trim()}
                        <span className="block text-sub">{watHm(c.decidedMs)}</span>
                      </>
                    }
                    metaTone={loss ? "text-loss" : pend ? "text-check" : "text-sub"}
                    onOpen={() => {
                      // Open the case panel in place.
                      openPanel("case", c.id);
                    }}
                  />
                );
              })}
            </ul>
          ) : (
            <p className="px-6 py-8 text-sub max-[640px]:px-4">No decision in the {RANGE_WORDS[m.range]}.</p>
          )
        ) : null}
        {tab === "changed" ? (
          b.o.changes.length ? (
            <ul>
              {b.o.changes.map((c) => (
                <Row key={c.label + c.text} label={`${c.label}: ${c.text}. Open memory`} title={c.text} detail={c.label} href="/console/memory" />
              ))}
            </ul>
          ) : (
            <p className="px-6 py-8 text-sub max-[640px]:px-4">No rule changed in this window.</p>
          )
        ) : null}
      </div>
      <div className="mt-auto flex items-center justify-between gap-4 border-t border-ln px-6 py-3 text-sub max-[640px]:px-4">
        <span className="font-mono text-xs">{fmt(isLive ? b.o.totalDecisions : m.cases.length)} decisions in the {SHORT[m.range]} window</span>
        <Link href="/console/cases" className="inline-flex min-h-8 items-center text-sm font-medium text-ink hover:underline hover:underline-offset-[3px] max-[640px]:min-h-11">
          View all cases →
        </Link>
      </div>
    </section>
  );
}

/* ---------- outcomes ---------- */

const MIX: { id: Bucket; label: string; swatch: string }[] = [
  { id: "win", label: "Wins", swatch: "bg-win" },
  { id: "loss", label: "Losses", swatch: "bg-loss" },
  { id: "skip", label: "Skips", swatch: "bg-strong" },
  { id: "pending", label: "Checking back", swatch: "" },
];

function Swatch({ b, className = "h-2.5 w-2.5 rounded-[3px]" }: { b: Bucket; className?: string }) {
  const s = MIX.find((x) => x.id === b)!;
  return <i aria-hidden="true" className={`inline-block shrink-0 ${className} ${s.swatch} ${b === "pending" ? "border border-check/60" : ""}`} style={b === "pending" ? HATCH : undefined} />;
}

/** Same numbers for the window before this one, for sample mode's comparisons. */
function sampleDeltas(b: Bundle, m: OverviewModel) {
  const prev = buildModel(b.all, m.range, m.now - RANGE_MS[m.range]);
  const d = (a: number, z: number) => `${a > z ? "▲" : a < z ? "▼" : "·"} ${fmt(Math.abs(a - z))}`;
  return [
    `${d(m.taken, prev.taken)} vs prior ${SHORT[m.range]}`,
    `${d(m.skipped, prev.skipped)} vs prior ${SHORT[m.range]}`,
    m.winRate != null && prev.winRate != null ? `${m.winRate >= prev.winRate ? "▲" : "▼"} ${Math.abs(m.winRate - prev.winRate).toFixed(1)} pts vs prior` : null,
    `${m.avoidedUsd >= prev.avoidedUsd ? "▲" : "▼"} ${usd(Math.abs(m.avoidedUsd - prev.avoidedUsd))} vs prior`,
  ];
}

function OutcomesCard({ b, m }: { b: Bundle; m: OverviewModel }) {
  const k = b.o.kpis;
  const total = isLive ? b.o.totalDecisions : m.cases.length;
  const sd = isLive ? null : sampleDeltas(b, m);
  const liveDelta = (i: number) => k.deltas?.[i]?.text ?? null;
  const settledTakes = m.counts.win + m.counts.loss;
  const stats = isLive
    ? [
        { label: "Trades taken", value: k.values[0] ?? "—", ctx: `of ${fmt(total)} decisions`, sub: liveDelta(0) },
        { label: "Trades skipped", value: k.values[1] ?? "—", ctx: `of ${fmt(total)} decisions`, sub: liveDelta(1) },
        { label: "Win rate", value: k.values[2] ?? "—", ctx: settledTakes ? `${fmt(m.counts.win)} of ${fmt(settledTakes)} settled` : "none settled yet", sub: liveDelta(2) },
        { label: "Losses avoided", value: k.values[3] ?? "—", ctx: `${fmt(m.avoided)} skips would have lost`, sub: liveDelta(3) },
      ]
    : [
        { label: "Trades taken", value: fmt(m.taken), ctx: `of ${fmt(total)} decisions`, sub: sd![0] },
        { label: "Trades skipped", value: fmt(m.skipped), ctx: `of ${fmt(total)} decisions`, sub: sd![1] },
        { label: "Win rate", value: m.winRate != null ? `${m.winRate.toFixed(0)}%` : "—", ctx: settledTakes ? `${fmt(m.counts.win)} of ${fmt(settledTakes)} settled` : "none settled yet", sub: sd![2] },
        { label: "Losses avoided", value: usd(m.avoidedUsd), ctx: `${fmt(m.avoided)} skips would have lost`, sub: sd![3] },
      ];
  const n = m.cases.length;
  return (
    <section aria-label="Key numbers" className={`${card} p-6 max-[640px]:p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base leading-6 font-semibold tracking-[-0.2px] text-ink">Outcomes</h2>
        <span className="text-sub">{RANGE_WORDS[m.range].replace(/^./, (c) => c.toUpperCase())}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-y-5">
        {stats.map((s, i) => (
          <div key={s.label} className={`min-w-0 border-ln ${i % 2 ? "border-l pl-5" : "pr-5"}`}>
            <dt className="text-sub">{s.label}</dt>
            <dd className="mt-1 text-2xl leading-8 font-semibold tracking-[-0.5px] text-ink tabular-nums">{s.value}</dd>
            <dd className="mt-0.5 font-mono text-[11px] leading-4 text-sub">{s.ctx}</dd>
            {s.sub ? <dd className="font-mono text-[11px] leading-4 text-sub">{s.sub}</dd> : null}
          </div>
        ))}
      </dl>
      <div className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={MIX.map((x) => `${x.label} ${m.counts[x.id]}`).join(", ")}>
        {n ? (
          MIX.filter((x) => m.counts[x.id]).map((x) => (
            <span key={x.id} className={`h-full rounded-full ${x.swatch}`} style={{ flexGrow: m.counts[x.id], ...(x.id === "pending" ? HATCH : null) }} />
          ))
        ) : (
          <span className="h-full flex-1 rounded-full bg-soft" />
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sub">
        {MIX.map((x) => (
          <li key={x.id} className="flex items-center gap-1.5">
            <Swatch b={x.id} />
            {x.label} <span className="font-mono text-xs text-ink">{fmt(m.counts[x.id])}</span>
          </li>
        ))}
      </ul>
      {!m.complete ? <p className="mt-3 text-xs text-sub">The bar counts the newest {PAGE_LIMIT} cases; older ones in this window are not drawn.</p> : null}
    </section>
  );
}

/* ---------- memory waffle ---------- */

const WAFFLE_MAX = 300;

/** The fill cost the window hides: slippage against CoinGecko's minute candle, plus the fees paid. */
function ExecutionCostCard({ q }: { q: WindowExecutionQuality | null | undefined }) {
  if (!q || !q.fills) return null;
  const waiting = q.pending + q.notMeasured;
  const measured = q.measured;
  return (
    <section aria-label="Execution cost" className={`${card} p-6 max-[640px]:p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base leading-6 font-semibold tracking-[-0.2px] text-ink">Execution cost</h2>
        <span className="text-sub">Last 7 days</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-y-5">
        <div className="min-w-0 border-ln pr-5">
          <dt className="text-sub">Median slippage</dt>
          <dd className="mt-1 text-2xl leading-8 font-semibold tracking-[-0.5px] text-ink tabular-nums">
            {q.medianSlippageBps == null ? "—" : `${q.medianSlippageBps > 0 ? "+" : q.medianSlippageBps < 0 ? "−" : ""}${Math.abs(q.medianSlippageBps).toFixed(1)} bps`}
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] leading-4 text-sub">fill vs the minute&apos;s close</dd>
        </div>
        <div className="min-w-0 border-l border-ln pl-5">
          <dt className="text-sub">Hidden cost</dt>
          <dd className="mt-1 text-2xl leading-8 font-semibold tracking-[-0.5px] text-ink tabular-nums">{q.totalHiddenCostUsd == null ? "—" : money(q.totalHiddenCostUsd)}</dd>
          <dd className="mt-0.5 font-mono text-[11px] leading-4 text-sub">slippage + fees</dd>
        </div>
      </dl>
      <p className="mt-4 text-sub">
        <span className="font-mono text-ink">{fmt(measured)}</span> of <span className="font-mono">{fmt(q.fills)}</span> fills measured
        {waiting ? ` · ${fmt(waiting)} waiting on a candle` : ""}
      </p>
      <p className="mt-2 text-[11px] leading-4 text-sub">
        <CoinGeckoAttribution />
      </p>
    </section>
  );
}

function MemoryCard({ b, m, evidence }: { b: Bundle; m: OverviewModel; evidence: EvidenceSummary }) {
  const { openPanel } = useConsole();
  const order: Bucket[] = ["win", "loss", "skip", "pending"];
  const cells = order.flatMap((k) => m.cases.filter((c) => c.bucket === k)).slice(0, WAFFLE_MAX);
  const next = m.nextCheckMin;
  const nextText = next == null ? "No check-back is waiting" : next < 60 ? `Next check-back in ${next}m` : `Next check-back in ${relative(new Date(m.now + next * 60_000).toISOString(), m.now).replace(/^in /, "")}`;
  return (
    <section aria-label="Memory health" className={`${card} flex flex-col p-6 max-[640px]:p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base leading-6 font-semibold tracking-[-0.2px] text-ink">Memory</h2>
        <span className="text-sub">
          <span className="font-mono text-ink">{fmt(m.settled)}</span> of <span className="font-mono">{fmt(m.cases.length)}</span> settled
        </span>
      </div>
      <p className="mt-1 text-sub">One square per case in the window. Losses become rules, wins become playbooks.</p>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_150px] gap-6 max-[640px]:grid-cols-1">
        {cells.length ? (
          <div className="grid content-start gap-[3px]" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(11px, 1fr))" }} aria-hidden="true">
            {cells.map((c) => (
              <button
                key={c.id}
                type="button"
                tabIndex={-1}
                title={`$${c.token} · ${watDm(c.decidedMs)} ${watHm(c.decidedMs)} WAT`}
                onClick={() => openPanel("case", c.id)}
                className={`aspect-square rounded-[3px] transition-opacity hover:opacity-70 ${c.bucket === "win" ? "bg-win" : c.bucket === "loss" ? "bg-loss" : c.bucket === "skip" ? "bg-strong" : "border border-check/60"}`}
                style={c.bucket === "pending" ? HATCH : undefined}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-ln px-4 py-6 text-center text-sub">No case in this window yet.</p>
        )}
        <ul className="flex flex-col gap-2.5 text-sub max-[640px]:grid max-[640px]:grid-cols-2">
          {MIX.map((x) => (
            <li key={x.id} className="flex items-center gap-2">
              <Swatch b={x.id} />
              <span className="flex-1">{x.label}</span>
              <span className="font-mono text-xs text-ink">{fmt(m.counts[x.id])}</span>
            </li>
          ))}
        </ul>
      </div>
      {m.cases.length > WAFFLE_MAX ? <p className="mt-2 text-xs text-sub">Showing {WAFFLE_MAX} of {fmt(m.cases.length)} cases.</p> : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <p className="flex min-w-0 items-start gap-2 text-sub">
          <Icon name="info" className={`mt-0.5 shrink-0 ${m.overdue ? "text-warn" : "text-check"}`} />
          <span>
            {nextText}
            {m.overdue ? <span className="text-warn"> · {m.overdue} running late</span> : null}
            <span className="block text-xs">{b.o.health.label}</span>
          </span>
        </p>
        <Link href="/console/check-backs" className={btn}>
          <Icon name="clock" className="text-sub" /> Open check-backs
        </Link>
      </div>
      <div className="mt-5 border-t border-dashed border-ln pt-4">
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
    </section>
  );
}

/* ---------- page ---------- */

function OverviewView({ b, range, setRange }: { b: Bundle; range: OverviewRange; setRange: (r: OverviewRange) => void }) {
  const { openPanel, setAskOpen } = useConsole();
  // The fill-cost card is always the last 7 days, whatever window the timeline is on.
  const week = useOverview("7d");
  const agent = useAgentName();
  const health = useHealth();
  const rules = useRules();
  const cbs = useCheckBacks(isLive);
  // The latest eval's holdout verdict, so Overview answers "does Prior help?" in place;
  // the Memory waffle now carries the health line, so there is no second health card to hold it.
  const evidence = summariseEvidence(useEvalReport().data ?? null);
  const m = useMemo(() => buildModel(b.all, range, b.now, b.pageFull), [b.all, range, b.now, b.pageFull]);
  const skippedApi = isLive ? num(b.o.kpis.values[1]) : null;
  const last = m.lastDecisionMs;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 pt-2 text-sm leading-5 tracking-[-0.1px] text-ink">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-[520px]">
          <p className="mb-2 text-xs font-medium text-sub">Overview</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="max-w-[720px] text-[24px] leading-[32px] font-medium tracking-[-0.5px] text-sub max-[640px]:text-[20px] max-[640px]:leading-7">
              <Headline m={m} skippedApi={skippedApi} />
            </h1>
            <StatusPill health={health} sample={!isLive} empty={!b.all.length} />
          </div>
          <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sub">
            <li className="flex items-center gap-1.5">
              <Icon name="subjects" /> {agent}
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="clock" />
              {last ? (
                <span>
                  Last decision <span className="font-mono text-tx">{watDm(last)} {watHm(last)}</span> · {relative(new Date(last).toISOString(), b.now)}
                </span>
              ) : (
                "No decision yet"
              )}
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="cases" />
              <span>
                <span className="font-mono text-tx">{fmt(isLive ? b.o.totalDecisions : m.cases.length)}</span> cases in {SHORT[range]}
              </span>
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="memory" />
              <span>
                <span className="font-mono text-tx">{fmt(b.o.health.rulesActive)}</span> rules active
              </span>
            </li>
          </ul>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/console/evals" className={btn}>
            <Icon name="playground" className="text-sub" /> Open replay
          </Link>
          <Link href="/console/cases" className={btn}>
            <Icon name="cases" className="text-sub" /> Open cases
          </Link>
          <Overflow onAsk={isLive ? undefined : () => setAskOpen(true)} />
        </div>
      </header>

      <DecisionTimeline model={m} range={range} setRange={setRange} onOpen={(id) => openPanel("case", id)} />

      <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start gap-6 max-[1080px]:grid-cols-1">
        <ActivityCard b={b} m={m} rules={rules.data ?? []} checkbacks={cbs.data?.all ?? []} />
        <div className="flex min-w-0 flex-col gap-6">
          <OutcomesCard b={b} m={m} />
          <ExecutionCostCard q={week.data?.executionQuality} />
          <MemoryCard b={b} m={m} evidence={evidence} />
        </div>
      </div>
    </div>
  );
}
