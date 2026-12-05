/* eslint-disable @next/next/no-img-element -- art-directed photos and logos, ported 1:1 from the static landing */
import { CopyPromptButton } from "./copy-buttons";

export function CtaBand() {
  return (
    <section className="mk-wrap mk-bandwrap" id="start">
      <div className="mk-band">
        <img src="/img/prior-band-art.jpg" alt="A stippled meadow at sunrise under a quiet sky" />
        <div className="mk-ctacard">
          <h2>Give your agent a trader&apos;s memory.</h2>
          <div className="mk-actions">
            <a className="mk-btn mk-btn--ink" href="/sign-up">
              Start building for free →
            </a>
            <CopyPromptButton label="Copy setup prompt" />
          </div>
        </div>
      </div>
    </section>
  );
}
