import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { COOKIE_PREFIX } from "@/lib/auth/constants";
import { decide } from "@/lib/auth/middleware-policy";
import { authMode } from "@/lib/auth/mode";

/**
 * In multi mode every console route needs a session and the Prior proxy answers 401 without one.
 * The cookie is only checked, not validated, to keep this cheap; lib/auth/session.ts validates it
 * against the database before any console page renders.
 */
export function middleware(request: NextRequest) {
  const verdict = decide({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    mode: authMode(),
    hasSessionCookie: Boolean(getSessionCookie(request, { cookiePrefix: COOKIE_PREFIX })),
  });

  if (verdict.type === "redirect") return NextResponse.redirect(new URL(verdict.location, request.url));
  if (verdict.type === "unauthorized") {
    return NextResponse.json(
      { error: { type: "unauthorized", message: "Sign in to use the console" } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/console/:path*", "/onboarding/:path*", "/api/prior/:path*"],
};
