"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Coin } from "@/components/ui/coin";
import { Icon } from "@/components/ui/icon";
import { useCases, useRules } from "@/lib/hooks/data";
import { DEV_NAV, NAV } from "@/lib/nav";
import { useConsole } from "@/lib/state/console-context";

interface Item {
  id: string;
  group: "Cases" | "Rules" | "Go to";
  label: string;
  hint: string;
  coin?: string;
  run: () => void;
}

/** ⌘K search: a token, a Case ID or a rule handle opens its panel; a page name navigates. */
export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, openPanel } = useConsole();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inRef = useRef<HTMLInputElement>(null);
  // Same data as the screens (live or sample); the palette reads it only while open.
  const casesData = useCases(paletteOpen).data;
  const rulesData = useRules(paletteOpen).data;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setPaletteOpen]);

  useEffect(() => {
    if (paletteOpen) {
      setQ("");
      setActive(0);
      setTimeout(() => inRef.current?.focus(), 20);
    }
  }, [paletteOpen]);

  const items = useMemo<Item[]>(() => {
    const close = () => setPaletteOpen(false);
    const all: Item[] = [
      ...(casesData ?? []).map((c) => ({ id: c.id, group: "Cases" as const, label: `$${c.token}`, hint: c.id, coin: c.coin, run: () => (close(), openPanel("case", c.id)) })),
      ...(rulesData ?? []).map((r) => ({ id: r.id, group: "Rules" as const, label: r.id, hint: r.sentence, run: () => (close(), openPanel("rule", r.id)) })),
      ...[...NAV, ...DEV_NAV].map((n) => ({ id: n.href, group: "Go to" as const, label: n.label, hint: n.href.replace("/console/", ""), run: () => (close(), router.push(n.href)) })),
    ];
    const s = q.trim().toLowerCase().replace(/^\$/, "");
    if (!s) return all.filter((i) => i.group !== "Cases").slice(0, 10).concat(all.filter((i) => i.group === "Cases").slice(0, 4));
    return all.filter((i) => `${i.label} ${i.hint}`.toLowerCase().replace(/\$/g, "").includes(s)).slice(0, 12);
  }, [q, openPanel, router, setPaletteOpen, casesData, rulesData]);

  if (!paletteOpen) return null;
  const groups = ["Cases", "Rules", "Go to"] as const;
  let idx = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--dim)] pt-[14vh]" onMouseDown={() => setPaletteOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="w-[min(560px,calc(100vw-24px))] overflow-hidden rounded-[10px] border border-ln bg-surface"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") setPaletteOpen(false);
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(items.length - 1, a + 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          }
          if (e.key === "Enter") items[active]?.run();
        }}
      >
        <div className="flex h-11 items-center gap-2 border-b border-ln px-3 text-sub">
          <Icon name="search" size={14} />
          <input
            ref={inRef}
            value={q}
            onChange={(e) => (setQ(e.target.value), setActive(0))}
            placeholder="Search a token, a Case ID or a rule…"
            aria-label="Search a token, a Case ID or a rule"
            className="h-full flex-1 bg-transparent text-ink outline-none placeholder:text-sub"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div className="max-h-[360px] overflow-auto p-1" role="listbox">
          {items.length === 0 ? <p className="px-3 py-6 text-center text-sub">Nothing matches “{q}”.</p> : null}
          {groups.map((g) => {
            const list = items.filter((i) => i.group === g);
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className="lab px-2 pt-2.5 pb-1">{g}</p>
                {list.map((i) => {
                  idx = items.indexOf(i);
                  const on = idx === active;
                  return (
                    <button
                      key={i.id}
                      type="button"
                      role="option"
                      aria-selected={on}
                      onMouseEnter={() => setActive(items.indexOf(i))}
                      onClick={i.run}
                      className={`flex min-h-8 w-full items-center gap-2.5 rounded-md px-2 text-left ${on ? "bg-soft" : ""}`}
                    >
                      {i.coin ? <Coin coin={i.coin} /> : <span className="chip">{g === "Rules" ? i.label : "→"}</span>}
                      <span className="font-medium text-ink">{g === "Rules" ? "" : i.label}</span>
                      <span className="truncate text-sub">{g === "Cases" ? <span className="font-mono text-xs">{i.hint}</span> : i.hint}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
