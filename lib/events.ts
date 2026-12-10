/**
 * One vocabulary for the console's own telemetry, shared by the browser beacon and the
 * `/api/events` handler so neither side can invent a name or ship free text.
 *
 * Nothing here identifies a person: no email, no question text, no token, no case content. A
 * property is only accepted when its key is on the allowlist below and its value is short.
 */

export const EVENT_NAMES = [
  "guest_start",
  "sign_in_sent",
  "case_shared",
  "share_view",
  "csv_exported",
  "ask_asked",
  "ask_failed",
  "ask_unconfigured",
  "replay_run",
  "review_marked",
  "page_error",
  "global_error",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

const NAMES = new Set<string>(EVENT_NAMES);

/** Property keys an event may carry. Anything else is dropped rather than logged. */
export const EVENT_PROP_KEYS = [
  "path",
  "screen",
  "case_id",
  "rule_id",
  "model",
  "status",
  "reason",
  "mode",
  "rows",
] as const;

const PROP_KEYS = new Set<string>(EVENT_PROP_KEYS);

export type EventProp = string | number | boolean;
export type EventProps = Partial<Record<(typeof EVENT_PROP_KEYS)[number], EventProp>>;

export interface ConsoleEvent {
  name: EventName;
  props: EventProps;
}

/** Keep a property value small and inert: no free-form text beyond a short label. */
function cleanValue(value: unknown): EventProp | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 120);
  return undefined;
}

/** Validates untrusted input from the beacon; null means "log nothing". */
export function sanitizeEvent(input: unknown): ConsoleEvent | null {
  if (typeof input !== "object" || input === null) return null;
  const record = input as Record<string, unknown>;
  const name = record.name;
  if (typeof name !== "string" || !NAMES.has(name)) return null;

  const rawProps = record.props;
  const props: EventProps = {};
  if (typeof rawProps === "object" && rawProps !== null) {
    for (const [key, value] of Object.entries(rawProps as Record<string, unknown>)) {
      if (!PROP_KEYS.has(key)) continue;
      const clean = cleanValue(value);
      if (clean !== undefined) (props as Record<string, EventProp>)[key] = clean;
    }
  }
  return { name: name as EventName, props };
}
