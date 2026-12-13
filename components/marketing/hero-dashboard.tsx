"use client";

/* eslint-disable @next/next/no-img-element -- art-directed photos and logos, ported 1:1 from the static landing */
import { useState } from "react";
import { Logo } from "./logo";

/** The hero product shot, switchable between Cases and API keys like the source. */
export function HeroDashboard() {
  const [view, setView] = useState<"cases" | "keys">("cases");
  return (
    <section className="mk-dash" aria-label="Example Prior dashboard">
      <img src="/img/hero-dash-bg.jpg" alt="" />
      <div className="mk-viewseg" role="tablist" aria-label="Dashboard view">
        <button
          type="button"
          role="tab"
          aria-selected={view === "cases"}
          aria-controls="mk-app"
          onClick={() => setView("cases")}
        >
          Cases
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "keys"}
          aria-controls="mk-app"
          onClick={() => setView("keys")}
        >
          API keys
        </button>
      </div>
      <div className="mk-app" id="mk-app" data-view={view}>
        <aside className="mk-dside">
          <Logo />
          <div className="mk-dws">
            <i className="mk-dws__lg">
              <img src="/logos/jupiter.svg" alt="" />
            </i>
            Launch scout<span>▾</span>
          </div>
          <div className="mk-dmenu mk-v-keys" aria-label="Switch agent">
            <p className="mk-dgroup">Agents</p>
            <div className="mk-dagent is-on">
              <img src="/logos/jupiter.svg" alt="" />
              <div>
                <b>Launch scout</b>
                <small>Jupiter</small>
              </div>
              <span className="mk-badge mk-badge--live">Live</span>
              <svg className="mk-dagent__check" viewBox="0 0 16 16" aria-label="Selected">
                <path d="M3 8.3l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </div>
            <div className="mk-dagent">
              <img src="/logos/jupiter.svg" alt="" />
              <div>
                <b>Market caller</b>
                <small>Jupiter Predict</small>
              </div>
              <span className="mk-badge mk-badge--live">Live</span>
              <span className="mk-dagent__sp"></span>
            </div>
            <div className="mk-dagent">
              <img src="/logos/phoenix.png" alt="" />
              <div>
                <b>Perp desk</b>
                <small>Phoenix</small>
              </div>
              <span className="mk-badge">Test</span>
              <span className="mk-dagent__sp"></span>
            </div>
            <hr />
            <div className="mk-dnew">+ New agent</div>
          </div>
          <p className="mk-dgroup">Agent</p>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <rect
                x="2.5"
                y="2.5"
                width="4.5"
                height="4.5"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="9"
                y="2.5"
                width="4.5"
                height="4.5"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="2.5"
                y="9"
                width="4.5"
                height="4.5"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="9"
                y="9"
                width="4.5"
                height="4.5"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
            Overview
          </div>
          <div className="mk-ditem mk-di-cases">
            <svg viewBox="0 0 16 16">
              <path
                d="M2.5 4h11M2.5 8h11M2.5 12h7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            Cases<span>2,141</span>
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <path
                d="M3.5 2.5h7l2 2v9h-9z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path d="M6 7.5l1.5 1.5 2.5-3" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            Playbooks<span>4</span>
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <path
                d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
            Rules<span>14</span>
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <path
                d="M1.5 8h3l2-4.5 3 9 2-4.5h3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
            Traces
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            Check backs<span className="mk-sdot"></span>
          </div>
          <p className="mk-dgroup">Connect</p>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <rect
                x="2.5"
                y="3"
                width="11"
                height="4"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="2.5"
                y="9"
                width="11"
                height="4"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path d="M5 5h.01M5 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            MCP server<span className="mk-sdot mk-sdot--g"></span>
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <path
                d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Python SDK
          </div>
          <div className="mk-ditem">
            <svg viewBox="0 0 16 16">
              <circle cx="5" cy="11" r="2" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="11" cy="11" r="2" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <circle cx="8" cy="4.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <path
                d="M7 6.3L5.6 9M9 6.3l1.4 2.7M7 11h2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
            Webhooks
          </div>
          <div className="mk-ditem mk-di-keys">
            <svg viewBox="0 0 16 16">
              <circle cx="5.5" cy="10.5" r="3" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <path
                d="M7.6 8.4L13 3M11 5l1.8 1.8M9.6 6.4l1.4 1.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            API keys<span>3</span>
          </div>
        </aside>

        <div className="mk-dmain mk-v-cases">
          <div className="mk-dbar">
            <span className="mk-dcrumb">
              Launch scout / <b>Cases</b>
            </span>
            <span className="mk-dseg">
              <span>24h</span>
              <span className="is-on">7d</span>
              <span>30d</span>
            </span>
            <span className="mk-dexport">
              <svg viewBox="0 0 16 16">
                <path
                  d="M8 2.5v7M5 6.5l3 3 3-3M3 12.5h10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
              Export
            </span>
          </div>
          <p className="mk-dhead">Prior skipped 38 launches today. 31 have settled: 27 were rugs, 4 ran.</p>
          <div className="mk-dstack">
            <span className="mk-c-rug" style={{ width: "71.1%" }}></span>
            <span className="mk-c-loss" style={{ width: "7.9%" }}></span>
            <span className="mk-c-surv" style={{ width: "10.5%" }}></span>
            <span className="mk-c-run" style={{ width: "10.5%" }}></span>
          </div>
          <ul className="mk-dlegend">
            <li>
              <i className="mk-c-rug"></i>
              <b>Rug</b>
              <span>27</span>
              <small>71.1%</small>
            </li>
            <li>
              <i className="mk-c-loss"></i>
              <b>Loss</b>
              <span>3</span>
              <small>7.9%</small>
            </li>
            <li>
              <i className="mk-c-surv"></i>
              <b>Survivor</b>
              <span>4</span>
              <small>10.5%</small>
            </li>
            <li>
              <i className="mk-c-run"></i>
              <b>Runner</b>
              <span>4</span>
              <small>10.5%</small>
            </li>
          </ul>
          <table className="mk-dtable">
            <thead>
              <tr>
                <th>Token</th>
                <th>Action</th>
                <th>Rule / Playbook</th>
                <th>Outcome</th>
                <th>Seen at</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>$MOON2</td>
                <td>Skipped</td>
                <td className="m">R-14</td>
                <td>
                  <span className="mk-dot">Checking back</span>
                </td>
                <td className="m">12:40</td>
              </tr>
              <tr>
                <td>$FROGX</td>
                <td>Bought</td>
                <td className="m">P-04</td>
                <td>
                  Runner <span className="m mk-up">+212%</span>
                </td>
                <td className="m">12:22</td>
              </tr>
              <tr>
                <td>$DUSTY</td>
                <td>Skipped</td>
                <td className="m">R-09</td>
                <td>Rug</td>
                <td className="m">11:58</td>
              </tr>
              <tr>
                <td>$KOI</td>
                <td>Bought</td>
                <td className="m">P-02</td>
                <td>
                  Loss <span className="m mk-down">−18%</span>
                  <span className="mk-badge mk-badge--review">Needs review</span>
                </td>
                <td className="m">11:31</td>
              </tr>
              <tr>
                <td>$LUMEN</td>
                <td>Skipped</td>
                <td className="m">R-14</td>
                <td>Survivor</td>
                <td className="m">11:05</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mk-dmain mk-v-keys">
          <div className="mk-dbar">
            <span className="mk-dcrumb">
              Launch scout / <b>API keys</b>
            </span>
            <span className="mk-dexport" style={{ marginLeft: "auto" }}>
              + Create key
            </span>
          </div>
          <p className="mk-dhead">3 active keys for Launch scout. Test keys write to a sandbox memory.</p>
          <div className="mk-dkeys">
            <table className="mk-dtable">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  <th>Scopes</th>
                  <th>Created</th>
                  <th>Last used</th>
                  <th aria-label="Action"></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <b>Production bot</b>
                    <span className="mk-badge mk-badge--live">Live</span>
                  </td>
                  <td className="m">pr_live_8f3a…c21d</td>
                  <td>
                    <span className="mk-dscope">
                      <span>record</span>
                      <span>recall</span>
                    </span>
                  </td>
                  <td className="m">18 Nov</td>
                  <td className="m">2 min ago</td>
                  <td>
                    <span className="mk-drevoke">Revoke</span>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>Backtest runner</b>
                    <span className="mk-badge">Test</span>
                  </td>
                  <td className="m">pr_test_41b0…9e07</td>
                  <td>
                    <span className="mk-dscope">
                      <span>record</span>
                      <span>recall</span>
                      <span>read</span>
                    </span>
                  </td>
                  <td className="m">24 Nov</td>
                  <td className="m">3 h ago</td>
                  <td>
                    <span className="mk-drevoke">Revoke</span>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>Dashboard (read only)</b>
                    <span className="mk-badge mk-badge--live">Live</span>
                  </td>
                  <td className="m">pr_live_d27c…5a10</td>
                  <td>
                    <span className="mk-dscope">
                      <span>read</span>
                    </span>
                  </td>
                  <td className="m">29 Nov</td>
                  <td className="m">yesterday</td>
                  <td>
                    <span className="mk-drevoke">Revoke</span>
                  </td>
                </tr>
                <tr className="is-revoked">
                  <td>
                    <b>Old VPS bot</b>
                    <span className="mk-badge">Live</span>
                  </td>
                  <td className="m">pr_live_77ae…0b3f</td>
                  <td>
                    <span className="mk-dscope">
                      <span>record</span>
                    </span>
                  </td>
                  <td className="m">12 Nov</td>
                  <td className="m">Revoked 30 Nov</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <aside className="mk-dask mk-dkey mk-v-keys">
          <div className="mk-dask__top">
            <span>Key created</span>
            <span>×</span>
          </div>
          <p className="mk-dkey__lead">Copy it now. You won&apos;t see it again.</p>
          <div className="mk-dkey__field">
            <code>pr_live_8f3a2c9e…c21d</code>
            <span className="mk-dsave">Copy</span>
          </div>
          <div className="mk-dkey__scopes">
            <span>record</span>
            <span>recall</span>
          </div>
          <div className="mk-dkey__env">PRIOR_API_KEY=pr_live_8f3a…</div>
          <p className="mk-dsub">Paste into your agent</p>
          <div className="mk-dkey__paste">
            <span>
              <svg className="mk-lg mk-lg--claude" aria-hidden="true">
                <use href="#lg-claude" />
              </svg>
              Claude Code
            </span>
            <span>
              <svg className="mk-lg mk-lg--ink" aria-hidden="true">
                <use href="#lg-cursor" />
              </svg>
              Cursor
            </span>
            <span>
              <svg className="mk-lg mk-lg--ink" aria-hidden="true">
                <use href="#lg-openai" />
              </svg>
              Codex
            </span>
          </div>
        </aside>

        <aside className="mk-dask mk-v-cases">
          <div className="mk-dask__top">
            <span>✳ Ask Prior</span>
            <span>×</span>
          </div>
          <p className="mk-dbubble">Why did we skip $MOON2?</p>
          <details className="mk-dthought" open>
            <summary>Thought 4s</summary>
            <ul>
              <li>
                <svg viewBox="0 0 16 16">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="13"
                    height="13"
                    rx="3"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity=".4"
                  />
                  <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Read 3 notes on this deployer, seen before 12:40
              </li>
              <li>
                <svg viewBox="0 0 16 16">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="13"
                    height="13"
                    rx="3"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity=".4"
                  />
                  <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Matched rule R-14 v3
              </li>
              <li>
                <svg viewBox="0 0 16 16">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="13"
                    height="13"
                    rx="3"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity=".4"
                  />
                  <path d="M5 8.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Checked Playbook P-04, no match
              </li>
            </ul>
          </details>
          <p className="mk-danswer">
            71% of supply sits in 10 wallets. R-14 skips anything over 60%. It learned that from 9 rugs.
          </p>
          <div className="mk-dcard">
            <span className="mk-dot">Check back · settles Wed 9 Dec, 13:00 WAT</span>
            <div className="mk-dcard__foot">
              <span>Save to traces</span>
              <span className="mk-dsave">+ Save</span>
            </div>
          </div>
        </aside>
      </div>
      <a className="mk-cg" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
        <img src="/logos/coingecko.svg" alt="Coingecko" width={14} height={14} />
        Data by Coingecko API
      </a>
    </section>
  );
}
