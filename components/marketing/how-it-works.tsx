"use client";

import { useEffect, useRef } from "react";

/** One highlighted run of code: [class, text]. Classes: k keyword, s string, n number, p property, f function. */
type Tok = readonly [string, string];
type Step = {
  label: string;
  title: string;
  body: string;
  file: string;
  lines: readonly (readonly Tok[])[];
  tone: "skip" | "rec" | "pass" | "abort";
  result: string;
};

/** Real code from prior-sdk and the Prior repo. Kept in step with the approved static landing. */
const STEPS: readonly Step[] = [
  {
    label: "Step 01",
    title: "Recall before the trade.",
    body: "The agent asks what memory knew at the moment of the decision.",
    file: "agent.ts",
    lines: [
      [["k", "import"], ["", " { Prior } "], ["k", "from"], ["", " "], ["s", "\"prior-sdk\""], ["", ";"]],
      [["", " "]],
      [["k", "const"], ["", " prior = "], ["k", "new"], ["", " "], ["f", "Prior"], ["", "({ "], ["p", "apiKey"], ["", ": process.env.PRIOR_API_KEY });"]],
      [["", " "]],
      [["k", "const"], ["", " mem = "], ["k", "await"], ["", " prior."], ["f", "recall"], ["", "({"]],
      [["", "  "], ["p", "asOf"], ["", ": "], ["s", "\"2026-12-05T12:00:00Z\""], ["", ","]],
      [["", "  "], ["p", "facts"], ["", ": { "], ["p", "top10_holders_pct"], ["", ": "], ["n", "41.2"], ["", " },"]],
      [["", "  "], ["p", "seenAt"], ["", ": "], ["s", "\"2026-12-05T11:59:59Z\""], ["", ","]],
      [["", "});"]],
    ],
    tone: "skip",
    result: "hint: skip · R-volume_usd-lt-250000 fired",
  },
  {
    label: "Step 02",
    title: "Record the decision.",
    body: "Trade or skip, every decision becomes a case.",
    file: "agent.ts",
    lines: [
      [["k", "const"], ["", " recorded = "], ["k", "await"], ["", " prior."], ["f", "record"], ["", "({"]],
      [["", "  "], ["p", "action"], ["", ": "], ["s", "\"buy\""], ["", ","]],
      [["", "  "], ["p", "instrument"], ["", ": { "], ["p", "mint"], ["", ": "], ["s", "\"<mint>\""], ["", ", "], ["p", "symbol"], ["", ": "], ["s", "\"ACT\""], ["", ", "], ["p", "venue"], ["", ": "], ["s", "\"jupiter\""], ["", " },"]],
      [["", "  "], ["p", "facts"], ["", ": { "], ["p", "top10_holders_pct"], ["", ": "], ["n", "41.2"], ["", " },"]],
      [["", "  "], ["p", "decidedAt"], ["", ": "], ["s", "\"2026-12-05T12:00:00Z\""], ["", ","]],
      [["", "  "], ["p", "recall"], ["", ": mem,"]],
      [["", "});"]],
    ],
    tone: "rec",
    result: "case recorded · check-backs at 1h · 6h · 24h · 7d",
  },
  {
    label: "Step 03",
    title: "One gate decides what exists at time T.",
    body: "Recall, learning and replay all read through it. It counts what it hides.",
    file: "prior/core/time.py",
    lines: [
      [["k", "def"], ["", " "], ["f", "visible_at"], ["", "(rows, t):"]],
      [["", "    cutoff = "], ["f", "as_utc"], ["", "(t)"]],
      [["", "    "], ["k", "for"], ["", " case "], ["k", "in"], ["", " rows["], ["s", "\"cases\""], ["", "]:"]],
      [["", "        "], ["k", "if"], ["", " case.known_at <= cutoff "], ["k", "and"], ["", " case.decided_at <= cutoff:"]],
      [["", "            visible_cases."], ["f", "append"], ["", "(case)"]],
      [["", "        "], ["k", "else"], ["", ":"]],
      [["", "            future_cases += "], ["n", "1"]],
    ],
    tone: "pass",
    result: "$ACT replay · 9,629 future outcomes hidden · passed",
  },
  {
    label: "Step 04",
    title: "History can't be rewritten.",
    body: "The database refuses updates and deletes.",
    file: "prior/store/sqlite.py",
    lines: [
      [["k", "CREATE TRIGGER IF NOT EXISTS"], ["", " cases_no_update"]],
      [["k", "BEFORE UPDATE ON"], ["", " cases"]],
      [["k", "BEGIN"]],
      [["", "  "], ["k", "SELECT"], ["", " "], ["f", "RAISE"], ["", "(ABORT, "], ["s", "'append_only: cases'"], ["", ");"]],
      [["k", "END"], ["", ";"]],
    ],
    tone: "abort",
    result: "UPDATE cases ... → append_only: cases",
  },
];

/**
 * Types each panel's code in line by line when it scrolls into view, then fades the result in.
 * Without IntersectionObserver or under reduced motion the code simply shows in full.
 */
function CodePanel({ step }: { step: Step }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("mk-anim");
    const timers: number[] = [];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.disconnect();
          let delay = 0;
          el.querySelectorAll<HTMLElement>(".mk-ln").forEach((ln) => {
            const len = Math.max(1, ln.textContent?.length ?? 1);
            const dur = Math.min(700, 60 + len * 14);
            timers.push(
              window.setTimeout(() => {
                ln.style.transitionDuration = `${dur}ms`;
                ln.style.transitionTimingFunction = `steps(${len}, end)`;
                ln.classList.add("is-on");
              }, delay),
            );
            delay += dur + 60;
          });
          const res = el.querySelector(".mk-result");
          timers.push(window.setTimeout(() => res?.classList.add("is-on"), delay + 150));
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div className="mk-term" ref={ref}>
      <div className="mk-term__bar">
        <i />
        <i />
        <i />
        <span className="mk-term__file">{step.file}</span>
      </div>
      <pre>
        {step.lines.map((line, i) => (
          <span key={i}>
            <span className="mk-ln">
              {line.map(([cls, text], j) =>
                cls ? (
                  <span key={j} className={cls}>
                    {text}
                  </span>
                ) : (
                  text
                ),
              )}
            </span>
            {i < step.lines.length - 1 ? "\n" : null}
          </span>
        ))}
      </pre>
      <p className={`mk-result mk-result--${step.tone}`}>{step.result}</p>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section className="mk-sec" id="how">
      <div className="mk-wrap">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">How it works</p>
          <h2>Four steps, all real code.</h2>
          <p className="mk-lead">
            Recall before the trade, record the decision, and let the time gate and the append-only store keep memory
            honest.
          </p>
        </div>
        <div className="mk-csteps">
          {STEPS.map((step) => (
            <article className="mk-cstep" key={step.label}>
              <div className="mk-cstep__copy">
                <p className="mk-mono">{step.label}</p>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
              <CodePanel step={step} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
