"use client";

/* eslint-disable @next/next/no-img-element -- venue logos */
import Link from "next/link";
import { useState } from "react";
import { copyText } from "@/components/ui/copy";

const NAV = [
  { label: "Overview", href: "/console/overview", d: "M2.5 2.5h4.5v4.5h-4.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5h-4.5zM9 9h4.5v4.5H9z" },
  { label: "Cases", href: "/console/cases", count: "0", d: "M2.5 4h11M2.5 8h11M2.5 12h7" },
  { label: "Playbooks", href: "/console/memory", count: "0", d: "M3.5 2.5h7l2 2v9h-9zM6 7.5l1.5 1.5 2.5-3" },
  { label: "Rules", href: "/console/memory", count: "0", d: "M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z" },
  { label: "Traces", href: "/console/cases", count: "0", d: "M1.5 8h3l2-4.5 3 9 2-4.5h3" },
  { label: "Adapters", href: "/console/adapters", count: "1", d: "M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" },
  { label: "API keys", href: "/console/keys", count: "1", d: "M7.6 8.4L13 3M11 5l1.8 1.8M5.5 13.5a3 3 0 100-6 3 3 0 000 6z" },
  { label: "Settings", href: "/console/settings", d: "M8 10a2 2 0 100-4 2 2 0 000 4zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2" },
];
const AGENTS = [
  { name: "Launch scout", logo: "/logos/jupiter.svg", badge: "Test", sel: true },
  { name: "Market caller", logo: "/logos/jupiter.svg", badge: "Live", live: true },
  { name: "Perp desk", logo: "/logos/phoenix.png", badge: "Test" },
];
const PROMPT = "Add Prior to this trading agent so it has memory and tracing.";

function Ok() {
  return (
    <span className="au-ok">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** First-run state for a new agent: listening for the first Case. */
export function AgentReady() {
  const [menu, setMenu] = useState(true);
  const [copied, setCopied] = useState(false);
  return (
    <div className="au-root light-scope">
      <div className="au-app">
        <aside className="au-side">
          <button className="au-switch" type="button" aria-expanded={menu} aria-controls="agent-menu" onClick={() => setMenu((m) => !m)}>
            <span className="au-tile">
              <img className="au-logo au-logo--16" src="/logos/jupiter.svg" alt="" />
            </span>
            <span className="au-name">Launch scout</span>
            <svg className="au-switch__chev" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 6.5l3-3 3 3M5 9.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {menu ? (
            <div className="au-menu" id="agent-menu">
              <p className="au-label">Agents</p>
              {AGENTS.map((a) => (
                <button key={a.name} className="au-menu__item" type="button" onClick={() => setMenu(false)}>
                  <img className="au-logo au-logo--16" src={a.logo} alt="" />
                  <span>{a.name}</span>
                  <span className={`au-badge ${a.live ? "au-badge--live" : ""}`}>{a.badge}</span>
                  {a.sel ? (
                    <svg className="au-menu__check" viewBox="0 0 16 16" aria-label="Selected">
                      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className="au-menu__spacer" />
                  )}
                </button>
              ))}
              <Link className="au-menu__item au-menu__new" href="/onboarding">
                + New agent
              </Link>
            </div>
          ) : null}
          <nav className="au-nav" aria-label="Agent">
            {NAV.map((n, i) => (
              <Link key={n.label} className="au-nav-item" href={n.href} aria-current={i === 0 ? "page" : undefined}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d={n.d} />
                </svg>
                {n.label}
                {n.count ? <span className="count">{n.count}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="au-side__foot">
            <span className="au-avatar">TA</span>
            <span className="au-header">Tobi&apos;s team</span>
          </div>
        </aside>
        <main className="au-main">
          <div className="au-main__top">
            <h1 className="au-title">Launch scout</h1>
            <span className="au-badge">Test</span>
            <span className="au-crumb" style={{ marginLeft: "auto" }}>
              Overview
            </span>
          </div>
          <div className="au-empty">
            <div className="au-empty__in">
              <span className="au-pulse" aria-hidden="true" />
              <p className="au-name">Listening for the first Case</p>
              <p className="au-empty__sent">No Cases yet. Paste the setup prompt into your agent, then make one trade.</p>
              <ul className="au-checks">
                <li>
                  <Ok />
                  <span>Key created</span>
                  <span className="au-st">Done</span>
                </li>
                <li>
                  <Ok />
                  <span>Prompt copied</span>
                  <span className="au-st">Done</span>
                </li>
                <li className="is-wait">
                  <span className="au-wait" />
                  <span>First Case received</span>
                  <span className="au-st">Waiting</span>
                </li>
                <li className="is-wait">
                  <span className="au-wait" />
                  <span>First check-back settled</span>
                  <span className="au-st">Waiting</span>
                </li>
              </ul>
              <div className="au-empty__acts">
                <button
                  className="au-btn"
                  type="button"
                  onClick={() => {
                    void copyText(PROMPT);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? "Copied" : "Copy setup prompt again"}
                </button>
                <a className="au-link" href="https://prior.dev/docs" target="_blank" rel="noopener noreferrer">
                  Read the docs
                </a>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
