"use client";

import type { EventName, EventProps } from "./events";

/**
 * Sends one allowlisted event to the console's own `/api/events` route. Same-origin on purpose: the
 * CSP keeps `connect-src` to 'self', so a third-party analytics script could not run here anyway,
 * and this keeps the beacon free of cookies and identifiers.
 *
 * Fire-and-forget: a failed beacon never affects the screen, and nothing is queued for later.
 */
export function track(name: EventName, props: EventProps = {}): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({ name, props });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/events", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  } catch {
    /* telemetry must never break a page */
  }
}
