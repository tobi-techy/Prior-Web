import type { ReactNode } from "react";
import { Mark } from "./mark";

/**
 * Sign in and sign up share one calm shell: what Prior is on one side, the form on the other. Below
 * 900px the statement sits above the form.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="au-root">
      <div className="au-auth">
        <aside className="au-pitch">
          <Mark />
          <div className="au-pitch__body">
            <p className="au-pitch__line">Memory and a paper trail for trading agents.</p>
            <ul className="au-pitch__list">
              <li>Recall what worked before each trade.</li>
              <li>Record every decision, skips included.</li>
              <li>See what your agent knew, and when it knew it.</li>
            </ul>
          </div>
        </aside>
        <main className="au-auth__main">{children}</main>
      </div>
    </div>
  );
}
