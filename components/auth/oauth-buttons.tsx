/* eslint-disable @next/next/no-img-element -- provider marks */
"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";

/** GitHub is the only social provider the console configures; email is the second way in. */
export function OAuthButtons({
  next,
  github,
  onError,
}: {
  next: string;
  github: boolean;
  onError?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!github) return null;
  return (
    <>
      <button
        className="au-btn au-block"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await authClient.signIn.social({
            provider: "github",
            callbackURL: next,
            errorCallbackURL: "/sign-in",
          });
          if (error) {
            setBusy(false);
            onError?.(error.message || "GitHub sign-in did not start. Try again.");
          }
        }}
      >
        <img src="/logos/github.svg" alt="" width={16} height={16} />
        {busy ? "Opening GitHub…" : "Continue with GitHub"}
      </button>
      <p className="au-or au-label">or</p>
    </>
  );
}
