"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { API_SNIPPETS } from "@/lib/data/api-snippets";
import { TITLES } from "@/lib/nav";
import { useConsole } from "@/lib/state/console-context";

const LANGS = ["cURL", "Python", "CLI"] as const;

/** Bottom drawer with the API call behind the current screen. */
export function ApiDrawer() {
  const { apiOpen, setApiOpen } = useConsole();
  const seg = usePathname().split("/")[2] ?? "overview";
  const [lang, setLang] = useState<"0" | "1" | "2">("0");
  const key = API_SNIPPETS[seg] ? seg : "home";
  const snip = API_SNIPPETS[key]!;
  const code = (lang === "2" ? "$ " : "") + snip[Number(lang)];

  useEffect(() => {
    if (!apiOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setApiOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [apiOpen, setApiOpen]);

  return (
    <section
      aria-label="API"
      aria-hidden={!apiOpen}
      className={`absolute inset-x-0 bottom-0 z-10 flex h-[220px] flex-col border-t border-ln bg-surface transition-[transform,visibility] duration-200 ${apiOpen ? "visible translate-y-0" : "invisible translate-y-full"}`}
    >
      <div className="flex h-11 flex-none items-center gap-2.5 border-b border-ln px-5">
        <Tabs label="Language" value={lang} onChange={setLang} items={LANGS.map((l, i) => ({ id: String(i) as "0" | "1" | "2", label: l }))} />
        <span className="lab ml-auto">
          {TITLES[seg] ?? "Setup"} · {LANGS[Number(lang)]}
        </span>
        <CopyButton text={code} />
        <button type="button" className="more" aria-label="Close" title="Close · Esc" onClick={() => setApiOpen(false)}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <pre className="code m-0 flex-1 px-5 py-3.5">{code}</pre>
    </section>
  );
}
