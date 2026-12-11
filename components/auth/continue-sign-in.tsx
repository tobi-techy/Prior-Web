"use client";

import { useEffect, useState } from "react";
import { continueView, type ContinueView } from "@/lib/auth/continue-link";

/**
 * The token arrives in the fragment, which a fetch of the email link never receives. Reading it
 * does not navigate: a mail preview that runs this script would otherwise spend the one-time token
 * before the person clicks. The verify URL is followed only when they activate Continue.
 */
export function ContinueSignIn() {
  const [view, setView] = useState<ContinueView | null>(null);

  useEffect(() => {
    setView(continueView(window.location.hash));
  }, []);

  if (!view) return null;

  if (view.phase === "incomplete") {
    return (
      <div className="au-form">
        <div className="au-form__head">
          <h1 className="au-title">This sign-in link is incomplete</h1>
          <p className="au-sub">Open the link from the email again, or ask for a new one.</p>
        </div>
        <a className="au-btn au-btn--primary au-block" href="/sign-in">
          Back to sign in
        </a>
      </div>
    );
  }

  return (
    <div className="au-form">
      <div className="au-form__head">
        <h1 className="au-title">Sign in to Prior</h1>
        <p className="au-sub">This link works once. Continue to finish signing in.</p>
      </div>
      <a
        className="au-btn au-btn--primary au-block"
        href={view.href}
        onClick={(event) => {
          event.preventDefault();
          window.location.assign(view.href);
        }}
      >
        Continue
      </a>
    </div>
  );
}
