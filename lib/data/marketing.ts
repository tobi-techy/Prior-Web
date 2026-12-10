/** The setup prompt users paste into Claude Code, Cursor or their agent. Mirrors the prompt on https://prior.mintlify.app. */
export const SETUP_PROMPT = `# You are adding Prior to this trading agent

Prior is memory for trading agents. Before each decision the agent asks
what it knows (recall). After each decision, skips included, it records
the call (record). Prior checks back later, learns rules from outcomes,
and never returns anything that was not known at the decision time.
Docs: https://prior.mintlify.app

## TypeScript
npm install prior-sdk

import { Prior } from "prior-sdk";
const prior = new Prior({ apiKey: process.env.PRIOR_API_KEY });

// before every decision: what did memory know as of now?
const mem = await prior.recall({ asOf, facts, seenAt });
// if mem.decision_hint is "skip", log the matched rules and skip

// after every decision, skips included
await prior.record({ action, instrument, facts, decidedAt: asOf, synthetic: false, recall: mem });

## Python
pip install prior-sdk

from prior.sdk import Prior
prior = Prior.local("prior.db", agent_id="<agent id>")

# before every decision
mem = prior.recall(instrument={"mint": ..., "symbol": ..., "venue": ...}, facts={...})
# if mem.decision_hint == "skip", log mem.rules and skip
# if mem.degraded is True, carry on without memory

# after every decision, skips included
prior.record(action, instrument=..., facts=..., recall=mem,
             kind="spot", size_usd=..., reasoning="<one line>", synthetic=False)

## Rules
- Recall right before every decision, record right after, on every path including skips.
- Pass the same facts to recall and record. Plain numbers and strings.
- Include price_usd and sol_price_usd in facts so the trade can settle.
- Never pass keys, seeds or keypairs. Prior refuses them.
- Replay in tests: record one case, assert prior.replay(case.id).passed is True.
- Do not change trading logic beyond honouring the decision hint.
`;

/** Public docs (Mintlify) and the Prior repo, linked from the nav, footer and builders section. */
export const DOCS_URL = "https://prior.mintlify.app";
export const GITHUB_URL = "https://github.com/tobi-techy/PRIOR";
