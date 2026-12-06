import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { guestEnabled } from "@/lib/auth/guest-cookie";
import { githubEnabled, safeNextPath } from "@/lib/auth/mode";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell>
      <AuthForm intent="sign-in" next={safeNextPath(next)} github={githubEnabled()} guest={guestEnabled()} />
    </AuthShell>
  );
}
