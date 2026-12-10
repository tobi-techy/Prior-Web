/**
 * Memory hygiene: the two ways a rule store quietly stops being trustworthy.
 *
 * Contradictions are rules that read the same condition and disagree about what to do. Duplicates
 * are the same rule recorded twice, so it fires twice and its evidence looks better than it is.
 * Neither can be seen by reading one rule at a time, which is how both get missed.
 */
import type { Rule } from "./types";

export interface Hygiene {
  contradictions: [string, string][];
  duplicates: [string, string][];
  /** Active rules whose condition cannot be evaluated, so nothing can test them. */
  untestable: string[];
}

/** Same facts, same operators: wording is not the identity of a condition. */
export function conditionKey(rule: Pick<Rule, "condition">): string {
  return rule.condition
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9%<>!=.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Which way the evidence points. 0 means "cannot tell", which must not be reported as either. */
export function effectPolarity(effect: string): -1 | 0 | 1 {
  const e = effect.toLowerCase().trim();
  if (/^(skip|avoid|block|refuse|deny|reject|no\b|never)/.test(e)) return -1;
  if (/^(buy|allow|take|enter|size|add|approve|yes\b|bet yes)/.test(e)) return 1;
  return 0;
}

const wordSet = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));

function jaccard(a: string, b: string): number {
  const A = wordSet(a);
  const B = wordSet(b);
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared += 1;
  return shared / (A.size + B.size - shared);
}

/** Only rules that can still change a decision: paused and revoked ones are history. */
const live = (r: Rule) => r.status === "active" || r.status === "proposed";

export function memoryHygiene(rules: Rule[]): Hygiene {
  const rows = rules.filter((r) => r.kind === "rule" && live(r));
  const contradictions: [string, string][] = [];
  const duplicates: [string, string][] = [];
  const untestable = rows.filter((r) => !conditionKey(r) || r.condition === "—").map((r) => r.id);

  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]!;
      const b = rows[j]!;
      const sameCondition = conditionKey(a) && conditionKey(a) === conditionKey(b);
      const pa = effectPolarity(a.effect);
      const pb = effectPolarity(b.effect);
      if (sameCondition && pa !== 0 && pb !== 0 && pa !== pb) {
        contradictions.push([a.id, b.id]);
        continue;
      }
      // Same condition, same direction, and either the same text or near-identical wording.
      if (sameCondition && pa === pb && (conditionKey(a) === conditionKey(b) || jaccard(a.sentence, b.sentence) >= 0.8)) {
        duplicates.push([a.id, b.id]);
      }
    }
  }
  return { contradictions, duplicates, untestable };
}
