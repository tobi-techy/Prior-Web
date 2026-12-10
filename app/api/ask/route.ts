import "server-only";

import { llmConfig, chat, LlmError } from "@/lib/ai/llm";
import { buildAskContext, buildAskMessages, extractSources, normaliseQuestion } from "@/lib/ai/ask";
import { isLive } from "@/lib/api/config";
import { PriorApiError } from "@/lib/api/errors";
import { mapCase, parseCaseSummaryPage } from "@/lib/api/map/cases";
import { mapRule, parseRulePage } from "@/lib/api/map/rules";
import { resolveAccess } from "@/lib/api/server/access";
import { logLine } from "@/lib/api/server/log";
import { call } from "@/lib/api/server/upstream";
import type { Case, Rule } from "@/lib/types";

/**
 * Ask Prior over live data.
 *
 * The browser never sends its own prompt: it sends a question. This route resolves who is asking
 * (session, guest sandbox or the single-mode key), reads that caller's own cases and rules through
 * the same upstream path the screens use, and only then calls the model. So the model can never be
 * shown another agent's data, and the key stays server-side.
 *
 * No answer is cached: it is computed for one question, in the caller's scope.
 */
export const dynamic = "force-dynamic";

const MAX_BODY = 8 * 1024;
/** Questions per caller per minute. Cheap protection for a keyed upstream. */
const MAX_PER_MINUTE = 12;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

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

/** Reads one list, returning [] rather than failing the whole answer: a rules outage still leaves cases. */
async function readList<T>(path: string, parse: (body: unknown) => { items: T[] }, token: string, scope: string): Promise<T[]> {
  try {
    const entry = await call(path, { token, scope });
    if (entry.status >= 300) return [];
    return parse(JSON.parse(entry.body)).items;
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  const started = Date.now();
  if (!isLive) {
    return json(503, { error: { type: "sample_mode", message: "Ask Prior reads live memory. This build has no Prior API to read." } });
  }

  const config = llmConfig();
  if (!config) {
    return json(503, {
      error: { type: "llm_not_configured", message: "Ask Prior needs LLM_API_KEY (an OpenAI-compatible gateway such as LLM API)." },
    });
  }

  let question = "";
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json(413, { error: { type: "invalid_request", message: "That question is too long." } });
    const parsed = JSON.parse(text || "{}") as { question?: unknown };
    question = normaliseQuestion(parsed.question);
  } catch {
    return json(400, { error: { type: "invalid_request", message: "Send a JSON body with a question." } });
  }
  if (question.length < 2) {
    return json(400, { error: { type: "invalid_request", message: "Ask a question first." } });
  }

  let access;
  try {
    access = await resolveAccess();
  } catch (e) {
    if (e instanceof PriorApiError) return json(e.status, { error: { type: e.type, message: e.message } });
    return json(401, { error: { type: "unauthorized", message: "Sign in to ask about this agent." } });
  }

  const bucket = access.mode === "single" ? "single" : access.mode === "multi" ? access.userId : access.guestId;
  if (!allow(bucket, Date.now())) {
    return json(429, { error: { type: "too_many_requests", message: "That is a lot of questions. Wait a minute and ask again." } });
  }

  const [cases, rules] = await Promise.all([
    readList<Case>("/v1/cases?fields=summary&limit=40", (b) => {
      const page = parseCaseSummaryPage(b);
      return { items: page.items.map(mapCase) };
    }, access.token, access.scope),
    readList<Rule>("/v1/rules?limit=30", (b) => {
      const page = parseRulePage(b);
      return { items: page.items.map(mapRule) };
    }, access.token, access.scope),
  ]);

  // The agent's own name is not in the LLM prompt's gift: it is read from the same whoami the top bar uses.
  const agent = access.mode === "multi" ? access.agentId : "this agent";
  const ctx = buildAskContext(agent, cases, rules);

  try {
    const answer = await chat(config, buildAskMessages(question, ctx), req.signal);
    const sources = extractSources(answer, ctx);
    const ms = Date.now() - started;
    logLine({ msg: "ask", status: 200, ms, model: config.model, cases: ctx.cases.length, rules: ctx.rules.length });
    return json(200, { answer, sources, model: config.model, ms, scope: access.mode });
  } catch (e) {
    const kind = e instanceof LlmError ? e.kind : "upstream";
    const message = e instanceof LlmError ? e.message : "The model did not answer.";
    logLine({ msg: "ask", status: 502, ms: Date.now() - started, model: config.model, error: kind });
    return json(502, { error: { type: "llm_" + kind, message } });
  }
}
