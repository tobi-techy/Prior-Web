"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * Plain view shows sentences and dollar effects. Developer view adds ids, JSON and API calls.
 * One choice for the whole console, kept in localStorage.
 */
export type ViewMode = "plain" | "dev";

const KEY = "prior.viewMode";
const Ctx = createContext<{ mode: ViewMode; setMode: (m: ViewMode) => void; dev: boolean } | null>(null);

export function ViewModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ViewMode>("plain");
  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v === "dev" || v === "plain") setModeState(v);
    } catch {
      /* storage blocked: stay on plain */
    }
  }, []);
  const setMode = useCallback((m: ViewMode) => {
    setModeState(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo(() => ({ mode, setMode, dev: mode === "dev" }), [mode, setMode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useViewMode() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useViewMode must be used inside ViewModeProvider");
  return c;
}
