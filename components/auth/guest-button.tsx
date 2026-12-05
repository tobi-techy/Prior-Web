"use client";

import { continueAsGuest } from "@/app/actions/guest";

/** The third way in: a demo sandbox with no account, no email, and nothing to sign up for. */
export function GuestButton() {
  return (
    <div className="au-guest">
      <p className="au-or au-label">or</p>
      <form action={continueAsGuest}>
        <button className="au-btn au-block" type="submit">
          Continue as guest
        </button>
      </form>
      <p className="au-hint">Your own copy of the demo agent for an hour. Run recalls, open cases, approve rules.</p>
    </div>
  );
}
