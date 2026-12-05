"use client";

import { useCallback, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ScopeChip, SampleChip } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Table } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { SCOPES } from "@/lib/data/keys";
import { relMinutes } from "@/lib/format";
import { useKeys } from "@/lib/hooks/data";
import type { ApiKey } from "@/lib/types";
import { useDismiss } from "./use-dismiss";

function KeyMenu({ k, onRevoke }: { k: ApiKey; onRevoke: () => void }) {
  const [open, setOpen] = useState<false | "menu" | "confirm">(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, !!open, close);
  return (
    <div ref={ref} className="relative">
      <button type="button" className="more" aria-haspopup="menu" aria-expanded={!!open} aria-label={`Actions for ${k.name}`} onClick={() => setOpen(open ? false : "menu")}>
        <Icon name="dots" />
      </button>
      {open === "menu" ? (
        <div role="menu" className="pop top-full right-0 min-w-[150px]">
          <button type="button" role="menuitem" className="mi" onClick={close}>
            Rename
          </button>
          <button type="button" role="menuitem" className="mi text-loss" onClick={() => setOpen("confirm")}>
            Revoke
          </button>
        </div>
      ) : open === "confirm" ? (
        <div role="alertdialog" aria-label="Confirm revoke" className="pop top-full right-0 w-[280px] p-2 whitespace-normal text-ink">
          <p>
            Revoke <b>{k.name}</b>? Requests with it will get 401.
          </p>
          <div className="mt-2.5 flex justify-end gap-1.5">
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
            <button type="button" className="btn btn-red" onClick={() => (onRevoke(), close())}>
              Revoke key
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** API keys: one key per use, scoped, revocable. Create shows the full key once. */
export function ApiKeys() {
  const { data, isSample } = useKeys();
  const [keys, setKeys] = useState<ApiKey[]>(data);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", env: "test" as "test" | "live", scopes: ["record", "recall"] as ApiKey["scopes"] });
  const [created, setCreated] = useState<{ full: string; row: ApiKey } | null>(null);
  const active = keys.filter((k) => !k.revoked);
  const last = Math.min(...active.map((k) => k.lastUsedMin ?? Infinity));
  const ok = form.name.trim() && form.scopes.length;

  const create = () => {
    if (!ok) return;
    const full = `pr_${form.env}_8c1e${"0123456789abcdef".repeat(2).slice(0, 28)}`;
    setCreated({ full, row: { id: `k${keys.length}`, name: form.name.trim(), env: form.env, last4: full.slice(-4), scopes: form.scopes, lastUsedMin: null, lastUsedAt: null, createdBy: "tobi@", created: "3 Dec" } });
  };
  const close = () => {
    if (created) setKeys((k) => [created.row, ...k]);
    setCreated(null);
    setOpen(false);
    setForm({ name: "", env: "test", scopes: ["record", "recall"] });
  };

  return (
    <div className="stagger mx-auto w-full max-w-[1200px]">
      <div className="mt-2 mb-6 flex items-center gap-4 border-b border-ln pb-5">
        <p className="h min-w-0 truncate">
          {keys.length} keys, {active.length} active. Last used {relMinutes(last)}.
        </p>
        <SampleChip show={isSample} />
        <button type="button" className="btn btn-ink ml-auto" onClick={() => setOpen(true)}>
          Create key
        </button>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Key</th>
              <th>
                Scopes
                <Tooltip text="A read key gets 403 on POST /v1/cases. A revoked key gets 401." />
              </th>
              <th>Env</th>
              <th>Last used</th>
              <th>Created by</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const pre = `pr_${k.env}_`;
              return (
                <tr key={k.id} className={k.revoked ? "[&_td]:text-sub" : ""}>
                  <td>
                    <b className={`font-medium ${k.revoked ? "text-sub line-through decoration-strong" : "text-ink"}`}>{k.name}</b>
                  </td>
                  <td>
                    <span className={`inline-flex items-center gap-1 font-mono text-xs ${k.revoked ? "text-sub line-through decoration-strong" : "text-ink"}`}>
                      {pre}••••••••{k.last4}
                    </span>
                  </td>
                  <td>
                    <span className="inline-flex gap-1">
                      {k.scopes.map((s) => (k.revoked ? <span key={s} className="kchip">{s}</span> : <ScopeChip key={s} scope={s} />))}
                    </span>
                  </td>
                  <td>{k.revoked ? <Badge>Live</Badge> : k.env === "live" ? <Badge tone="klive">Live</Badge> : <Badge>Test</Badge>}</td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 [&>svg]:text-sub" title={k.lastUsedAt ?? "Not used yet"}>
                      <Icon name="clock" size={14} />
                      <span className="font-mono text-xs text-ink">{relMinutes(k.lastUsedMin)}</span>
                    </span>
                  </td>
                  <td>
                    <b className="block leading-[18px] font-medium text-ink">{k.createdBy}</b>
                    <small className="block text-xs leading-4 text-sub">{k.revoked ? `Revoked ${k.revoked}` : `Created ${k.created}`}</small>
                  </td>
                  <td>{k.revoked ? null : <KeyMenu k={k} onRevoke={() => setKeys((all) => all.map((x) => (x.id === k.id ? { ...x, revoked: "3 Dec" } : x)))} />}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>

      <SlideOver open={open} onClose={close} width="narrow" title={created ? `Key created: ${created.row.name}` : "Create an API key"} meta={<span className="text-sub">{created ? "Shown once. Copy it now." : "For Launch scout."}</span>}>
        {created ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <span className="lab">Your key</span>
              <div className="cli">
                <code>{created.full}</code>
                <CopyButton text={created.full} />
              </div>
            </div>
            <p className="rounded-[10px] bg-warn-bg px-3 py-2.5 text-warn">Copy it now. You won&apos;t see it again.</p>
            <div className="flex flex-col gap-1.5">
              <span className="lab">.env</span>
              <div className="cli">
                <code>PRIOR_KEY=pr_{created.row.env}_8c1e…</code>
                <CopyButton text={`PRIOR_KEY=${created.full}`} />
              </div>
            </div>
            <div>
              <button type="button" className="btn btn-ink" onClick={close}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={(e) => (e.preventDefault(), create())}>
            <label className="flex flex-col gap-1.5">
              <span className="lab">Name</span>
              <span className="field w-full max-w-80">
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="staging-agent" autoComplete="off" />
              </span>
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="lab">Environment</span>
              <Tabs label="Key environment" className="self-start" value={form.env} onChange={(env) => setForm({ ...form, env })} items={[{ id: "test", label: "Test" }, { id: "live", label: "Live" }]} />
            </div>
            <fieldset className="flex min-w-0 flex-col gap-1.5 border-0">
              <legend className="lab mb-0.5">Scopes</legend>
              {SCOPES.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-start gap-2.5 border-b border-ln py-2.5 text-sub">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 flex-none accent-[var(--ink)]"
                    checked={form.scopes.includes(s.id)}
                    onChange={(e) => setForm({ ...form, scopes: e.target.checked ? [...form.scopes, s.id] : form.scopes.filter((x) => x !== s.id) })}
                  />
                  <span>
                    <b className="font-mono text-xs leading-5 font-medium text-ink">{s.id}</b>
                    <Tooltip text={s.help} />
                  </span>
                </label>
              ))}
            </fieldset>
            <div>
              <button type="submit" className="btn btn-ink" disabled={!ok}>
                Create {form.env} key
              </button>
            </div>
          </form>
        )}
      </SlideOver>
    </div>
  );
}
