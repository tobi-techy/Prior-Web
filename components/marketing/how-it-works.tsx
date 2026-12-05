export function HowItWorks() {
  return (
    <section className="mk-sec" id="how">
      <div className="mk-wrap">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">How it works</p>
          <h2>Three steps. Your agent gets sharper every trade.</h2>
          <p className="mk-lead">No new infrastructure. Drop Prior into the agent loop you already run.</p>
        </div>
        <div className="mk-steps mk-reveal">
          <article className="mk-step">
            <div className="mk-snip">
              <span>
                <b>prior.record</b>(trade)
              </span>
              <span className="mk-muted">→ Case #2,141 · $MOON2 · skipped</span>
            </div>
            <p className="mk-mono">01</p>
            <h3>Record</h3>
            <p className="mk-stepbody">
              <span>One call logs every trade as a Case: what the agent saw, what it did and why.</span>{" "}
              <span>Buys, sells and skips all count.</span>
            </p>
            <p className="mk-stepnote">Fills, slippage and fees recorded via adapters.</p>
          </article>
          <article className="mk-step">
            <div className="mk-snip">
              <div className="mk-snip__row">
                <span>
                  7 Cases → <b>Playbook P-04</b> · Early exit on dev sell
                </span>
                <span className="mk-badge mk-badge--ink">Current</span>
              </div>
            </div>
            <p className="mk-mono">02</p>
            <h3>Self-evolve</h3>
            <p className="mk-stepbody">
              <span>Prior checks back on every Case and settles the outcome.</span>{" "}
              <span>Repeated wins promote into Playbooks, and repeated losses harden into Rules.</span>
            </p>
          </article>
          <article className="mk-step">
            <div className="mk-snip">
              <span>
                <b>prior.recall</b>(context)
              </span>
              <span className="mk-muted">→ P-04, R-14 · nothing from the future</span>
            </div>
            <p className="mk-mono">03</p>
            <h3>Recall</h3>
            <p className="mk-stepbody">
              <span>
                Before the next trade, the agent gets the Playbooks and Rules that match, as of that moment.
              </span>{" "}
              <span>Every call leaves a trace you can replay.</span>
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
