"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GUEST_COOKIE, GUEST_TTL_SECONDS, guestEnabled, mintGuestCookieValue } from "@/lib/auth/guest";

/**
 * The only way into guest mode: start a signed guest session and land on the demo agent's Overview.
 * A guest is a cookie, not an account: no database row, no onboarding, nothing to sign up for.
 */
export async function continueAsGuest(): Promise<void> {
  if (!guestEnabled()) redirect("/sign-in");
  const store = await cookies();
  store.set(GUEST_COOKIE, mintGuestCookieValue(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_TTL_SECONDS,
  });
  redirect("/console/overview");
}
