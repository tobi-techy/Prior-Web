import { isLive } from "@/lib/api/config";
import { authProblems, settingsProblems } from "@/lib/api/server/env";
import { authMode } from "@/lib/auth/mode";

/**
 * Liveness of the console and its reach to the Prior API, for uptime checks.
 * Answers 200 when the console can reach PRIOR_API_URL/health, 503 otherwise. Never includes the
 * key, the API URL or upstream headers.
 */
export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5_000;

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json({ ...body, checked_at: new Date().toISOString() }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  // Names the settings a deployment is missing, in sample mode too: accounts need them either way.
  const problems = isLive ? settingsProblems() : authProblems();
  const auth = authMode();
  if (problems.length) return answer(503, { status: "misconfigured", mode: isLive ? "live" : "sample", auth, problems, api: null });
  if (!isLive) return answer(200, { status: "ok", mode: "sample", auth, api: null });

  const url = (process.env.PRIOR_API_URL || process.env.NEXT_PUBLIC_PRIOR_API_URL)!.replace(/\/$/, "");
  const started = Date.now();
  try {
    const res = await fetch(`${url}/health`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    const ms = Date.now() - started;
    let version: string | null = null;
    let apiStatus: string | null = null;
    try {
      const j = (await res.json()) as { version?: unknown; status?: unknown };
      version = typeof j.version === "string" ? j.version : null;
      apiStatus = typeof j.status === "string" ? j.status : null;
    } catch {}
    const up = res.ok && apiStatus === "ok";
    return answer(up ? 200 : 503, { status: up ? "ok" : "degraded", mode: "live", auth, api: { reachable: true, http_status: res.status, status: apiStatus, version, ms } });
  } catch (e) {
    const timeout = e instanceof DOMException && e.name === "TimeoutError";
    return answer(503, { status: "down", mode: "live", auth, api: { reachable: false, error: timeout ? "timeout" : "unreachable", ms: Date.now() - started } });
  }
}
