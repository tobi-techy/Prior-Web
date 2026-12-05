import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { guestEnabled } from "@/lib/auth/guest-cookie";
import { githubEnabled, safeNextPath } from "@/lib/auth/mode";

export const metadata: Metadata = { title: "Create your account · prior" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell>
      <SignUpForm next={safeNextPath(next)} github={githubEnabled()} guest={guestEnabled()} />
    </AuthShell>
  );
}
