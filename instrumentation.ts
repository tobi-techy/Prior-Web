import type { Transport } from "@/lib/api/transport";

/**
 * Warms the server read cache once at boot in live mode, so the first visitor to Overview and Cases
 * does not wait on the slowest Prior endpoints. Failures are ignored; the screens fetch again on demand.
 * The warm-up reads with the service key: per-viewer reads happen on the viewer's own request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PUBLIC_PRIOR_DATA !== "live") return;
  const token = process.env.PRIOR_API_KEY;
  if (!token) return;
  const [{ fetchKey, key }, { call }] = await Promise.all([import("@/lib/api/resources"), import("@/lib/api/server/upstream")]);
  const transport: Transport = async (path, init) => {
    const entry = await call(path, {
      method: init?.method,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init?.signal,
      token,
      scope: "",
    });
    return entry.status >= 300 ? null : JSON.parse(entry.body);
  };
  for (const k of [key.cases(""), key.rules(""), key.overview("7d", "")]) void fetchKey(k, transport).catch(() => {});
}
