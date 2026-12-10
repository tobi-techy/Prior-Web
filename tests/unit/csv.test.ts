import { describe, expect, it } from "vitest";
import { casesCsv, csvCell, csvFilename, toCsv } from "@/lib/csv";
import type { Case } from "@/lib/types";

const row = (over: Partial<Case> = {}): Case => ({
  id: "case_8f3a21",
  coin: "moodeng",
  token: "MOODENG",
  subject: "wallet:7xKX",
  strategy: "spot",
  decision: "Skip",
  outcome: "Dump avoided",
  pnlUsd: -412,
  counterfactual: true,
  sizeUsd: 2400,
  seenAt: "11:31",
  decidedAt: "2026-12-02T10:31:00Z",
  needsReview: true,
  state: "needs_review",
  ...over,
});

describe("csvCell", () => {
  it("quotes commas, quotes and newlines and doubles the quote", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("prefixes formula starts so a cell cannot execute in a spreadsheet", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("keeps numbers unformatted and renders null as empty", () => {
    expect(csvCell(-412)).toBe("-412");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });
});

describe("toCsv", () => {
  it("writes a header row and CRLF line endings with a trailing newline", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });
});

describe("casesCsv", () => {
  it("exports the loaded rows in order with ids intact", () => {
    const out = casesCsv([row(), row({ id: "case_2", token: "GOAT", pnlUsd: null })]);
    const lines = out.trimEnd().split("\r\n");
    expect(lines[0]).toBe("case_id,token,decision,outcome,pnl_usd,counterfactual,size_usd,decided_at,subject,strategy,needs_review");
    expect(lines[1]).toBe("case_8f3a21,MOODENG,Skip,Dump avoided,-412,true,2400,2026-12-02T10:31:00Z,wallet:7xKX,spot,true");
    expect(lines[2]).toContain("case_2,GOAT,Skip,Dump avoided,,true");
  });
});

describe("csvFilename", () => {
  it("is stable per day", () => {
    expect(csvFilename("prior-cases", new Date("2026-12-10T23:59:00Z"))).toBe("prior-cases-2026-12-10.csv");
  });
});
