import { sanitizeEvent } from "@/lib/events";
import { logLine } from "@/lib/api/server/log";

/**
 * The console's own event sink. Same-origin by design (the CSP keeps `connect-src` to 'self'), and
 * deliberately narrow: an allowlisted name, allowlisted short properties, no cookies, no body echo.
 *
 * Each accepted event is one JSON line, so it shows up in `wrangler tail` and Workers Logs next to
 * the proxy lines. There is no third-party pixel and no identifier beyond what the hosting platform
 * already sees.
 */
export const dynamic = "force-dynamic";

const MAX_BODY = 2 * 1024;
const MAX_PER_MINUTE = 120;

const buckets = new Map<string, number[]>();

function allow(ip: string, now: number): boolean {
  const recent = (buckets.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= MAX_PER_MINUTE) {
    buckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  buckets.set(ip, recent);
  if (buckets.size > 5_000) buckets.clear();
  return true;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  if (!allow(ip, Date.now())) return new Response(null, { status: 429, headers: { "Cache-Control": "no-store" } });

  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return new Response(null, { status: 400 });
  }
  if (raw.length > MAX_BODY) return new Response(null, { status: 413 });

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }

  const event = sanitizeEvent(parsed);
  if (!event) return new Response(null, { status: 400 });
  logLine({ msg: "event", name: event.name, ...event.props });
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
