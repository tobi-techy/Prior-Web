"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui/tabs";
import { isLive } from "@/lib/api/config";
import { useWhoAmI } from "@/lib/hooks/data";
import { Switch } from "./form";
import { useThemeMode } from "./theme-toggle";
import { Page, PageHeader } from "./page-header";

/** Rows of the account card: every value comes from GET /v1/whoami, none is a local default. */
function Row({ label, value, title }: { label: string; value: React.ReactNode; title?: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className="font-mono" title={title}>
        {value}
      </dd>
    </>
  );
}

const Loading = () => <span className="font-sans text-sub">Loading…</span>;

/** Agent and account settings, read from GET /v1/whoami. Built from existing primitives only. */
export function Settings() {
  const theme = useThemeMode();
  const who = useWhoAmI();
  const [honest, setHonest] = useState(true);
  const [autoPause, setAutoPause] = useState(true);
  const a = who.data;
  const missing = who.isSample ? <span className="font-sans text-sub">not read in sample mode</span> : <Loading />;
  const agent = a ? (a.agentName || a.agentId) : null;
  const account = a ? (a.ownerName ?? a.keyName) : null;

  return (
    <Page className="max-w-[720px]">
      <PageHeader
        title="Settings"
        sub={agent ? `${agent} keeps its own Cases, Rules, Playbooks, traces, adapters and keys.` : "The agent, key and server this console reads, straight from your Prior API."}
      />
      <section className="card mb-4">
        <div className="card-hd">
          <span className="card-t">Agent</span>
        </div>
        {who.error ? (
          <p className="p-4 text-sub">{who.error}</p>
        ) : (
          <dl className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-3 px-4 py-1 text-[13px] [&>dd]:flex [&>dd]:min-h-9 [&>dd]:items-center [&>dd]:border-b [&>dd]:border-ln [&>dt]:flex [&>dt]:min-h-9 [&>dt]:items-center [&>dt]:border-b [&>dt]:border-ln [&>dt]:text-sub">
            <Row label="Name" value={a ? agent : missing} />
            <Row label="Agent id" value={a ? a.agentId : missing} />
            <Row label="Cases recorded" value={a ? a.agentCases.toLocaleString("en-US") : missing} />
            <Row label="First case" value={a ? (a.agentFirstCaseAt ?? "—") : missing} title={a?.agentFirstCaseAt ?? undefined} />
            <Row label="Latest case" value={a ? (a.agentLastCaseAt ?? "—") : missing} title={a?.agentLastCaseAt ?? undefined} />
          </dl>
        )}
      </section>
      <section className="card mb-4">
        <div className="card-hd">
          <span className="card-t">Account</span>
          {a ? <span className="ml-auto font-mono text-xs text-sub">{a.serverVersion ? `server ${a.serverVersion}` : null}</span> : null}
        </div>
        {who.error ? (
          <p className="p-4 text-sub">{who.error}</p>
        ) : (
          <dl className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-3 px-4 py-1 text-[13px] [&>dd]:flex [&>dd]:min-h-9 [&>dd]:items-center [&>dd]:border-b [&>dd]:border-ln [&>dt]:flex [&>dt]:min-h-9 [&>dt]:items-center [&>dt]:border-b [&>dt]:border-ln [&>dt]:text-sub">
            <Row label="Account" value={a ? account : missing} />
            <Row label="Email" value={a ? (a.ownerEmail ?? "not shared by this key") : missing} />
            <Row label="Key" value={a ? a.keyName : missing} />
            <Row label="Key prefix" value={a ? `${a.keyPrefix}…` : missing} />
            <Row label="Environment" value={a ? a.env : missing} />
            <Row label="Scopes" value={a ? (a.scopes.length ? a.scopes.join(", ") : "none") : missing} />
            <Row label="Plan" value={a ? a.planName : missing} />
            <Row label="Server as of" value={a ? a.asOf : missing} title={a?.asOf ?? undefined} />
          </dl>
        )}
        <p className="px-4 pb-3 pt-1 text-xs text-sub">
          Read from <span className="font-mono">GET /v1/whoami</span> through the console&apos;s own proxy. The key itself never reaches the browser.
        </p>
      </section>
      <section className="card mb-4">
        <div className="card-hd">
          <span className="card-t">Memory</span>
        </div>
        <div className="flex flex-col gap-3 p-4">
          {isLive ? (
            <p className="text-sub">Not tracked yet. The Prior API has no route to read or change memory settings, so the console does not show switches for them.</p>
          ) : (
            <>
          <Switch checked={honest} onChange={setHonest}>
            Time-honest recall: never read notes written after a decision
          </Switch>
          <Switch checked={autoPause} onChange={setAutoPause}>
            Auto-pause a rule when its 30-day excess drops below 0% after 10 fires
          </Switch>
            </>
          )}
        </div>
      </section>
      <section className="card">
        <div className="card-hd">
          <span className="card-t">Appearance</span>
        </div>
        <div className="p-4">
          <Tabs label="Appearance" value={theme.mode} onChange={(m) => theme.setMode(m)} items={theme.modes.map((m) => ({ id: m, label: theme.names[m] }))} />
        </div>
      </section>
    </Page>
  );
}
