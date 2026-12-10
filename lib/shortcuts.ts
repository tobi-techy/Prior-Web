/**
 * Console keyboard navigation. `g` starts a two-key sequence and the second key picks a screen,
 * matching the `g o` style hints the sidebar already shows. Kept pure so the mapping and the
 * "is the user typing" rule are unit-testable without a DOM.
 */

export const GO_PREFIX = "g";

/** Second key of a `g` sequence to the console screen it opens. */
export const GO_TARGETS: Readonly<Record<string, string>> = {
  h: "/console/setup",
  o: "/console/overview",
  c: "/console/cases",
  m: "/console/memory",
  k: "/console/keys",
  p: "/console/playground",
  s: "/console/subjects",
  b: "/console/check-backs",
  e: "/console/evals",
  a: "/console/adapters",
};

/** How long the `g` prefix waits for its second key before it is forgotten. */
export const GO_PREFIX_MS = 1500;

export interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

/**
 * True when a key event belongs to a text field and must not be read as a shortcut. Covers inputs,
 * textareas, selects, contenteditable, and ARIA textboxes so a custom composer (Ask Prior) is safe.
 */
export function isEditableTarget(target: KeyTarget | null | undefined): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = (target.tagName ?? "").toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.getAttribute?.("role") === "textbox";
}

/** The screen a completed `g` sequence opens, or null for a key that is not mapped. */
export function goTarget(key: string): string | null {
  return GO_TARGETS[key.toLowerCase()] ?? null;
}
