"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { isLive } from "@/lib/api/config";
import { AS_OF_PRESETS } from "@/lib/data/agents";
import { useAgentName } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import { track } from "@/lib/telemetry";
import { Timeline } from "./timeline";

const VENUES = [
  { name: "Jupiter spot", usd: 2180, pct: 64, color: "var(--d1)" },
  { name: "Jupiter Predict", usd: 860, pct: 25, color: "var(--d2)" },
  { name: "Phoenix", usd: 370, pct: 11, color: "var(--d3)" },
];

type QKey = "r14" | "rules" | "venue";
interface QA {
  q: string;
  think: string;
  a: string;
  card: (saved: boolean, save: () => void, open: (id: string) => void) => ReactNode;
  src: string[];
}

const QAS: Record<QKey, QA> = {
  r14: {
    q: "Why didn’t R-14 fire on MOODENG?",
    think: "Pulled case_8f3a21 and R-14 v3. Compared the decision time, 11:31:04 WAT, with when each input landed. The holder snapshot landed at 11:35, after the cutoff.",
    a: "R-14 skips launches where the top 10 holders own over 30%. MOODENG was at 31% as of 11:31 WAT, but the holder snapshot arrived 4 min after the decision, so R-14 couldn’t see it. Replay confirms no lookahead.",
    card: (saved, save, open) => (
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-ln p-3.5">
        <p className="lab">Decision timeline</p>
        <div className="mt-1 mb-9">
          <Timeline cut={55} ticks={[{ at: 6, label: "R-14 v3 · 1 Dec 09:12" }, { at: 55, label: "decided 11:31" }, { at: 70, label: "holders 11:35" }, { at: 99, label: "24h settle" }]} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => open("case_8f3a21")}>
            Open case
          </button>
          <button type="button" className="btn" disabled={saved} onClick={save}>
            {saved ? "Saved to reports ✓" : "Save to reports"}
          </button>
        </div>
      </div>
    ),
    src: ["case_8f3a21", "R-14"],
  },
  rules: {
    q: "Which rules saved the most this week?",
    think: "Summed the losses each active rule avoided with its skips over the last 7 days, priced at 24h settle.",
    a: "R-14 saved the most this week: $1,140 in avoided losses, nearly twice R-09.",
    card: () => (
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-ln p-3.5">
        <p className="lab">Losses avoided · 7d</p>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2">
          {[["R-14", 1140], ["R-09", 610], ["R-11", 380]].map(([id, v]) => (
            <Row key={id} id={String(id)} v={Number(v)} max={1140} />
          ))}
        </div>
      </div>
    ),
    src: ["R-14", "R-09", "R-11"],
  },
  venue: {
    q: "Show losses by venue",
    think: "Grouped this week’s losing trades by venue and summed realised losses at 24h settle.",
    a: "Jupiter spot carries most of this week’s losses, about two thirds, in line with where most trades ran.",
    card: () => (
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-ln p-3.5">
        <p className="lab">Losses by venue · 7d</p>
        <div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={VENUES.map((v) => `${v.name} ${v.pct}%`).join(", ")}>
          {VENUES.map((v) => (
            <span key={v.name} style={{ width: `${v.pct}%`, background: v.color }} />
          ))}
        </div>
        <ul>
          {VENUES.map((v) => (
            <li key={v.name} className="grid grid-cols-[10px_minmax(0,1fr)_auto_56px] items-center gap-2 border-ln py-[7px] text-ink [&+li]:border-t">
              <i className="size-2 rounded-[2px]" style={{ background: v.color }} />
              <span>{v.name}</span>
              <span className="text-right font-mono text-xs">${v.usd.toLocaleString("en-US")}</span>
              <span className="text-right font-mono text-xs text-sub">{v.pct}%</span>
            </li>
          ))}
        </ul>
      </div>
    ),
    src: ["case_8f3a21"],
  },
};

function Row({ id, v, max }: { id: string; v: number; max: number }) {
  return (
    <>
      <span className="m">{id}</span>
      <i className="block h-2.5 overflow-hidden rounded-full bg-soft">
        <b className="block h-full rounded-full bg-d1" style={{ width: `${Math.round((v / max) * 100)}%` }} />
      </i>
      <span className="text-right font-mono text-xs text-ink">${v.toLocaleString("en-US")}</span>
    </>
  );
}

/**
 * Ask Prior side chat (⌘J). Live mode asks `/api/ask`, which grounds the LLM in the cases and rules
 * this caller's agent owns; sample mode keeps the canned answers that ship with the demo, and says so.
 */
export function AskPrior() {
  const { askOpen, toggleAsk } = useConsole();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleAsk();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [toggleAsk]);

  if (!askOpen) return null;
  return isLive ? <LiveAskPrior /> : <SampleAskPrior />;
}

/* ---------- live ---------- */

interface LiveMsg {
  q: string;
  answer?: string;
  sources?: string[];
  model?: string;
  ms?: number;
  error?: string;
  pending?: boolean;
}

const SUGGESTIONS = [
  "Why did my agent skip its last trade?",
  "Which rules fired most this week?",
  "Which cases still need review?",
];

/** The real thing: one question, the caller's own memory on the server, one grounded answer. */
function LiveAskPrior() {
  const agentName = useAgentName();
  const { setAskOpen, openPanel } = useConsole();
  const [thread, setThread] = useState<LiveMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const inRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => inRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [thread]);

  const patchLast = (patch: Partial<LiveMsg>) =>
    setThread((t) => t.map((m, i) => (i === t.length - 1 ? { ...m, ...patch } : m)));

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    setThread((t) => [...t, { q, pending: true }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const body = (await res.json().catch(() => null)) as
        | { answer?: string; sources?: string[]; model?: string; ms?: number; error?: { type?: string; message?: string } }
        | null;
      if (!res.ok) {
        patchLast({ pending: false, error: body?.error?.message ?? "Ask Prior could not answer that." });
        track(body?.error?.type === "llm_not_configured" ? "ask_unconfigured" : "ask_failed", { status: res.status });
      } else {
        patchLast({ pending: false, answer: body?.answer ?? "", sources: body?.sources ?? [], model: body?.model, ms: body?.ms });
        track("ask_asked", { model: body?.model ?? "unknown", status: res.status, reason: String(body?.sources?.length ?? 0) });
      }
    } catch {
      patchLast({ pending: false, error: "The console could not reach its own answer service. Try again." });
      track("ask_failed", { reason: "network" });
    } finally {
      setBusy(false);
    }
  }

  const asked = new Set(thread.map((m) => m.q));
  const left = SUGGESTIONS.filter((s) => !asked.has(s));

  return (
    <aside id="ask" aria-label="Ask Prior" className="flex h-screen min-h-0 min-w-0 flex-col border-l border-ln bg-surface max-[900px]:fixed max-[900px]:inset-y-0 max-[900px]:right-0 max-[900px]:z-25 max-[900px]:w-[min(400px,100vw)]">
      <div className="flex h-12 flex-none items-center gap-2 border-b border-ln pr-3 pl-4">
        <Icon name="sparkle" className="text-d1" />
        <span className="min-w-0 truncate font-medium text-ink">
          Ask Prior <span className="font-normal text-sub">· {agentName}</span>
        </span>
        <span className="pill ml-auto">Live</span>
        <button type="button" className="more" aria-label="Close Ask Prior" title="Close · ⌘J" onClick={() => setAskOpen(false)}>
          <Icon name="close" size={14} />
        </button>
      </div>

      <div ref={bodyRef} aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-5">
        {thread.length === 0 ? (
          <div>
            <p className="h mb-0.5">Ask about {agentName}</p>
            <p className="text-sub">Answers read the cases and rules this console has loaded for your agent. The key stays on the server.</p>
          </div>
        ) : null}

        {thread.map((m, i) => (
          <div key={i} className="flex flex-col gap-3">
            <p className="max-w-[85%] self-end rounded-[14px_14px_4px_14px] bg-ink px-3 py-2 text-on-ink">{m.q}</p>
            {m.pending ? (
              <p className="flex items-center gap-2 text-sub">
                <span className="spin" />
                Reading cases and rules…
              </p>
            ) : m.error ? (
              <div role="alert" className="rounded-[10px] border border-ln bg-soft px-3 py-2.5 text-tx">
                <p>{m.error}</p>
                <p className="mt-1 text-xs text-sub">
                  Set <span className="font-mono">LLM_API_KEY</span> on the console to turn this on.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 text-ink">
                <p className="whitespace-pre-wrap">{m.answer}</p>
                {m.sources?.length ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="lab">Sources</span>
                    {m.sources.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => openPanel(s.startsWith("case_") ? "case" : "rule", s)}
                        className="rounded border border-transparent bg-soft px-[7px] py-[5px] font-mono text-xs leading-none text-ink transition-colors hover:border-strong"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : null}
                <p className="font-mono text-xs text-sub">
                  {m.model ? `${m.model} · ${m.ms ?? 0} ms` : ""}
                </p>
              </div>
            )}
          </div>
        ))}

        {left.length ? (
          <div className="flex flex-col items-start gap-2">
            {left.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void ask(s)}
                disabled={busy}
                className="min-h-8 rounded-full border border-ln px-3 py-1.5 text-left text-ink transition-colors hover:bg-soft disabled:opacity-60 max-[640px]:min-h-11"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <form
        className="mx-4 mt-3 mb-4 flex flex-none items-center gap-2 rounded-[10px] border border-ln py-1.5 pr-1.5 pl-3 transition-colors focus-within:border-strong"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
      >
        <input
          ref={inRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about trades, rules or memory…"
          aria-label="Ask about trades, rules or memory"
          autoComplete="off"
          maxLength={400}
          className="h-7 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-sub"
        />
        <button type="submit" aria-label="Send" disabled={busy || !input.trim()} className="grid size-7 flex-none place-items-center rounded-md bg-ink text-on-ink hover:bg-[var(--ink-hover)] disabled:opacity-50 max-[640px]:size-11">
          <Icon name="up" size={14} />
        </button>
      </form>
    </aside>
  );
}

/* ---------- sample ---------- */

function SampleAskPrior() {
  const agentName = useAgentName();
  const { setAskOpen, asOf, openPanel } = useConsole();
  const [thread, setThread] = useState<{ q: string; k?: QKey }[]>([]);
  const [saved, setSaved] = useState(false);
  const [input, setInput] = useState("");
  const inRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const left = (Object.keys(QAS) as QKey[]).filter((k) => !thread.some((m) => m.k === k));
  const asOfLabel = AS_OF_PRESETS.find((p) => p.id === asOf)?.short ?? "Now";

  useEffect(() => {
    const t = setTimeout(() => inRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [thread]);

  const ask = (q: string, k?: QKey) => setThread((t) => [...t, { q, k }]);
  const sugs = left.length ? (
    <div className="flex flex-col items-start gap-2">
      {left.map((k) => (
        <button key={k} type="button" onClick={() => ask(QAS[k].q, k)} className="min-h-8 rounded-full border border-ln px-3 py-1.5 text-left text-ink transition-colors hover:bg-soft max-[640px]:min-h-11">
          {QAS[k].q}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <aside id="ask" aria-label="Ask Prior" className="flex h-screen min-h-0 min-w-0 flex-col border-l border-ln bg-surface max-[900px]:fixed max-[900px]:inset-y-0 max-[900px]:right-0 max-[900px]:z-25 max-[900px]:w-[min(400px,100vw)]">
      <div className="flex h-12 flex-none items-center gap-2 border-b border-ln pr-3 pl-4">
        <Icon name="sparkle" className="text-d1" />
        <span className="min-w-0 truncate font-medium text-ink">
          Ask Prior <span className="font-normal text-sub">· {agentName}</span>
        </span>
        <span className="pill ml-auto">As of {asOfLabel}</span>
        <button type="button" className="more" aria-label="Close Ask Prior" title="Close · ⌘J" onClick={() => setAskOpen(false)}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <div ref={bodyRef} aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-5">
        {thread.length === 0 ? (
          <div>
            <p className="h mb-0.5">Ask about {agentName}</p>
            <p className="text-sub">Answers cite the cases and rules they used. Sample data.</p>
          </div>
        ) : null}
        {thread.map((m, i) => {
          const x = m.k ? QAS[m.k] : null;
          return (
            <div key={i} className="flex flex-col gap-4">
              <p className="max-w-[85%] self-end rounded-[14px_14px_4px_14px] bg-ink px-3 py-2 text-on-ink">{m.q}</p>
              <div className="flex flex-col gap-2.5 text-ink">
                {x ? (
                  <>
                    <details className="group">
                      <summary className="w-max cursor-pointer list-none rounded text-sub hover:text-tx [&::-webkit-details-marker]:hidden">
                        Thought process <span className="inline-block transition-transform group-open:rotate-90">›</span>
                      </summary>
                      <p className="mt-1.5 border-l border-ln pl-2.5 text-sub">{x.think}</p>
                    </details>
                    <p>{x.a}</p>
                    {x.card(saved, () => setSaved(true), (id) => openPanel("case", id))}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="lab">Sources</span>
                      {x.src.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => openPanel(s.startsWith("case_") ? "case" : "rule", s)}
                          className="rounded border border-transparent bg-soft px-[7px] py-[5px] font-mono text-xs leading-none text-ink transition-colors hover:border-strong"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>This demo answers three questions so far. Try one of the suggestions below.</p>
                )}
              </div>
            </div>
          );
        })}
        {sugs}
      </div>
      <form
        className="mx-4 mt-3 mb-4 flex flex-none items-center gap-2 rounded-[10px] border border-ln py-1.5 pr-1.5 pl-3 transition-colors focus-within:border-strong"
        onSubmit={(e) => {
          e.preventDefault();
          const q = input.trim();
          if (!q) return;
          const k = (Object.keys(QAS) as QKey[]).find((key) => QAS[key].q.toLowerCase().includes(q.toLowerCase().slice(0, 12)));
          ask(q, k);
          setInput("");
        }}
      >
        <input
          ref={inRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about trades, rules or memory…"
          aria-label="Ask about trades, rules or memory"
          autoComplete="off"
          className="h-7 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-sub"
        />
        <button type="submit" aria-label="Send" className="grid size-7 flex-none place-items-center rounded-md bg-ink text-on-ink hover:bg-[var(--ink-hover)] max-[640px]:size-11">
          <Icon name="up" size={14} />
        </button>
      </form>
    </aside>
  );
}
