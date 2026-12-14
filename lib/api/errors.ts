import { ApiErrorSchema } from "./schemas";

/** One error type for every failed Prior call, in the browser and on the server. */
export class PriorApiError extends Error {
  constructor(
    public status: number,
    public type: string,
    message: string,
  ) {
    super(message);
    this.name = "PriorApiError";
  }

  /** Plain sentence for the UI. */
  get plain(): string {
    if (this.type === "unauthorized") return "The console's API key was refused. Check PRIOR_API_KEY on the console host.";
    if (this.type === "forbidden_scope") return "The console's API key lacks the scope this screen needs. Add it to the key under API keys.";
    if (this.type === "not_configured") return "The console has no Prior API configured. Set PRIOR_API_URL or NEXT_PUBLIC_PRIOR_API_URL, and PRIOR_API_KEY.";
    if (this.type === "upstream_unreachable" || this.type === "upstream_timeout") return "The Prior API is not answering right now.";
    if (this.type === "not_found") return "Nothing here yet.";
    return this.message;
  }
}

/** Builds a PriorApiError from a non-2xx body, whatever shape it has. */
export function errorFrom(status: number, body: unknown): PriorApiError {
  const parsed = ApiErrorSchema.safeParse(body);
  if (parsed.success) return new PriorApiError(status, parsed.data.error.type, parsed.data.error.message);
  return new PriorApiError(status, `http_${status}`, `Prior API answered ${status}`);
}
