import { describe, expect, it } from "vitest";
import { CASES, MOODENG_DETAIL, caseDetailFor } from "@/lib/data/cases";
import { MAX_LANES, PHASES, forkSpan, replayEvents } from "@/lib/data/replay-events";
import type { CaseDetail } from "@/lib/types";

const phaseOrder = (d: CaseDetail) => replayEvents(d).map((e) => PHASES.indexOf(e.phase));

describe("replayEvents", () => {
  it("groups rows by phase in order, recall first and the audit last", () => {
    const order = phaseOrder(MOODENG_DETAIL);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const ev = replayEvents(MOODENG_DETAIL);
    expect(ev[0]!.phase).toBe("Recall");
    expect(ev.at(-1)!.id).toBe("audit");
  });

  it("keeps times in order, with check-backs after the decision", () => {
    const ev = replayEvents(MOODENG_DETAIL);
    const decide = ev.find((e) => e.id === "decide")!;
    expect(decide.time).toBe("11:31");
    expect(ev.filter((e) => e.phase === "Check back").map((e) => e.time)).toEqual(["17:31", "11:31"]);
  });

  it("says Not sent when there is no transaction, and never invents one", () => {
    const ev = replayEvents({ ...MOODENG_DETAIL, proof: null });
    const ex = ev.find((e) => e.phase === "Execute")!;
    expect(ex.text).toBe("Not sent, no transaction");
    expect(ex.chips).toEqual([]);
  });

  it("links a real signature to its explorer", () => {
    const ev = replayEvents({ ...MOODENG_DETAIL, proof: { status: "filled", txSig: "5abcdefghijkWXYZ", explorerUrl: "https://solscan.io/tx/5abcdefghijkWXYZ", filledPct: 100, slippagePct: null, feesUsd: null, fills: 1 } });
    const ex = ev.find((e) => e.phase === "Execute")!;
    expect(ex.chips[0]).toMatchObject({ kind: "tx", label: "5abc…WXYZ", href: "https://solscan.io/tx/5abcdefghijkWXYZ" });
    expect(ex.tail).toBe("filled 100%");
  });

  it("folds passed checks into one row", () => {
    const ev = replayEvents(MOODENG_DETAIL);
    const checks = ev.filter((e) => e.phase === "Check");
    const passed = MOODENG_DETAIL.inputs.filter((i) => i.result !== "tripped").length;
    expect(checks.filter((e) => e.id === "check-passed")).toHaveLength(passed > 0 ? 1 : 0);
    expect(checks.filter((e) => e.tone === "fail")).toHaveLength(MOODENG_DETAIL.inputs.filter((i) => i.result === "tripped").length);
  });

  it("caps recall forks at three lanes and folds the rest", () => {
    const recalled = Array.from({ length: 5 }, (_, i) => ({ id: `R-${i}`, text: `Rule ${i}`, result: "Matched" as const }));
    const ev = replayEvents({ ...MOODENG_DETAIL, recalled });
    expect(Math.max(...ev.map((e) => e.lane))).toBe(MAX_LANES);
    expect(ev.find((e) => e.id === "recall-more")?.text).toBe("recalled 2 more");
    const span = forkSpan(ev)!;
    expect(ev[span.merge]!.phase).toBe("Decide");
  });

  it("puts the review reason on the decision as a note", () => {
    const d = replayEvents(MOODENG_DETAIL).find((e) => e.id === "decide")!;
    expect(d.note).toBe(MOODENG_DETAIL.review!.reason);
    expect(d.tone).toBe("review");
  });

  it("marks pending check-backs as checking back", () => {
    const c = CASES.find((x) => x.outcome === "Checking back")!;
    const ev = replayEvents(caseDetailFor(c)).filter((e) => e.phase === "Check back");
    expect(ev.every((e) => e.chips[0]?.label === "checking back")).toBe(true);
  });
});
