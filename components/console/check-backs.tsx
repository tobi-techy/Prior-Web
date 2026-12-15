"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Gate } from "@/components/data/screen-state";
import { useViewScroller, VirtualRows } from "@/components/data/virtual-rows";
import { OpBadge, type OpTone } from "@/components/ui/badge";
import { Coin } from "@/components/ui/coin";
import { Icon } from "@/components/ui/icon";
import { Stat, StatStrip } from "@/components/ui/stat";
import { LinkRow, OpTable } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Term } from "@/components/ui/term";
import { OUTCOME_HELP, OUTCOME_PLAIN } from "@/lib/data/checkbacks";
import { pctS, price, usd } from "@/lib/evidence";
import { useCheckBacks, type CheckBackLists } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import type { CheckBack, CheckBackOutcome, Decision, TradeVenue } from "@/lib/types";
import { relative } from "@/lib/time";
import { useViewMode } from "@/lib/view-mode";
import { Dropdown } from "./dropdown";
import { Page, PageHeader } from "./page-header";
import { ViewModeToggle } from "./view-mode-toggle";

type F = "pending" | "settled" | "all";

export const OUTCOME_TONE_CB: Record<CheckBackOutcome, OpTone> = { saved: "g", correct_take: "g", missed: "", bad_take: "r" };

/** Status or outcome pill for a check-back. Blue = still checking back, amber = late. */
export function CheckBackBadge({ c }: { c: CheckBack }) {
  if (c.outcome) return <OpBadge tone={OUTCOME_TONE_CB[c.outcome]}>{OUTCOME_PLAIN[c.outcome]}</OpBadge>;
  return <OpBadge tone={c.status === "Overdue" ? "a" : "b"}>{c.status}</OpBadge>;
}

/** Short "who decided" label: R-14, P-02, screen, or a neighbour case. */
export function decidedShort(c: CheckBack, dev: boolean) {
  const [kind, handle] = c.decidedBy.handle.split(":") as [string, string];
  if (dev) return c.decidedBy.handle;
  if (kind === "rule" || kind === "playbook") return handle;
  if (kind === "screen") return "a screen";
  if (kind === "agent") return "the agent";
  return "a similar trade";
}

const verbFor = (d: Decision) => (d === "Skip" ? "Skipped" : d === "Sized down" ? "Bought less" : "Bought");

/**
 * Effects under a dollar keep their cents; rounding them to "$0" hides the only thing they say.
 * Below half a cent there is no dollar story to tell, so the cell says so instead of "−$0.00".
 */
const effect = (n: number) => {
  if (Math.abs(n) < 0.005) return "—";
  return Math.abs(n) < 1 ? `${n < 0 ? "−" : "+"}$${Math.abs(n).toFixed(2)}` : usd(n);
};

/** Check-backs: Prior revisits every trade, skips included, and settles it against SOL. */
export function CheckBacks() {
  const r = useCheckBacks();
  return <Gate r={r} title="Check-backs">{(lists) => <CheckBacksView lists={lists} />}</Gate>;
}

function CheckBacksView({ lists }: { lists: CheckBackLists }) {
  const { openPanel } = useConsole();
  const scroller = useViewScroller();
  const { dev } = useViewMode();
  const [f, setF] = useState<F>(() => (lists.pending.length ? "pending" : "all"));
  const [decision, setDecision] = useState<"" | Decision>("");
  const [outcome, setOutcome] = useState<"" | CheckBackOutcome>("");
  const [venue, setVenue] = useState<"" | TradeVenue | string>("");
  const pending = lists.pending;
  const settled = lists.settled;
  const data = lists.all;
  const venues = useMemo(() => [...new Set(data.map((c) => c.venue))].sort(), [data]);
  const decisions = useMemo(() => [...new Set(data.map((c) => c.decision))], [data]);

  const sum = (xs: CheckBack[]) => xs.filter((c) => c.effectUsd != null).reduce((a, c) => a + (c.effectUsd as number), 0);
  const unpriced = settled.filter((c) => c.effectUsd == null).length;
  const savedUsd = sum(settled.filter((c) => c.outcome === "saved"));
  const missedUsd = sum(settled.filter((c) => c.outcome === "missed"));
  const madeUsd = sum(settled.filter((c) => c.outcome === "correct_take"));
  const lostUsd = sum(settled.filter((c) => c.outcome === "bad_take"));
  const skips = settled.filter((c) => c.decision === "Skip");
  const skipsRight = skips.filter((c) => c.outcome === "saved").length;
  const next = [...pending].filter((c) => c.dueInMin > 0).sort((a, b) => a.dueInMin - b.dueInMin)[0];
  const overdue = pending.filter((c) => c.status === "Overdue");
  // A failing CoinGecko read is the usual reason a check-back goes overdue. Say so with the
  // source's own error instead of leaving the row silent.
  const sourceError = data.find((c) => c.lastError && /coingecko|401|403|429|rate|price_source/i.test(c.lastError))?.lastError ?? null;

  const rows = useMemo(
    // The API orders each list; the tab picks between them and the filters narrow what it sent.
    () =>
      (f === "settled" ? settled : f === "pending" ? pending : data)
        .filter((c) => !decision || c.decision === decision)
        .filter((c) => !outcome || c.outcome === outcome)
        .filter((c) => !venue || c.venue === venue),
    [settled, pending, data, f, decision, outcome, venue],
  );
  const filtered = decision || outcome || venue;

  return (
    <Page>
      <PageHeader title="Check-backs" sub="Prior returns to every decision, including the trades it refused, and scores it against simply holding SOL.">
        <ViewModeToggle />
      </PageHeader>
      <p className="mb-4 max-w-[860px] text-xl leading-7 font-medium tracking-[-0.3px] text-sub">
        <b className="font-medium text-ink">{pending.length} pending</b>
        {next ? (
          <>
            , next at <b className="font-mono font-medium text-ink">{next.dueAt.replace(/^\w+ \d+ \w+ /, "")}</b>
          </>
        ) : null}
        . Settled skips <b className="font-medium text-ink">saved {usd(savedUsd, false)}</b> and missed <b className="font-medium text-ink">{usd(Math.abs(missedUsd), false)}</b>; trades made{" "}
        <b className="font-medium text-ink">{usd(madeUsd, false)}</b> and lost <b className="font-medium text-ink">{usd(Math.abs(lostUsd), false)}</b>.
        {unpriced ? ` ${unpriced} settled ${unpriced === 1 ? "row came" : "rows came"} back without a dollar effect and ${unpriced === 1 ? "is" : "are"} left out of these totals.` : null}
      </p>
      {sourceError ? (
        <div role="status" className="mb-4 rounded-[10px] border border-warn/40 bg-warn-bg px-3.5 py-3 text-sm text-ink">
          <b className="font-medium">CoinGecko reads are failing.</b> {sourceError}. The worker retries on its own;
          set <span className="font-mono text-xs">COINGECKO_API_KEY</span> and a{" "}
          <span className="font-mono text-xs">COINGECKO_TIER</span> the key answers on (or wait out the rate limit),
          then the next read settles these rows.
        </div>
      ) : null}
      <StatStrip label="Check-backs at a glance" className="mb-4">
        <Stat size="sm" label="Pending" value={pending.length} context={next ? `next ${next.due}` : "none due"} />
        <Stat size="sm" label="Settled" value={settled.length} context={`${skips.length} skips, ${settled.length - skips.length} trades`} />
        <Stat size="sm" label="Skips proved right" value={`${skipsRight} of ${skips.length}`} tone="win" context={`${skips.length - skipsRight} runner missed, ${usd(Math.abs(missedUsd), false)}`} />
        <Stat size="sm" label="Overdue" value={overdue.length} tone={overdue.length ? "warn" : undefined} context={overdue.length ? "price source retrying" : "all on time"} />
      </StatStrip>

      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Tabs<F>
          variant="sans"
          label="Status"
          value={f}
          onChange={setF}
          items={[
            { id: "pending", label: `Pending · ${pending.length}` },
            { id: "settled", label: `Settled · ${settled.length}` },
            { id: "all", label: `All · ${data.length}` },
          ]}
        />
        <Dropdown<"" | Decision>
          menuLabel="Decision"
          label={decision || "Any decision"}
          value={decision}
          onChange={setDecision}
          options={[{ id: "", label: "Any decision" }, ...decisions.map((d) => ({ id: d, label: d }))]}
        />
        <Dropdown<"" | CheckBackOutcome>
          menuLabel="Outcome"
          label={outcome ? OUTCOME_PLAIN[outcome] : "Any outcome"}
          value={outcome}
          onChange={setOutcome}
          options={[{ id: "", label: "Any outcome" }, ...(Object.keys(OUTCOME_PLAIN) as CheckBackOutcome[]).map((o) => ({ id: o, label: OUTCOME_PLAIN[o] }))]}
        />
        <Dropdown<"" | TradeVenue | string>
          menuLabel="Venue"
          label={venue || "Any venue"}
          value={venue}
          onChange={setVenue}
          options={[{ id: "", label: "Any venue" }, ...venues.map((v) => ({ id: v, label: v }))]}
        />
        {filtered ? (
          <button type="button" className="text-xs text-sub underline underline-offset-2 hover:text-ink" onClick={() => (setDecision(""), setOutcome(""), setVenue(""))}>
            Clear filters
          </button>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-sub">
          <Icon name="sort" size={14} />
          {f === "settled" ? "Most recently checked first, as the API returns them" : "Soonest due first, as the API returns them"}
          {lists.more ? " · the first page the API sent" : ""}
        </span>
      </div>

      <OpTable>
        <thead>
          <tr>
            <th>Trade</th>
            <th>What Prior did</th>
            <th className="n">
              <Term k="horizon">Horizon</Term>
            </th>
            <th className="max-[1200px]:hidden">Progress</th>
            <th className="n">Due</th>
            <th className="n max-[1500px]:hidden">Price</th>
            <th className="n max-[1500px]:hidden">Move</th>
            <th className="n">
              <Term k="excess" align="right">
                vs SOL
              </Term>
            </th>
            <th>Outcome</th>
            <th className="n">Effect</th>
            <th aria-label="Open" />
          </tr>
        </thead>
        <tbody>
          <VirtualRows rows={rows} scrollRef={scroller} rowHeight={58} cols={11} render={(c) => (
            <LinkRow key={c.id} onOpen={() => openPanel("checkback", c.id)} aria-label={`Open ${c.token} check-back`}>
              <td>
                <span className="flex items-center gap-2.5">
                  <Coin coin={c.coin} />
                  <span>
                    <b className="font-medium text-ink">${c.token}</b>
                    <small className="block text-xs leading-4 text-sub">
                      {c.venue} · {c.side} {c.sizeUsd != null ? <span className="font-mono">${c.sizeUsd}</span> : null}
                    </small>
                  </span>
                </span>
              </td>
              <td>
                <span className="text-ink">{verbFor(c.decision)}</span>
                <small className={`cut text-xs leading-4 text-sub ${dev ? "font-mono" : ""}`} style={{ "--cut": "180px" } as CSSProperties} title={c.decidedBy.handle}>
                  by {decidedShort(c, dev)}
                </small>
              </td>
              <td className="n">{c.horizon}</td>
              <td className="max-[1200px]:hidden">
                <span className="mr-2 inline-block h-1 w-[64px] overflow-hidden rounded-sm bg-ln align-middle">
                  <i className={`block h-full ${c.status === "Overdue" ? "bg-warn" : c.status === "Settled" ? "bg-sub" : "bg-check"}`} style={{ width: `${c.progress}%` }} />
                </span>
                <span className="font-mono text-xs">{c.progress}%</span>
                {c.source ? (
                  <small className="cut font-mono text-[11px] leading-3 text-sub" style={{ "--cut": "140px" } as CSSProperties} title={c.source}>
                    via {c.source}
                  </small>
                ) : null}
              </td>
              <td className={`n ${c.status === "Overdue" ? "text-warn" : ""}`}>
                {c.due}
                {c.attempts ? (
                  <small className="cut text-[11px] leading-3 text-sub" style={{ "--cut": "150px" } as CSSProperties} title={`${c.attempts} ${c.attempts === 1 ? "attempt" : "attempts"}${c.nextRetryAt ? `, next retry ${relative(c.nextRetryAt)}` : ""}`}>
                    {c.attempts} {c.attempts === 1 ? "attempt" : "attempts"}
                    {c.nextRetryAt ? ` · retry ${relative(c.nextRetryAt)}` : ""}
                  </small>
                ) : null}
                {c.lastError ? (
                  <small className="cut text-[11px] leading-3 text-loss" style={{ "--cut": "150px" } as CSSProperties} title={c.lastError}>
                    {c.lastError}
                  </small>
                ) : null}
              </td>
              <td className="n max-[1500px]:hidden">
                <span className="text-ink">{price(c.price.decision)}</span>
                <small className="block font-mono text-[11px] leading-3 text-sub">→ {price(c.price.settle ?? c.price.now)}</small>
              </td>
              <td className="n max-[1500px]:hidden">
                <span className={c.tokenMovePct == null ? "text-sub" : c.tokenMovePct >= 0 ? "text-win" : "text-loss"}>
                  {c.tokenMovePct == null ? "—" : pctS(c.tokenMovePct)}
                </span>
                <small className="block font-mono text-[11px] leading-3 text-sub">SOL {c.solMovePct == null ? "—" : pctS(c.solMovePct)}</small>
              </td>
              <td className="n">
                <span className={c.status === "Settled" ? "text-ink" : "text-sub"}>{c.excessPct == null ? "—" : pctS(c.excessPct)}</span>
                {c.status !== "Settled" ? <small className="block text-[11px] leading-3 text-sub">so far</small> : null}
              </td>
              <td>
                <CheckBackBadge c={c} />
              </td>
              <td className={`n ${c.status !== "Settled" || c.effectUsd == null ? "text-sub" : c.effectUsd > 0 ? "text-win" : c.effectUsd < 0 ? "text-loss" : ""}`}>{c.effectUsd == null ? "—" : effect(c.effectUsd)}</td>
              <td className="w-8 text-right text-sub">
                <Icon name="right" />
              </td>
            </LinkRow>
          )} />
          {!rows.length ? (
            <tr>
              <td colSpan={11} className="py-8 text-center text-sub">
                {filtered
                  ? "No check-backs match these filters."
                  : f === "pending"
                    ? "Nothing is pending. Every recorded decision has been checked back."
                    : f === "settled"
                      ? "No settled check-backs yet. First ones land after the 24h horizon."
                      : "No decisions recorded yet. Check-backs start when your agent records its first case."}
              </td>
            </tr>
          ) : null}
        </tbody>
      </OpTable>
      <dl className="mt-3 grid grid-cols-4 gap-4 text-xs leading-4 text-sub max-[900px]:grid-cols-2" aria-label="What the outcomes mean">
        {(Object.keys(OUTCOME_PLAIN) as CheckBackOutcome[]).map((o) => (
          <div key={o}>
            <dt className="mb-1">
              <OpBadge tone={OUTCOME_TONE_CB[o]}>{OUTCOME_PLAIN[o]}</OpBadge>
            </dt>
            <dd>{OUTCOME_HELP[o]}</dd>
          </div>
        ))}
      </dl>
    </Page>
  );
}
