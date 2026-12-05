import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { guestEnabled } from "@/lib/auth/guest-cookie";
import { githubEnabled, safeNextPath } from "@/lib/auth/mode";

export const metadata: Metadata = { title: "Sign in · prior" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell>
      <SignInForm next={safeNextPath(next)} github={githubEnabled()} guest={guestEnabled()} />
    </AuthShell>
  );
}
