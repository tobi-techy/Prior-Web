"use client";

import { useMemo } from "react";
import { CASES, caseDetailFor } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { findCase, findCheckBack, findRule } from "@/lib/data/lookup";
import { useConsole } from "@/lib/state/console-context";
import { CasePanel } from "./case-panel";
import { CheckBackPanel } from "./check-back-panel";
import { RulePanel } from "./rule-panel";

/** One slide-over host for the whole console, so search, ⌘K, Ask Prior, tables and the graph share it. */
export function PanelHost() {
  const { panel, openPanel, closePanel } = useConsole();
  const caseIdx = panel?.kind === "case" ? CASES.findIndex((c) => c.id === panel.id) : -1;
  const detail = useMemo(() => {
    if (panel?.kind !== "case") return null;
    const c = findCase(panel.id) ?? CASES.find((x) => x.id === "case_8f3a21")!;
    return caseDetailFor(c);
  }, [panel]);
  const rule = panel?.kind === "rule" ? findRule(panel.id) : null;
  const cb = panel?.kind === "checkback" ? findCheckBack(panel.id) : null;
  const cbIdx = cb ? CHECKBACKS.indexOf(cb) : -1;
  const step = (d: number) => {
    const c = CASES[(caseIdx + d + CASES.length) % CASES.length];
    if (c) openPanel("case", c.id);
  };
  const stepCb = (d: number) => {
    const c = CHECKBACKS[(cbIdx + d + CHECKBACKS.length) % CHECKBACKS.length];
    if (c) openPanel("checkback", c.id);
  };
  const openCase = (id: string) => openPanel("case", id);
  const openRule = (id: string) => (findRule(id) ? openPanel("rule", id) : undefined);

  return (
    <>
      <CasePanel
        detail={detail}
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
