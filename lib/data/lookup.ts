import { CASES, EXTRA_CASES } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { GRAPH_CASES } from "@/lib/data/graph";
import { ALL_MEMORY } from "@/lib/data/rules";
import { OVERVIEW_SAMPLE_CASES } from "@/lib/data/overview-sample";

/** Find any case the console can open: the table, check-backs and graph evidence. */
export const findCase = (id: string) => CASES.find((c) => c.id === id) ?? EXTRA_CASES.find((c) => c.id === id) ?? GRAPH_CASES.find((c) => c.id === id) ?? OVERVIEW_SAMPLE_CASES.find((c) => c.id === id) ?? null;
export const findRule = (id: string) => ALL_MEMORY.find((r) => r.id === id) ?? null;
export const findCheckBack = (id: string) => CHECKBACKS.find((c) => c.id === id) ?? null;
/** The check-back that scored a case, if any. */
export const checkBackForCase = (caseId: string) => CHECKBACKS.find((c) => c.caseId === caseId) ?? null;
