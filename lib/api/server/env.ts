import "server-only";

/**
 * Request-time check of the server's Prior settings. Read per call, never at module load:
 * on Workers, vars and secrets reach process.env only inside a request.
 * Returns the names that are missing or malformed (never their values), or [] when fine.
 */
export function envProblems(): string[] {
  const problems: string[] = [];
  const url = process.env.PRIOR_API_URL ?? "";
  if (!url) problems.push("PRIOR_API_URL is not set");
  else if (!/^https?:\/\/[^/]+/.test(url)) problems.push("PRIOR_API_URL is not an http(s) URL");
  if (!process.env.PRIOR_API_KEY) problems.push("PRIOR_API_KEY is not set");
  return problems;
}
