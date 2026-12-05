import { SETUP_PROMPT } from "@/lib/data/marketing";
import { CodeCopyButton, CopyPromptButton } from "./copy-buttons";

export function Builders() {
  return (
    <section className="mk-sec" id="builders">
      <div className="mk-wrap mk-dev">
        <div className="mk-head mk-reveal">
          <p className="mk-mono">For builders</p>
          <h2>Import it. Don&apos;t rebuild your agent.</h2>
          <p className="mk-lead">
            Use Prior as a library or an MCP server. Your agent calls decide, and Prior handles time, versions
            and the trace.
          </p>
        </div>
        <div className="mk-setup mk-reveal">
          <div className="mk-setup__top">
            <h3>Set up with your agent</h3>
            <CopyPromptButton label="Copy" />
          </div>
          <pre id="mk-setup-text" tabIndex={0}>
            {SETUP_PROMPT}
          </pre>
        </div>
        <div className="mk-codecard mk-reveal">
          <div className="mk-codebar">
            <span className="mk-mono">agent.py</span>
            <CodeCopyButton targetId="mk-code" />
          </div>
          <pre id="mk-code">
            <span className="k">{"from"}</span>
            {" prior "}
            <span className="k">{"import"}</span>
            {" Notebook\n\nnb = Notebook("}
            <span className="s">{'"./memory"'}</span>
            {")\nnb.note("}
            <span className="s">{'"$PEPE9 rugged 3h after launch"'}</span>
            {", seen_at="}
            <span className="s">{'"2026-11-18T09:02Z"'}</span>
            {")\n\ndecision = nb.decide(token, as_of="}
            <span className="s">{'"2026-12-02T12:40+01:00"'}</span>
            {")\ndecision.why        "}
            <span className="c">{'# "R-14 v3: top 10 wallets hold 71%"'}</span>
            {"\ndecision.check_back "}
            <span className="c">{"# 2026-12-09 13:00 WAT"}</span>
          </pre>
        </div>
      </div>
    </section>
  );
}
