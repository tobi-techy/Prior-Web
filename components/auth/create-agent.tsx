"use client";

/* eslint-disable @next/next/no-img-element -- venue logos */
import Link from "next/link";
import { useState } from "react";
import { copyText } from "@/components/ui/copy";
import { Mark } from "./mark";

const TRADES = [
  { id: "spot", name: "Spot launches", note: "New tokens on Solana DEXs" },
  { id: "pred", name: "Prediction markets", note: "YES/NO bets that resolve" },
  { id: "perps", name: "Perps", note: "Leveraged positions with funding" },
  { id: "other", name: "Something else", note: "You describe it in Settings later" },
];
const HORIZONS = ["1h", "6h", "24h", "7d"];
const VENUES = [
  { id: "jup", name: "Jupiter", note: "Swap", logo: "/logos/jupiter.svg", badge: "Live", live: true, on: true },
  { id: "jpred", name: "Jupiter Predict", note: "Prediction markets", logo: "/logos/jupiter.svg", badge: "Beta" },
  { id: "phx", name: "Phoenix", note: "Perps", logo: "/logos/phoenix.png", badge: "Beta" },
  { id: "custom", name: "Custom API", note: "Wrap any function" },
];
const HINTS = { test: "Sandbox memory. Nothing here mixes with Live Cases.", live: "Records real fills. Live Cases feed Rules and Playbooks." };
const KEY = "pr_test_41b09e7c2d5a83f1b6e04c9a9e07";

const PROMPT = `Add Prior to this trading agent so it has memory and tracing.
1. pip install prior-sdk and set PRIOR_API_KEY.
2. Before every trade call prior.recall(context) and follow the Rules and Playbooks it returns.
3. After every buy, sell or skip call prior.record(case) with what the agent saw and seen_at.
4. Wrap the Jupiter swap call with prior.adapters.jupiter.wrap so fills, slippage and fees are recorded.
Keep my strategy logic. Prior only adds memory, rules and traces.`;
const MCP = `{
  "mcpServers": {
    "prior": {
      "url": "https://mcp.prior.dev",
      "headers": {
        "Authorization": "Bearer pr_test_…"
      }
    }
  }
}`;

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="au-btn"
      type="button"
      onClick={() => {
        void copyText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function CreateAgent() {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("Launch scout");
  const [trades, setTrades] = useState("spot");
  const [mode, setMode] = useState<"test" | "live">("test");
  const [tab, setTab] = useState("Claude Code");
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
  const panel = tab === "Python SDK" ? "python" : tab === "MCP" ? "mcp" : "prompt";
  const python = `import os\nfrom prior import Prior\n\nprior = Prior(api_key=os.environ["PRIOR_API_KEY"], agent="${slug}")\n\nctx = prior.recall(token)\nprior.record(case)`;

  return (
    <div className="au-root light-scope">
      <header className="au-top">
        <Mark small />
        <button className="au-team" type="button">
          Tobi&apos;s team <span aria-hidden="true">▾</span>
        </button>
      </header>
      <main className="au-wrap">
        <div className="au-stepper">
          <ol aria-label="Steps">
            {["Agent", "Venues", "Connect"].map((s, i) => (
              <li key={s} className={i + 1 === step ? "is-on" : i + 1 < step ? "is-done" : ""} aria-current={i + 1 === step ? "step" : undefined}>
                <b>{i + 1}</b>
                {s}
              </li>
            ))}
          </ol>
          <p className="au-label">Step {step} of 3</p>
        </div>

        {step === 1 ? (
          <section className="au-step" aria-labelledby="s1-title">
            <div className="au-step__head">
              <h1 className="au-title" id="s1-title">
                Set up your agent
              </h1>
              <p className="au-step__sub">Each agent keeps its own Cases, Rules, Playbooks, Traces, adapters and keys.</p>
            </div>
            <div className="au-q">
              <label className="au-name" htmlFor="agent-name">
                Name your agent
              </label>
              <input className="au-input" id="agent-name" type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </div>
            <fieldset className="au-q" style={{ border: 0, margin: "0 0 28px", padding: 0 }}>
              <legend className="au-name" style={{ padding: 0, marginBottom: 10 }}>
                What does it trade?
              </legend>
              <div className="au-grid">
                {TRADES.map((t) => (
                  <label key={t.id} className="au-opt">
                    <input type="radio" name="trades" value={t.id} checked={trades === t.id} onChange={() => setTrades(t.id)} />
                    <span className="au-opt__txt">
                      <span className="au-name">{t.name}</span>
                      <span className="au-header">{t.note}</span>
                    </span>
                    <span className="au-radio" />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="au-q" style={{ border: 0, margin: "0 0 28px", padding: 0 }}>
              <legend className="au-name" style={{ padding: 0, marginBottom: 10 }}>
                Check back after
              </legend>
              <div className="au-chips">
                {HORIZONS.map((h) => (
                  <label key={h} className="au-chip">
                    <input type="checkbox" defaultChecked />
                    {h}
                  </label>
                ))}
              </div>
              <p className="au-hint">Prior revisits every trade and skip at these times to settle outcomes.</p>
            </fieldset>
            <div className="au-q">
              <p className="au-name" id="mode-label">
                Mode
              </p>
              <div className="au-mode">
                <div className="au-tabs" role="radiogroup" aria-labelledby="mode-label">
                  {(["test", "live"] as const).map((m) => (
                    <button key={m} className="au-tab" type="button" role="radio" aria-checked={mode === m} aria-selected={mode === m} onClick={() => setMode(m)}>
                      {m === "live" ? <span className="au-livedot" aria-hidden="true" /> : null}
                      {m === "test" ? "Test" : "Live"}
                    </button>
                  ))}
                </div>
                <p className="au-hint">{HINTS[mode]}</p>
              </div>
            </div>
            <div className="au-actions">
              <button className="au-btn au-btn--primary" type="button" onClick={() => setStep(2)}>
                Continue
              </button>
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="au-step" aria-labelledby="s2-title">
            <div className="au-step__head">
              <h1 className="au-title" id="s2-title">
                Where does it execute?
              </h1>
              <p className="au-step__sub">Prior wraps your own calls. It never holds keys or routes orders.</p>
            </div>
            <div className="au-venues">
              {VENUES.map((v) => (
                <label key={v.id} className="au-opt">
                  <input type="checkbox" defaultChecked={v.on} />
                  {v.logo ? (
                    <span className="au-tile">
                      <img className="au-logo" src={v.logo} alt="" />
                    </span>
                  ) : (
                    <span className="au-codeglyph">
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  )}
                  <span className="au-opt__txt">
                    <span className="au-name">{v.name}</span>
                    <span className="au-header">{v.note}</span>
                  </span>
                  {v.badge ? <span className={`au-badge ${v.live ? "au-badge--live" : ""}`}>{v.badge}</span> : null}
                  <span className="au-box">
                    <Check />
                  </span>
                </label>
              ))}
            </div>
            <div className="au-actions au-actions--split">
              <button className="au-btn" type="button" onClick={() => setStep(1)}>
                Back
              </button>
              <button className="au-btn au-btn--primary" type="button" onClick={() => setStep(3)}>
                Continue
              </button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="au-step" aria-labelledby="s3-title">
            <div className="au-step__head">
              <h1 className="au-title" id="s3-title">
                Connect {name || "your agent"}
              </h1>
              <p className="au-step__sub">One key per agent. Recall and record calls with it land in this agent&apos;s memory only.</p>
            </div>
            <div className="au-key">
              <p className="au-label">Test key</p>
              <div className="au-key__row">
                <code className="au-key__val">pr_test_41b09e…9e07</code>
                <CopyBtn text={KEY} />
              </div>
              <p className="au-warn">Copy it now. You won&apos;t see it again.</p>
              <div className="au-scopes">
                <span className="au-hint">Scopes</span>
                <span className="au-chip au-chip--static">record</span>
                <span className="au-chip au-chip--static">recall</span>
              </div>
            </div>
            <div className="au-q" style={{ marginBottom: 12 }}>
              <p className="au-name">Paste this into your agent</p>
            </div>
            <div className="au-ltabs" role="tablist" aria-label="Where your agent runs">
              {[
                { id: "Claude Code", icon: "/logos/claude.svg" },
                { id: "Cursor", icon: "/logos/cursor.svg" },
                { id: "Codex", icon: "/logos/openai.svg" },
                { id: "Python SDK", icon: "/logos/python.svg" },
                { id: "MCP" },
              ].map((t) => (
                <button key={t.id} className="au-ltab" type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                  {t.icon ? <img src={t.icon} alt="" width={16} height={16} /> : <span className="au-mcpglyph" aria-hidden="true">M</span>}
                  {t.id}
                </button>
              ))}
            </div>
            <div className="au-code" role="tabpanel">
              <div className="au-code__bar">
                <span className="au-label">{panel === "prompt" ? `Setup prompt · ${tab}` : panel === "python" ? "agent.py" : "mcp.json"}</span>
                <CopyBtn text={panel === "prompt" ? PROMPT : panel === "python" ? python : MCP} />
              </div>
              <pre>{panel === "prompt" ? PROMPT : panel === "python" ? python : MCP}</pre>
            </div>
            <div className="au-actions au-actions--split">
              <button className="au-btn" type="button" onClick={() => setStep(2)}>
                Back
              </button>
              <Link className="au-btn au-btn--primary" href="/onboarding/ready">
                Go to agent
              </Link>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
