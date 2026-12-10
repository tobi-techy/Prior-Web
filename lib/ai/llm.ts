import "server-only";

import type { ChatMessage } from "./ask";

/**
 * The LLM gateway client. LLM API (llmapi.ai) speaks the OpenAI chat-completions shape, so this is
 * one `fetch` with a bearer key and no SDK: the same code runs on Node and on Workers.
 *
 * The key is server-only (`LLM_API_KEY`) and never reaches the browser; the browser talks to
 * `/api/ask`, which builds the prompt from the caller's own data and calls this.
 */

export interface LlmConfig {
  url: string;
  key: string;
  model: string;
}

const DEFAULT_URL = "https://api.llmapi.ai/v1";
const DEFAULT_MODEL = "gpt-4o";

/** Null when the deployment has no LLM key: Ask Prior then answers "not configured" instead of guessing. */
export function llmConfig(env: NodeJS.ProcessEnv = process.env): LlmConfig | null {
  const key = (env.LLM_API_KEY ?? "").trim();
  if (!key) return null;
  const url = (env.LLM_API_URL ?? DEFAULT_URL).trim().replace(/\/$/, "");
  const model = (env.LLM_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  return { url, key, model };
}

export type LlmFailure = "upstream" | "timeout" | "bad_response";

export class LlmError extends Error {
  constructor(
    readonly kind: LlmFailure,
    message: string,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

/** Engine-side ceiling on the answer: a grounded reply is short, and this caps a runaway generation. */
const MAX_TOKENS = 400;
const TIMEOUT_MS = 20_000;

interface Completion {
  choices?: Array<{ message?: { content?: unknown } }>;
  error?: { message?: unknown };
}

/**
 * One non-streaming completion. Returns the assistant text and the model that served it.
 * Throws LlmError with a kind the route maps to a status; never includes the key or the prompt.
 */
export async function chat(config: LlmConfig, messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let res: Response;
  try {
    res = await fetch(`${config.url}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        max_tokens: MAX_TOKENS,
        stream: false,
      }),
      signal: combined,
      cache: "no-store",
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new LlmError("timeout", "The model did not answer in time.");
    }
    throw new LlmError("upstream", "The model provider is unreachable.");
  }

  if (!res.ok) {
    // Read the provider's message only far enough to classify it; it is never forwarded to a person.
    throw new LlmError("upstream", `The model provider answered ${res.status}.`);
  }

  let body: Completion;
  try {
    body = (await res.json()) as Completion;
  } catch {
    throw new LlmError("bad_response", "The model provider answered in a shape this console does not understand.");
  }
  const content = body.choices?.[0]?.message?.content;
  const text = typeof content === "string" ? content.trim() : "";
  if (!text) throw new LlmError("bad_response", "The model returned an empty answer.");
  return text;
}
