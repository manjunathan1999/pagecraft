import { describe, expect, it } from "vitest";
import { auditPage, contrastRatio, evalLength, removesOutline, resolveColor } from "./a11y";
import { DEFAULT_TOKENS } from "./tokens";
import { makePage, newProject, TEMPLATES } from "./templates";
import { makeNode } from "./tree";
import type { WNode } from "./types";

const audit = (children: WNode[], mode: "system" | "light" | "dark" = "system") => {
  const page = makePage("Home", children);
  const p = newProject("T", [page]);
  p.themeMode = mode;
  return auditPage(p, page);
};

describe("colour resolution", () => {
  it("follows tokens in both schemes and applies color-mix opacity", () => {
    expect(resolveColor("var(--color-primary)", DEFAULT_TOKENS, "light")).toMatchObject({ r: 103, g: 80, b: 164, a: 1 });
    expect(resolveColor("var(--color-primary)", DEFAULT_TOKENS, "dark")).toMatchObject({ r: 208, g: 188, b: 255 });
    expect(resolveColor("color-mix(in srgb, var(--color-shade) 40%, transparent)", DEFAULT_TOKENS, "light")!.a).toBeCloseTo(0.4);
    expect(resolveColor("var(--color-nope)", DEFAULT_TOKENS, "light")).toBeNull();
  });
  it("computes WCAG ratios", () => {
    expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 })).toBe(21);
  });
  it("evaluates clamp() at a viewport width", () => {
    expect(evalLength("clamp(2.5rem, 4vw + 1rem, 4.5rem)", 375)).toBe(40);
    expect(evalLength("clamp(2.5rem, 4vw + 1rem, 4.5rem)", 1440)).toBe(72);
    expect(evalLength("18px", 375)).toBe(18);
    expect(evalLength("var(--x)", 375)).toBeNull();
  });
});

describe("auditPage", () => {
  it("passes the default templates on contrast", () => {
    for (const t of TEMPLATES) {
      const p = t.make();
      for (const page of p.pages) {
        const errs = auditPage(p, page).filter((i) => i.rule === "contrast" && i.severity === "error");
        expect(errs, `${t.key}/${page.name}: ${errs.map((e) => e.message).join("; ")}`).toEqual([]);
      }
    }
  });

  it("flags low contrast in the scheme where it fails", () => {
    const t = makeNode("text", "Faint", { text: "x" }, [], { color: "var(--color-surface-container-high)" });
    const issues = audit([t]);
    expect(issues.some((i) => i.rule === "contrast" && i.severity === "error" && i.message.includes("light"))).toBe(true);
  });

  it("uses the large-text threshold for big headings", () => {
    const h = makeNode("heading", "H", { text: "Big", level: 1 }, [], { color: "var(--color-outline)" });
    expect(audit([h], "light").filter((i) => i.rule === "contrast" && i.severity === "error")).toEqual([]);
    const p = makeNode("text", "P", { text: "Small" }, [], { color: "var(--color-outline)", "font-size": "12px" });
    expect(audit([p], "light").some((i) => i.rule === "contrast" && i.severity === "error")).toBe(true);
  });

  it("finds missing alt text, skipped headings, missing labels and removed outlines", () => {
    const issues = audit([
      makeNode("heading", "H1", { text: "a", level: 1 }),
      makeNode("heading", "H3", { text: "b", level: 3 }),
      makeNode("image", "Pic", { src: "x.png" }),
      makeNode("input", "Field", {}),
      makeNode("button", "Empty", {}),
      makeNode("button", "Flat", { text: "ok" }, [], { outline: "none" }),
    ]);
    const rules = issues.filter((i) => i.severity === "error").map((i) => i.rule);
    expect(rules).toEqual(expect.arrayContaining(["heading-order", "alt", "label", "keyboard", "focus"]));
  });

  it("accepts outline removal that comes with a :focus-visible style", () => {
    expect(removesOutline("a { outline: none; }")).toBe(true);
    expect(removesOutline("a { outline: none; } a:focus-visible { outline: 2px solid; }")).toBe(false);
  });
});
