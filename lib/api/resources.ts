/**
 * Every Prior resource the console reads, behind one key format, so the server (RSC prefetch) and
 * the browser (SWR) fetch through the same code and share one cache key per resource.
 *
 * A key is "name|arg|arg". The value cached under it is { at, data }: `at` is when it was fetched,
 * so relative times ("in 38m") render identically on the server and during hydration.
 */
import { LIST_CAP, PAGE_LIMIT } from "./config";
import { PriorApiError } from "./errors";
import { parseCase, parseCasePage, parseReplay } from "./map/cases";
import { parseEval } from "./map/evals";
import { parseHealth } from "./map/health";
import { parseKeyPage, parseUsagePage } from "./map/keys";
import { parseOverview } from "./map/overview";
import { parseRulePage } from "./map/rules";
import { parseSubjectPage } from "./map/subjects";
import { RecallSchema } from "./schemas";
import type { ApiCase, ApiEval, ApiHealth, ApiKeyRow, ApiOverview, ApiRecall, ApiReplay, ApiRule, ApiSubject, ApiUsageRow } from "./schemas";
import type { Transport } from "./transport";

export interface Fetched<T> {
  at: number;
  data: T;
}

const enc = encodeURIComponent;
const asOfParam = (asOfIso: string) => (asOfIso ? `as_of=${enc(asOfIso)}` : "");
const qs = (...parts: string[]) => {
  const q = parts.filter(Boolean).join("&");
  return q ? `?${q}` : "";
};

/** Cache keys. asOfIso is "" for now. */
export const key = {
  health: () => "health",
  overview: (range: string, asOfIso: string) => `overview|${range}|${asOfIso}`,
  cases: (asOfIso: string) => `cases|${asOfIso}`,
  case: (id: string, asOfIso: string) => `case|${id}|${asOfIso}`,
  replay: (id: string) => `replay|${id}`,
  rules: (asOfIso: string) => `rules|${asOfIso}`,
  subjects: (asOfIso: string) => `subjects|${asOfIso}`,
  evalLatest: (asOfIso: string) => `eval|${asOfIso}`,
  keys: () => "keys",
} as const;

/**
 * Reads every page of a cursor-paged list, newest page last, up to LIST_CAP rows.
 * Pages are sequential because each cursor comes from the previous page (no offset in the API).
 */
async function allPages<T>(get: Transport, path: string, extra: string, parse: (j: unknown) => { items: T[]; next_cursor: string | null }): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null = null;
  do {
    const page = parse(await get(`${path}${qs(`limit=${PAGE_LIMIT}`, extra, cursor ? `cursor=${enc(cursor)}` : "")}`));
    rows.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor && rows.length < LIST_CAP);
  return rows;
}

export interface KeysData {
  keys: ApiKeyRow[];
  usage: ApiUsageRow[];
}

/** Fetches whatever a key names. Throws PriorApiError on API errors and ZodError on a shape change. */
export async function fetchKey(k: string, get: Transport): Promise<Fetched<unknown>> {
  const [name, a = "", b = ""] = k.split("|");
  const at = Date.now();
  const data = await (async (): Promise<unknown> => {
    switch (name) {
      case "health":
        return parseHealth(await get("/health"));
      case "overview":
        return parseOverview(await get(`/v1/overview${qs(`window=${enc(a)}`, asOfParam(b))}`));
      case "cases":
        return allPages(get, "/v1/cases", asOfParam(a), parseCasePage);
      case "case":
        return parseCase(await get(`/v1/cases/${enc(a)}${qs(asOfParam(b))}`));
      case "replay":
        return parseReplay(await get(`/v1/cases/${enc(a)}/replay`, { method: "POST", body: {} }));
      case "rules":
        return allPages(get, "/v1/rules", asOfParam(a), parseRulePage);
      case "subjects":
        return allPages(get, "/v1/subjects", asOfParam(a), parseSubjectPage);
      case "eval":
        try {
          return parseEval(await get(`/v1/evals/latest${qs(asOfParam(a))}`));
        } catch (e) {
          if (e instanceof PriorApiError && e.type === "not_found") return null; // no eval yet is a state, not an error
          throw e;
        }
      case "keys": {
        // Independent lists, fetched in parallel.
        const [keys, usage] = await Promise.all([allPages(get, "/v1/keys", "", parseKeyPage), allPages(get, "/v1/usage", "", parseUsagePage)]);
        return { keys, usage } satisfies KeysData;
      }
      default:
        throw new PriorApiError(400, "unknown_resource", `no resource named ${name}`);
    }
  })();
  return { at, data };
}

/* Typed views of what each key returns, for the hooks. */
export type HealthData = ApiHealth;
export type OverviewRaw = ApiOverview;
export type CasesRaw = ApiCase[];
export type RulesRaw = ApiRule[];
export type SubjectsRaw = ApiSubject[];
export type EvalRaw = ApiEval | null;
export type ReplayRaw = ApiReplay;

/** POST /v1/recall through the proxy (Playground). Never cached. */
export async function recall(get: Transport, body: { snapshot: { seen_at: string; facts: Record<string, unknown> }; as_of?: string; subject_id?: string }): Promise<ApiRecall> {
  return RecallSchema.parse(await get("/v1/recall", { method: "POST", body }));
}
