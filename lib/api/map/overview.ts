import { OverviewSchema, type ApiOverview } from "../schemas";
import { coinKey, count, decisionOf, excessReturnOf, money, outcomeOf, settledOutcome, signedPct } from "./common";
import { watDay, watDayTime, watTime } from "@/lib/time";
import { mapWindowQuality } from "./quality";
import type { OverviewData, OverviewRange } from "@/lib/types";

export const parseOverview = (json: unknown) => OverviewSchema.parse(json);

const WHEN: Record<OverviewRange, string> = { "24h": "last 24 hours", "7d": "last 7 days", "30d": "last 30 days" };

const arrow = (d: number) => (d > 0 ? "▲" : d < 0 ? "▼" : "·");

/** Overview screen from GET /v1/overview. Every number is the API's; nothing is filled in. */
export function mapOverview(o: ApiOverview): OverviewData {
  const m = o.metrics;
  const settledInWindow = o.recent_decisions.some((c) => settledOutcome(c));
  const saved = o.daily_saved.reduce((a, d) => a + d.saved_usd, 0);
  const replay = o.memory_health.replay;
  const replayPct = replay.total ? Math.round((replay.passed / replay.total) * 100) : null;
  const late = o.memory_health.late_checkbacks;

  return {
    kpis: {
      when: WHEN[o.window],
      values: [
        count(m.trades_taken.value),
        count(m.trades_skipped.value),
        m.win_rate.value || settledInWindow ? `${m.win_rate.value.toFixed(1)}%` : "—",
        money(m.losses_avoided_usd.value),
      ],
      deltas: [
        { text: `${arrow(m.trades_taken.delta)} ${count(Math.abs(m.trades_taken.delta))} vs prior ${o.window}`, good: m.trades_taken.delta >= 0 },
        { text: `${arrow(m.trades_skipped.delta)} ${count(Math.abs(m.trades_skipped.delta))}`, good: false },
        { text: `${arrow(m.win_rate.delta)} ${Math.abs(m.win_rate.delta).toFixed(1)} pts`, good: m.win_rate.delta >= 0 },
        { text: `${arrow(m.losses_avoided_usd.delta)} ${money(Math.abs(m.losses_avoided_usd.delta))}`, good: m.losses_avoided_usd.delta >= 0 },
      ],
    },
    savedTotal: money(saved),
    savedDelta: `${arrow(m.losses_avoided_usd.delta)} ${money(Math.abs(m.losses_avoided_usd.delta))} vs the ${WHEN[o.window].replace("last ", "previous ")}`,
    bars: o.daily_saved.map((d) => ({ day: watDay(`${d.day}T12:00:00Z`), label: String(Number(d.day.slice(8, 10))), usd: d.saved_usd })),
    health: {
      score: replayPct,
      scoreNote: "share of replays that pass the lookahead audit",
      label: replay.total ? `${count(replay.passed)} of ${count(replay.total)} replays pass` : "No replays yet",
      rulesActive: o.memory_health.rules_active,
      waiting: o.memory_health.rules_waiting,
    },
    healthFacts: [
      { label: "Replay check", value: replay.total ? `${count(replay.passed)} / ${count(replay.total)} passed` : "—" },
      { label: "Check-backs", value: late ? `${late} running late` : "all on time", tone: late ? "warn" : undefined },
      { label: "Deferred check-backs", value: count(o.memory_health.deferred_checkbacks) },
      { label: "Last rule learned", value: o.memory_health.last_rule_learned ? `${watDayTime(o.memory_health.last_rule_learned)} WAT` : "none yet" },
    ],
    needs: o.needs_input.map((text, i) => ({
      id: `need-${i}`,
      title: text,
      detail: text.includes("rule") ? "Proposed versions wait in Memory until you approve them." : "Check-backs retry on their own; open them to see why.",
      actions: [text.includes("rule") ? { label: "Review in Memory", href: "/console/memory" } : { label: "Open check-backs", href: "/console/check-backs" }],
    })),
    changes: o.changes.map((text, i) => ({ label: i === 0 ? "Latest" : `#${i + 1}`, text })),
    recent: o.recent_decisions.map((c) => {
      const s = settledOutcome(c);
      const excess = s ? excessReturnOf(s) : null;
      const matched = (c.recalled?.retrieved ?? []).filter((r) => r.type === "rule" && r.matched).length;
      const d = decisionOf(c.action);
      return {
        id: c.id,
        coin: coinKey(c.instrument.symbol),
        token: c.instrument.symbol.replace(/^\$/, ""),
        decision: d === "Buy" ? "Bought" : d === "Skip" ? "Skipped" : d,
        rule: matched ? `${matched} rule${matched === 1 ? "" : "s"}` : null,
        result: s ? (excess != null ? `${outcomeOf(c)} · ${signedPct(excess)} vs SOL` : outcomeOf(c)) : "Checking back",
        tone: !s ? "b" : excess == null ? "" : excess >= 0 ? "g" : "r",
        time: `${watDay(c.decided_at)} ${watTime(c.decided_at)}`,
      };
    }),
    totalDecisions: m.trades_taken.value + m.trades_skipped.value,
    executionQuality: mapWindowQuality(o.execution_quality),
  };
}
