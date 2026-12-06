import { describe, expect, it } from "vitest";
import { mapPriceSources, parseAdapterPage } from "@/lib/api/map/adapters";
import { mapEvalRun, mapUsageSummary, parseEvalRunPage, parseUsageSummary } from "@/lib/api/map/usage";
import { apiTimeMs } from "@/lib/time";
import { fixture } from "./fixtures";

describe("adapters, eval runs and usage summary", () => {
  it("groups GET /v1/adapters feeds by host and adds up readings and failures", () => {
    const page = parseAdapterPage(fixture("adapters"));
    const sources = mapPriceSources(page.items);
    expect(sources).toHaveLength(1);
    expect(sources[0]!.host).toBe("api.coingecko.com");
    expect(sources[0]!.feeds).toBe(page.items.length);
    expect(sources[0]!.readings).toBe(page.items.reduce((a, r) => a + r.readings, 0));
    expect(sources[0]!.lastSync).toBe("2026-12-01T00:00:00.000Z");
  });

  it("reads the API's display timestamps", () => {
    expect(new Date(apiTimeMs("Tue 2026-12-01 1:00 AM WAT (UTC+01:00)")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(new Date(apiTimeMs("Mon 2026-11-30 1:30 PM WAT (UTC+01:00)")).toISOString()).toBe("2026-11-30T12:30:00.000Z");
    expect(apiTimeMs("2026-12-01T00:00:00Z")).toBe(Date.parse("2026-12-01T00:00:00Z"));
  });

  it("maps /v1/usage/summary, with null limits on an uncapped plan", () => {
    const s = mapUsageSummary(parseUsageSummary({ period: { start: "a", end: "b" }, plan: { id: "self-hosted", name: "Self-hosted", cases_per_month: null, calls_per_day: null }, used: { cases: 5, calls_today: 2, errors_today: 0 }, resets_at: "Fri 2027-01-01 1:00 AM WAT (UTC+01:00)" }));
    expect(s).toMatchObject({ planName: "Self-hosted", casesUsed: 5, casesLimit: null, resetsAt: "2027-01-01T00:00:00.000Z" });
  });

  it("maps a /v1/evals row", () => {
    const page = parseEvalRunPage({ items: [{ id: "eval_1", dataset: "d", mode: "walk_forward", known_at: "2026-12-01T10:00:00Z", cases: 10, prior_minus_no_memory_pct: null, ci_low: null, ci_high: null }], next_cursor: null });
    expect(mapEvalRun(page.items[0]!)).toMatchObject({ id: "eval_1", cases: 10, deltaPct: null });
  });
});
