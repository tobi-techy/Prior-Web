"use client";

import { ThemeProvider as NextThemes } from "next-themes";

/**
 * System, Dark or Light. Defaults to System; the page paints dark until the theme resolves.
 * `nonce` lets next-themes' inline anti-flash script pass the CSP (middleware.ts).
 */
export function ThemeProvider({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <NextThemes attribute="data-theme" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce}>
      {children}
    </NextThemes>
  );
}
