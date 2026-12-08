import { DOCS_URL, GITHUB_URL } from "@/lib/data/marketing";
import { Logo } from "./logo";

export function Footer() {
  return (
    <footer className="mk-foot">
      <div className="mk-wrap">
        <div className="mk-foottop">
          <div>
            <Logo href="#top" />
            <p>Memory and tracing for trading agents.</p>
          </div>
          <div className="mk-footcols">
            <div>
              <p className="mk-mono">Product</p>
              <ul>
                <li>
                  <a href="#playbooks">Playbooks</a>
                </li>
                <li>
                  <a href="#how">How it works</a>
                </li>
                <li>
                  <a href={DOCS_URL} target="_blank" rel="noopener">
                    Docs ↗
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="mk-mono">Company</p>
              <ul>
                <li>
                  <a href="#top">About</a>
                </li>
                <li>
                  <a href="#top">Writing</a>
                </li>
                <li>
                  <a href={GITHUB_URL} target="_blank" rel="noopener">
                    GitHub ↗
                  </a>
                </li>
                <li>
                  <a href="https://x.com/Tobi_Builder" target="_blank" rel="noopener noreferrer">
                    X ↗
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <p className="mk-mono mk-footbottom">© 2026 prior · built in Lagos</p>
      </div>
    </footer>
  );
}
