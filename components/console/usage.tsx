"use client";

import { Stat, StatStrip } from "@/components/ui/stat";
import { OpTable } from "@/components/ui/table";
import { Page, PageHeader } from "./page-header";

const ROWS = [
  { key: "prod-agent", calls: "41,280", record: "12,904", recall: "28,376", errors: "0.02%" },
  { key: "backtest-runner", calls: "18,620", record: "6,210", recall: "12,410", errors: "0.00%" },
  { key: "grafana-readonly", calls: "2,140", record: "—", recall: "—", errors: "0.05%" },
];

/** Usage: Cases written against the plan, and calls per key. Built from existing primitives only. */
export function Usage() {
  return (
    <Page>
      <PageHeader title="Usage" sub="Cases recorded this month against your plan, and calls per key. Resets 1 Jan 00:00 WAT." sample />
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
          {ROWS.map((r) => (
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
