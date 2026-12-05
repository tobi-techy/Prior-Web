import { readGuest } from "@/lib/auth/guest";
import { claimGuestSandbox } from "@/lib/api/server/session-keys";

/** The guest banner polls this while a sandbox is being built. It never carries a key. */
export const dynamic = "force-dynamic";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function GET() {
  const guest = await readGuest();
  if (!guest) return json(401, { error: { type: "unauthorized", message: "no guest session" } });
  try {
    const claimed = await claimGuestSandbox(guest.id);
    return json(200, { state: claimed.state });
  } catch {
    // A refused or unreachable claim leaves the guest on the demo agent; the console keeps polling.
    return json(200, { state: "warming" });
  }
}
