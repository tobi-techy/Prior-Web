/**
 * Every Prior resource the console reads, behind one key format, so the server (RSC prefetch) and
 * the browser (SWR) fetch through the same code and share one cache key per resource.
 *
 * A key is "name|arg|arg". The value cached under it is { at, data }: `at` is when it was fetched,
 * so relative times ("in 38m") render identically on the server and during hydration.
 */
import { LIST_CAP, PAGE_LIMIT } from "./config";
import { PriorApiError } from "./errors";
import { parseCase, parseCaseSummaryPage, parseReplay, parseSimilarPage, parseTrace } from "./map/cases";
import { parseCheckBackJoinedPage } from "./map/checkbacks";
import { parseEval } from "./map/evals";
import { parseHealth } from "./map/health";
import { parseKeyPage, parseUsagePage } from "./map/keys";
import { parseOverview } from "./map/overview";
import { parseMemoryGraph } from "./map/memory-graph";
import { parseRulePage } from "./map/rules";
import { parseSubjectPage } from "./map/subjects";
import { parseWhoAmI } from "./map/whoami";
import { AdapterPageSchema, EvalRunPageSchema, RecallSchema, UsageSummarySchema } from "./schemas";
import type {
  ApiAdapter,
  ApiCase,
  ApiCaseSummaryPage,
  ApiCheckBackJoinedPage,
  ApiEval,
  ApiEvalRun,
  ApiHealth,
  ApiKeyRow,
  ApiMemoryGraph,
  ApiOverview,
  ApiRecall,
  ApiReplay,
  ApiRule,
  ApiSimilarPage,
  ApiSubject,
  ApiTrace,
  ApiUsageRow,
  ApiUsageSummary,
  ApiWhoAmI,
} from "./schemas";
import type { Transport } from "./transport";

export interface Fetched<T> {
  at: number;
  data: T;
}

const enc = encodeURIComponent;
const dec = decodeURIComponent;
const asOfParam = (asOfIso: string) => (asOfIso ? `as_of=${enc(asOfIso)}` : "");
const qs = (...parts: string[]) => {
  const q = parts.filter(Boolean).join("&");
  return q ? `?${q}` : "";
};

/** The orders GET /v1/cases accepts (prior/api/routes/cases.py SORTS). */
export const CASE_SORTS = ["decided_at_desc", "decided_at_asc", "pnl_desc", "pnl_asc", "excess_desc", "excess_asc"] as const;
export type CaseSort = (typeof CASE_SORTS)[number];
/** The API's own default order: newest decision first. */
export const DEFAULT_CASE_SORT: CaseSort = "decided_at_desc";

/** Which check-backs a screen asks for; "" is every status, in the API's own order. */
export type CheckBackStatus = "" | "pending" | "settled" | "failed" | "expired";

export const key = {
  health: () => "health",
  whoami: () => "whoami",
  overview: (range: string, asOfIso: string) => `overview|${range}|${asOfIso}`,
  /** One page of the Cases table: server-side sort and search, opaque cursor. */
  casesPage: (sort: CaseSort, q: string, cursor: string, asOfIso: string) => `casesPage|${sort}|${enc(q)}|${enc(cursor)}|${asOfIso}`,
  /** Every case in the API's default order, as summary rows: the table's neighbours and the graph's labels. */
  caseOrder: (asOfIso: string) => `caseOrder|${asOfIso}`,
  case: (id: string, asOfIso: string) => `case|${id}|${asOfIso}`,
  replay: (id: string) => `replay|${id}`,
  /** Settled neighbours of one case, and the stored recall trace of the decision that made it. */
  caseSimilar: (id: string, asOfIso: string) => `caseSimilar|${id}|${asOfIso}`,
  caseTrace: (id: string) => `caseTrace|${id}`,
  checkbacks: (status: CheckBackStatus, asOfIso: string) => `checkbacks|${status}|${asOfIso}`,
  rules: (asOfIso: string) => `rules|${asOfIso}`,
  /** The whole memory picture the API drew at an as-of, cases capped by `limit`. */
  memoryGraph: (asOfIso: string, limit: number) => `memoryGraph|${asOfIso}|${limit}`,
  subjects: (asOfIso: string) => `subjects|${asOfIso}`,
  evalLatest: (asOfIso: string) => `eval|${asOfIso}`,
  keys: () => "keys",
  /** Price sources the check-backs read (GET /v1/adapters). */
  adapters: (asOfIso: string) => `adapters|${asOfIso}`,
  /** Past eval runs, newest first (GET /v1/evals). */
  evalRuns: (asOfIso: string) => `evalRuns|${asOfIso}`,
  /** This month's cases against the plan (GET /v1/usage/summary). */
  usageSummary: (asOfIso: string) => `usageSummary|${asOfIso}`,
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
  const [name, a = "", b = "", c = "", d = ""] = k.split("|");
  const at = Date.now();
  const data = await (async (): Promise<unknown> => {
    switch (name) {
      case "health":
        return parseHealth(await get("/health"));
      case "whoami":
        return parseWhoAmI(await get("/v1/whoami"));
      case "overview":
        return parseOverview(await get(`/v1/overview${qs(`window=${enc(a)}`, asOfParam(b))}`));
      case "casesPage":
        return parseCaseSummaryPage(
          await get(
            `/v1/cases${qs("fields=summary", `sort=${enc(a)}`, dec(b) ? `q=${enc(dec(b))}` : "", dec(c) ? `cursor=${enc(dec(c))}` : "", asOfParam(d), `limit=${PAGE_LIMIT}`)}`,
          ),
        );
      case "caseOrder":
        return parseCaseSummaryPage(await get(`/v1/cases${qs("fields=summary", asOfParam(a), `limit=${PAGE_LIMIT}`)}`));
      case "case":
        return parseCase(await get(`/v1/cases/${enc(a)}${qs(asOfParam(b))}`));
      case "replay":
        return parseReplay(await get(`/v1/cases/${enc(a)}/replay`, { method: "POST", body: {} }));
      case "caseSimilar":
        return parseSimilarPage(await get(`/v1/cases/${enc(a)}/similar${qs(asOfParam(b))}`));
      case "caseTrace":
        try {
          return parseTrace(await get(`/v1/cases/${enc(a)}/trace`));
        } catch (e) {
          if (e instanceof PriorApiError && e.status === 404) return null;
          throw e;
        }
      case "checkbacks":
        return parseCheckBackJoinedPage(await get(`/v1/checkbacks${qs("view=joined", a ? `status=${enc(a)}` : "", asOfParam(b), `limit=${PAGE_LIMIT}`)}`));
      case "rules":
        return allPages(get, "/v1/rules", asOfParam(a), parseRulePage);
      case "memoryGraph":
        return parseMemoryGraph(await get(`/v1/memory/graph${qs(asOfParam(a), `limit=${enc(b)}`)}`));
      case "subjects":
        return allPages(get, "/v1/subjects", asOfParam(a), parseSubjectPage);
      case "eval":
        try {
          return parseEval(await get(`/v1/evals/published${qs(asOfParam(a))}`));
        } catch (e) {
          if (!(e instanceof PriorApiError) || e.status !== 404) throw e;
        }
        try {
          return parseEval(await get(`/v1/evals/latest${qs(asOfParam(a))}`));
        } catch (e) {
          if (e instanceof PriorApiError && e.status === 404) return null;
          throw e;
        }
      case "keys": {
        const [keys, usage] = await Promise.all([allPages(get, "/v1/keys", "", parseKeyPage), allPages(get, "/v1/usage", "", parseUsagePage)]);
        return { keys, usage } satisfies KeysData;
      }
      case "adapters":
        return allPages(get, "/v1/adapters", asOfParam(a), (j) => AdapterPageSchema.parse(j));
      case "evalRuns":
        return allPages(get, "/v1/evals", asOfParam(a), (j) => EvalRunPageSchema.parse(j));
      case "usageSummary":
        try {
          return UsageSummarySchema.parse(await get(`/v1/usage/summary${qs(asOfParam(a))}`));
        } catch (e) {
          // An API from before /usage/summary answers 404: the screen says plan usage is not tracked yet.
          if (e instanceof PriorApiError && e.status === 404) return null;
          throw e;
        }
      default:
        throw new PriorApiError(400, "unknown_resource", `no resource named ${name}`);
    }
  })();
  return { at, data };
}

/* Typed views of what each key returns, for the hooks. */
export type HealthData = ApiHealth;
export type WhoAmIRaw = ApiWhoAmI;
export type OverviewRaw = ApiOverview;
export type CaseOrderRaw = ApiCaseSummaryPage;
export type CasesPageRaw = ApiCaseSummaryPage;
export type CheckBacksRaw = ApiCheckBackJoinedPage;
export type FullCaseRaw = ApiCase;
export type RulesRaw = ApiRule[];
export type MemoryGraphRaw = ApiMemoryGraph;
export type SubjectsRaw = ApiSubject[];
export type EvalRaw = ApiEval | null;
export type ReplayRaw = ApiReplay;
export type SimilarRaw = ApiSimilarPage;
export type TraceRaw = ApiTrace | null;
export type AdaptersRaw = ApiAdapter[];
export type EvalRunsRaw = ApiEvalRun[];
export type UsageSummaryRaw = ApiUsageSummary | null;

/** POST /v1/recall through the proxy (Playground). Never cached. */
export async function recall(get: Transport, body: { snapshot: { seen_at: string; facts: Record<string, unknown> }; as_of?: string; subject_id?: string }): Promise<ApiRecall> {
  return RecallSchema.parse(await get("/v1/recall", { method: "POST", body }));
}
