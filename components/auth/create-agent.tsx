"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { finishOnboarding } from "@/app/actions/console";
import { copyText } from "@/components/ui/copy";
import { priorClient } from "@/lib/api/client";
import { PriorApiError } from "@/lib/api/errors";
import { mapCreatedKey } from "@/lib/api/map/keys";
import { Mark } from "./mark";

type Step = 1 | 2 | 3;

const FIRST_KEY_SCOPES = [
  { id: "record" as const, label: "record", help: "Write Cases." },
  { id: "recall" as const, label: "recall", help: "Read memory before a trade." },
  { id: "read" as const, label: "read", help: "Dashboards and exports." },
  { id: "admin" as const, label: "admin", help: "Manage keys and rules for this agent." },
];

const TABS = ["Claude Code", "MCP", "Python SDK"] as const;

const PROMPT = `Add Prior to this trading agent so it has memory and tracing.
1. pip install prior-sdk and set PRIOR_API_KEY.
2. Before every trade call prior.recall(context) and follow the Rules and Playbooks it returns.
3. After every buy, sell or skip call prior.record(case) with what the agent saw and seen_at.
4. Wrap the Jupiter swap call with prior.adapters.jupiter.wrap so fills, slippage and fees are recorded.
Keep my strategy logic. Prior only adds memory, rules and traces.`;

const mcp = (token: string) => `{
  "mcpServers": {
    "prior": {
      "url": "https://mcp.prior.dev",
      "headers": {
        "Authorization": "Bearer ${token}"
      }
    }
  }
}`;

const python = (name: string) => `import os
from prior import Prior

prior = Prior(api_key=os.environ["PRIOR_API_KEY"], agent="${name}")

ctx = prior.recall(token)
prior.record(case)`;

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

/**
 * First-run setup in three steps: name the agent (the server action creates the Prior account and the
 * agent), make the first key (shown once), then wire it into an agent. Only the last two steps touch
 * the token, and it lives in this component's state only.
 */
export function CreateAgent() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState("Launch scout");
  const [agentName, setAgentName] = useState("Launch scout");
  const [keyName, setKeyName] = useState("first-key");
  const [env, setEnv] = useState<"test" | "live">("test");
  const [scopes, setScopes] = useState<("record" | "recall" | "read" | "admin")[]>(["record", "recall"]);
  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Claude Code");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const createAgent = async () => {
    const wanted = name.trim();
    if (!wanted) return;
    setBusy(true);
    setErr("");
    const res = await finishOnboarding(wanted);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setAgentName(wanted);
    setStep(2);
  };

  const createKey = async () => {
    if (!keyName.trim() || scopes.length === 0) return;
    setBusy(true);
    setErr("");
    try {
      const made = mapCreatedKey(await priorClient("/v1/keys", { method: "POST", body: { name: keyName.trim(), env, scopes, synthetic: false } }));
      setToken(made.token);
      setStep(3);
    } catch (e) {
      setErr(e instanceof PriorApiError ? e.plain : "The key was not created.");
    } finally {
      setBusy(false);
    }
  };

  const slug = agentName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
  const snippet = tab === "MCP" ? mcp(token ?? "pr_…") : tab === "Python SDK" ? python(slug) : PROMPT;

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
            {["Agent", "Key", "Connect"].map((s, i) => (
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
              <p className="au-step__sub">Each agent keeps its own Cases, Rules, Playbooks, Traces, adapters and keys. You can add up to five.</p>
            </div>
            <div className="au-q">
              <label className="au-name" htmlFor="agent-name">
                Name your agent
              </label>
              <input className="au-input" id="agent-name" type="text" value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
              <p className="au-hint">Default is &ldquo;My agent&rdquo;. You can rename it later.</p>
            </div>
            <div className="au-actions">
              <span />
              <button type="button" className="au-btn au-btn--primary" disabled={busy || !name.trim()} onClick={() => void createAgent()}>
                {busy ? "Creating agent…" : "Create agent"}
              </button>
            </div>
            {err ? (
              <p role="alert" className="au-warn">
                {err}
              </p>
            ) : null}
          </section>
        ) : step === 2 ? (
          <section className="au-step" aria-labelledby="s2-title">
            <div className="au-step__head">
              <h1 className="au-title" id="s2-title">
                Create your first key
              </h1>
              <p className="au-step__sub">
                {agentName} gets its own key. It is shown once, so copy it before you leave this page.
              </p>
            </div>
            <div className="au-q">
              <label className="au-name" htmlFor="key-name">
                Key name
              </label>
              <input className="au-input" id="key-name" type="text" value={keyName} maxLength={40} autoComplete="off" onChange={(e) => setKeyName(e.target.value)} />
            </div>
            <fieldset className="au-q" style={{ border: 0, margin: "0 0 28px", padding: 0 }}>
              <legend className="au-name" style={{ padding: 0, marginBottom: 10 }}>
                Scopes
              </legend>
              <div className="au-scopes">
                {FIRST_KEY_SCOPES.map((s) => (
                  <label key={s.id} className="au-chip au-chip--static" title={s.help} style={{ cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={scopes.includes(s.id)}
                      onChange={(e) => setScopes(e.target.checked ? [...scopes, s.id] : scopes.filter((x) => x !== s.id))}
                    />{" "}
                    {s.label}
                  </label>
                ))}
              </div>
              <p className="au-hint">admin is off by default. Add it when this key manages other keys and rules.</p>
            </fieldset>
            <div className="au-q">
              <span className="au-name">Environment</span>
              <div className="au-ltabs" role="tablist" aria-label="Key environment">
                {(["test", "live"] as const).map((e) => (
                  <button key={e} type="button" role="tab" aria-selected={env === e} className={`au-ltab ${env === e ? "is-on" : ""}`} onClick={() => setEnv(e)}>
                    {e === "test" ? "Test" : "Live"}
                  </button>
                ))}
              </div>
              <p className="au-hint">{env === "test" ? "Sandbox memory. Nothing here mixes with Live Cases." : "Records real fills. Live Cases feed Rules and Playbooks."}</p>
            </div>
            <div className="au-actions au-actions--split">
              <button type="button" className="au-link" onClick={() => router.push("/console")}>
                Skip for now
              </button>
              <button type="button" className="au-btn au-btn--primary" disabled={busy || !keyName.trim() || scopes.length === 0} onClick={() => void createKey()}>
                {busy ? "Creating key…" : `Create ${env} key`}
              </button>
            </div>
            {err ? (
              <p role="alert" className="au-warn">
                {err}
              </p>
            ) : null}
          </section>
        ) : (
          <section className="au-step" aria-labelledby="s3-title">
            <div className="au-step__head">
              <h1 className="au-title" id="s3-title">
                Connect {agentName}
              </h1>
              <p className="au-step__sub">{token ? "Your key is filled in below. It is not shown again after you leave." : "You skipped the key. Add one from the Keys screen when you are ready."}</p>
            </div>
            {token ? (
              <div className="au-key">
                <p className="au-label">Your key</p>
                <div className="au-key__row">
                  <code className="au-key__val">{token}</code>
                  <CopyBtn text={token} />
                </div>
                <p className="au-warn">Copy it now. You won&apos;t see it again.</p>
              </div>
            ) : null}
            <div className="au-ltabs" role="tablist" aria-label="Connect with">
              {TABS.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={`au-ltab ${tab === t ? "is-on" : ""}`} onClick={() => setTab(t)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="au-code">
              <div className="au-code__bar">
                <span>{tab}</span>
                <CopyBtn text={snippet} />
              </div>
              <pre>{snippet}</pre>
            </div>
            <div className="au-actions au-actions--split">
              <button type="button" className="au-btn" onClick={() => setStep(2)}>
                Back
              </button>
              <button type="button" className="au-btn au-btn--primary" onClick={() => router.push("/console")}>
                Go to Overview
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
