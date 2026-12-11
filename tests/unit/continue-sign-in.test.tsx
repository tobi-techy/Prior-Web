/**
 * Opening the continue page must not spend the token. A mail preview that runs the page's script
 * mounts this component; only the person's click may follow the verify URL.
 */
// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContinueSignIn } from "@/components/auth/continue-sign-in";

const HASH = "#token=one-time&callbackURL=%2Fconsole%2Foverview";
const VERIFY = "/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview";

let root: Root;
let container: HTMLDivElement;
const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  assign.mockReset();
  vi.stubGlobal("location", { hash: HASH, assign });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("Continue sign-in", () => {
  it("does not navigate when the page opens, only when Continue is activated", async () => {
    await act(async () => {
      root.render(createElement(ContinueSignIn));
    });

    const link = container.querySelector("a");
    expect(link?.textContent).toBe("Continue");
    expect(link?.getAttribute("href")).toBe(VERIFY);
    expect(assign).not.toHaveBeenCalled();

    await act(async () => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(VERIFY);
  });

  it("offers no verify URL when the fragment was stripped", async () => {
    vi.stubGlobal("location", { hash: "", assign });
    await act(async () => {
      root.render(createElement(ContinueSignIn));
    });

    expect(container.textContent).toContain("incomplete");
    expect(container.querySelector(`a[href="${VERIFY}"]`)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
  });
});
