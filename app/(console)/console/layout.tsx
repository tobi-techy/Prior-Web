import type { Metadata } from "next";
import { ConsoleShell } from "@/components/console/console-shell";
import { ConfigError } from "@/components/console/config-error";
import { isLive } from "@/lib/api/config";
import { envProblems } from "@/lib/api/server/env";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Prior console" },
  robots: { index: false, follow: false },
};

/** Every console route reads the Prior API per request (live mode), so none is prerendered with stale data. */
export const dynamic = "force-dynamic";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Checked per request: on Workers the settings only exist inside a request.
  const problems = isLive ? envProblems() : [];
  if (problems.length) return <ConfigError problems={problems} />;
  return <ConsoleShell>{children}</ConsoleShell>;
}
