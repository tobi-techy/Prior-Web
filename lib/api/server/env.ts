import "server-only";

/**
 * Request-time check of the server's Prior settings. Read per call, never at module load:
 * on Workers, vars and secrets reach process.env only inside a request.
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
