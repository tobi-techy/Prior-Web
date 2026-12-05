import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { COOKIE_PREFIX } from "@/lib/auth/constants";
import { GUEST_COOKIE, guestEnabled } from "@/lib/auth/guest-cookie";
import { decide } from "@/lib/auth/middleware-policy";
import { authMode } from "@/lib/auth/mode";

/**
 * Two jobs on every page and API answer:
 *
 * 1. Accounts (AUTH_MODE=multi): every console route needs a session (or, with guest mode on, a guest
 *    cookie) and the Prior proxy answers 401 without one. Cookies are only checked, not validated, to
 *    keep this cheap; lib/auth/session.ts validates the session and lib/auth/guest.ts the guest
 *    signature before any console page renders. Single mode lets all through.
 *
 * 2. Security headers, with a per-request nonce for Next's own inline scripts (and next-themes' theme
 *    script, which reads it from the x-nonce request header). The browser talks only to this origin:
 *    data goes through /api/prior and sign-in through /api/auth, so connect-src is 'self'. GitHub
 *    sign-in is a top-level navigation to github.com (Better Auth answers the POST with a URL and the
 *    client follows it), which CSP does not restrict; form-action still allows github.com in case the
 *    OAuth step is ever reached by a form post or a redirect from one. Static files under
 *    /_next/static are served by the Workers asset layer and get their headers from public/_headers.
 *
 * Everything is read per request: on Workers, vars reach process.env only inside a request.
 */
export function middleware(req: NextRequest) {
  const hasSessionCookie = Boolean(getSessionCookie(req, { cookiePrefix: COOKIE_PREFIX }));
  const hasGuestCookie = Boolean(req.cookies.get(GUEST_COOKIE));
  const verdict = decide({
    pathname: req.nextUrl.pathname,
    search: req.nextUrl.search,
    mode: authMode(),
    hasSessionCookie,
    hasGuestCookie,
    guestEnabled: guestEnabled(),
  });
  // A guest who signs in keeps their sandbox cookie no further: the account session takes over.
  const dropGuest = hasSessionCookie && hasGuestCookie;

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const https = req.nextUrl.protocol === "https:";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // React style={{}} props and next/font write inline styles; scripts stay nonce-only.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://github.com",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  let res: NextResponse;
  if (verdict.type === "redirect") {
    res = NextResponse.redirect(new URL(verdict.location, req.url));
  } else if (verdict.type === "unauthorized") {
    res = NextResponse.json(
      { error: { type: "unauthorized", message: "Sign in to use the console" } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  } else {
    const headers = new Headers(req.headers);
    headers.set("x-nonce", nonce);
    headers.set("content-security-policy", csp);
    res = NextResponse.next({ request: { headers } });
  }

  if (dropGuest && verdict.type !== "unauthorized") res.cookies.delete({ name: GUEST_COOKIE, path: "/" });

  res.headers.set("Content-Security-Policy", csp);
  if (https) res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), interest-cohort=(), browsing-topics=()",
  );
  return res;
}

export const config = {
  // Everything except build assets and plain files in public/ (those carry headers from public/_headers).
  // The auth gate inside only acts on /console, /onboarding and /api/prior (lib/auth/middleware-policy.ts).
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.svg|img/|coins/|logos/|_headers).*)" }],
};
