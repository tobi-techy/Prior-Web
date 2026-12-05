import type { Metadata } from "next";
import { ConsoleShell } from "@/components/console/console-shell";
import { requireConsoleAccess } from "@/lib/auth/session";
import { ConfigError } from "@/components/console/config-error";
import { isLive } from "@/lib/api/config";
import { envProblems } from "@/lib/api/server/env";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Prior console" },
  robots: { index: false, follow: false },
};

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Checked per request: on Workers the settings only exist inside a request.
  const problems = isLive ? envProblems() : [];
  if (problems.length) return <ConfigError problems={problems} />;
  // Multi mode: a validated session, or a redirect to /sign-in. Nothing to check in single mode.
  await requireConsoleAccess();
  return <ConsoleShell>{children}</ConsoleShell>;
}
