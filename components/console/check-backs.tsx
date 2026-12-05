"use client";

import { useState } from "react";
import { OpBadge } from "@/components/ui/badge";
import { Coin } from "@/components/ui/coin";
import { Icon } from "@/components/ui/icon";
import { Stat, StatStrip } from "@/components/ui/stat";
import { LinkRow, OpTable } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { CHECKBACK_STATS } from "@/lib/data/checkbacks";
import { useCheckBacks } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import { Page, PageHeader } from "./page-header";

type F = "pending" | "settled" | "all";

/** Check-backs: Prior revisits every trade, skips included, and settles it against SOL. */
export function CheckBacks() {
  const { data, isSample } = useCheckBacks();
  const { openPanel } = useConsole();
  const [f, setF] = useState<F>("pending");
  const rows = data.filter((c) => f === "all" || (f === "settled" ? c.status === "Settled" : c.status !== "Settled"));
  return (
    <Page>
      <PageHeader title="Check-backs" sub="Prior returns to every trade, including the ones it refused, and settles it against SOL." sample={isSample}>
        <Tabs<F> variant="sans" label="Filter" value={f} onChange={setF} items={[{ id: "pending", label: "Pending" }, { id: "settled", label: "Settled" }, { id: "all", label: "All" }]} />
      </PageHeader>
      <StatStrip label="Check-backs at a glance" className="mb-4">
        {CHECKBACK_STATS.map((s) => (
          <Stat key={s.label} size="sm" label={s.label} value={s.value} context={s.note} />
        ))}
      </StatStrip>
      <OpTable>
        <thead>
          <tr>
            <th>Trade</th>
            <th>Decision</th>
            <th className="max-[900px]:hidden">Case</th>
            <th className="n">Horizon</th>
            <th className="max-[900px]:hidden">Progress</th>
            <th className="n">Due</th>
            <th>Status</th>
            <th className="n">Result</th>
            <th aria-label="Open" />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <LinkRow key={c.id} onOpen={() => openPanel("case", c.caseId.length > 10 ? c.caseId : "case_8f3a21")} aria-label={`Open ${c.token} check-back`}>
              <td>
                <span className="flex items-center gap-2.5">
                  <Coin coin={c.coin} />
                  <span>
                    <b className="font-medium text-ink">{c.token}</b>
                    <small className="block font-mono text-xs leading-4 text-sub">{c.id}</small>
                  </span>
                </span>
              </td>
              <td>{c.decision}</td>
              <td className="max-[900px]:hidden">
                <span className="font-mono text-xs">{c.caseId}</span>
              </td>
              <td className="n">{c.horizon}</td>
              <td className="max-[900px]:hidden">
                <span className="mr-2 inline-block h-1 w-[72px] overflow-hidden rounded-sm bg-ln align-middle">
                  <i className={`block h-full ${c.status === "Overdue" ? "bg-warn" : c.status === "Settled" ? "bg-ink" : "bg-check"}`} style={{ width: `${c.progress}%` }} />
                </span>
                <span className="font-mono text-xs">{c.progress}%</span>
              </td>
              <td className="n">{c.due}</td>
              <td>
                <OpBadge tone={c.status === "Overdue" ? "a" : c.status === "Settled" ? "" : "b"}>{c.status}</OpBadge>
              </td>
              <td className={`n ${c.result?.startsWith("+") ? "text-win" : ""}`}>{c.result ?? "—"}</td>
              <td className="w-8 text-right text-sub">
                <Icon name="right" />
              </td>
            </LinkRow>
          ))}
        </tbody>
      </OpTable>
    </Page>
  );
}
