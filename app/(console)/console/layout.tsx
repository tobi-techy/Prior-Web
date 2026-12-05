import type { Metadata } from "next";
import { ConsoleShell } from "@/components/console/console-shell";
import { requireConsoleAccess } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Prior console" };

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  await requireConsoleAccess();
  return <ConsoleShell>{children}</ConsoleShell>;
}
