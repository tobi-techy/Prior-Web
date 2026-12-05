"""Seed a local Prior store for the console's e2e run and fixtures.

Everything comes from the PRIOR repo's own code paths:

1. Cases, executions, check-back readings and settled outcomes: `evals.replay.build`
   over the frozen replay set `evals/dataset.json` (real CoinGecko / Polymarket reads).
   Only the spot agent `ag_replay_spot` is kept so one key sees one agent.
2. Rules: `prior.services.consolidate` screens the settled cases. On this set the gate
   accepts none (it rejects its 3 candidates on the interval test), so the seed writes
   those 3 screened candidates as *proposed* versions marked `synthetic=true`, so the
   Memory screen has something to draw. The console labels them as the gate's candidates.
3. Eval: `prior.services.evals.walk_forward` over the same store (it saves its own report).
4. Keys: one admin key with the token from PRIOR_SEED_KEY (so the e2e knows it), and one
   read-only key, both on ag_replay_spot.

The worker heartbeat comes from running `prior worker --once` after this, not from here.

Usage: python e2e/prior/seed.py --repo /tmp/PRIOR --db /tmp/prior-e2e/prior.db
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

AGENT = "ag_replay_spot"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", default=os.environ.get("PRIOR_REPO", "/tmp/PRIOR"))
    parser.add_argument("--db", required=True)
    parser.add_argument("--key", default=os.environ.get("PRIOR_SEED_KEY", ""))
    parser.add_argument("--limit-weeks", type=int, default=6, help="keep only the last N decision weeks (0 = all)")
    args = parser.parse_args()
    if not args.key.startswith("pr_test_"):
        print("PRIOR_SEED_KEY (or --key) must be a pr_test_ token", file=sys.stderr)
        return 2

    sys.path.insert(0, args.repo)
    os.chdir(args.repo)

    from evals.replay import build
    from evals.set import load
    from prior.core.models import RuleEffect, RuleVersion
    from prior.core.time import as_utc
    from prior.services.consolidate import consolidate
    from prior.services.evals import walk_forward
    from prior.store.sqlite import Store

    replay_set = load("evals/dataset.json")
    items = [item for item in replay_set.items if item.case.agent_id == AGENT]
    if args.limit_weeks:
        days = sorted({as_utc(item.case.decided_at).date() for item in items})
        keep = set(days[-args.limit_weeks :])
        items = [item for item in items if as_utc(item.case.decided_at).date() in keep]

    started = time.perf_counter()
    target = Path(args.db)
    target.parent.mkdir(parents=True, exist_ok=True)
    build(items, target, force=True)

    now = datetime.now(timezone.utc)
    store = Store(str(target))
    try:
        # Rules: the gate's own screen. Accepted ones are written by consolidate itself.
        print(f"build\t{time.perf_counter() - started:.1f}s", flush=True)
        result = consolidate(store, now=now, agent_id=AGENT)
        print(f"distill\t{time.perf_counter() - started:.1f}s", flush=True)
        written = len(result.proposed)
        for screen in result.screened:
            if screen.accepted:
                continue
            evidence = tuple(case.id for case in screen.evidence)
            reasons = ", ".join(screen.rejected) or "rejected"
            store.record_rule(
                RuleVersion(
                    id=f"rv_{screen.handle}_{now.strftime('%Y%m%dT%H%M%S%f')}",
                    rule_id=f"rule_{screen.handle}",
                    handle=screen.handle,
                    agent_id=AGENT,
                    condition=screen.condition,
                    effect=RuleEffect(type="skip"),
                    text=f"{screen.text} (gate candidate, {reasons}; seeded for console testing)",
                    evidence=evidence,
                    valid_from=now,
                    known_at=now,
                    status="proposed",
                    inputs=evidence,
                    synthetic=True,
                )
            )
            written += 1

        walk_forward(store, now=now, agent_id=AGENT, seed=0)  # saves its own report
        print(f"eval\t{time.perf_counter() - started:.1f}s", flush=True)

        store.issue_key(
            name="console e2e admin",
            env="test",
            scopes=("record", "recall", "read", "admin"),
            agent_id=AGENT,
            synthetic=True,
            now=now,
            secret=args.key,
        )
        store.issue_key(
            name="dashboard read-only",
            env="test",
            scopes=("read",),
            agent_id=AGENT,
            synthetic=True,
            now=now,
        )
    finally:
        store.close()
    print(f"seeded\t{target}\tcases\t{len(items)}\trules\t{written}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
