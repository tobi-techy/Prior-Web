"use client";

import { useEffect, useRef, useState } from "react";
import { priorClient } from "@/lib/api/client";
import { PriorApiError } from "@/lib/api/errors";
import { recall } from "@/lib/api/resources";
import type { ApiRecall } from "@/lib/api/schemas";
import { CopyId } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { useConsole } from "@/lib/state/console-context";
import { Switch } from "./form";

/**
 * Playground: a conversation with the engine. Each turn is one snapshot — what you say becomes the
 * facts Prior reads — and the reply is the recall, with the rules and cases behind it. "Compare
 * without memory" answers the same snapshot at a cutoff before any of those rules was learned.
 */
export function Playground() {
  return <LivePlayground />;
}

type Facts = [string, string][];
type Compared = { r: ApiRecall; ms: number; asOf: string };
type Result = { r: ApiRecall; ms: number; cold: Compared | null };
type Turn = {
  id: string;
  said: string;
  facts: Facts;
  seenAt: string;
  asOf: string;
  state: { kind: "run" } | { kind: "done"; out: Result } | { kind: "error"; message: string };
};

type Run = (input: { said: string; facts: Facts; asOf: string; compare: boolean }) => Promise<Result>;

const TOKENS = ["MOODENG", "GOAT", "POPCAT", "WIF", "BONK", "PNUT", "MEW", "BOME", "FARTCOIN"];
const UNIT: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };

/** The sentence a fresh playground starts with: the three signals the demo rules read. */
const FIRST = "MOODENG market cap $5M, volume $2M, up 3.5% today";

/**
 * Read a sentence into facts. It is a small reader on purpose — the snapshot is shown and editable
 * under the composer, so whatever it did not catch is one keystroke away, and nothing is inferred
 * behind the developer's back.
 */
function readFacts(text: string): Facts {
  const out = new Map<string, string>();
  const symbol = text.match(/\$([A-Za-z]{2,12})\b/)?.[1] ?? TOKENS.find((t) => new RegExp(`\\b${t}\\b`, "i").test(text));
  if (symbol) out.set("symbol", symbol.toUpperCase());

  const num = /\$?([0-9]+(?:\.[0-9]+)?)\s*([kKmMbB])?(%)?/g;
  for (const m of text.matchAll(num)) {
    const [whole, digits, unit, pct] = m;
    if (!digits || !whole) continue;
    if (digits.length === 1 && !unit && !pct) continue; // "at 5" is a word, not a signal
    const lead = text.slice(Math.max(0, (m.index ?? 0) - 24), m.index).toLowerCase();
    const before = lead.slice(Math.max(lead.lastIndexOf(","), lead.lastIndexOf(";"), lead.lastIndexOf(" and ")) + 1);
    const value = Number(digits) * (unit ? (UNIT[unit.toLowerCase()] ?? 1) : 1);
    const said = `${before}${whole.toLowerCase()}`;
    if (pct) {
      if (!out.has("return_24h_pct")) out.set("return_24h_pct", String(/down|fell|drop|loss|-\s*$/.test(before) ? -value : value));
    } else if (/market\s*cap|mcap|\bcap\b/.test(before)) {
      if (!out.has("market_cap_usd")) out.set("market_cap_usd", String(value));
    } else if (/volume|\bvol\b/.test(before)) {
      if (!out.has("volume_usd")) out.set("volume_usd", String(value));
    } else if (/\$|price|\bat\b/.test(before) && !/return|pct|%/.test(said)) {
      if (!out.has("price_usd")) out.set("price_usd", String(value));
    }
  }
  return [...out.entries()];
}

const fmtNumber = (value: unknown) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${+(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${+(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${+(n / 1e3).toFixed(2)}k`;
  return String(+n.toFixed(2));
};

/** `market_cap_usd >= 3.18M` — a rule's condition without its evidence paragraph. */
function conditionText(condition: Record<string, unknown>): string {
  const clauses = Array.isArray(condition.all) ? condition.all : [condition];
  return clauses
    .flatMap((clause) => {
      const c = clause as { fact?: unknown; op?: unknown; value?: unknown };
      if (typeof c.fact !== "string") return [];
      return [`${c.fact} ${typeof c.op === "string" ? c.op : "="} ${fmtNumber(c.value)}`];
    })
    .join(" · ");
}

const asFacts = (facts: Facts) => Object.fromEntries(facts.filter(([k]) => k.trim()).map(([k, v]) => [k, v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : v]));

/** The cutoff just before the oldest rule on screen was learned: memory off, same snapshot. */
function coldStart(r: ApiRecall): string | null {
  const known = r.rules.map((x) => Date.parse(x.known_at)).filter((n) => !Number.isNaN(n));
  return known.length ? new Date(Math.min(...known) - 1000).toISOString() : null;
}

const stamp = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT`;
};

export function LivePlayground() {
  const { asOf: consoleAsOf } = useConsole();
  const run: Run = async ({ facts, asOf, compare }) => {
    const seenAt = asOf || new Date().toISOString();
    const body = { snapshot: { seen_at: seenAt, facts: asFacts(facts) }, ...(asOf ? { as_of: asOf } : {}) };
    const started = performance.now();
    const r = await recall(priorClient, body);
    const ms = Math.round(performance.now() - started);
    if (!compare) return { r, ms, cold: null };
    const cutoff = coldStart(r);
    if (!cutoff) return { r, ms, cold: null };
    const atCutoff = Date.parse(body.snapshot.seen_at) > Date.parse(cutoff) ? cutoff : body.snapshot.seen_at;
    const coldStarted = performance.now();
    const cold = await recall(priorClient, { snapshot: { ...body.snapshot, seen_at: atCutoff }, as_of: cutoff });
    return { r, ms, cold: { r: cold, ms: Math.round(performance.now() - coldStarted), asOf: cutoff } };
  };
  return <PlaygroundBody run={run} asOf={consoleAsOf} />;
}

function PlaygroundBody({ run, asOf }: { run: Run; asOf: string }) {
  const { openPanel } = useConsole();
  const [said, setSaid] = useState(FIRST);
  const [facts, setFacts] = useState<Facts>(() => readFacts(FIRST));
  const [edited, setEdited] = useState(false);
  const [editor, setEditor] = useState(false);
  const [compare, setCompare] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  // The reader keeps up with the sentence until the developer edits the snapshot by hand.
  useEffect(() => {
    if (!edited) setFacts(readFacts(said));
  }, [said, edited]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns.length]);

  const post = async () => {
    if (busy) return;
    const turn: Turn = { id: `${Date.now()}`, said, facts, seenAt: asOf || new Date().toISOString(), asOf, state: { kind: "run" } };
    setTurns((t) => [...t, turn]);
    setBusy(true);
    try {
      const out = await run({ said, facts, asOf, compare });
      setTurns((t) => t.map((x) => (x.id === turn.id ? { ...x, state: { kind: "done", out } } : x)));
    } catch (e) {
      setTurns((t) => t.map((x) => (x.id === turn.id ? { ...x, state: { kind: "error", message: e instanceof PriorApiError ? e.plain : e instanceof Error ? e.message : "Recall failed." } } : x)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-8 -mt-6 -mb-8 flex h-[calc(100%+56px)] min-h-[560px] overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex-none px-8 pt-6">
          <h1 className="text-[15px] leading-[22px] font-medium tracking-[-0.2px] text-ink">Playground</h1>
          <p className="mt-0.5 text-xs text-sub">See what Prior remembers as you run it. Every turn is one snapshot, and the reply is the recall it earned.</p>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[680px] px-8 py-5">
            {turns.length ? (
              <ol className="space-y-6">
                {turns.map((t, i) => (
                  <TurnView key={t.id} turn={t} last={i === turns.length - 1} onRetry={() => setSaid(t.said)} onOpen={openPanel} />
                ))}
              </ol>
            ) : (
              <Empty onPick={(s) => (setSaid(s), setEdited(false), setFacts(readFacts(s)))} />
            )}
            <div ref={end} />
          </div>
        </div>

        <div className="flex-none bg-surface px-8 py-3">
          <div className="mx-auto w-full max-w-[680px]">
            <div
              className="rounded-xl bg-raise px-3 py-2.5 transition-colors focus-within:bg-soft"
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void post();
                }
              }}
            >
              <textarea
                value={said}
                onChange={(e) => setSaid(e.target.value)}
                rows={2}
                aria-label="Tell it what you saw"
                placeholder="Tell it what you saw: MOODENG market cap $5.2M, volume $2.1M, up 40% today."
                className="w-full resize-none bg-transparent text-[13px] leading-5 text-ink outline-none placeholder:text-sub"
              />
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button type="button" aria-expanded={editor} onClick={() => setEditor((v) => !v)} className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] text-sub hover:bg-soft hover:text-ink">
                  <Icon name="list" size={14} />
                  Snapshot · {facts.length || "empty"}
                </button>
                <Switch checked={compare} onChange={setCompare}>
                  Compare without memory
                </Switch>
                <span className="ml-auto flex items-center gap-2">
                  <span className="font-mono text-[11px] text-sub">{asOf ? stamp(asOf) : "now"}</span>
                  <button type="button" className="btn btn-ink h-8 gap-1.5 px-3" onClick={() => void post()} disabled={busy || !facts.length}>
                    Run recall <span className="font-mono text-[11px] opacity-70">⌘↵</span>
                  </button>
                </span>
              </div>
            </div>

            {editor ? (
              <div className="mt-2 rounded-lg bg-soft p-2.5">
                <p className="mb-1.5 font-mono text-[10px] tracking-wide text-sub uppercase">This turn sends</p>
                <div className="space-y-1">
                  {facts.map(([k, v], i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <input
                        value={k}
                        aria-label="Fact name"
                        onChange={(e) => {
                          setEdited(true);
                          setFacts((f) => f.map((row, j) => (j === i ? [e.target.value, row[1]] : row)));
                        }}
                        className="input is-s h-7 flex-[1_1_140px] font-mono text-[11px]"
                      />
                      <input
                        value={v}
                        aria-label="Fact value"
                        onChange={(e) => {
                          setEdited(true);
                          setFacts((f) => f.map((row, j) => (j === i ? [row[0], e.target.value] : row)));
                        }}
                        className="input is-s h-7 flex-[1_1_120px] font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${k || "fact"}`}
                        onClick={() => {
                          setEdited(true);
                          setFacts((f) => f.filter((_, j) => j !== i));
                        }}
                        className="grid size-6 place-items-center rounded text-sub hover:bg-soft hover:text-ink"
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-12" fill="none">
                          <path d="M4 4l8 8M12 4l-8 8" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    className="btn h-6 px-2 text-[11px]"
                    onClick={() => {
                      setEdited(true);
                      setFacts((f) => [...f, ["", ""]]);
                    }}
                  >
                    Add fact
                  </button>
                  <button
                    type="button"
                    className="btn h-6 px-2 text-[11px]"
                    onClick={() => {
                      setEdited(false);
                      setFacts(readFacts(said));
                    }}
                  >
                    Read the sentence again
                  </button>
                  <span className="ml-auto font-mono text-[10px] text-sub">seen_at {turns.length ? stamp(asOf || new Date().toISOString()) : "now"}</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

    </div>
  );
}

function Empty({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="pt-6">
      <p className="text-[15px] leading-6 font-medium text-ink">Nothing to remember yet.</p>
      <p className="mt-1 max-w-[460px] text-xs leading-5 text-sub">This playground starts empty. Say what you saw, and Prior answers with the rules it has learned — quoting the cases that taught it. Nothing here is stored.</p>
      <ol className="mt-5 space-y-1">
        {[
          { step: "Tell it something", says: "A sentence with a token and a couple of numbers becomes the snapshot.", act: () => onPick(FIRST) },
          { step: "Run a recall", says: "The decision, the rules that matched and the cases behind them.", act: () => onPick(FIRST) },
          { step: "Compare without memory", says: "The same snapshot at a cutoff before those rules were learned.", act: () => onPick("WIF market cap $1.1B, volume $90M, down 12% today") },
        ].map((row, i) => (
          <li key={row.step}>
            <button type="button" onClick={row.act} className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-soft">
              <span className="mt-0.5 w-5 flex-none font-mono text-[10px] text-sub">{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-medium text-ink">
                  {row.step} <span className="ml-1 font-mono text-[10px] font-normal text-sub">Step {i + 1} of 3</span>
                </span>
                <span className="block text-[11px] leading-4 text-sub">{row.says}</span>
              </span>
              <Icon name="right" size={14} className="ml-auto mt-1 text-sub" />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TurnView({ turn, last, onRetry, onOpen }: { turn: Turn; last: boolean; onRetry: () => void; onOpen: (kind: "rule" | "case", id: string) => void }) {
  const s = turn.state;
  return (
    <li>
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-xl rounded-br-sm bg-soft px-3 py-2 text-[13px] leading-5 text-ink">{turn.said}</p>
      </div>

      <div className="mt-2.5" aria-live="polite" {...(last ? { role: "region", "aria-label": "Result" } : {})}>
        {s.kind === "run" ? (
          <p className="flex items-center gap-2 py-2 text-xs text-sub">
            <span className="spin" /> Reading memory…
          </p>
        ) : s.kind === "error" ? (
          <div role="alert" className="py-1">
            <p className="text-xs leading-5 text-loss">{s.message}</p>
            <button type="button" className="btn mt-2 h-7 px-2 text-[11px]" onClick={onRetry}>
              Put this back in the composer
            </button>
          </div>
        ) : (
          <Outcome out={s.out} snapshot={turn.facts} asOf={turn.asOf} onOpen={onOpen} />
        )}
      </div>
    </li>
  );
}

function Outcome({ out, snapshot, asOf, onOpen }: { out: Result; snapshot: Facts; asOf: string; onOpen: (kind: "rule" | "case", id: string) => void }) {
  const { r, ms, cold } = out;
  const matched = r.rules.filter((x) => x.matched);
  const coldMatched = cold?.r.rules.filter((x) => x.matched) ?? [];
  const changed = cold ? (cold.r.decision_hint ?? null) !== (r.decision_hint ?? null) : false;

  return (
    <>
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-sub" title={snapshot.map(([k, v]) => `${k} ${v}`).join(" · ")}>
          {snapshot.map(([k, v], i) => (
            <span key={k}>
              {i ? <span className="text-strong"> · </span> : null}
              {k} <span className="text-ink">{v}</span>
            </span>
          ))}
          {snapshot.length > 4 ? <span className="text-strong"> · +{snapshot.length - 4}</span> : null}
        </p>
        <CopyId id={r.trace_id} className="shrink-0 text-[10px] text-sub" />
      </div>

      <div className="mt-3 grid items-stretch gap-x-8 gap-y-5 min-[720px]:grid-cols-2">
        <Side
          label="With memory"
          meta={`200 OK · ${ms} ms`}
          when={asOf ? `as of ${stamp(asOf)}` : undefined}
          decision={r.decision_hint}
          matched={matched.length}
          checked={r.rules.length}
          rules={matched}
          onOpen={onOpen}
          empty="no memory to read"
        />
        <Side
          label="Without memory"
          meta={cold ? `${cold.ms} ms` : "not run"}
          when={cold ? `as of ${stamp(cold.asOf)}` : undefined}
          decision={cold?.r.decision_hint ?? null}
          matched={coldMatched.length}
          checked={cold?.r.rules.length ?? 0}
          rules={coldMatched}
          onOpen={onOpen}
          empty="no rule learned yet"
          note={cold ? undefined : "Turn on Compare without memory in the composer to answer this same snapshot at a cutoff before these rules were learned."}
        />
      </div>

      {cold ? (
        <p className="mt-4 text-[11.5px] leading-4 text-sub">
          {changed
            ? `Memory changed the call: ${cold.r.decision_hint ?? "no hint"} without it, ${r.decision_hint ?? "no hint"} with it.`
            : `Same call either way: ${matched.length} rule${matched.length === 1 ? "" : "s"} matched now, ${coldMatched.length} at the earlier cutoff.`}
        </p>
      ) : null}
    </>
  );
}

function Side({
  label,
  meta,
  when,
  decision,
  matched,
  checked,
  rules,
  onOpen,
  empty,
  note,
}: {
  label: string;
  meta: string;
  when?: string;
  decision: string | null;
  matched: number;
  checked: number;
  rules: ApiRecall["rules"];
  onOpen: (kind: "rule" | "case", id: string) => void;
  empty?: string;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-baseline justify-between gap-2">
        <span className="shrink-0 text-[10px] font-medium tracking-wide whitespace-nowrap text-sub uppercase">{label}</span>
        <span className="shrink-0 font-mono text-[10px] whitespace-nowrap text-sub">{meta}</span>
      </div>
      <span className="mt-0.5 block min-h-3 font-mono text-[10px] text-sub">{when ?? ""}</span>

      {note ? (
        <p className="mt-2 text-[11px] leading-4 text-sub">{note}</p>
      ) : (
        <div className="mt-2 flex min-h-6 items-center gap-2">
          <span className={`inline-flex h-6 items-center rounded-full px-2.5 font-mono text-[11px] uppercase ${decision === "skip" ? "bg-loss-bg text-loss" : decision === "proceed" ? "bg-win-bg text-win" : decision ? "bg-soft text-ink" : "bg-soft text-sub"}`}>
            {decision ?? "no hint"}
          </span>
          <span className="truncate text-[11px] text-sub">
            {matched ? `${matched} of ${checked} rule${checked === 1 ? "" : "s"} matched` : checked ? `no rule matched · ${checked} checked` : empty}
          </span>
        </div>
      )}

      {rules.length ? (
        <div className="mt-2 space-y-px">
          {rules.slice(0, 4).map((x) => (
            <button key={x.id} type="button" title={x.text} onClick={() => onOpen("rule", x.handle)} className="block w-full rounded-md px-1 py-1 text-left hover:bg-raise">
              <span className="block truncate font-mono text-[10.5px] text-ink">{x.handle}</span>
              <span className="block truncate font-mono text-[10px] text-sub">{conditionText(x.condition)}</span>
            </button>
          ))}
          {rules.length > 4 ? <span className="px-1 font-mono text-[10px] text-sub">+{rules.length - 4} more</span> : null}
        </div>
      ) : null}
    </div>
  );
}
