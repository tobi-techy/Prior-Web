/**
 * Ask Prior's grounding layer, kept pure so the prompt and the citation rules are testable without
 * a model or a network.
 *
 * The model is only ever shown a bounded digest of the caller's own mapped data: the cases the
 * console already lists (id, token, decision, outcome, P&L, rule handles) and the rule lines. The
 * question is capped, and the answer is expected to cite the ids it used. Nothing from another agent
 * can reach the prompt because the caller supplies the rows.
 */
import type { Case, Rule } from "../types";

export const MAX_QUESTION_CHARS = 400;
/** Cases included in the digest: the newest on screen, never the whole table. */
export const MAX_CONTEXT_CASES = 40;
export const MAX_CONTEXT_RULES = 30;

export interface AskCase {
  id: string;
  token: string;
  decision: string;
  outcome: string;
  pnlUsd: number | null;
  decidedAt: string;
  subject: string;
  needsReview: boolean;
}

export interface AskRule {
  id: string;
  sentence: string;
  status: string;
  fired: number;
}

export interface AskContext {
  agent: string;
  cases: AskCase[];
  rules: AskRule[];
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export const ASK_SYSTEM = [
  "You answer questions about one trading agent's recorded memory for its operator.",
  "Use only the DATA block in the user message. Never invent a case id, a rule handle, a number or an outcome.",
  "If the data does not contain the answer, say exactly what is missing in one sentence and stop.",
  "Cite the ids you relied on, in the form case_xxxx or R-xx. Prefer two or three strong citations over many weak ones.",
  "Be concise: at most four sentences, plain language, no markdown headings, no bullet lists.",
  "Never give trading advice or predict prices. You explain what was recorded, not what to trade.",
].join(" ");

/** The question as it may be sent: trimmed, collapsed, and capped. Empty means "do not ask". */
export function normaliseQuestion(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const text = raw.replace(/\s+/g, " ").trim();
  return text.length > MAX_QUESTION_CHARS ? text.slice(0, MAX_QUESTION_CHARS) : text;
}

const round = (n: number | null): string => (n == null ? "unsettled" : `${n >= 0 ? "+" : ""}${Math.round(n)} USD`);

/** Turns mapped rows into the small digest the model sees. Order is preserved: the screen's own. */
export function buildAskContext(agent: string, cases: readonly Case[], rules: readonly Rule[]): AskContext {
  return {
    agent,
    cases: cases.slice(0, MAX_CONTEXT_CASES).map((c) => ({
      id: c.id,
      token: c.token,
      decision: c.decision,
      outcome: c.outcome,
      pnlUsd: c.pnlUsd,
      decidedAt: c.decidedAt,
      subject: c.subject,
      needsReview: c.needsReview,
    })),
    rules: rules
      .filter((r) => r.kind === "rule" || r.kind === "playbook")
      .slice(0, MAX_CONTEXT_RULES)
      .map((r) => ({ id: r.id, sentence: r.sentence, status: r.status, fired: r.firesTotal })),
  };
}

function renderData(ctx: AskContext): string {
  const cases = ctx.cases.length
    ? ctx.cases
        .map(
          (c) =>
            `- ${c.id} | $${c.token} | ${c.decision} | ${c.outcome} | ${round(c.pnlUsd)} | decided ${c.decidedAt}${
              c.subject ? ` | subject ${c.subject}` : ""
            }${c.needsReview ? " | needs review" : ""}`,
        )
        .join("\n")
    : "- no cases are loaded in this console yet";
  const rules = ctx.rules.length
    ? ctx.rules.map((r) => `- ${r.id} | ${r.status} | fired ${r.fired} | ${r.sentence}`).join("\n")
    : "- no rules are loaded in this console yet";
  return [
    `AGENT: ${ctx.agent || "this agent"}`,
    "",
    `CASES (${ctx.cases.length}, newest first on screen):`,
    cases,
    "",
    `RULES (${ctx.rules.length}):`,
    rules,
  ].join("\n");
}

export function buildAskMessages(question: string, ctx: AskContext): ChatMessage[] {
  return [
    { role: "system", content: ASK_SYSTEM },
    { role: "user", content: `QUESTION: ${question}\n\nDATA:\n${renderData(ctx)}` },
  ];
}

/**
 * The ids an answer actually cites, filtered to ones that were really in the digest, so a citation
 * the model made up can never become a link to another agent's case.
 */
export function extractSources(answer: string, ctx: AskContext): string[] {
  const known = new Set<string>([...ctx.cases.map((c) => c.id), ...ctx.rules.map((r) => r.id)]);
  const found: string[] = [];
  for (const raw of answer.match(/\b(?:case_[A-Za-z0-9]+|[A-Z]{1,3}-\d{1,3})\b/g) ?? []) {
    const id = raw.trim();
    if (known.has(id) && !found.includes(id)) found.push(id);
  }
  return found.slice(0, 5);
}
