"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { claimGuestSandbox } from "@/lib/api/server/session-keys";
import { GUEST_COOKIE, GUEST_TTL_SECONDS, guestEnabled, guestIdFrom, mintGuestCookieValue } from "@/lib/auth/guest";
import { entryHref } from "@/lib/auth/mode";

/**
 * The only way into guest mode: start a signed guest session, claim the guest's sandbox, and land on
 * the console. A guest is a cookie, not an account: no database row, no onboarding, nothing to sign
 * up for.
 *
 * The claim happens here because this is the one moment the visitor has agreed to wait. A warm pool
 * answers in well under a second; a 202 means the sandbox is still being built, so the click does not
 * wait for it: the console shows the demo agent and swaps in the sandbox once the poll finds it ready.
 */
export async function continueAsGuest(): Promise<void> {
  if (!guestEnabled()) redirect(entryHref());
  const store = await cookies();
  const value = mintGuestCookieValue();
  store.set(GUEST_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_TTL_SECONDS,
  });
  const guestId = guestIdFrom(value);
  if (guestId) await claimGuestSandbox(guestId);
  redirect("/console/overview");
}
