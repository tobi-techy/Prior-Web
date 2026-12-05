import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { COOKIE_PREFIX } from "@/lib/auth/constants";
import { GUEST_COOKIE, guestEnabled } from "@/lib/auth/guest-cookie";
import { decide } from "@/lib/auth/middleware-policy";
import { authMode } from "@/lib/auth/mode";

/**
 * In multi mode every console route needs a session (or, with guest mode on, a guest cookie) and the
 * Prior proxy answers 401 without one. Cookies are only checked, not validated, to keep this cheap;
 * lib/auth/session.ts validates the session and lib/auth/guest.ts the guest signature before any
 * console page renders.
 */
export function middleware(request: NextRequest) {
  const hasSessionCookie = Boolean(getSessionCookie(request, { cookiePrefix: COOKIE_PREFIX }));
  const hasGuestCookie = Boolean(request.cookies.get(GUEST_COOKIE));
  const verdict = decide({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    mode: authMode(),
    hasSessionCookie,
    hasGuestCookie,
    guestEnabled: guestEnabled(),
  });

  // A guest who signs in keeps their sandbox cookie no further: the account session takes over.
  const dropGuest = hasSessionCookie && hasGuestCookie ? [{ name: GUEST_COOKIE, path: "/" }] : [];

  if (verdict.type === "redirect") {
    const res = NextResponse.redirect(new URL(verdict.location, request.url));
    for (const cookie of dropGuest) res.cookies.delete(cookie);
    return res;
  }
  if (verdict.type === "unauthorized") {
    return NextResponse.json(
      { error: { type: "unauthorized", message: "Sign in to use the console" } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const res = NextResponse.next();
  for (const cookie of dropGuest) res.cookies.delete(cookie);
  return res;
}

export const config = {
  matcher: ["/console/:path*", "/onboarding/:path*", "/api/prior/:path*"],
};
