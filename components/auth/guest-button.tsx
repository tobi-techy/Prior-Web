"use client";

import { useFormStatus } from "react-dom";
import { continueAsGuest } from "@/app/actions/guest";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="au-btn au-block" type="submit" disabled={pending}>
      {pending ? "Opening the sample agent…" : "Try it with a sample agent"}
    </button>
  );
}

/** The third way in: a sandbox of the demo agent with no account and nothing to sign up for. */
export function GuestButton() {
  return (
    <div className="au-guest">
      <form action={continueAsGuest}>
        <Submit />
      </form>
      <p className="au-hint">Your own copy of a demo agent. No account needed, and it resets in an hour.</p>
    </div>
  );
}
