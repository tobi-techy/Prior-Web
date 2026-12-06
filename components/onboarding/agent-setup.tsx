"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { copyText } from "@/components/ui/copy";
import {
  AGENT_NAME_MAX,
  CONNECT_TABS,
  DEFAULT_AGENT_NAME,
  DEFAULT_KEY,
  ENV_HELP,
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  SCOPES,
  agentNameOrDefault,
  makeKey,
  orderScopes,
  sameKeySettings,
  snippetFor,
  stepLabel,
  waitForFirstCase,
  type ConnectTab,
  type CreatedKey,
  type FirstCase,
  type KeyEnv,
  type KeyScope,
  type SetupDeps,
  type SetupStep,
} from "@/lib/onboarding/setup";

/**
 * Setting up an agent in three steps, shared by the first-run page and the console's New agent dialog:
 * name it (which also makes its first key), copy the key, then connect it and wait for its first Case.
 * The token lives in this component's state only and is never stored.
 */

/** Where the flow ends: a link on the first-run page, a callback in the dialog. */
export type Finish = { href: string } | { onFinish: () => void };

export interface AgentSetupState {
  step: SetupStep;
  agentName: string;
  key: CreatedKey | null;
  tab: ConnectTab;
  /** Only for previews and tests: where the live check starts. */
  check?: CheckState;
}

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className={`au-btn au-btn--sm ${className}`}
      onClick={() => {
        void copyText(text);
        setDone(true);
      }}
    >
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}

function FinishAction({ finish, children, primary }: { finish: Finish; children: ReactNode; primary?: boolean }) {
  const cls = primary ? "au-btn au-btn--primary" : "au-quiet";
  return "href" in finish ? (
    <Link className={cls} href={finish.href}>
      {children}
    </Link>
  ) : (
    <button type="button" className={cls} onClick={finish.onFinish}>
      {children}
    </button>
  );
}

/** The first-run page titles each step with an h1; inside the console's dialog they are h2. */
export const StepHeading = createContext<"h1" | "h2">("h1");

function StepHead({ step, title, sub, titleId }: { step: SetupStep; title: ReactNode; sub: ReactNode; titleId: string }) {
  const H = useContext(StepHeading);
  return (
    <div className="au-step__head">
      <p className="au-count">{stepLabel(step)}</p>
      <H className="au-title" id={titleId}>
        {title}
      </H>
      <p className="au-sub">{sub}</p>
    </div>
  );
}

/* ---------------------------------------------------------------- step 1 */

export function NameStep({
  busy,
  error,
  onCreate,
  context,
}: {
  busy: boolean;
  error: string;
  onCreate: (name: string) => void;
  /** First agent on the account, or one more next to others. Only changes the copy. */
  context: "first" | "another";
}) {
  const [name, setName] = useState(DEFAULT_AGENT_NAME);
  const id = useId();
  return (
    <form
      className="au-step"
      aria-labelledby={`${id}-t`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onCreate(agentNameOrDefault(name));
      }}
    >
      <StepHead
        step={1}
        titleId={`${id}-t`}
        title={context === "first" ? "Name your first agent" : "Name your new agent"}
        sub="Each agent keeps its own Cases, Rules, Playbooks and keys. You can rename it later."
      />
      <div className="au-field">
        <label className="au-label" htmlFor={`${id}-name`}>
          Name your agent
        </label>
        <input
          className="au-input"
          id={`${id}-name`}
          type="text"
          value={name}
          maxLength={AGENT_NAME_MAX}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setName(e.target.value)}
        />
        <p className="au-hint">Names a strategy or a wallet usually work best, like &ldquo;Momentum scout&rdquo;.</p>
      </div>
      {error ? (
        <p role="alert" className="au-error">
          {error}
        </p>
      ) : null}
      <div className="au-actions">
        <button type="submit" className="au-btn au-btn--primary" disabled={busy}>
          {busy ? "Creating agent and key…" : "Create agent and key"}
        </button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------- step 2 */

export function KeyView({ keyed }: { keyed: CreatedKey }) {
  return (
    <div className="au-key">
      <div className="au-key__row">
        <code className="au-key__val">{keyed.token}</code>
        <CopyButton text={keyed.token} label="Copy key" />
      </div>
      <p className="au-key__meta">
        <span className="au-mono">{keyed.env}</span>
        <span aria-hidden="true">·</span>
        <span className="au-mono">{keyed.scopes.join(", ")}</span>
      </p>
    </div>
  );
}

export function KeyStep({
  agentName,
  keyed,
  busy,
  error,
  onRetry,
  onReplace,
  onNext,
  initialAdvanced = false,
}: {
  agentName: string;
  keyed: CreatedKey | null;
  busy: boolean;
  error: string;
  onRetry: () => void;
  onReplace: (settings: { env: KeyEnv; scopes: KeyScope[] }) => void;
  onNext: () => void;
  initialAdvanced?: boolean;
}) {
  const id = useId();
  const [advanced, setAdvanced] = useState(initialAdvanced);
  const [env, setEnv] = useState<KeyEnv>(keyed?.env ?? DEFAULT_KEY.env);
  const [scopes, setScopes] = useState<KeyScope[]>(keyed?.scopes ?? DEFAULT_KEY.scopes);
  const changed = keyed ? !sameKeySettings({ env, scopes }, keyed) : false;

  return (
    <section className="au-step" aria-labelledby={`${id}-t`}>
      <StepHead
        step={2}
        titleId={`${id}-t`}
        title={`Your key for ${agentName}`}
        sub="It is shown once. Copy it into your agent's environment as PRIOR_API_KEY before you continue."
      />
      {keyed ? (
        <KeyView keyed={keyed} />
      ) : busy ? (
        <div className="au-key au-key--empty" role="status">
          Creating your key…
        </div>
      ) : (
        <div className="au-key au-key--empty">
          <p role="alert" className="au-error">
            {error || "The key was not created."}
          </p>
          <button type="button" className="au-btn au-btn--sm" onClick={onRetry}>
            Create the key again
          </button>
        </div>
      )}

      <div className="au-adv">
        <button type="button" className="au-adv__toggle" aria-expanded={advanced} aria-controls={`${id}-adv`} onClick={() => setAdvanced((a) => !a)}>
          <span className="au-chev" aria-hidden="true" />
          Advanced
          <span className="au-adv__hint">Environment and scopes</span>
        </button>
        {advanced ? (
          <div className="au-adv__body" id={`${id}-adv`}>
            <div className="au-field">
              <span className="au-label" id={`${id}-env`}>
                Environment
              </span>
              <div className="au-seg" role="radiogroup" aria-labelledby={`${id}-env`}>
                {(["test", "live"] as const).map((e) => (
                  <button key={e} type="button" role="radio" aria-checked={env === e} className="au-seg__opt" onClick={() => setEnv(e)}>
                    {e === "test" ? "Test" : "Live"}
                  </button>
                ))}
              </div>
              <p className="au-hint">{ENV_HELP[env]}</p>
            </div>
            <fieldset className="au-field au-scopes">
              <legend className="au-label">Scopes</legend>
              {SCOPES.map((s) => (
                <label key={s.id} className="au-check">
                  <input
                    type="checkbox"
                    checked={scopes.includes(s.id)}
                    onChange={(e) => setScopes(orderScopes(e.target.checked ? [...scopes, s.id] : scopes.filter((x) => x !== s.id)))}
                  />
                  <span className="au-mono au-check__id">{s.id}</span>
                  <span className="au-check__help">{s.help}</span>
                </label>
              ))}
            </fieldset>
            {changed ? (
              <div className="au-replace">
                <p className="au-hint">The key above stops working once the new one is made.</p>
                <button type="button" className="au-btn au-btn--sm" disabled={busy || scopes.length === 0} onClick={() => onReplace({ env, scopes })}>
                  {busy ? "Making the new key…" : `Replace with a ${env} key`}
                </button>
              </div>
            ) : null}
            {keyed && error ? (
              <p role="alert" className="au-error">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="au-actions">
        <button type="button" className="au-btn au-btn--primary" disabled={!keyed || busy} onClick={onNext}>
          I copied it, connect {agentName}
        </button>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- step 3 */

export type CheckState = { status: "waiting" } | { status: "arrived"; firstCase: FirstCase } | { status: "timeout" };

/** Polls for the agent's first Case and says what it found. */
export function FirstCaseCheck({
  latest,
  finish,
  initial,
  intervalMs = POLL_INTERVAL_MS,
  timeoutMs = POLL_TIMEOUT_MS,
}: {
  latest: SetupDeps["latestCase"];
  finish: Finish;
  initial?: CheckState;
  intervalMs?: number;
  timeoutMs?: number;
}) {
  const [state, setState] = useState<CheckState>(initial ?? { status: "waiting" });
  const [round, setRound] = useState(0);
  const latestRef = useRef(latest);
  latestRef.current = latest;
  const frozen = initial !== undefined && initial.status !== "waiting";

  useEffect(() => {
    if (frozen || state.status !== "waiting") return;
    const ctl = new AbortController();
    void waitForFirstCase({ latest: () => latestRef.current(), intervalMs, timeoutMs, signal: ctl.signal }).then((r) => {
      if (r.status === "arrived") setState({ status: "arrived", firstCase: r.firstCase });
      else if (r.status === "timeout") setState({ status: "timeout" });
    });
    return () => ctl.abort();
    // `round` restarts the wait after a timeout.
  }, [frozen, round, state.status, intervalMs, timeoutMs]);

  const minutes = Math.round(timeoutMs / 60_000);
  return (
    <div className={`au-live au-live--${state.status}`} role="status" aria-live="polite">
      <span className="au-live__dot" aria-hidden="true" />
      <div className="au-live__text">
        {state.status === "waiting" ? (
          <>
            <p className="au-live__title">Waiting for your agent&apos;s first case</p>
            <p className="au-hint">Run your agent once after adding the code. This checks every {Math.round(intervalMs / 1000)} seconds.</p>
          </>
        ) : state.status === "arrived" ? (
          <>
            <p className="au-live__title">
              First case arrived: <span className="au-mono">{state.firstCase.symbol}</span> {state.firstCase.action}
            </p>
            <p className="au-hint">
              <span className="au-mono">{state.firstCase.id}</span> is in memory. Overview shows it with what the agent knew at the time.
            </p>
          </>
        ) : (
          <>
            <p className="au-live__title">No case yet after {minutes} minutes</p>
            <p className="au-hint">Check that the agent reads PRIOR_API_KEY and calls record after a decision.</p>
          </>
        )}
      </div>
      <div className="au-live__act">
        {state.status === "arrived" ? (
          <FinishAction finish={finish} primary>
            Open Overview
          </FinishAction>
        ) : state.status === "timeout" ? (
          <button
            type="button"
            className="au-btn au-btn--sm"
            onClick={() => {
              setState({ status: "waiting" });
              setRound((r) => r + 1);
            }}
          >
            Keep waiting
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ConnectStep({
  agentName,
  keyed,
  tab,
  onTab,
  latest,
  finish,
  check,
}: {
  agentName: string;
  keyed: CreatedKey | null;
  tab: ConnectTab;
  onTab: (tab: ConnectTab) => void;
  latest: SetupDeps["latestCase"];
  finish: Finish;
  check?: CheckState;
}) {
  const id = useId();
  const snip = snippetFor(tab, keyed?.token ?? null);
  return (
    <section className="au-step" aria-labelledby={`${id}-t`}>
      <StepHead
        step={3}
        titleId={`${id}-t`}
        title={`Connect ${agentName}`}
        sub="Add Prior where your agent decides, then run it once. This page notices the first case on its own."
      />
      <div className="au-tabs" role="tablist" aria-label="Connect with">
        {CONNECT_TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`${id}-panel`}
            className="au-tab"
            onClick={() => onTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="au-snip" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
        <div className="au-code">
          <div className="au-code__bar">
            <span className="au-mono">Terminal</span>
            <CopyButton text={snip.install} />
          </div>
          <pre>{snip.install}</pre>
        </div>
        <div className="au-code">
          <div className="au-code__bar">
            <span className="au-mono">{snip.codeLabel}</span>
            <CopyButton text={snip.code} />
          </div>
          <pre>{snip.code}</pre>
        </div>
        <p className="au-hint">{snip.note}</p>
      </div>
      <FirstCaseCheck latest={latest} finish={finish} initial={check} />
      <div className="au-actions au-actions--end">
        <FinishAction finish={finish}>Skip, I&apos;ll connect later</FinishAction>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- the flow */

export function AgentSetup({
  deps,
  finish,
  context,
  initial,
  onAgentCreated,
}: {
  deps: SetupDeps;
  finish: Finish;
  context: "first" | "another";
  initial?: Partial<AgentSetupState>;
  /** The dialog refreshes the console once the new agent exists, whatever happens next. */
  onAgentCreated?: (name: string) => void;
}) {
  const [step, setStep] = useState<SetupStep>(initial?.step ?? 1);
  const [agentName, setAgentName] = useState(initial?.agentName ?? "");
  const [keyed, setKeyed] = useState<CreatedKey | null>(initial?.key ?? null);
  const [tab, setTab] = useState<ConnectTab>(initial?.tab ?? "TypeScript");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const newKey = async (settings: { env: KeyEnv; scopes: KeyScope[] }, replacing: CreatedKey | null) => {
    setBusy(true);
    setErr("");
    const res = await makeKey(deps, settings, replacing);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setKeyed(res.key);
    if (res.warning) setErr(res.warning);
  };

  const createAgent = async (name: string) => {
    setBusy(true);
    setErr("");
    const res = await deps.createAgent(name);
    if (!res.ok) {
      setBusy(false);
      return setErr(res.error);
    }
    setAgentName(name);
    onAgentCreated?.(name);
    setStep(2);
    await newKey(DEFAULT_KEY, null);
  };

  if (step === 1) return <NameStep busy={busy} error={err} context={context} onCreate={(n) => void createAgent(n)} />;
  if (step === 2)
    return (
      <KeyStep
        agentName={agentName}
        keyed={keyed}
        busy={busy}
        error={err}
        onRetry={() => void newKey(DEFAULT_KEY, null)}
        onReplace={(s) => void newKey(s, keyed)}
        onNext={() => setStep(3)}
      />
    );
  return <ConnectStep agentName={agentName} keyed={keyed} tab={tab} onTab={setTab} latest={deps.latestCase} finish={finish} check={initial?.check} />;
}
