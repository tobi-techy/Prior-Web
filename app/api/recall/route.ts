import "server-only";

import { isLive } from "@/lib/api/config";
import { PriorApiError } from "@/lib/api/errors";
import { RecallSchema } from "@/lib/api/schemas";
import { resolveAccess } from "@/lib/api/server/access";
import { logLine } from "@/lib/api/server/log";
import { upstream } from "@/lib/api/server/upstream";
import { clampDeadline, compactRecall, degradedRecall } from "@/lib/recall-contract";

/**
 * Recall for a decision loop.
 *
 * The Prior API already answers POST /v1/recall; this route exists so a caller can hold memory to a
 * hard wall-clock deadline without writing timeout code around a vendor client. If the deadline
 * passes, the response is still 200 with `degraded: true` and no rules, because a trading loop must
 * be able to proceed on its own reasoning rather than block or crash.
 *
 * Nothing is cached: recall is only meaningful as of the moment of the decision.
 */
export const dynamic = "force-dynamic";

const MAX_BODY = 4 * 1024;
const MAX_PER_MINUTE = 120;

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });

const buckets = new Map<string, number[]>();

function allow(key: string, now: number): boolean {
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= MAX_PER_MINUTE) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5_000) buckets.clear();
  return true;
}

const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, 500) : undefined);
const record = (v: unknown): Record<string, unknown> | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);

export async function POST(req: Request) {
  const started = Date.now();
  if (!isLive) {
    return json(503, { error: { type: "sample_mode", message: "Recall reads live memory. This build has no Prior API to read." } });
  }

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: { type: "invalid_request", message: "That recall payload is too large." } });
    body = (JSON.parse(raw || "{}") as Record<string, unknown>) ?? {};
  } catch {
    return json(400, { error: { type: "invalid_request", message: "Send a JSON body." } });
  }

  const deadlineMs = clampDeadline(body.deadline_ms);

  let access;
  try {
    access = await resolveAccess();
  } catch (e) {
    if (e instanceof PriorApiError) return json(e.status, { error: { type: e.type, message: e.message } });
    return json(401, { error: { type: "unauthorized", message: "Sign in to recall for this agent." } });
  }

  const bucket = access.mode === "single" ? "single" : access.mode === "multi" ? access.userId : access.guestId;
  if (!allow(bucket, Date.now())) {
    return json(429, { error: { type: "too_many_requests", message: "Too many recalls. Wait a minute." } });
  }

  // Forward only the fields the contract defines, so a client cannot smuggle an arbitrary query upstream.
  const payload: Record<string, unknown> = {};
  const hint = text(body.decision_hint);
  if (hint) payload.decision_hint = hint;
  const subject = text(body.subject_id);
  if (subject) payload.subject_id = subject;
  const facts = record(body.facts);
  if (facts) payload.facts = facts;

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), deadlineMs);
  let upstreamMs: number | null = null;

  try {
    const sentAt = Date.now();
    const res = await upstream("/v1/recall", {
      method: "POST",
      body: JSON.stringify(payload),
      signal: abort.signal,
      token: access.token,
      scope: access.scope,
    });
    upstreamMs = Date.now() - sentAt;
    const raw = await res.text();
    if (res.status >= 300) {
      const elapsedMs = Date.now() - started;
      logLine({ msg: "recall", status: res.status, ms: elapsedMs, upstreamMs, scope: access.mode });
      return json(200, degradedRecall(res.status === 429 ? "rate_limited" : "upstream_error", elapsedMs), {
        "Server-Timing": `recall;dur=${elapsedMs}`,
      });
    }
    const answer = compactRecall(RecallSchema.parse(JSON.parse(raw)), Date.now() - started, upstreamMs);
    logLine({ msg: "recall", status: 200, ms: answer.elapsedMs, upstreamMs, rules: answer.rules.length, similar: answer.similar.length, degraded: answer.degraded, scope: access.mode });
    return json(200, answer, { "Server-Timing": `recall;dur=${answer.elapsedMs}` });
  } catch (e) {
    const elapsedMs = Date.now() - started;
    const reason =
      e instanceof PriorApiError ? (e.type === "upstream_timeout" ? "deadline" : "upstream_error") : e instanceof SyntaxError || (e as { name?: string })?.name === "ZodError" ? "invalid_response" : "deadline";
    logLine({ msg: "recall", status: 200, ms: elapsedMs, upstreamMs, degraded: true, reason, scope: access.mode });
    return json(200, degradedRecall(reason, elapsedMs), { "Server-Timing": `recall;dur=${elapsedMs}` });
  } finally {
    clearTimeout(timer);
  }
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
}
