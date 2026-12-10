"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { copyText } from "@/components/ui/copy";
import { Icon, type IconName } from "@/components/ui/icon";
import { VenueLogo } from "@/components/ui/coin";
import { useConsole } from "@/lib/state/console-context";
import Link from "next/link";
import { isLive } from "@/lib/api/config";
import { useAgentName, useSetupProgress } from "@/lib/hooks/data";
import { LoadReplay } from "./load-replay";

const AGENT_PROMPT = "Install the prior Python SDK, run prior init --agent launch-scout, then call p.recall before each trade decision and p.record after it.";

function Step({ n, done, title, children, last }: { n: number; done: boolean; title: React.ReactNode; children?: React.ReactNode; last?: boolean }) {
  return (
    <div className={`relative grid grid-cols-[24px_1fr] gap-x-4 pb-8 ${last ? "" : "before:absolute before:top-7 before:bottom-1 before:left-[11.5px] before:w-px before:bg-ln"}`}>
      <span className={`grid size-6 place-items-center rounded-full border font-mono text-xs font-medium ${done ? "border-ink bg-ink text-on-ink" : "border-ln bg-surface text-ink"}`}>{done ? <Icon name="check" size={14} /> : n}</span>
      <div className="flex min-h-6 items-center gap-2.5 font-medium text-ink">{title}</div>
      {children ? <div className="col-start-2 mt-3">{children}</div> : null}
    </div>
  );
}

function CheckRow({ icon, label, state }: { icon: IconName; label: string; state: "done" | "wait" | "next" }) {
  return (
    <div className="flex h-11 items-center gap-2.5 border-ln px-4 text-ink [&+&]:border-t">
      <Icon name={icon} size={14} className="text-sub" />
      {label}
      <span className="ml-auto inline-flex items-center gap-1.5">
        {state === "done" ? <Badge tone="win">Done</Badge> : state === "wait" ? (<><span className="spin" /><span className="text-sub">Waiting</span></>) : <span className="text-sub">Next</span>}
      </span>
    </div>
  );
}

/** Setup: run one command, then this page confirms the agent is connected. Live mode reads real progress. */
export function Setup() {
  return isLive ? <LiveSetup /> : <SampleSetup />;
}

const slugOf = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-agent";

/**
 * Live setup: every check comes from the API. The key works when GET /v1/whoami answers, the first case
 * when whoami counts one, the first check-back when GET /v1/checkbacks?status=settled lists one.
 */
function LiveSetup() {
  const agentName = useAgentName();
  const p = useSetupProgress();
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const slug = slugOf(agentName);
  const prompt = `Install the prior Python SDK, run prior init --agent ${slug}, then call p.recall before each trade decision and p.record after it.`;
  const loading = p.done == null;
  const all = !loading && p.done === p.total;
  const state = (ok: boolean, prev: boolean): "done" | "wait" | "next" => (ok ? "done" : prev ? "wait" : "next");

  return (
    <div className="stagger mx-auto max-w-[640px] py-10">
      <h1 className="text-xl leading-7 font-medium tracking-[-0.3px] text-ink">Set up {agentName}</h1>
      <p className="text-sub">Run one command. This page checks the Prior API for your first case and check-back.</p>
      <div className="mt-9">
        <Step n={1} done={p.firstCase} title="Run this in your project">
          <CodeBlock label="Terminal" dots prompt code={`pip install prior && prior init --agent ${slug}`} />
          <p className="mt-2 text-sub">Installs the SDK and writes your key to .env.</p>
          <div className="mt-2.5 flex flex-wrap gap-[18px]">
            <button type="button" className="lnk" onClick={() => (void copyText(prompt), setCopied(true), setTimeout(() => setCopied(false), 1500))}>
              {copied ? "Copied" : "Copy a prompt for your coding agent"}
            </button>
            <button type="button" className="lnk" aria-expanded={manual} onClick={() => setManual((m) => !m)}>
              Set up manually {manual ? "▴" : "▾"}
            </button>
          </div>
          {manual ? <CodeBlock className="mt-3" label="Python" code={'from prior import Prior\np = Prior()\nctx = p.recall(snapshot=snap)\np.record(decision="buy", size_usd=50, recall=ctx)'} /> : null}
        </Step>
        <Step n={2} done={all} last title="Check it worked">
          <div className="rounded-[10px] border border-ln">
            <div className="border-b border-ln px-4 py-3.5">
              <p className="flex items-center gap-2.5 font-medium text-ink">
                <span className={`pulse ${all ? "is-g" : ""}`} />
                {loading ? "Checking the Prior API" : all ? "Connected. A check-back has settled" : p.firstCase ? "First case recorded. Waiting for its first check-back" : "Listening for your first case"}
              </p>
              <p className="ml-[18px] text-sub">{loading ? "Reading your agent and check-backs." : p.done != null ? `${p.done} of ${p.total} steps done.` : ""}</p>
            </div>
            <CheckRow icon="key" label="API key ready" state={loading ? "wait" : state(p.keyReady, true)} />
            <CheckRow icon="doc" label="First case recorded" state={loading ? "wait" : state(p.firstCase, p.keyReady)} />
            <CheckRow icon="bell" label="First check-back settled" state={loading ? "wait" : state(p.firstCheckBack, p.firstCase)} />
          </div>
          {p.firstCase ? (
            <div className="mt-3.5">
              <Link href="/console/cases" className="btn btn-ink">
                Open your cases
              </Link>
            </div>
          ) : (
            <div className="mt-4 border-t border-ln pt-4">
              <p className="mb-2.5 text-sub">Reading the console before your agent records anything? Fill it from the demo replay.</p>
              <LoadReplay hint="The newest few hundred demo cases with their check-backs, plus its rules and one replay report." />
            </div>
          )}
        </Step>
      </div>
    </div>
  );
}

function SampleSetup() {
  const agentName = useAgentName();
  const { openPanel } = useConsole();
  const [sim, setSim] = useState(0);
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const all = sim >= 3;
  const simulate = () => [700, 1400, 2000].forEach((t, i) => setTimeout(() => setSim(i + 1), t));

  return (
    <div className="stagger mx-auto max-w-[640px] py-10">
      <h1 className="text-xl leading-7 font-medium tracking-[-0.3px] text-ink">Set up {agentName}</h1>
      <p className="text-sub">Run one command. This page confirms it&apos;s connected.</p>
      <div className="mt-9">
        <Step n={1} done title={<>Pick your venue<span className="ml-auto flex items-center gap-2 font-normal"><VenueLogo venue="jupiter" />Jupiter spot <button type="button" className="lnk text-sub">Change</button></span></>} />
        <Step n={2} done={all} title="Run this in your project">
          <CodeBlock label="Terminal" dots prompt code="pip install prior && prior init --agent launch-scout" />
          <p className="mt-2 text-sub">Installs the SDK and writes your key to .env.</p>
          <div className="mt-2.5 flex flex-wrap gap-[18px]">
            <button type="button" className="lnk" onClick={() => (void copyText(AGENT_PROMPT), setCopied(true), setTimeout(() => setCopied(false), 1500))}>
              {copied ? "Copied" : "Copy a prompt for your coding agent"}
            </button>
            <button type="button" className="lnk" aria-expanded={manual} onClick={() => setManual((m) => !m)}>
              Set up manually {manual ? "▴" : "▾"}
            </button>
          </div>
          {manual ? <CodeBlock className="mt-3" label="Python" code={'from prior import Prior\np = Prior()\nctx = p.recall(subject="wallet_7xk", snapshot=snap)\np.record(decision="buy", size_usd=50, recall=ctx)'} /> : null}
        </Step>
        <Step n={3} done={all} last title="Check it worked">
          <div className="rounded-[10px] border border-ln">
            <div className="border-b border-ln px-4 py-3.5">
              <p className="flex items-center gap-2.5 font-medium text-ink">
                <span className={`pulse ${all ? "is-g" : ""}`} />
                {all ? "Connected. First case recorded" : "Listening for your first case"}
              </p>
              <p className="ml-[18px] text-sub">{all ? `${agentName} is live on Jupiter spot.` : "Run your agent. This page picks it up on its own."}</p>
            </div>
            <CheckRow icon="key" label="API key ready" state="done" />
            <CheckRow icon="doc" label="First case recorded" state={sim > 0 ? "done" : "wait"} />
            <CheckRow icon="bell" label="First check-back" state={sim > 1 ? "done" : "next"} />
          </div>
          <div className="mt-3.5">
            {all ? (
              <button type="button" className="btn btn-ink" onClick={() => openPanel("case", "case_8f3a21")}>
                Open your first case →
              </button>
            ) : (
              <button type="button" className="lnk" onClick={simulate}>
                {sim ? "Simulating…" : "Simulate first case"}
              </button>
            )}
          </div>
        </Step>
      </div>
    </div>
  );
}
