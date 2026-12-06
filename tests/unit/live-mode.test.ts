/**
 * Live mode never shows sample fixtures. Each screen touched in fix/console-honest-live is rendered
 * on the server with NEXT_PUBLIC_PRIOR_DATA=live and its SWR cache seeded from real API fixtures;
 * the HTML must hold the API's values and none of the bundled sample strings.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fixture } from "./fixtures";

vi.mock("next/navigation", () => ({
  usePathname: () => "/console/overview",
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

/** Strings that only exist in lib/data/* and the sample branches. */
const SAMPLE_MARKERS = ["Launch scout", "case_8f3a21", "1,284 / 24h", "Phoenix", "ev_0412", "ev_0398", "6,412", "Simulate first case", "Tobi", "Sample data"];

const whoami = fixture("whoami");
const adapters = (fixture("adapters") as { items: unknown[] }).items;
const evalRuns = [{ id: "eval_live_1", dataset: "evals/dataset.json", mode: "walk_forward", known_at: "2026-12-01T10:00:00Z", cases: 238, prior_minus_no_memory_pct: 1.25, ci_low: 0.2, ci_high: 2.3 }];
const usageSummary = {
  period: { start: "2026-12-01T00:00:00Z", end: "2027-01-01T00:00:00Z" },
  plan: { id: "dev", name: "Developer", cases_per_month: 10000, calls_per_day: 50000 },
  used: { cases: 238, calls_today: 41, errors_today: 0 },
  resets_at: "2027-01-01T00:00:00Z",
};
const settled = fixture("checkbacks-joined");

type Mods = Awaited<ReturnType<typeof load>>;
let m: Mods;

async function load() {
  vi.stubEnv("NEXT_PUBLIC_PRIOR_DATA", "live");
  vi.resetModules();
  const React = await import("react");
  const { renderToString } = await import("react-dom/server");
  const { SWRConfig } = await import("swr");
  const { ConsoleProvider } = await import("@/lib/state/console-context");
  const { key } = await import("@/lib/api/resources");
  const schemas = await import("@/lib/api/schemas");
  const config = await import("@/lib/api/config");
  const hooks = await import("@/lib/hooks/data");
  const { Adapters } = await import("@/components/console/adapters");
  const { Evals } = await import("@/components/console/evals");
  const { Usage } = await import("@/components/console/usage");
  const { Setup } = await import("@/components/console/setup");
  const { AskPrior } = await import("@/components/console/ask-prior");
  const at = Date.parse("2026-12-06T12:00:00Z");
  const fallback: Record<string, unknown> = {
    [key.whoami()]: { at, data: schemas.WhoAmISchema.parse(whoami) },
    [key.adapters("")]: { at, data: adapters.map((a) => schemas.AdapterSchema.parse(a)) },
    [key.evalRuns("")]: { at, data: evalRuns.map((e) => schemas.EvalRunSchema.parse(e)) },
    [key.evalLatest("")]: { at, data: null },
    [key.usageSummary("")]: { at, data: schemas.UsageSummarySchema.parse(usageSummary) },
    [key.keys()]: { at, data: { keys: [], usage: [] } },
    [key.checkbacks("settled", "")]: { at, data: schemas.CheckBackJoinedPageSchema.parse(settled) },
  };
  const render = (el: React.ReactElement) =>
    renderToString(React.createElement(SWRConfig, { value: { fallback, provider: () => new Map() } }, React.createElement(ConsoleProvider, null, el)));
  /** Runs a hook inside the providers, with no cached answer (the API has not replied yet). */
  const probe = <T,>(hook: () => T): T => {
    let out: T | undefined;
    const Probe = () => ((out = hook()), null);
    renderToString(React.createElement(SWRConfig, { value: { provider: () => new Map() } }, React.createElement(ConsoleProvider, null, React.createElement(Probe))));
    return out as T;
  };
  return { React, render, probe, config, hooks, Adapters, Evals, Usage, Setup, AskPrior };
}

beforeAll(async () => {
  m = await load();
}, 60_000);
afterAll(() => {
  vi.unstubAllEnvs();
});

const noSample = (html: string) => {
  for (const s of SAMPLE_MARKERS) expect(html, `found sample marker "${s}"`).not.toContain(s);
};

describe("live mode reads the API, never the sample fixtures", () => {
  it("is in live mode", () => {
    expect(m.config.isLive).toBe(true);
  });

  it("Adapters lists the price sources GET /v1/adapters returned, not the venue catalogue", () => {
    const html = m.render(m.React.createElement(m.Adapters));
    expect(html).toContain("api.coingecko.com");
    expect(html).not.toContain("Jupiter");
    noSample(html);
  });

  it("Evals shows the API report state and none of the sample arms or runs", () => {
    const html = m.render(m.React.createElement(m.Evals));
    noSample(html);
    expect(html).toContain("No eval has run yet");
    expect(html).not.toContain("Claude Sonnet");
    expect(html).not.toContain("Shuffled notes did not beat Prior");
  });

  it("Usage shows this month's cases against the plan from /v1/usage/summary", () => {
    const html = m.render(m.React.createElement(m.Usage));
    expect(html).toContain("Developer");
    expect(html).toContain("10,000");
    noSample(html);
  });

  it("Setup reads progress from whoami and settled check-backs, with no simulate button", () => {
    const html = m.render(m.React.createElement(m.Setup));
    expect(html).toContain("ag_replay_spot");
    expect(html).toContain("prior init --agent ag-replay-spot");
    noSample(html);
  });

  it("Ask Prior, which has no API route, renders nothing", () => {
    expect(m.render(m.React.createElement(m.AskPrior))).toBe("");
  });

  it("hooks wait for the API instead of falling back to sample data", () => {
    const detail = m.probe(() => m.hooks.useCaseDetail("case_8f3a21"));
    expect(detail.data).toBeUndefined();
    expect(detail.isSample).toBe(false);
    expect(detail.order).toEqual([]);
    expect(m.probe(() => m.hooks.useVenues()).data).toEqual([]);
    for (const r of [m.probe(() => m.hooks.useOverview()), m.probe(() => m.hooks.useRules()), m.probe(() => m.hooks.useSubjects()), m.probe(() => m.hooks.useKeys()), m.probe(() => m.hooks.usePriceSources()), m.probe(() => m.hooks.useEvalRuns())]) {
      expect(r.isSample).toBe(false);
      expect(r.data).toBeUndefined();
    }
    expect(m.probe(() => m.hooks.useSetupProgress()).done).toBeNull();
    expect(m.probe(() => m.hooks.useAgentName())).toBe("your agent");
  });
});
