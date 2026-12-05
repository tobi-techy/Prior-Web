/* eslint-disable @next/next/no-img-element -- art-directed photos and logos, ported 1:1 from the static landing */
export function Playbooks() {
  return (
    <section className="mk-sec" id="playbooks">
      <div className="mk-wrap">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">Only on Prior</p>
          <h2>Self-evolving playbooks</h2>
          <p className="mk-lead">
            Trading agents need procedural memory, not just a record of what happened but how a good trade is
            done. Every trade becomes a Case. Repeated wins promote into Playbooks your whole fleet of agents
            can use. No manual curation and no hardcoded strategy rules.
          </p>
        </div>
        <div className="mk-photo mk-photo--pb mk-reveal">
          <img src="/img/playbooks-bg.jpg" alt="" />
          <div className="mk-pbstack">
            <ol className="mk-flow" aria-label="How a trade becomes a Playbook">
              <li>
                <div className="mk-node">
                  <span className="mk-code">01</span>
                  <b>Agent</b>
                  <p className="mk-mono">Live trading</p>
                </div>
              </li>
              <li>
                <div className="mk-node">
                  <span className="mk-code">02</span>
                  <b>Case</b>
                  <p className="mk-mono">Trade trace</p>
                </div>
              </li>
              <li>
                <div className="mk-node">
                  <span className="mk-code">03</span>
                  <b>Check back</b>
                  <p className="mk-mono">Outcome settles</p>
                </div>
              </li>
              <li>
                <div className="mk-node">
                  <span className="mk-code">04</span>
                  <b>Distil</b>
                  <p className="mk-mono">Offline consolidation</p>
                </div>
              </li>
              <li>
                <div className="mk-node">
                  <span className="mk-code">05</span>
                  <b>Playbook</b>
                  <p className="mk-mono">Reused next trade</p>
                </div>
              </li>
            </ol>
            <div
              className="mk-ui mk-pane mk-pbcard"
              aria-label="Example Playbook P-04, Early exit on dev sell"
            >
              <div className="mk-pane__top">
                <h4>P-04 · Early exit on dev sell</h4>
                <span className="mk-badge mk-badge--ink">Current</span>
              </div>
              <p className="mk-mono">v2 · From 7 Cases</p>
              <ul className="mk-checks">
                <li>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect
                      x="1.5"
                      y="1.5"
                      width="13"
                      height="13"
                      rx="3"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity=".6"
                    />
                    <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  Watch the deployer wallet after entry
                </li>
                <li>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect
                      x="1.5"
                      y="1.5"
                      width="13"
                      height="13"
                      rx="3"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity=".6"
                    />
                    <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  If it sells over 5% of supply, sell half
                </li>
                <li>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect
                      x="1.5"
                      y="1.5"
                      width="13"
                      height="13"
                      rx="3"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity=".6"
                    />
                    <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  Trail the rest at 20% below the high
                </li>
              </ul>
              <p className="mk-mono mk-pane__foot">Promoted 30 Nov · 5 of 7 Cases won</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
