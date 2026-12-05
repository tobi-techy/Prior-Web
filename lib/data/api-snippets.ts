/** cURL, Python and CLI for each screen, shown in the API drawer. Host comes from the console's own API base URL. */
import { API_BASE } from "@/lib/api/config";

export const API_SNIPPETS: Record<string, [string, string, string]> = {
  home: [`curl "${API_BASE}/v1/agents" -X POST -d '{"name":"launch-scout"}' -H "Authorization: Bearer $PRIOR_KEY"`, 'p = Prior()\np.agents.create(name="launch-scout")', "prior init --agent launch-scout"],
  overview: [`curl "${API_BASE}/v1/overview?window=7d" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.overview(window="7d")', "# no CLI command for the overview yet"],
  cases: [`curl "${API_BASE}/v1/cases?sort=decided_at_desc&fields=summary" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.cases.list(sort="decided_at_desc")', "prior cases list --sort decided_at_desc"],
  case: [`curl "${API_BASE}/v1/cases/case_8f3a21" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.cases.get("case_8f3a21")', "prior cases get case_8f3a21 --json"],
  memory: [`curl "${API_BASE}/v1/memory/R-14" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.memory.show("R-14")', "prior memory show R-14"],
  keys: [`curl "${API_BASE}/v1/keys" -H "Authorization: Bearer $PRIOR_KEY"`, "prior.keys.list()", "prior keys list"],
  subjects: [`curl "${API_BASE}/v1/subjects" -H "Authorization: Bearer $PRIOR_KEY"`, "prior.subjects.list()", "prior subjects list"],
  "check-backs": [`curl "${API_BASE}/v1/checkbacks?view=joined&status=pending" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.check_backs.list(status="pending")', "prior check-backs list --pending"],
  evals: [`curl "${API_BASE}/v1/evals" -H "Authorization: Bearer $PRIOR_KEY"`, "prior.evals.list()", "prior eval list"],
  adapters: [`curl "${API_BASE}/v1/adapters" -H "Authorization: Bearer $PRIOR_KEY"`, "prior.adapters.list()", "prior adapters list"],
  playground: [
    `curl -X POST "${API_BASE}/v1/recall" \\\n  -H "Authorization: Bearer $PRIOR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"snapshot":{"seen_at":"2026-12-01T09:00:00.000Z","facts":{"return_24h_pct":3.5}}}'`,
    'prior.check(token="MOODENG", side="buy")',
    "prior check MOODENG --side buy",
  ],
  usage: [`curl "${API_BASE}/v1/usage?range=30d" -H "Authorization: Bearer $PRIOR_KEY"`, 'prior.usage.get(range="30d")', "prior usage --range 30d"],
  settings: [`curl "${API_BASE}/v1/whoami" -H "Authorization: Bearer $PRIOR_KEY"`, "prior.whoami()", "prior whoami"],
};
