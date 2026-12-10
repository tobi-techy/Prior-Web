import { describe, expect, it } from "vitest";
import { goTarget, GO_TARGETS, isEditableTarget } from "@/lib/shortcuts";

describe("goTarget", () => {
  it("maps every advertised hint to a console screen", () => {
    expect(goTarget("o")).toBe("/console/overview");
    expect(goTarget("c")).toBe("/console/cases");
    expect(goTarget("m")).toBe("/console/memory");
    expect(goTarget("h")).toBe("/console/setup");
  });

  it("is case-insensitive and ignores unmapped keys", () => {
    expect(goTarget("O")).toBe("/console/overview");
    expect(goTarget("z")).toBeNull();
    expect(goTarget("")).toBeNull();
  });

  it("only points inside the console", () => {
    for (const href of Object.values(GO_TARGETS)) expect(href.startsWith("/console/")).toBe(true);
  });
});

describe("isEditableTarget", () => {
  it("treats text fields and contenteditable as typing, not shortcuts", () => {
    for (const tagName of ["INPUT", "textarea", "SELECT"]) expect(isEditableTarget({ tagName })).toBe(true);
    expect(isEditableTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: "DIV", getAttribute: (n) => (n === "role" ? "textbox" : null) })).toBe(true);
  });

  it("lets a shortcut fire on ordinary elements", () => {
    expect(isEditableTarget({ tagName: "BODY" })).toBe(false);
    expect(isEditableTarget({ tagName: "BUTTON", getAttribute: () => null })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});
