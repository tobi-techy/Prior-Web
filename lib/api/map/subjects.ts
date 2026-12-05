import { SubjectPageSchema, type ApiSubject } from "../schemas";
import type { Subject, SubjectState } from "@/lib/types";

export const parseSubjectPage = (json: unknown) => SubjectPageSchema.parse(json);

function stateOf(s: ApiSubject): SubjectState {
  if (!s.stats.cases) return "Cold start";
  if (s.stats.rules_proposed) return "Needs review";
  if (s.stats.settled < s.stats.cases) return "Checking back";
  return "Learning";
}

/** Subjects row from GET /v1/subjects. Address, excess vs SOL and last trade are not in the API yet. */
export function mapSubject(s: ApiSubject): Subject {
  return {
    id: s.id,
    name: s.external_id,
    address: "—",
    cases: s.stats.cases,
    winRate: s.stats.win_rate,
    excessVsSol: null,
    personalRules: s.rules.filter((r) => r.status === "current").map((r) => r.handle),
    lastTrade: "—",
    state: stateOf(s),
  };
}
