import "server-only";
import { databaseConfigured } from "@/lib/api/server/runtime";

/**
 * Request-time check of the server's settings. Read per call, never at module load: on Workers, vars
 * and secrets reach process.env only inside a request.
 * Returns the names that are missing or malformed (never their values), or [] when fine.
 */
export function envProblems(): string[] {
  const problems: string[] = [];
  // Same fallback as upstreamConfig(): the public URL stands in when the server-only one is unset.
  const name = process.env.PRIOR_API_URL ? "PRIOR_API_URL" : "NEXT_PUBLIC_PRIOR_API_URL";
  const url = process.env[name] ?? "";
  if (!url) problems.push("PRIOR_API_URL is not set");
  else if (!/^https?:\/\/[^/]+/.test(url)) problems.push(`${name} is not an http(s) URL`);
  if (!process.env.PRIOR_API_KEY) problems.push("PRIOR_API_KEY is not set");
  return problems;
}

/**
 * Everything a multi-mode deployment needs beyond the Prior API: a signing secret, its own origin,
 * a database and a way to send magic links. Single mode needs none of it and reports nothing.
 */
export function authProblems(): string[] {
  if (process.env.AUTH_MODE !== "multi") return [];
  const problems: string[] = [];
  if (!process.env.BETTER_AUTH_SECRET) problems.push("BETTER_AUTH_SECRET is not set");
  if (!process.env.BETTER_AUTH_URL) problems.push("BETTER_AUTH_URL is not set");
  if (!databaseConfigured()) problems.push("no Postgres: bind Hyperdrive or set DATABASE_URL");
  if (!process.env.RESEND_API_KEY && process.env.EMAIL_TRANSPORT !== "file")
    problems.push("RESEND_API_KEY is not set, so sign-in cannot send mail");
  return problems;
}

export const settingsProblems = (): string[] => [...envProblems(), ...authProblems()];

let reported = false;

/**
 * Names a missing setting once per process instead of letting the first failure surface as a 500 with
 * no context. The console also renders these names, and /api/healthz lists them for an uptime check.
 */
export function reportProblemsOnce(problems: string[]): void {
  if (reported || problems.length === 0) return;
  reported = true;
  console.error(`prior-console: missing settings: ${problems.join("; ")}`);
}
