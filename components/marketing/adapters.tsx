/* eslint-disable @next/next/no-img-element -- art-directed photos and logos, ported 1:1 from the static landing */
export function Adapters() {
  return (
    <section className="mk-sec" id="adapters">
      <div className="mk-wrap mk-adapters">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">Adapters</p>
          <h2>Keep your execution. Prior keeps the record.</h2>
          <p className="mk-lead">
            Prior never holds keys or routes orders. Wrap the swap call you already make, and every fill,
            slippage and fee lands in the Case automatically.
          </p>
        </div>
        <div className="mk-codecard mk-reveal">
          <div className="mk-codebar">
            <span className="mk-mono">swap.py</span>
          </div>
          <pre>
            <span className="k">{"from"}</span>
            {" prior.adapters "}
            <span className="k">{"import"}</span>
            {" jupiter\nswap = jupiter.wrap(my_jupiter_swap)   "}
            <span className="c">{"# your keys, your route"}</span>
            {"\ntx = swap(quote, wallet)                "}
            <span className="c">{"# Prior logs quote, fill, slippage, fees"}</span>
          </pre>
        </div>
        <ul className="mk-adrow mk-reveal" aria-label="Execution adapters">
          <li>
            <span className="mk-badge mk-badge--ink mk-has-lg">
              <span className="mk-lg-chip">
                <img className="mk-lg" src="/logos/jupiter.svg" alt="" />
              </span>
              <b>Jupiter</b> · Live first
            </span>
          </li>
          <li>
            <span className="mk-badge mk-has-lg">
              <span className="mk-lg-chip">
                <img className="mk-lg" src="/logos/jupiter.svg" alt="" />
              </span>
              <b>Jupiter Predict</b> · Next
            </span>
          </li>
          <li>
            <span className="mk-badge mk-has-lg">
              <span className="mk-lg-chip">
                <img className="mk-lg" src="/logos/phoenix.png" alt="" />
              </span>
              <b>Phoenix Perps</b> · Next
            </span>
          </li>
          <li>
            <span className="mk-badge mk-has-lg">
              <span className="mk-lg-chip">
                <svg className="mk-lg" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <b>Any API</b> · Custom wrapper
            </span>
          </li>
        </ul>
        <p className="mk-adnote mk-reveal">
          <svg className="mk-lg mk-lg--ink" aria-hidden="true">
            <use href="#lg-solana" />
          </svg>
          Built for Solana venues. Non-custodial. No order routing. Execution quality becomes something your
          agent learns from.
        </p>
      </div>
    </section>
  );
}
