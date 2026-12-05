import "server-only";
import { isMultiAuth } from "@/lib/auth/mode";
import { isLive } from "../config";
import { DEFAULT_CASE_SORT, fetchKey, key } from "../resources";
import { keepAlive } from "./runtime";
import { serverTransport } from "./upstream";

let warmed = false;

/**
 * Warms the read cache for the slowest screens (Overview, Cases, whoami) once per server instance,
 * on its first request. Workers have no boot hook and allow no I/O at module load, so this replaces
 * a boot-time warm-up; on Node it is equally harmless. Failures are ignored: screens fetch on demand.
 */
export function warmOnce(): void {
  // Multi mode reads per agent with session keys; there is no shared server-key cache to warm.
  if (warmed || !isLive || isMultiAuth()) return;
  warmed = true;
  for (const k of [key.casesPage(DEFAULT_CASE_SORT, "", "", ""), key.whoami(), key.overview("7d", "")]) keepAlive(fetchKey(k, serverTransport));
}
