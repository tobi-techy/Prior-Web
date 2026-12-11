import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ContinueSignIn } from "@/components/auth/continue-sign-in";
import { isMultiAuth } from "@/lib/auth/mode";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

/**
 * The email link lands here. The token is in the fragment, so fetching this URL spends nothing.
 * The page waits for the person to press Continue before it follows the verify GET. Without a
 * script that button never appears, so the page says so instead of sitting on a spinner.
 */
export default function Page() {
  if (!isMultiAuth()) redirect("/console/overview");
  return (
    <AuthShell>
      <noscript>
        <div className="au-form">
          <div className="au-form__head">
            <h1 className="au-title">Sign in needs scripts</h1>
            <p className="au-sub">
              This page cannot finish signing you in while scripts are off. Turn them on and open the link again, or ask
              for a new one.
            </p>
          </div>
        </div>
      </noscript>
      <ContinueSignIn />
    </AuthShell>
  );
}
