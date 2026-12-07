import { describe, expect, it } from "vitest";
import { mapCase, mapCaseDetail, parseCase, parseCasePage, parseCaseSummaryPage } from "@/lib/api/map/cases";
import { ruleIndex } from "@/lib/api/map/rules";
import { CaseSchema, ExecutionSchema } from "@/lib/api/schemas";
import { explorerName, explorerUrlFor, isDemoCase, proofLabel, proofOf, shortSig, statusLabel } from "@/lib/proof";
import { fixture } from "./fixtures";

const SIG = "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";
const base = parseCasePage(fixture("cases")).items[0]!;
const raw = (execution: unknown) => ({ ...(JSON.parse(JSON.stringify(base)) as Record<string, unknown>), execution });

describe("case execution schema", () => {
  it("still parses a case from before the proof fields existed", () => {
    const c = parseCase(raw({ status: "filled", quote_price: 0.01, fill_price: 0.0101 }));
    expect(c.execution?.status).toBe("filled");
    expect(c.execution?.tx_sig).toBeUndefined();
  });

  it("parses a case with tx_sig, fills, filled_pct, slippage_pct, fees_usd and explorer_url", () => {
    const c = parseCase(
      raw({
        status: "filled",
        quote_price: 0.01,
        fill_price: 0.0101,
        tx_sig: SIG,
        fills: [{ qty: 1000, price: 0.0101, at: "2026-12-01T10:00:00Z" }],
        filled_pct: 100,
        slippage_pct: 0.42,
        fees_usd: 0.0031,
        explorer_url: `https://solscan.io/tx/${SIG}`,
      }),
    );
    expect(c.execution?.tx_sig).toBe(SIG);
    expect(c.execution?.fills).toHaveLength(1);
  });

  it("accepts null for every optional proof field, and a null execution (paper)", () => {
    expect(() => ExecutionSchema.parse({ status: "not_sent", tx_sig: null, fills: null, filled_pct: null, slippage_pct: null, fees_usd: null, explorer_url: null })).not.toThrow();
    expect(CaseSchema.parse(raw(null)).execution).toBeNull();
  });

  it("the summary list parses with and without an execution field", () => {
    const page = fixture("cases-summary") as { items: Record<string, unknown>[] };
    expect(() => parseCaseSummaryPage(page)).not.toThrow();
    const withExec = { ...page, items: page.items.map((i) => ({ ...i, execution: { status: "filled", tx_sig: SIG } })) };
    expect(parseCaseSummaryPage(withExec).items[0]!.execution?.tx_sig).toBe(SIG);
  });
});

describe("signature display", () => {
  it("shortens to the first 4 and last 4 characters", () => {
    expect(shortSig(SIG)).toBe("5VER…kQUW");
    expect(shortSig("abc")).toBe("abc");
  });

  it("links to explorer_url when the API sends one, else Solscan for the signature", () => {
    expect(explorerUrlFor(SIG, "https://explorer.solana.com/tx/x")).toBe("https://explorer.solana.com/tx/x");
    expect(explorerUrlFor(SIG, null)).toBe(`https://solscan.io/tx/${SIG}`);
    expect(explorerUrlFor(SIG, "javascript:alert(1)")).toBe(`https://solscan.io/tx/${SIG}`);
    expect(explorerUrlFor(null, null)).toBeNull();
  });

  it("says Paper or the status, never a blank, when there is no signature", () => {
    expect(proofLabel(proofOf(null)!)).toBe("Paper");
    expect(proofLabel(proofOf({ status: "failed" })!)).toBe("Failed");
    expect(proofLabel(proofOf({ status: "filled", tx_sig: "  " })!)).toBe("Filled");
    expect(statusLabel("not_sent")).toBe("Not sent");
    expect(proofOf(undefined)).toBeNull();
  });

  it("carries the proof onto the Cases row and the case panel", () => {
    const c = parseCase(raw({ status: "partial", tx_sig: SIG, filled_pct: 62.5, slippage_pct: 1.2, fees_usd: 0.01, fills: [] }));
    const row = mapCase(c);
    expect(row.proof).toMatchObject({ status: "partial", txSig: SIG, explorerUrl: `https://solscan.io/tx/${SIG}`, filledPct: 62.5 });
    const detail = mapCaseDetail(c, null, ruleIndex([]), null, null);
    expect(detail.proof?.txSig).toBe(SIG);
    expect(detail.snapshot.some((s) => s.label === "Execution")).toBe(false);
    const paper = mapCaseDetail(parseCase(raw(null)), null, ruleIndex([]), null, null);
    expect(paper.proof).toMatchObject({ status: "paper", txSig: null });
  });
});

describe("synthetic cases and explorer labels", () => {
  it("names the explorer from the link itself, and defaults to Solscan", () => {
    expect(explorerName(`https://solscan.io/tx/${SIG}`)).toBe("Solscan");
    expect(explorerName(`https://explorer.solana.com/tx/${SIG}?cluster=devnet`)).toBe("Solana Explorer");
    expect(explorerName(`https://solana.fm/tx/${SIG}`)).toBe("SolanaFM");
    expect(explorerName("https://www.solscan.io/tx/abc")).toBe("Solscan");
    expect(explorerName("https://my-explorer.example/tx/abc")).toBe("my-explorer.example");
    expect(explorerName(null)).toBe("Solscan");
    expect(explorerName("not a url")).toBe("Solscan");
  });

  it("treats synthetic rows and env test rows as demo data", () => {
    expect(isDemoCase({ synthetic: true, env: "live" })).toBe(true);
    expect(isDemoCase({ synthetic: false, env: "test" })).toBe(true);
    expect(isDemoCase({ synthetic: false, env: "live" })).toBe(false);
    expect(isDemoCase({})).toBe(false);
  });

  it("carries env onto the row and the synthetic flag onto the panel", () => {
    const seeded = mapCase(parseCase({ ...raw(null), synthetic: true, env: "test" }));
    expect(seeded.synthetic).toBe(true);
    expect(seeded.env).toBe("test");
    expect(mapCaseDetail(parseCase({ ...raw(null), synthetic: true }), null, ruleIndex([]), null, null).synthetic).toBe(true);
    expect(mapCaseDetail(parseCase({ ...raw(null), synthetic: false, env: "live" }), null, ruleIndex([]), null, null).synthetic).toBe(false);
  });
});
