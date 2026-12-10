"use client";

import { useEffect } from "react";
import { StatusPage } from "@/components/status-page";
import { track } from "@/lib/telemetry";
import "@/styles/globals.css";

/** Last resort when the root layout itself fails. Renders its own document. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    track("global_error", { status: error.digest ?? "no_digest" });
  }, [error]);
  return (
    <html lang="en" data-theme="dark">
      <body>
        <title>Something went wrong · prior</title>
        <StatusPage
          code={error.digest ? `Error · ${error.digest}` : "Error"}
          title="Prior could not load."
          actions={
            <button type="button" className="btn btn-ink" onClick={reset}>
              Try again
            </button>
          }
        >
          <p>This is on our side, not yours. Try again in a moment.</p>
        </StatusPage>
      </body>
    </html>
  );
}
