"use client";

import { useMemo } from "react";
import { CASES, caseDetailFor } from "@/lib/data/cases";
import { RULES } from "@/lib/data/rules";
import { useConsole } from "@/lib/state/console-context";
import { CasePanel } from "./case-panel";
import { RulePanel } from "./rule-panel";

/** One slide-over host for the whole console, so search, ⌘K, Ask Prior and tables share it. */
export function PanelHost() {
  const { panel, openPanel, closePanel } = useConsole();
  const caseIdx = panel?.kind === "case" ? CASES.findIndex((c) => c.id === panel.id) : -1;
  const detail = useMemo(() => {
    if (panel?.kind !== "case") return null;
    const c = CASES[caseIdx];
    return c ? caseDetailFor(c) : caseDetailFor(CASES.find((x) => x.id === "case_8f3a21")!);
  }, [panel, caseIdx]);
  const rule = panel?.kind === "rule" ? (RULES.find((r) => r.id === panel.id) ?? null) : null;
  const step = (d: number) => {
    const c = CASES[(caseIdx + d + CASES.length) % CASES.length];
    if (c) openPanel("case", c.id);
  };

  return (
    <>
      <CasePanel detail={detail} open={panel?.kind === "case"} onClose={closePanel} onPrev={caseIdx >= 0 ? () => step(-1) : undefined} onNext={caseIdx >= 0 ? () => step(1) : undefined} />
      <RulePanel rule={rule} open={panel?.kind === "rule"} onClose={closePanel} onOpenCase={(id) => openPanel("case", id)} />
    </>
  );
}
