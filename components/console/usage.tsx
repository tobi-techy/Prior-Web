"use client";

import { Gate } from "@/components/data/screen-state";
import { Stat, StatStrip } from "@/components/ui/stat";
import { OpTable } from "@/components/ui/table";
import { isLive } from "@/lib/api/config";
import { useHealth, useUsage, useUsageSummary } from "@/lib/hooks/data";
import { watLong } from "@/lib/time";
import type { UsageRow } from "@/lib/types";
import { Page, PageHeader } from "./page-header";

const SAMPLE_ROWS = [
  { key: "prod-agent", calls: "41,280", record: "12,904", recall: "28,376", errors: "0.02%" },
  { key: "backtest-runner", calls: "18,620", record: "6,210", recall: "12,410", errors: "0.00%" },
  { key: "grafana-readonly", calls: "2,140", record: "—", recall: "—", errors: "0.05%" },
];

const n = (v: number) => v.toLocaleString("en-US");

/** Usage: API calls per key per day from GET /v1/usage, and cases recorded from /health. */
export function Usage() {
  const r = useUsage();
  if (!isLive) return <SampleUsage />;
  return <Gate r={r} title="Usage">{(rows) => <LiveUsage rows={rows} />}</Gate>;
}

/** The plan line: cases this month against the cap, from GET /v1/usage/summary. Says so plainly when the API has no summary. */
function PlanUsage() {
  const r = useUsageSummary();
  const s = r.data;
  if (r.loading && s === undefined) return null;
  if (!s)
    return <p className="mb-4 text-sub">Plan usage is not tracked yet: this API has no <span className="font-mono">/v1/usage/summary</span> route.</p>;
  const pctUsed = s.casesLimit ? Math.min(100, (s.casesUsed / s.casesLimit) * 100) : null;
  return (
    <div className="mb-6 rounded-[10px] border border-ln bg-surface px-4 py-3.5">
      <p className="mb-2 flex justify-between gap-3 text-xs text-sub">
        <span>
          Cases this month{s.planName ? ` on the ${s.planName} plan` : ""}
          {pctUsed != null ? ` · ${pctUsed.toFixed(0)}% used` : " · no cap"} · resets {/^\d{4}-\d\d-\d\dT/.test(s.resetsAt) ? watLong(s.resetsAt) : s.resetsAt}
        </span>
        <span className="font-mono">
          {n(s.casesUsed)}
          {s.casesLimit ? ` / ${n(s.casesLimit)}` : ""}
        </span>
      </p>
      {pctUsed != null ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-soft">
          <i className="block h-full rounded-full bg-ink" style={{ width: `${pctUsed}%` }} />
        </div>
      ) : null}
      <p className="mt-2 font-mono text-xs text-sub">
        {n(s.recalls)} recalls · {n(s.activeRules)} active rules this month · {n(s.callsToday)}
        {s.callsLimit ? ` of ${n(s.callsLimit)}` : ""} calls today · {n(s.errorsToday)} errors
      </p>
    </div>
  );
}

function LiveUsage({ rows }: { rows: UsageRow[] }) {
  const health = useHealth().data;
  const calls = rows.reduce((a, r) => a + r.calls, 0);
  const errors = rows.reduce((a, r) => a + r.errors, 0);
  const keys = new Set(rows.map((r) => r.keyId)).size;
  const days = new Set(rows.map((r) => r.day)).size;
  const sorted = [...rows].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.calls - a.calls));
  return (
    <Page>
      <PageHeader title="Usage" sub="Cases this month against your plan, and authenticated API calls per key per day, as the Prior API counts them." />
      <PlanUsage />
      <StatStrip label="Usage" className="mb-4">
        <Stat size="sm" label="API calls" value={n(calls)} context={`over ${days} day${days === 1 ? "" : "s"}`} />
        <Stat size="sm" label="Errors" value={n(errors)} tone={errors ? "warn" : undefined} context={calls ? `${((errors / calls) * 100).toFixed(2)}% of calls` : "no calls yet"} />
        <Stat size="sm" label="Keys used" value={n(keys)} context="with at least one call" />
        <Stat size="sm" label="Cases recorded" value={health ? n(health.casesRecorded) : "—"} context={health ? `${n(health.casesSettled)} settled` : "from /health"} />
      </StatStrip>
      <OpTable>
        <thead>
          <tr>
            <th>Day</th>
            <th>Key</th>
            <th className="n">Calls</th>
            <th className="n">Errors</th>
            <th className="n">Error rate</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id}>
              <td className="font-mono text-xs">{r.day}</td>
              <td>
                <span className="font-medium text-ink">{r.keyName}</span>
                {r.prefix ? <small className="block font-mono text-xs leading-4 text-sub">{r.prefix}••••</small> : null}
              </td>
              <td className="n">{n(r.calls)}</td>
              <td className="n">{n(r.errors)}</td>
              <td className="n">{r.calls ? `${((r.errors / r.calls) * 100).toFixed(2)}%` : "—"}</td>
            </tr>
          ))}
          {!sorted.length ? (
            <tr>
              <td colSpan={5} className="py-8 text-center text-sub">
                No authenticated calls recorded yet.
              </td>
            </tr>
          ) : null}
        </tbody>
      </OpTable>
    </Page>
  );
}

function SampleUsage() {
  return (
    <Page>
      <PageHeader title="Usage" sub="Cases recorded this month against your plan, and calls per key. Resets 1 Jan 00:00 WAT." />
      <StatStrip label="Usage this month" className="mb-4">
        <Stat size="sm" label="Cases this month" value="6,412" context="of 10,000 on the free plan" />
        <Stat size="sm" label="API calls" value="62,040" context="across 3 active keys" />
        <Stat size="sm" label="Check-backs run" value="1,822" context="1 overdue, retrying" />
        <Stat size="sm" label="Agents" value="1" context="of 1 on the free plan" />
      </StatStrip>
      <div className="mb-6 rounded-[10px] border border-ln bg-surface px-4 py-3.5">
        <p className="mb-2 flex justify-between text-xs text-sub">
          <span>Cases · 64% used</span>
          <span className="font-mono">6,412 / 10,000</span>
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-soft">
          <i className="block h-full rounded-full bg-ink" style={{ width: "64%" }} />
        </div>
      </div>
      <OpTable>
        <thead>
          <tr>
            <th>Key</th>
            <th className="n">Calls</th>
            <th className="n">record</th>
            <th className="n">recall</th>
            <th className="n">Error rate</th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_ROWS.map((r) => (
            <tr key={r.key}>
              <td>
                <span className="font-medium text-ink">{r.key}</span>
              </td>
              <td className="n">{r.calls}</td>
              <td className="n">{r.record}</td>
              <td className="n">{r.recall}</td>
              <td className="n">{r.errors}</td>
            </tr>
          ))}
        </tbody>
      </OpTable>
    </Page>
  );
}
