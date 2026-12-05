/** TS mirror of styles/tokens.css, for charts and inline SVG that need raw values. */
export const tokens = {
  light: {
    ink: "#111113", text: "#434356", sub: "#696C79", line: "#EDEDF0", soft: "#F3F4F6", bg: "#FFFFFF",
    win: "#15803D", loss: "#DC2626", review: "#E60076", check: "#0A84FF", warn: "#B45309",
  },
  dark: {
    ink: "#F4F4F5", text: "#C9C9D1", sub: "#8B8B97", line: "#232327", soft: "#18181B", bg: "#0B0B0C",
    win: "#4ADE80", loss: "#F87171", review: "#F472B6", check: "#60A5FA", warn: "#FBBF24",
  },
  /** Non-status data series only. */
  data: { lilac: "#A78BFA", peach: "#FB923C", teal: "#2DD4BF", sky: "#7DD3FC", sun: "#FACC15" },
  /** The Prior line gradient, used only where the brand mark uses it. */
  brandGradient: ["#7C9CFF", "#C084FC", "#FB923C"],
  radius: { control: 6, card: 10, sharp: 2 },
  motion: { fast: 150, panel: 240, dim: 200, ease: "cubic-bezier(.2,.8,.2,1)" },
} as const;

/** CSS variable references, so components follow the active theme without reading it. */
export const cssVar = {
  ink: "var(--ink)", text: "var(--tx)", sub: "var(--sub)", line: "var(--ln)", soft: "var(--soft)",
  win: "var(--g)", loss: "var(--r)", review: "var(--p)", check: "var(--b)", warn: "var(--a)", bar: "var(--bar)",
} as const;
