"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Coin } from "@/components/ui/coin";
import { CopyButton } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { useConsole } from "@/lib/state/console-context";
import { Field, Select, Switch } from "./form";
import { Page, PageHeader } from "./page-header";

const TOKENS = ["MOODENG", "GOAT", "POPCAT", "WIF", "BONK", "PNUT", "MEW", "BOME", "FARTCOIN"];
const LANGS = ["cURL", "Python", "TypeScript", "MCP"] as const;

/** Playground: send a request the way your agent would and watch Prior decide. */
export function Playground() {
  const { openPanel } = useConsole();
  const [mode, setMode] = useState<"rest" | "mcp">("rest");
  const [endpoint, setEndpoint] = useState("POST /v1/check");
  const [agent, setAgent] = useState("trend-bot");
  const [venue, setVenue] = useState("Jupiter");
  const [token, setToken] = useState("MOODENG");
  const [side, setSide] = useState("Buy");
  const [size, setSize] = useState("2.5");
  const [signals, setSignals] = useState([["holders_top10_pct", "41"], ["liquidity_usd", "182000"], ["age_hours", "6"]]);
  const [honest, setHonest] = useState(true);
  const [lang, setLang] = useState<(typeof LANGS)[number]>("cURL");
  const [state, setState] = useState<"idle" | "run" | "done">("idle");

  const body = { agent, subject: "wallet:7xKX…q2", venue: venue.toLowerCase(), token, side: side.toLowerCase(), size_sol: Number(size), signals: Object.fromEntries(signals.filter(([k]) => k).map(([k, v]) => [k, Number(v) || v])), as_of: "Thu 2026-12-03 11:26 AM WAT (UTC+01:00)", time_honest: honest };
  const json = JSON.stringify(body, null, 2);
  const code =
    lang === "cURL"
      ? `curl -X POST https://api.prior.dev/v1/check \\\n  -H "Authorization: Bearer $PRIOR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${json.replace(/\n/g, "\n  ")}'`
      : lang === "Python"
        ? `from prior import Prior\nprior = Prior()\n\ndecision = prior.check(**${json})`
        : lang === "TypeScript"
          ? `import { Prior } from "@prior/sdk";\nconst prior = new Prior();\n\nconst decision = await prior.check(${json});`
          : `prior_check(${json})`;
  const run = () => (setState("run"), setTimeout(() => setState("done"), 700));

  return (
    <Page>
      <PageHeader title="Playground" sub="Send a request the way your agent would and watch Prior decide.">
        <Tabs variant="sans" label="Protocol" value={mode} onChange={setMode} items={[{ id: "rest", label: "REST" }, { id: "mcp", label: "MCP" }]} />
      </PageHeader>
      <div className="grid grid-cols-2 items-start gap-6 max-[1100px]:grid-cols-1">
        <section className="card">
          <div className="card-hd">
            <span className="card-t">Request</span>
            <span className="ml-auto inline-flex h-8 items-center gap-2 rounded-md border border-ln px-2.5 font-mono text-xs text-ink">
              pr_test_••••a91f <span className="chip font-sans">Test</span>
            </span>
          </div>
          <div className="flex flex-col gap-4 p-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 max-[640px]:grid-cols-1">
              <Field label="Endpoint" wide>
                <Select label="Endpoint" value={endpoint} onChange={setEndpoint} options={["POST /v1/check", "POST /v1/record", "GET /v1/recall", "POST /v1/rewind (as-of)", "GET /v1/rules/{id}"]} />
              </Field>
              <Field label="Agent">
                <Select label="Agent" value={agent} onChange={setAgent} options={["trend-bot", "launch-scout", "copy-trader"]} />
              </Field>
              <Field label="Subject">
                <input className="input is-m" defaultValue="wallet:7xKX…q2" />
              </Field>
              <Field label="Venue">
                <Select label="Venue" value={venue} onChange={setVenue} options={["Jupiter", "Phoenix", "Pump.fun"]} />
              </Field>
              <Field label="Token">
                <span className="relative">
                  <Coin coin={token.toLowerCase()} className="pointer-events-none absolute top-[7px] left-2" />
                  <select className="input cursor-pointer pl-8" value={token} aria-label="Token" onChange={(e) => setToken(e.target.value)}>
                    {TOKENS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </span>
              </Field>
              <Field label="Side">
                <Select label="Side" value={side} onChange={setSide} options={["Buy", "Sell"]} />
              </Field>
              <Field label="Size (SOL)">
                <input className="input is-m" value={size} onChange={(e) => setSize(e.target.value)} inputMode="decimal" />
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-sub">Signals</span>
              {signals.map(([k, v], i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_32px] gap-1.5">
                  <input className="input is-m" value={k} aria-label="Signal name" onChange={(e) => setSignals((s) => s.map((r, j) => (j === i ? [e.target.value, r[1]!] : r)))} />
                  <input className="input is-m" value={v} aria-label="Signal value" onChange={(e) => setSignals((s) => s.map((r, j) => (j === i ? [r[0]!, e.target.value] : r)))} />
                  <button type="button" className="more size-8" aria-label={`Remove ${k}`} onClick={() => setSignals((s) => s.filter((_, j) => j !== i))}>
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="h-7 self-start rounded-md px-1.5 text-xs font-medium text-sub hover:bg-soft hover:text-ink" onClick={() => setSignals((s) => [...s, ["", ""]])}>
                + Add signal
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-sub">As of</span>
              <div className="flex flex-wrap items-center gap-3">
                <input className="input is-m flex-[1_1_200px]" defaultValue="3 Dec 2026, 11:26 WAT" aria-label="As of" />
                <Switch checked={honest} onChange={setHonest}>
                  Time-honest
                </Switch>
              </div>
              <p className="text-xs text-sub">{honest ? "Prior hides every note, outcome and rule version written after 3 Dec 11:26 WAT." : "Time-honest is off: later notes can leak into this answer."}</p>
            </div>
            <div className="overflow-hidden rounded-[10px] border border-ln">
              <div className="flex items-center gap-1 border-b border-ln bg-raise pr-1.5 pl-1">
                <div role="tablist" aria-label="Language" className="flex flex-wrap gap-0.5">
                  {LANGS.map((l) => (
                    <button key={l} type="button" role="tab" aria-selected={lang === l} onClick={() => setLang(l)} className="-mb-px h-9 border-b-2 border-transparent px-2.5 text-xs font-medium text-sub hover:text-ink aria-selected:border-ink aria-selected:text-ink">
                      {l}
                    </button>
                  ))}
                </div>
                <CopyButton text={code} className="ml-auto h-[26px]" />
              </div>
              <pre className="m-0 max-h-[340px] overflow-auto bg-raise px-3.5 py-3 font-mono text-xs leading-[18px] text-ink">{code}</pre>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-ink h-9 px-3.5" onClick={run}>
                Run <span className="font-mono text-xs opacity-70">⌘↵</span>
              </button>
              <button type="button" className="btn h-9 px-3.5" onClick={() => setState("idle")}>
                Reset
              </button>
            </div>
          </div>
        </section>
        <section className="card min-h-[280px]" aria-live="polite" aria-label="Result">
          {state === "idle" ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center text-sub">
              <p>Run a check to see what Prior remembers.</p>
              <button type="button" onClick={run} className="inline-flex h-8 items-center gap-2 rounded-full border border-ln pr-3 pl-2 text-xs font-medium text-ink hover:border-strong">
                <Coin coin="moodeng" />
                Try MOODENG buy
              </button>
            </div>
          ) : state === "run" ? (
            <div className="flex min-h-[280px] items-center justify-center gap-2 text-sub">
              <span className="spin" />
              Checking {token} against memory as of 11:26 WAT…
            </div>
          ) : (
            <div className="flex flex-col gap-4 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex h-8 items-center rounded-full bg-loss-bg px-3.5 font-mono text-sm text-loss">SKIP</span>
                <span className="font-mono text-xs text-sub">200 OK · 46 ms</span>
              </div>
              <p className="text-[15px] leading-[22px] font-medium tracking-[-0.2px] text-ink">R-14 skips {token}: the top 10 holders own 41%, over its 30% limit.</p>
              <div>
                <h3 className="mb-1.5 text-xs font-medium text-sub">Rules that fired</h3>
                <div className="overflow-hidden rounded-lg border border-ln">
                  <button type="button" onClick={() => openPanel("rule", "R-14")} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-raise">
                    <span className="chip">R-14</span>
                    <span className="flex-1">Skips launches where the top 10 holders own more than 30%</span>
                    <Badge tone="live">Active</Badge>
                  </button>
                  <button type="button" onClick={() => openPanel("rule", "P-02")} className="flex w-full items-start gap-2.5 border-t border-ln px-3 py-2.5 text-left hover:bg-raise">
                    <span className="chip">P-02</span>
                    <span className="flex-1">Buys small on clean launches under 20 minutes old</span>
                    <span className="text-xs text-sub">not matched · age 6h</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-ink">trace_c41a09</span>
                <button type="button" className="btn h-[26px]" onClick={() => openPanel("case", "case_8f3a21")}>
                  Open similar case
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
