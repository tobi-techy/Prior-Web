"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export type Env = "test" | "live";
export type PanelKind = "case" | "rule" | "checkback";

interface ConsoleState {
  env: Env;
  setEnv: (e: Env) => void;
  asOf: string;
  setAsOf: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  askOpen: boolean;
  toggleAsk: () => void;
  setAskOpen: (v: boolean) => void;
  apiOpen: boolean;
  setApiOpen: (v: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  /** Open a detail panel from anywhere (search, ⌘K, inbox buttons). */
  panel: { kind: PanelKind; id: string } | null;
  openPanel: (kind: PanelKind, id: string) => void;
  closePanel: () => void;
}

const Ctx = createContext<ConsoleState | null>(null);

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const [env, setEnv] = useState<Env>("live");
  const [asOf, setAsOf] = useState("");
  const [subject, setSubject] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const [apiOpen, setApiOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [panel, setPanel] = useState<ConsoleState["panel"]>(null);

  const toggleAsk = useCallback(() => setAskOpen((v) => !v), []);
  const openPanel = useCallback((kind: PanelKind, id: string) => setPanel({ kind, id }), []);
  const closePanel = useCallback(() => setPanel(null), []);

  const value = useMemo(
    () => ({ env, setEnv, asOf, setAsOf, subject, setSubject, askOpen, toggleAsk, setAskOpen, apiOpen, setApiOpen, paletteOpen, setPaletteOpen, panel, openPanel, closePanel }),
    [env, asOf, subject, askOpen, toggleAsk, apiOpen, paletteOpen, panel, openPanel, closePanel],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsole() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useConsole must be used inside ConsoleProvider");
  return c;
}
