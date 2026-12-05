/**
 * Warms the server read cache once at boot in live mode, so the first visitor to Overview and Cases
 * does not wait on the slowest Prior endpoints. Failures are ignored; the screens fetch again on demand.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PUBLIC_PRIOR_DATA !== "live") return;
  const [{ fetchKey, key }, { serverTransport }] = await Promise.all([import("@/lib/api/resources"), import("@/lib/api/server/upstream")]);
  for (const k of [key.cases(""), key.rules(""), key.overview("7d", "")]) void fetchKey(k, serverTransport).catch(() => {});
}
