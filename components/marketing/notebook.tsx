import { Logo } from "./logo";

export function Notebook() {
  return (
    <section className="mk-sec" id="notebook">
      <div className="mk-wrap">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">The notebook</p>
          <h2>Your agent&apos;s trading journal</h2>
          <p className="mk-lead">Every decision, the rule behind it, and what happened after.</p>
        </div>
        <div className="mk-frame mk-reveal" tabIndex={0} aria-label="The prior notebook, decisions view">
          <div className="mk-window">
            <aside className="mk-side">
              <Logo />
              <div className="mk-item is-active">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2.5 4h11M2.5 8h11M2.5 12h7" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Decisions <span>214</span>
              </div>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Checking back <span>12</span>
              </div>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 8.3l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Settled <span>199</span>
              </div>
              <p className="mk-mono">Agents</p>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect
                    x="3"
                    y="3"
                    width="10"
                    height="10"
                    rx="2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                Launch scout <span>128</span>
              </div>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect
                    x="3"
                    y="3"
                    width="10"
                    height="10"
                    rx="2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                Holder check <span>61</span>
              </div>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect
                    x="3"
                    y="3"
                    width="10"
                    height="10"
                    rx="2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                Exit watcher <span>25</span>
              </div>
              <p className="mk-mono">Memory</p>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M3 2.5h10v11H3zM5.5 6h5M5.5 9h3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                Rules <span>38</span>
              </div>
              <div className="mk-item">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                Notes <span>1,204</span>
              </div>
            </aside>
            <div className="mk-mainpane">
              <div className="mk-panehead">
                <div>
                  <h3>Decisions</h3>
                  <p>Every trade the agents made or skipped, with what they knew at the time.</p>
                </div>
                <div className="mk-btns">
                  <span className="mk-btn mk-btn--sm">Export</span>
                </div>
              </div>
              <div className="mk-tabs" role="tablist">
                <span className="mk-tab" role="tab" aria-selected="false">
                  Needs review <span>3</span>
                </span>
                <span className="mk-tab is-active" role="tab" aria-selected="true">
                  All <span>214</span>
                </span>
                <span className="mk-tab" role="tab" aria-selected="false">
                  Bought <span>41</span>
                </span>
                <span className="mk-tab" role="tab" aria-selected="false">
                  Skipped <span>173</span>
                </span>
              </div>
              <table className="mk-table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Decision</th>
                    <th>Why</th>
                    <th>Rule</th>
                    <th>Checks back</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <div className="mk-tok">
                        <span className="mk-av" style={{ background: "#E3E9F7", color: "#2F4F9A" }}>
                          M
                        </span>
                        <div>
                          <b>$MOON2</b>
                          <small>Launch scout</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mk-badge mk-badge--review">Skipped</span>
                    </td>
                    <td>Top 10 wallets hold 71% of supply</td>
                    <td className="mk-code">R-14</td>
                    <td>
                      <span className="mk-dot">Wed 9 Dec</span>
                    </td>
                    <td className="mk-code">12:40</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="mk-tok">
                        <span className="mk-av" style={{ background: "#F4EBDD", color: "#8A6326" }}>
                          K
                        </span>
                        <div>
                          <b>$KITE</b>
                          <small>Launch scout</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mk-badge">Bought</span>
                    </td>
                    <td>Dev wallet sold nothing in 6 hours</td>
                    <td className="mk-code">R-03</td>
                    <td>
                      <span className="mk-dot">Thu 3 Dec</span>
                    </td>
                    <td className="mk-code">12:12</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="mk-tok">
                        <span className="mk-av" style={{ background: "#E5EFE3", color: "#3F6B3A" }}>
                          O
                        </span>
                        <div>
                          <b>$OWLY</b>
                          <small>Holder check</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mk-badge mk-badge--review">Skipped</span>
                    </td>
                    <td>Liquidity unlocked, no rule covers it</td>
                    <td className="mk-muted">None</td>
                    <td>
                      <span className="mk-dot">Fri 4 Dec</span>
                    </td>
                    <td className="mk-code">11:58</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="mk-tok">
                        <span className="mk-av" style={{ background: "#F7EEE4", color: "#94572B" }}>
                          G
                        </span>
                        <div>
                          <b>$GLOW</b>
                          <small>Exit watcher</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mk-badge">Sold 3.1x</span>
                    </td>
                    <td>Hit the 4 hour exit in rule R-09</td>
                    <td className="mk-code">R-09</td>
                    <td className="mk-muted">Settled</td>
                    <td className="mk-code">09:20</td>
                  </tr>
                  <tr>
                    <td>
                      <div className="mk-tok">
                        <span className="mk-av" style={{ background: "#ECECF2", color: "#4A4A5E" }}>
                          P
                        </span>
                        <div>
                          <b>$PEPE9</b>
                          <small>Launch scout</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="mk-badge">Skipped</span>
                    </td>
                    <td>Rugged 3 hours after launch</td>
                    <td className="mk-code">R-14</td>
                    <td className="mk-muted">Settled</td>
                    <td className="mk-code">Tue</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
