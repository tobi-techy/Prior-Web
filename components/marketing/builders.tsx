"use client";

import { useRef, useState } from "react";
import { copyText } from "@/components/ui/copy";
import { DOCS_URL, GITHUB_URL } from "@/lib/data/marketing";

const TABS = [
  { id: "sdk", label: "SDK" },
  { id: "mcp", label: "MCP" },
  { id: "cli", label: "CLI" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const INSTALL = "npm install prior-sdk";

function InstallLine() {
  const [done, setDone] = useState(false);
  return (
    <div className="mk-install">
      <span>
        <span className="c">$</span> {INSTALL}
      </span>
      <button
        type="button"
        className="mk-copy"
        onClick={() => {
          void copyText(INSTALL);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
      >
        <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

export function Builders() {
  const [tab, setTab] = useState<TabId>("sdk");
  const refs = useRef<Record<TabId, HTMLButtonElement | null>>({ sdk: null, mcp: null, cli: null });

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = TABS[(i + d + TABS.length) % TABS.length]!.id;
    setTab(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="mk-sec" id="builders">
      <div className="mk-wrap mk-dev">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">For builders</p>
          <h2>Add memory to your agent in three lines.</h2>
        </div>
        <div className="mk-build">
          <div className="mk-term mk-reveal">
            <div className="mk-term__bar">
              <i />
              <i />
              <i />
              <div className="mk-tabbar" role="tablist" aria-label="Ways to add Prior">
                {TABS.map((t, i) => (
                  <button
                    key={t.id}
                    ref={(el) => {
                      refs.current[t.id] = el;
                    }}
                    className="mk-tabbtn"
                    type="button"
                    role="tab"
                    id={`mk-tab-${t.id}`}
                    aria-selected={tab === t.id}
                    aria-controls={`mk-panel-${t.id}`}
                    tabIndex={tab === t.id ? 0 : -1}
                    onClick={() => setTab(t.id)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div role="tabpanel" id="mk-panel-sdk" aria-labelledby="mk-tab-sdk" hidden={tab !== "sdk"}>
              <InstallLine />
              <pre>
                <span className="k">import</span> {"{ Prior } "}
                <span className="k">from</span> <span className="s">&quot;prior-sdk&quot;</span>
                {";\n"}
                <span className="k">const</span> {"prior = "}
                <span className="k">new</span> <span className="f">Prior</span>
                {"({ "}
                <span className="p">apiKey</span>
                {": process.env.PRIOR_API_KEY });\n"}
                <span className="k">const</span> {"mem = "}
                <span className="k">await</span> {"prior."}
                <span className="f">recall</span>
                {"({ asOf, facts, seenAt });"}
              </pre>
            </div>
            <div role="tabpanel" id="mk-panel-mcp" aria-labelledby="mk-tab-mcp" hidden={tab !== "mcp"}>
              <div className="mk-mcp">
                <p>
                  Point any MCP client at the hosted endpoint <code>POST /mcp</code> with a <code>pr_</code> key.
                </p>
                <p>
                  Tools: <code>prior_recall</code> · <code>prior_check</code> · <code>prior_list_cases</code>
                </p>
              </div>
            </div>
            <div role="tabpanel" id="mk-panel-cli" aria-labelledby="mk-tab-cli" hidden={tab !== "cli"}>
              <pre>
                <span className="c">$</span>
                {" prior keys create\n"}
                <span className="c">$</span>
                {" prior replay <case_id>"}
              </pre>
            </div>
          </div>
          <div className="mk-reveal">
            <ul className="mk-facts">
              <li>
                <b>Non-custodial:</b> Prior never holds keys or sends a trade.
              </li>
              <li>
                <b>Deterministic:</b> no LLM between your agent and its memory.
              </li>
              <li>
                <b>Scoped keys:</b> your agent can never approve its own rules.
              </li>
              <li>
                <b>Fails safe:</b> recall times out at 300 ms and returns degraded, never a guess.
              </li>
            </ul>
            <div className="mk-actions">
              <a className="mk-btn mk-btn--ink" href={DOCS_URL} target="_blank" rel="noopener">
                Read the docs ↗
              </a>
              <a className="mk-btn" href={GITHUB_URL} target="_blank" rel="noopener">
                View on GitHub ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
