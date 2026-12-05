import "server-only";

/**
 * One JSON line per event on stdout, which `wrangler tail` and Workers Logs (observability) index
 * field by field. Never pass headers, bodies or anything holding the API key.
 */
export function logLine(fields: Record<string, string | number | boolean | null | undefined>): void {
  console.log(JSON.stringify({ ts: Date.now(), ...fields }));
}
