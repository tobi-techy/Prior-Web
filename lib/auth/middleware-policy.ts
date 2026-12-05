/**
 * Which requests the console lets through. Kept apart from middleware.ts so it is unit-testable
 * without a Next.js request: the middleware only reads a cookie and turns this verdict into a
 * response.
 */

export const CONSOLE_ROOTS = ["/console", "/onboarding"] as const;
export const PROXY_ROOT = "/api/prior";

export type Decision = { type: "next" } | { type: "redirect"; location: string } | { type: "unauthorized" };

export interface MiddlewareInput {
  pathname: string;
  search?: string;
  mode: "single" | "multi";
  hasSessionCookie: boolean;
  /** A `prior_guest` cookie is present. Only counts while guest mode is on. */
  hasGuestCookie?: boolean;
  guestEnabled?: boolean;
}

const under = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

export function decide({
  pathname,
  search = "",
  mode,
  hasSessionCookie,
  hasGuestCookie = false,
  guestEnabled = false,
}: MiddlewareInput): Decision {
  if (mode === "single") return { type: "next" };
  if (hasSessionCookie) return { type: "next" };
  // A guest acts on their own sandbox of the demo agent; the proxy decides what that sandbox may
  // do. `/onboarding` stays behind sign-in, so a guest never runs the real setup flow.
  if (guestEnabled && hasGuestCookie) {
    if (under(pathname, "/console") || under(pathname, PROXY_ROOT)) return { type: "next" };
    if (under(pathname, "/onboarding")) return { type: "redirect", location: "/console/overview" };
  }
  if (under(pathname, PROXY_ROOT)) return { type: "unauthorized" };
  if (CONSOLE_ROOTS.some((root) => under(pathname, root))) {
    return { type: "redirect", location: `/sign-in?next=${encodeURIComponent(`${pathname}${search}`)}` };
  }
  return { type: "next" };
}
