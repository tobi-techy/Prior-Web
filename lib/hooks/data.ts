"use client";

import { endpoints } from "@/lib/api/client";
import { CASES } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { EVAL_HISTORY } from "@/lib/data/evals";
import { KEYS } from "@/lib/data/keys";
import { OVERVIEW } from "@/lib/data/overview";
import { RULES } from "@/lib/data/rules";
import { SUBJECTS } from "@/lib/data/subjects";
import { VENUES } from "@/lib/data/venues";
import { useResource } from "./use-resource";

/* One hook per screen. Swap the sample for the live API by setting NEXT_PUBLIC_PRIOR_API_URL. */
export const useOverview = (range = "7d") => useResource(endpoints.overview(range), OVERVIEW);
export const useCases = () => useResource(endpoints.cases, CASES);
export const useRules = () => useResource(endpoints.rules, RULES);
export const useSubjects = () => useResource(endpoints.subjects, SUBJECTS);
export const useCheckBacks = () => useResource(endpoints.checkBacks, CHECKBACKS);
export const useKeys = () => useResource(endpoints.keys, KEYS);
export const useVenues = () => useResource(endpoints.venues, VENUES);
export const useEvalHistory = () => useResource(endpoints.evals, EVAL_HISTORY);
