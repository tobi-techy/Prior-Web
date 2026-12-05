/** cURL, Python and CLI for each screen, shown in the API drawer. */
export const API_SNIPPETS: Record<string, [string, string, string]> = {
  home: ['curl https://api.prior.dev/v1/agents -X POST -d \'{"name":"launch-scout"}\' -H "Authorization: Bearer $PRIOR_KEY"', 'p = Prior()\np.agents.create(name="launch-scout")', "prior init --agent launch-scout"],
  overview: ['curl https://prior-api.fly.dev/v1/overview?window=7d -H "Authorization: Bearer $PRIOR_KEY"', 'prior.overview(window="7d")', "# no CLI command for the overview yet"],
  cases: ['curl https://api.prior.dev/v1/cases?outcome=loss -H "Authorization: Bearer $PRIOR_KEY"', 'prior.cases.list(outcome="loss")', "prior cases list --outcome loss"],
  case: ['curl https://api.prior.dev/v1/cases/case_8f3a21 -H "Authorization: Bearer $PRIOR_KEY"', 'prior.cases.get("case_8f3a21")', "prior cases get case_8f3a21 --json"],
  memory: ['curl https://api.prior.dev/v1/memory/R-14 -H "Authorization: Bearer $PRIOR_KEY"', 'prior.memory.show("R-14")', "prior memory show R-14"],
  keys: ['curl https://api.prior.dev/v1/keys -H "Authorization: Bearer $PRIOR_KEY"', "prior.keys.list()", "prior keys list"],
  subjects: ['curl https://api.prior.dev/v1/subjects -H "Authorization: Bearer $PRIOR_KEY"', "prior.subjects.list()", "prior subjects list"],
  "check-backs": ['curl https://api.prior.dev/v1/check-backs?status=pending -H "Authorization: Bearer $PRIOR_KEY"', 'prior.check_backs.list(status="pending")', "prior check-backs list --pending"],
  evals: ['curl https://api.prior.dev/v1/evals -H "Authorization: Bearer $PRIOR_KEY"', "prior.evals.list()", "prior eval list"],
  adapters: ['curl https://api.prior.dev/v1/adapters -H "Authorization: Bearer $PRIOR_KEY"', "prior.adapters.list()", "prior adapters list"],
  playground: ['curl -X POST https://api.prior.dev/v1/check -H "Authorization: Bearer $PRIOR_KEY"', "prior.check(token=\"MOODENG\", side=\"buy\")", "prior check MOODENG --side buy"],
  usage: ['curl https://api.prior.dev/v1/usage?range=30d -H "Authorization: Bearer $PRIOR_KEY"', 'prior.usage.get(range="30d")', "prior usage --range 30d"],
  settings: ['curl https://api.prior.dev/v1/agents/launch-scout -H "Authorization: Bearer $PRIOR_KEY"', 'prior.agents.get("launch-scout")', "prior agents show launch-scout"],
};
