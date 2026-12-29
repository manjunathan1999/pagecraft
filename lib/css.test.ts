import { describe, expect, it } from "vitest";
import { animationValue, effectiveHidden, effectiveStyle, LAYER_ORDER, pageCss, scopeCustomCss } from "./css";
import { defaultGradientUse } from "./gradient";
import { makePage, newProject } from "./templates";
import { makeNode } from "./tree";
import type { WNode } from "./types";

const setup = (n: WNode) => {
  const page = makePage("Home", [n]);
  return { project: newProject("T", [page]), page };
};

describe("pageCss", () => {
  it("declares the cascade layers first and keeps user CSS above the builder's", () => {
    const n = makeNode("text", "T", { text: "x" });
    const { project, page } = setup(n);
    project.globalCss = ".x { color: red; }";
    const css = pageCss(project, page);
    expect(css.startsWith(LAYER_ORDER)).toBe(true);
    expect(LAYER_ORDER).toBe("@layer reset, tokens, base, components, user;");
    expect(css.indexOf("@layer user")).toBeGreaterThan(css.indexOf("@layer components"));
    expect(css).toContain(".x { color: red; }");
  });

  it("writes mobile-first breakpoints as min-width media queries", () => {
    const n = makeNode("text", "T", {}, [], { padding: "var(--space-4)" });
    n.styles.md = { padding: "var(--space-8)" };
    n.styles.lg = { padding: "var(--space-12)" };
    const { project, page } = setup(n);
    const css = pageCss(project, page);
    const base = css.indexOf(`.n-${n.id} {\n    padding: var(--space-4);`);
    const md = css.indexOf("@media (min-width: 768px)");
    const lg = css.indexOf("@media (min-width: 1280px)");
    expect(base).toBeGreaterThan(-1);
    expect(md).toBeGreaterThan(base);
    expect(lg).toBeGreaterThan(md);
  });

  it("hides and re-shows per breakpoint", () => {
    const n = makeNode("container", "C", {}, [], { display: "flex" });
    n.hidden = { base: true, lg: false };
    expect(effectiveHidden(n, "base")).toBe(true);
    expect(effectiveHidden(n, "md")).toBe(true);
    expect(effectiveHidden(n, "lg")).toBe(false);
    const { project, page } = setup(n);
    const css = pageCss(project, page);
    expect(css).toMatch(new RegExp(`\\.n-${n.id} \\{\\n\\s+display: flex;\\n\\s+display: none;`));
    expect(css).toMatch(/@media \(min-width: 1280px\) \{\n\s+\.n-\w+ \{\n\s+display: flex;/);
  });

  it("cascades styles through breakpoints", () => {
    const n = makeNode("text", "T", {}, [], { color: "red", padding: "1px" });
    n.styles.md = { color: "blue" };
    expect(effectiveStyle(n, "lg")).toEqual({ color: "blue", padding: "1px" });
    expect(effectiveStyle(n, "base")).toEqual({ color: "red", padding: "1px" });
  });

  it("ships reduced-motion and keyframes outside layers, and editor rules only in the editor", () => {
    const n = makeNode("text", "T");
    const { project, page } = setup(n);
    const css = pageCss(project, page);
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@keyframes wb-gradient-pan");
    expect(css).not.toContain("data-wb-empty");
    expect(pageCss(project, page, { editor: true })).toContain("[data-wb-empty]");
  });

  it("emits tokens for light, dark and system modes", () => {
    const { project, page } = setup(makeNode("text", "T"));
    project.themeMode = "system";
    const sys = pageCss(project, page);
    expect(sys).toContain("@media (prefers-color-scheme: dark)");
    expect(sys).toContain(':root[data-theme="dark"]');
    project.themeMode = "light";
    expect(pageCss(project, page)).not.toContain("prefers-color-scheme: dark");
  });

  it("combines an animated gradient with entrance and loop animations in one declaration", () => {
    const n = makeNode("heading", "H", { text: "x", level: 1 });
    n.gradient = { ...defaultGradientUse(), target: "text", animated: true, duration: 6 };
    n.anim = { hover: "lift", entrance: "fade-up", entranceMs: 500, entranceDelay: 100, scroll: "none", loop: "none", loopMs: 1000 };
    const { project, page } = setup(n);
    const css = pageCss(project, page);
    const own = css.slice(css.indexOf("@layer components"));
    const anims = own.match(/animation: [^;]+;/g)!.filter((a) => a.includes("wb-gradient-pan") || a.includes("wb-fade-up"));
    expect(anims).toHaveLength(1);
    expect(anims[0]).toContain("wb-gradient-pan 6s");
    expect(anims[0]).toContain("wb-fade-up 500ms var(--ease-standard) 100ms both");
    expect(css).toContain("@media (hover: hover)");
    expect(css).toContain(`.n-${n.id}:focus-visible`);
  });

  it("delays a loop until the entrance has finished", () => {
    expect(animationValue({ hover: "none", entrance: "fade", entranceMs: 400, entranceDelay: 100, scroll: "none", loop: "float", loopMs: 3000 })).toBe(
      "wb-fade 400ms var(--ease-standard) 100ms both, wb-float 3000ms ease-in-out 500ms infinite",
    );
  });

  it("drops user keyframes with invalid names", () => {
    const { project, page } = setup(makeNode("text", "T"));
    project.keyframes = [{ name: "ok-1", css: "to { opacity: 0; }" }, { name: "}evil", css: "to {}" }];
    const css = pageCss(project, page);
    expect(css).toContain("@keyframes ok-1");
    expect(css).not.toContain("evil");
  });
});

describe("scopeCustomCss", () => {
  it("wraps plain declarations and replaces &", () => {
    expect(scopeCustomCss("color: red;\nmargin: 0;", ".n-a")).toBe(".n-a {\n  color: red;\n  margin: 0;\n}");
    expect(scopeCustomCss("&:hover { color: red; }", ".n-a")).toBe(".n-a:hover { color: red; }");
    expect(scopeCustomCss("@container (min-width: 400px) { & { gap: 0; } }", ".n-a")).toBe("@container (min-width: 400px) { .n-a { gap: 0; } }");
    expect(scopeCustomCss("  ", ".n-a")).toBe("");
  });
  it("mixes plain declarations with rules, and tolerates a missing last semicolon", () => {
    expect(scopeCustomCss("letter-spacing: 4px;\n&:hover { opacity: 0.9; }\ncolor: red", ".n-a")).toBe(".n-a {\n  letter-spacing: 4px;\n  color: red;\n}\n.n-a:hover { opacity: 0.9; }");
    expect(scopeCustomCss("/* a; b */ gap: 0;", ".n-a")).toBe(".n-a {\n  gap: 0;\n}");
  });
});
