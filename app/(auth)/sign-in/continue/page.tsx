import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ContinueSignIn } from "@/components/auth/continue-sign-in";
import { isMultiAuth } from "@/lib/auth/mode";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

/**
 * The email link lands here. The token is in the fragment, so fetching this URL spends nothing.
 * A browser visit has the fragment and continues to the verify GET from there.
 */
export default function Page() {
  if (!isMultiAuth()) redirect("/console/overview");
  return (
    <AuthShell>
      <p className="au-sub" role="status">
        Signing you in…
      </p>
      <ContinueSignIn />
    </AuthShell>
  );
}
