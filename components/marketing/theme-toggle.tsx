"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

/**
 * The landing is dark unless the visitor picked Light. It reads the same stored choice as the console
 * (next-themes), so "System" and "Dark" both paint the landing dark. The choice is mirrored onto
 * <html data-mk-theme>, which marketing.css keys on; MarketingThemeScript sets it before first paint.
 */
export function MarketingThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const light = mounted && theme === "light";

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute("data-mk-theme", light ? "light" : "dark");
  }, [mounted, light]);

  return (
    <button
      type="button"
      className="mk-theme"
      aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
      onClick={() => {
        const root = document.documentElement;
        const next = light ? "dark" : "light";
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          root.classList.add("mk-theming");
          window.setTimeout(() => root.classList.remove("mk-theming"), 260);
        }
        root.setAttribute("data-mk-theme", next);
        setTheme(next);
      }}
    >
      <svg className="mk-sun" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3.05 3.05l1.13 1.13M11.82 11.82l1.13 1.13M3.05 12.95l1.13-1.13M11.82 4.18l1.13-1.13"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      <svg className="mk-moon" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
