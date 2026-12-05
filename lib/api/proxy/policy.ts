/**
 * Which Prior API paths the console proxy forwards, and how long the browser may cache each.
 * Anything not listed answers 404 without reaching the API, so the proxy is never an open relay
 * for the console's key (no POST /v1/cases, no /mcp).
 */
type Method = "GET" | "POST";

interface Rule {
  method: Method;
  pattern: RegExp;
  /** Cache-Control for a 2xx answer. */
  cache: string;
}

const SEG = "[A-Za-z0-9_.:\\-]+";
const NO_STORE = "no-store";
const read = (seconds: number) => `private, max-age=${seconds}, stale-while-revalidate=${seconds * 2}`;

const RULES: Rule[] = [
  { method: "GET", pattern: /^\/health$/, cache: `public, max-age=10` },
  { method: "GET", pattern: /^\/v1\/overview$/, cache: read(30) },
  { method: "GET", pattern: /^\/v1\/cases$/, cache: read(15) },
  { method: "GET", pattern: new RegExp(`^/v1/cases/${SEG}$`), cache: read(15) },
  { method: "GET", pattern: new RegExp(`^/v1/cases/${SEG}/lineage$`), cache: read(15) },
  { method: "GET", pattern: /^\/v1\/checkbacks$/, cache: read(15) },
  { method: "GET", pattern: /^\/v1\/rules$/, cache: read(15) },
  { method: "GET", pattern: new RegExp(`^/v1/rules/${SEG}$`), cache: read(15) },
  { method: "GET", pattern: /^\/v1\/memory$/, cache: read(15) },
  { method: "GET", pattern: /^\/v1\/subjects$/, cache: read(30) },
  { method: "GET", pattern: new RegExp(`^/v1/subjects/${SEG}$`), cache: read(30) },
  { method: "GET", pattern: /^\/v1\/evals\/latest$/, cache: read(60) },
  { method: "GET", pattern: /^\/v1\/usage$/, cache: read(30) },
  { method: "GET", pattern: /^\/v1\/adapters$/, cache: read(60) },
  { method: "GET", pattern: /^\/v1\/keys$/, cache: NO_STORE },
  { method: "POST", pattern: /^\/v1\/keys$/, cache: NO_STORE },
  { method: "POST", pattern: new RegExp(`^/v1/keys/${SEG}/revoke$`), cache: NO_STORE },
  { method: "POST", pattern: new RegExp(`^/v1/cases/${SEG}/replay$`), cache: NO_STORE },
  { method: "POST", pattern: new RegExp(`^/v1/rules/${SEG}/(approve|pause)$`), cache: NO_STORE },
  { method: "POST", pattern: /^\/v1\/recall$/, cache: NO_STORE },
];

/** Cache-Control for an allowed call, or null when the proxy refuses it. */
export function policyFor(method: string, path: string): string | null {
  const rule = RULES.find((r) => r.method === method && r.pattern.test(path));
  return rule ? rule.cache : null;
}
