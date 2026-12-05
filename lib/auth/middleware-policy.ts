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
}

const under = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

export function decide({ pathname, search = "", mode, hasSessionCookie }: MiddlewareInput): Decision {
  if (mode === "single") return { type: "next" };
  if (hasSessionCookie) return { type: "next" };
  if (under(pathname, PROXY_ROOT)) return { type: "unauthorized" };
  if (CONSOLE_ROOTS.some((root) => under(pathname, root))) {
    return { type: "redirect", location: `/sign-in?next=${encodeURIComponent(`${pathname}${search}`)}` };
  }
  return { type: "next" };
}
