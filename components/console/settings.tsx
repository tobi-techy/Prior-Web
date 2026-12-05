"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui/tabs";
import { Field, Select, Switch } from "./form";
import { useThemeMode } from "./theme-toggle";
import { Page, PageHeader } from "./page-header";

/** Agent settings. Built from existing primitives only. */
export function Settings() {
  const theme = useThemeMode();
  const [env, setEnv] = useState<"test" | "live">("live");
  const [trades, setTrades] = useState("Spot launches");
  const [honest, setHonest] = useState(true);
  const [autoPause, setAutoPause] = useState(true);
  return (
    <Page className="max-w-[720px]">
      <PageHeader title="Settings" sub="Launch scout keeps its own Cases, Rules, Playbooks, traces, adapters and keys." />
      <section className="card mb-4">
        <div className="card-hd">
          <span className="card-t">Agent</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 p-4 max-[640px]:grid-cols-1">
          <Field label="Name">
            <input className="input" defaultValue="Launch scout" />
          </Field>
          <Field label="What it trades">
            <Select label="What it trades" value={trades} onChange={setTrades} options={["Spot launches", "Prediction markets", "Perps", "Something else"]} />
          </Field>
          <div className="col-span-full flex flex-col gap-1.5">
            <span className="text-xs font-medium text-sub">Mode</span>
            <Tabs label="Mode" className="self-start" value={env} onChange={setEnv} items={[{ id: "test", label: "Test" }, { id: "live", label: "Live" }]} />
            <p className="text-xs text-sub">{env === "test" ? "Sandbox memory. Nothing here mixes with Live Cases." : "Records real fills. Live Cases feed Rules and Playbooks."}</p>
          </div>
        </div>
      </section>
      <section className="card mb-4">
        <div className="card-hd">
          <span className="card-t">Memory</span>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <Switch checked={honest} onChange={setHonest}>
            Time-honest recall: never read notes written after a decision
          </Switch>
          <Switch checked={autoPause} onChange={setAutoPause}>
            Auto-pause a rule when its 30-day excess drops below 0% after 10 fires
          </Switch>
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
