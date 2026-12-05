"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { revealTheme } from "@/lib/theme-reveal";

const MODES = ["system", "dark", "light"] as const;
type Mode = (typeof MODES)[number];
const NAMES: Record<Mode, string> = { system: "System", dark: "Dark", light: "Light" };

/** Cycles System → Dark → Light. The icon names the mode. ⇧⌘L toggles from anywhere. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => setMounted(true), []);
  const mode = (mounted && MODES.includes(theme as Mode) ? theme : "system") as Mode;
  const next = MODES[(MODES.indexOf(mode) + 1) % 3] as Mode;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        ref.current?.click();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="btn btn-icon"
      aria-label={`Theme: ${NAMES[mode]}. Switch to ${NAMES[next]}`}
      title={`Theme: ${NAMES[mode]} · ⇧⌘L`}
      onClick={() => revealTheme(() => setTheme(next), ref.current)}
    >
      <Icon name={mode === "system" ? "monitor" : mode === "dark" ? "moon" : "sun"} />
    </button>
  );
}

/** Appearance submenu used inside the agent menu. */
export function useThemeMode() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const mode = (mounted && MODES.includes(theme as Mode) ? theme : "system") as Mode;
  return { mode, name: NAMES[mode], setMode: (m: Mode, origin?: Element | null) => revealTheme(() => setTheme(m), origin), modes: MODES, names: NAMES };
}
