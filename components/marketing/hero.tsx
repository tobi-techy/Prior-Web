import Link from "next/link";
import { continueAsGuest } from "@/app/actions/guest";
import { CopyPromptButton } from "./copy-buttons";
import { HeroDashboard } from "./hero-dashboard";
import { entryHref } from "@/lib/auth/mode";
import { Logo } from "./logo";

const WORKS = [
  { id: "lg-claude", cls: "mk-lg--claude", label: "Claude Code" },
  { id: "lg-cursor", cls: "mk-lg--ink", label: "Cursor" },
  { id: "lg-openai", cls: "mk-lg--ink", label: "Codex" },
  { id: "lg-python", cls: "mk-lg--py", label: "Python" },
  { id: "lg-ts", cls: "mk-lg--ts", label: "TypeScript" },
];

export function Hero() {
  const start = entryHref();
  return (
    <header className="mk-hero">
      <div className="mk-wrap mk-heroin">
        <nav className="mk-nav" aria-label="Main">
          <Logo href="#top" />
          <div className="mk-navlinks">
            <a href="#features">Features</a>
            <a href="#playbooks">Playbooks</a>
            <a href="#how">How it works</a>
            <a href="#builders">Docs</a>
            <a href="https://github.com/tobi-techy/Prior-Web" target="_blank" rel="noopener noreferrer">
              GitHub ↗
            </a>
          </div>
          <Link className="mk-btn mk-btn--ink" href={start}>
            Start building →
          </Link>
        </nav>

        <div className="mk-herocopy">
          <p className="mk-mono">Memory and tracing for trading agents</p>
          <h1>Trading agents that learn from every trade.</h1>
          <p className="mk-sub">
            Prior gives your agent memory and a trace of every decision. Each trade becomes a Case, wins
            become Playbooks, losses become Rules, so it gets better the way real traders do.
          </p>
          <div className="mk-actions">
            <Link className="mk-btn mk-btn--ink" href={start}>
              Start building for free →
            </Link>
            <CopyPromptButton label="Copy setup prompt" />
          </div>
          <form action={continueAsGuest} className="mk-guest">
            <button className="mk-btn mk-btn--sm" type="submit">
              Try the live console →
            </button>
          </form>
          <p className="mk-hint">Paste it into Claude Code, Cursor or your agent to set up Prior.</p>
          <ul className="mk-works" aria-label="Works with">
            {WORKS.map((w) => (
              <li key={w.id}>
                <svg className={`mk-lg ${w.cls}`} aria-hidden="true">
                  <use href={`#${w.id}`} />
                </svg>
                {w.label}
              </li>
            ))}
          </ul>
        </div>

        <HeroDashboard />
      </div>
    </header>
  );
}
