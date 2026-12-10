import "server-only";

import { isLive } from "@/lib/api/config";
import { PriorApiError } from "@/lib/api/errors";
import { CaseSchema, CheckBackJoinedPageSchema, type ApiCase } from "@/lib/api/schemas";
import { resolveAccess } from "@/lib/api/server/access";
import { upstream } from "@/lib/api/server/upstream";
import { aggregateRuleNet, type RuleNetInput } from "@/lib/rule-net";

/**
 * Money per rule, after execution fees.
 *
 * A rule's `saved_usd` is a counterfactual, and case lists do not carry execution. So this walks the
 * joined check-backs (which name the rule that decided each case), reads a bounded number of case
 * details for their fee records, and aggregates. Bounded on purpose: 200 rows, 60 case reads with
 * six in flight, and a cache, so opening a rule panel cannot turn into a fan-out on the API.
 */
export const dynamic = "force-dynamic";

const MAX_ROWS = 200;
const MAX_CASES = 60;
const CONCURRENCY = 6;
const BUDGET_MS = 6_000;
const CACHE_MS = 90_000;

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const cache = new Map<string, { at: number; body: unknown }>();

export async function GET() {
  if (!isLive) return json(200, { available: false, reason: "sample" });

  let access;
  try {
    access = await resolveAccess();
  } catch (e) {
    if (e instanceof PriorApiError) return json(e.status, { error: { type: e.type, message: e.message } });
    return json(401, { available: false, reason: "unauthorized" });
  }

  const hit = cache.get(access.scope);
  if (hit && Date.now() - hit.at < CACHE_MS) return json(200, hit.body);

  let rows;
  try {
    const res = await upstream(`/v1/checkbacks?view=joined&limit=${MAX_ROWS}`, { token: access.token, scope: access.scope });
    if (res.status >= 300) return json(200, { available: false, reason: "upstream" });
    rows = CheckBackJoinedPageSchema.parse(JSON.parse(await res.text())).items;
  } catch {
    return json(200, { available: false, reason: "upstream" });
  }

  const decided = rows.filter((r) => r.decided_by.kind === "rule");
  // Rows now carry realised money; only older rows without it need a case read.
  const ids = [...new Set(decided.filter((r) => r.pnl_usd == null).map((r) => r.case_id))];
  const selected = ids.slice(0, MAX_CASES);

  const details = new Map<string, ApiCase>();
  const signal = AbortSignal.timeout(BUDGET_MS);
  let next = 0;
  const worker = async () => {
    while (next < selected.length) {
      const id = selected[next++]!;
      try {
        const res = await upstream(`/v1/cases/${encodeURIComponent(id)}`, { token: access.token, scope: access.scope, signal });
        if (res.status >= 300) continue;
        details.set(id, CaseSchema.parse(JSON.parse(await res.text())));
      } catch {
        // One unreadable case must not sink the aggregate; it simply narrows the sample.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, selected.length) }, worker));

  const inputs: RuleNetInput[] = [];
  for (const r of decided) {
    if (r.decided_by.kind !== "rule") continue;
    if (r.pnl_usd != null) {
      inputs.push({
        ruleId: r.decided_by.rule_id,
        action: r.case.action,
        counterfactual: r.outcome === "saved" || r.outcome === "missed",
        pnlUsd: r.pnl_usd,
        feeUsd: r.fees_usd ?? null,
      });
      continue;
    }
    const c = details.get(r.case_id);
    if (!c) continue;
    const outcome = c.outcome && c.outcome.status !== "pending" ? c.outcome : null;
    inputs.push({
      ruleId: r.decided_by.rule_id,
      action: c.action,
      counterfactual: outcome?.label === "dump_avoided" || outcome?.label === "runner_missed",
      pnlUsd: outcome?.pnl_usd ?? null,
      feeUsd: c.execution?.fees_usd ?? null,
    });
  }

  const body = {
    available: true,
    scanned: rows.length,
    cases: details.size,
    fromRows: decided.filter((r) => r.pnl_usd != null).length,
    truncated: ids.length > selected.length || rows.length >= MAX_ROWS,
    rules: aggregateRuleNet(inputs),
  };
  cache.set(access.scope, { at: Date.now(), body });
  return json(200, body);
}
