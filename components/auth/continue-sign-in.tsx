"use client";

import { useEffect, useState } from "react";
import { continueLink, verifyHref } from "@/lib/auth/continue-link";

/**
 * The token arrives in the fragment, which a fetch of the email link never receives. A real visit
 * has the fragment, so this continues straight to the verify GET. The same URL is also a plain link,
 * so a browser that has not run the script yet can still finish.
 */
export function ContinueSignIn() {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const link = continueLink(window.location.hash);
    if (!link) {
      setHref("");
      return;
    }
    const next = verifyHref(link);
    setHref(next);
    window.location.replace(next);
  }, []);

  if (href === "") {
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

  if (!href) return null;

  return (
    <p className="au-sub">
      <a href={href}>Continue</a>
    </p>
  );
}
