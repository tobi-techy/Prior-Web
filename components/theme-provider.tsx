"use client";

import { ThemeProvider as NextThemes } from "next-themes";

/** System, Dark or Light. Defaults to System; the page paints dark until the theme resolves. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="data-theme" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemes>
  );
}
