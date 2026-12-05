/* eslint-disable @next/next/no-img-element -- decorative blurred photo panel */
import type { ReactNode } from "react";
import { Mark } from "./mark";

/** Sign in and sign up share one photo panel on the left. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="au-root light-scope">
      <div className="au-auth">
        <aside className="au-photo">
          <img src="/img/hero-dash-bg.jpg" alt="" />
          <Mark />
          <p className="au-photo__line">Your agent remembers every trade, and knows when it learned it.</p>
        </aside>
        <main className="au-auth__side">{children}</main>
      </div>
    </div>
  );
}
