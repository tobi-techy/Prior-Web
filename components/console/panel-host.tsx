"use client";

import { useMemo } from "react";
import { useCaseDetail, useCheckBacks, useRules } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import { CasePanel } from "./case-panel";
import { CheckBackPanel } from "./check-back-panel";
import { RulePanel } from "./rule-panel";

/**
 * One slide-over host for the whole console, so search, ⌘K, Ask Prior, tables and the graph share it.
 * Each panel reads through the same hooks as its screen, so live and sample behave alike.
 */
export function PanelHost() {
  const { panel, openPanel, closePanel } = useConsole();
  const caseId = panel?.kind === "case" ? panel.id : null;
  const detail = useCaseDetail(caseId);
  // Fetch only what an open panel needs; SWR shares the cache with the screen behind it.
  const rules = useRules(panel !== null).data;
  const checkBacks = useCheckBacks(panel?.kind === "checkback").data?.all;

  const caseIdx = caseId ? detail.order.indexOf(caseId) : -1;
  const rule = useMemo(() => (panel?.kind === "rule" ? (rules?.find((r) => r.id === panel.id) ?? null) : null), [panel, rules]);
  const cbList = checkBacks ?? [];
  const cb = panel?.kind === "checkback" ? (cbList.find((c) => c.id === panel.id) ?? null) : null;
  const cbIdx = cb ? cbList.indexOf(cb) : -1;

  const step = (d: number) => {
    const id = detail.order[(caseIdx + d + detail.order.length) % detail.order.length];
    if (id) openPanel("case", id);
  };
  const stepCb = (d: number) => {
    const c = cbList[(cbIdx + d + cbList.length) % cbList.length];
    if (c) openPanel("checkback", c.id);
  };
  const openCase = (id: string) => openPanel("case", id);
  const openRule = (id: string) => (rules?.some((r) => r.id === id) ? openPanel("rule", id) : undefined);

  return (
    <>
      <CasePanel
        detail={detail.data ?? null}
        loading={panel?.kind === "case" && !detail.data ? (detail.error ?? "Loading case…") : null}
        open={panel?.kind === "case"}
        onClose={closePanel}
        onPrev={caseIdx >= 0 ? () => step(-1) : undefined}
        onNext={caseIdx >= 0 ? () => step(1) : undefined}
        onOpenCase={openCase}
        onOpenRule={openRule}
      />
      <RulePanel rule={rule} open={panel?.kind === "rule"} onClose={closePanel} onOpenCase={openCase} />
      <CheckBackPanel
        cb={cb}
        open={panel?.kind === "checkback"}
        onClose={closePanel}
        onOpenCase={openCase}
        onOpenRule={openRule}
        onPrev={cbIdx >= 0 ? () => stepCb(-1) : undefined}
        onNext={cbIdx >= 0 ? () => stepCb(1) : undefined}
      />
    </>
  );
}
