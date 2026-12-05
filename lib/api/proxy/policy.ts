/**
 * Which Prior API paths the console proxy forwards, and how long each answer may be reused.
 * Anything not listed answers 404 without reaching the API, so the proxy is never an open relay
 * for the console's key (no POST /v1/cases, no /mcp).
 */
type Method = "GET" | "POST";

interface Rule {
  method: Method;
  pattern: RegExp;
  /** Seconds a 2xx answer stays fresh, in the browser and in the server cache. 0 means never stored. */
  fresh: number;
  /** Shared by every viewer of the console (no per-user data), so a CDN may hold it too. */
  shared?: boolean;
}

export interface Policy {
  /** Cache-Control for a 2xx answer. */
  cacheControl: string;
  /** Server cache freshness in ms; 0 for calls that are never cached (writes, keys). */
  freshMs: number;
}

/** One path segment id. Never "." or "..", which fetch would resolve to another path. */
const SEG = "(?!\\.{1,2}(?:/|$))[A-Za-z0-9_.:\\-]+";
const p = (s: string) => new RegExp(`^${s.replaceAll(":id", SEG)}$`);

const RULES: Rule[] = [
  { method: "GET", pattern: p("/health"), fresh: 10, shared: true },
  { method: "GET", pattern: p("/v1/overview"), fresh: 30 },
  { method: "GET", pattern: p("/v1/whoami"), fresh: 60 },
  { method: "GET", pattern: p("/v1/cases"), fresh: 15 },
  { method: "GET", pattern: p("/v1/cases/:id"), fresh: 15 },
  { method: "GET", pattern: p("/v1/cases/:id/lineage"), fresh: 15 },
  { method: "GET", pattern: p("/v1/cases/:id/similar"), fresh: 15 },
  { method: "GET", pattern: p("/v1/cases/:id/trace"), fresh: 0 },
  { method: "GET", pattern: p("/v1/checkbacks"), fresh: 15 },
  { method: "GET", pattern: p("/v1/rules"), fresh: 15 },
  { method: "GET", pattern: p("/v1/rules/:id"), fresh: 15 },
  { method: "GET", pattern: p("/v1/memory"), fresh: 15 },
  { method: "GET", pattern: p("/v1/subjects"), fresh: 30 },
  { method: "GET", pattern: p("/v1/subjects/:id"), fresh: 30 },
  { method: "GET", pattern: p("/v1/evals/latest"), fresh: 60 },
  { method: "GET", pattern: p("/v1/usage"), fresh: 30 },
  { method: "GET", pattern: p("/v1/adapters"), fresh: 60 },
  { method: "GET", pattern: p("/v1/keys"), fresh: 0 },
  { method: "POST", pattern: p("/v1/keys"), fresh: 0 },
  { method: "POST", pattern: p("/v1/keys/:id/revoke"), fresh: 0 },
  { method: "POST", pattern: p("/v1/cases/:id/replay"), fresh: 0 },
  { method: "POST", pattern: p("/v1/rules/:id/(approve|pause)"), fresh: 0 },
  { method: "POST", pattern: p("/v1/recall"), fresh: 0 },
];

const cacheControl = (r: Rule) =>
  r.fresh === 0 ? "no-store" : r.shared ? `public, max-age=${r.fresh}` : `private, max-age=${r.fresh}, stale-while-revalidate=${r.fresh * 2}`;

/** The policy for an allowed call (path without query), or null when the proxy refuses it. */
export function policyFor(method: string, path: string): Policy | null {
  const rule = RULES.find((r) => r.method === method && r.pattern.test(path));
  return rule ? { cacheControl: cacheControl(rule), freshMs: rule.fresh * 1000 } : null;
}
