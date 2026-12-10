/**
 * `multi` runs the console per user: every console route needs a session and the proxy acts for
 * that user's agent. Anything else is single mode, the pre-auth console that reads with one
 * PRIOR_API_KEY. Single is the default so local dev and e2e keep working without a database;
 * a deployment opts in with AUTH_MODE=multi.
 */
export type AuthMode = "single" | "multi";

export function authMode(env: NodeJS.ProcessEnv = process.env): AuthMode {
  return env.AUTH_MODE === "multi" ? "multi" : "single";
}

export const isMultiAuth = () => authMode() === "multi";

/** Where the console sends people who are not signed in, keeping the page they asked for. */
export function signInUrl(pathAndQuery: string): string {
  return `/sign-in?next=${encodeURIComponent(pathAndQuery)}`;
}

/** Only a path on this site may be a post-sign-in destination; never an absolute or protocol-relative URL. */
export function safeNextPath(value: string | string[] | undefined, fallback = "/console/overview"): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//") || candidate.startsWith("/\\"))
    return fallback;
  return candidate;
}

/** The GitHub button only appears when the deployment has an OAuth app for it. */
export function githubEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
}

/**
 * Where a "start building" or "sign in" link leads. Single mode has no accounts to create, and its
 * auth routes only send people back into the console, so the link goes straight there.
 */
export function entryHref(env: NodeJS.ProcessEnv = process.env): "/sign-up" | "/console/overview" {
  return authMode(env) === "multi" ? "/sign-up" : "/console/overview";
}
