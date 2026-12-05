"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Whether this console is running for a demo visitor. Write controls a guest may not use read this
 * and render disabled with the "Sign in to do this" tooltip instead of failing against the API.
 */
const GuestCtx = createContext(false);

export function GuestProvider({ guest, children }: { guest: boolean; children: ReactNode }) {
  return <GuestCtx.Provider value={guest}>{children}</GuestCtx.Provider>;
}

export const useGuest = () => useContext(GuestCtx);
