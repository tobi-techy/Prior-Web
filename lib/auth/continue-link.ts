/**
 * The link in the email, and the page it opens.
 *
 * Better Auth's verify URL is a GET that spends the token on the first request. Mail scanners open
 * every URL in a message, so the email carries a fragment instead: a fetch of the message's URL
 * never sends the fragment, and the page only continues once the person clicks.
 */

export interface ContinueLink {
  token: string;
  callbackURL: string;
  newUserCallbackURL?: string;
  errorCallbackURL?: string;
}

const CONTINUE_PATH = "/sign-in/continue";
const VERIFY_PATH = "/api/auth/magic-link/verify";

/** Query keys the verify endpoint reads. Anything else stays off the URL the person continues to. */
const KEPT = ["token", "callbackURL", "newUserCallbackURL", "errorCallbackURL"] as const;

/**
 * The URL Better Auth hands over, rewritten so the token rides in the fragment. A URL that is not a
 * verify link is returned unchanged.
 */
export function signInLink(verifyUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(verifyUrl);
  } catch {
    return verifyUrl;
  }
  if (!parsed.pathname.endsWith("/magic-link/verify") || !parsed.searchParams.get("token")) return verifyUrl;
  const next = new URL(CONTINUE_PATH, parsed.origin);
  next.hash = parsed.searchParams.toString();
  return next.toString();
}

/** The fragment the continue page was opened with, or null when it carries no token. */
export function continueLink(hash: string): ContinueLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const token = params.get("token");
  if (!token) return null;
  const link: ContinueLink = { token, callbackURL: params.get("callbackURL") || "/" };
  const newer = params.get("newUserCallbackURL");
  const error = params.get("errorCallbackURL");
  if (newer) link.newUserCallbackURL = newer;
  if (error) link.errorCallbackURL = error;
  return link;
}

/**
 * What the continue page shows after it has read the fragment. Opening the page never navigates:
 * a mail preview that runs the page's script must not spend the token, so the verify URL is only
 * handed back when the person activates Continue.
 */
export type ContinueView =
  | { phase: "ready"; href: string }
  | { phase: "incomplete" };

export function continueView(hash: string): ContinueView {
  const link = continueLink(hash);
  return link ? { phase: "ready", href: verifyHref(link) } : { phase: "incomplete" };
}

/** The verify URL a person's click navigates to. Opening the page does not call this. */
export function verifyHref(link: ContinueLink): string {
  const params = new URLSearchParams();
  for (const key of KEPT) {
    const value = link[key];
    if (value) params.set(key, value);
  }
  return `${VERIFY_PATH}?${params.toString()}`;
}
