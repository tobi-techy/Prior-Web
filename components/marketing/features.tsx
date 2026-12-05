/* eslint-disable @next/next/no-img-element -- art-directed photos and logos, ported 1:1 from the static landing */
export function Features() {
  return (
    <section className="mk-sec" id="features">
      <div className="mk-wrap">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">What Prior gives your agent</p>
          <h2>A trader&apos;s memory, built for agents.</h2>
        </div>
        <div className="mk-bento">
          <article className="mk-bcard mk-bcard--lg mk-reveal">
            <div className="mk-photo mk-photo--a">
              <img src="/img/bento-ocean.jpg" alt="" />
              <div
                className="mk-ui"
                aria-label="Rule R-14, version 3, with two older memories replaced or forgotten"
              >
                <div className="mk-mem-old">
                  <s>Liquidity under $10k is fine</s>
                  <span className="mk-badge">Replaced</span>
                </div>
                <div className="mk-mem-old">
                  <s>Skip tokens under 24h</s>
                  <span className="mk-badge">Forgotten</span>
                </div>
                <div className="mk-pane mk-mem-front">
                  <div className="mk-pane__top">
                    <code>R-14 · v3</code>
                    <span className="mk-badge mk-badge--ink">Current</span>
                  </div>
                  <h4>Skip when 10 wallets hold over 60%</h4>
                  <p className="mk-muted">Learned from 9 rugs between 14 and 28 Nov.</p>
                  <p className="mk-mono mk-pane__foot">v3 · valid from 29 Nov</p>
                </div>
              </div>
            </div>
            <h3>Memory that learns like a trader&apos;s journal</h3>
            <p>
              <span>Every trade becomes a note, and repeated lessons become versioned rules.</span>{" "}
              <span>
                Old rules are replaced, never deleted, so you can see how the agent&apos;s thinking changed.
              </span>
            </p>
          </article>

          <article className="mk-bcard mk-bcard--lg mk-reveal">
            <div className="mk-photo">
              <img src="/img/bento-dusk.jpg" alt="" />
              <div className="mk-ui mk-pane mk-pane--dark" aria-label="Trace of the $MOON2 decision">
                <p className="mk-mono">Trace · $MOON2 · 12:40</p>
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
                    Read 3 notes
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
                    Matched rule R-14 v3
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
                    71% of supply in 10 wallets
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
                    Skipped, no trade
                  </li>
                </ul>
                <p className="mk-mono mk-pane__foot">Why → R-14</p>
              </div>
            </div>
            <h3>Every decision leaves a trace</h3>
            <p>
              <span>See what the agent saw, which rule fired and why it acted.</span>{" "}
              <span>Nothing is a black box, and every call can be replayed.</span>
            </p>
          </article>

          <article className="mk-bcard mk-reveal">
            <div className="mk-photo">
              <img src="/img/bento-bloom.jpg" alt="" />
              <div className="mk-ui mk-pane" aria-label="Checking back on three trades">
                <h4 style={{ marginTop: "0" }}>Checking back</h4>
                <ul className="mk-rows">
                  <li>
                    <b>$KITE</b>
                    <span>
                      bought · +42% at <code>24h</code>
                    </span>
                  </li>
                  <li>
                    <b className="mk-dot">$MOON2</b>
                    <span>
                      skipped · rugged at <code>6h</code> · rule held
                    </span>
                  </li>
                  <li>
                    <b>$OWLY</b>
                    <span>skipped · up 3.1x · rule too strict</span>
                    <br />
                    <span className="mk-badge mk-badge--review">Needs review</span>
                  </li>
                </ul>
              </div>
            </div>
            <h3>It checks back on trades it skipped</h3>
            <p>
              <span>Real traders review the ones that got away.</span>{" "}
              <span>Prior revisits every skip and loosens a rule when it cost money.</span>
            </p>
          </article>

          <article className="mk-bcard mk-reveal">
            <div className="mk-photo">
              <img src="/img/bento-meadow.jpg" alt="" />
              <div className="mk-ui mk-codepane" aria-label="Reading the notebook as of a moment in time">
                <p>
                  notebook.as_of(<span className="s">&quot;2026-11-29T12:40Z&quot;</span>)
                </p>
                <p>→ 38 rules, 1,204 notes, nothing from after this moment</p>
              </div>
            </div>
            <h3>It only knows what it knew</h3>
            <p>
              <span>Every note is stamped with when it was seen and when it settled.</span>{" "}
              <span>Backtests can&apos;t peek at the future, so your results are real.</span>
            </p>
          </article>

          <article className="mk-bcard mk-reveal">
            <div className="mk-photo mk-photo--e">
              <img src="/img/bento-ocean.jpg" alt="" />
              <div className="mk-ui mk-pane" aria-label="Playbook P-04 promoted from version 1 to version 2">
                <div className="mk-pane__top">
                  <h4>
                    <code>P-04</code> Playbook
                  </h4>
                </div>
                <ul className="mk-diff">
                  <li>
                    <s>
                      <code>v1</code> sell at 2x
                    </s>
                  </li>
                  <li>
                    <span>
                      <code>v2</code> sell half on dev sell, trail the rest
                    </span>
                    <span className="mk-badge mk-badge--ink">Current</span>
                  </li>
                </ul>
                <p className="mk-mono mk-pane__foot">Promoted after 7 Cases</p>
              </div>
            </div>
            <h3>Wins become playbooks</h3>
            <p>
              <span>Prior learns how good trades are done, not just what to avoid.</span>{" "}
              <span>Playbooks improve as new Cases settle.</span>
            </p>
          </article>

          <article className="mk-bcard mk-bcard--full mk-reveal">
            <div className="mk-photo">
              <img src="/img/bento-dusk.jpg" alt="" />
              <div className="mk-ui mk-pane mk-tools" aria-label="Four Prior tools, all switched on">
                <div className="mk-tool">
                  <span className="mk-tool__ic">
                    <svg viewBox="0 0 8 8" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M1 0h6v1H1zM1 1h1v6H1zM6 1h1v6H6zM1 7h6v1H1zM3 2h3v1H3zM3 4h2v1H3z"
                      />
                    </svg>
                  </span>
                  <div>
                    <b>note</b>
                    <small>Write what it saw</small>
                  </div>
                  <span className="mk-toggle is-on" aria-hidden="true"></span>
                </div>
                <div className="mk-tool">
                  <span className="mk-tool__ic">
                    <svg viewBox="0 0 8 8" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M0 4h1v1H0zM1 5h1v1H1zM2 6h1v1H2zM3 5h1v1H3zM4 4h1v1H4zM5 3h1v1H5zM6 2h1v1H6zM7 1h1v1H7z"
                      />
                    </svg>
                  </span>
                  <div>
                    <b>decide</b>
                    <small>Act with its rules</small>
                  </div>
                  <span className="mk-toggle is-on" aria-hidden="true"></span>
                </div>
                <div className="mk-tool">
                  <span className="mk-tool__ic">
                    <svg viewBox="0 0 8 8" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M2 0h4v1H2zM1 1h1v1H1zM6 1h1v2H6zM4 3h2v1H4zM3 4h1v2H3zM3 7h1v1H3z"
                      />
                    </svg>
                  </span>
                  <div>
                    <b>why</b>
                    <small>Explain any call</small>
                  </div>
                  <span className="mk-toggle is-on" aria-hidden="true"></span>
                </div>
                <div className="mk-tool">
                  <span className="mk-tool__ic">
                    <svg viewBox="0 0 8 8" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M2 0h4v1H2zM1 1h1v1H1zM6 1h1v1H6zM0 2h1v4H0zM7 2h1v4H7zM1 6h1v1H1zM6 6h1v1H6zM2 7h4v1H2zM3 2h1v3H3zM4 4h2v1H4z"
                      />
                    </svg>
                  </span>
                  <div>
                    <b>check_back</b>
                    <small>Revisit skipped trades</small>
                  </div>
                  <span className="mk-toggle is-on" aria-hidden="true"></span>
                </div>
                <p className="mk-mono mk-pane__foot mk-pf-logos">
                  MCP ·{" "}
                  <svg className="mk-lg mk-lg--py" aria-hidden="true">
                    <use href="#lg-python" />
                  </svg>
                  Python ·{" "}
                  <svg className="mk-lg mk-lg--ts" aria-hidden="true">
                    <use href="#lg-ts" />
                  </svg>
                  TypeScript
                </p>
              </div>
            </div>
            <h3>Plugs into the agent you already run</h3>
            <p>
              <span>Prior works as a library or an MCP server for any trading agent.</span>{" "}
              <span>Your strategy stays yours, and Prior adds the memory and the trace.</span>
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
