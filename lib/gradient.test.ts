import { describe, expect, it } from "vitest";
import { compile } from "tailwindcss";
import { defaultGradient, defaultGradientUse, GRADIENT_PRESETS, gradientCss, gradientDecls, gradientRule, gradientTailwind, stop, stopColor } from "./gradient";
import type { Gradient, GradientUse } from "./types";

const g = (patch: Partial<Gradient>): Gradient => ({ ...defaultGradient(), ...patch });

describe("gradientCss", () => {
  it("writes every kind, plain and repeating", () => {
    const stops = [stop("primary", 0), stop("surface", 100)];
    expect(gradientCss(g({ kind: "linear", angle: 90, stops }))).toBe("linear-gradient(90deg, var(--color-primary) 0%, var(--color-surface) 100%)");
    expect(gradientCss(g({ kind: "linear", repeating: true, angle: 45, stops }))).toMatch(/^repeating-linear-gradient\(45deg/);
    expect(gradientCss(g({ kind: "radial", shape: "circle", x: 20, y: 30, stops }))).toBe("radial-gradient(circle at 20% 30%, var(--color-primary) 0%, var(--color-surface) 100%)");
    expect(gradientCss(g({ kind: "radial", repeating: true, stops }))).toMatch(/^repeating-radial-gradient\(ellipse at 50% 50%/);
    expect(gradientCss(g({ kind: "conic", angle: 10, stops }))).toBe("conic-gradient(from 10deg at 50% 50%, var(--color-primary) 0%, var(--color-surface) 100%)");
    expect(gradientCss(g({ kind: "conic", repeating: true, stops }))).toMatch(/^repeating-conic-gradient\(/);
  });

  it("paints a mesh as radial layers over a flat base", () => {
    const mesh = GRADIENT_PRESETS.find((p) => p.name === "Mesh aurora")!.gradient;
    const css = gradientCss(mesh);
    expect(css.match(/radial-gradient\(at /g)).toHaveLength(3);
    expect(css.endsWith("linear-gradient(var(--color-surface), var(--color-surface))")).toBe(true);
  });

  it("sorts stops and applies opacity with color-mix", () => {
    expect(stopColor("#fff", 1)).toBe("#fff");
    expect(stopColor("var(--color-primary)", 0.25)).toBe("color-mix(in srgb, var(--color-primary) 25%, transparent)");
    expect(gradientCss(g({ stops: [stop("b", 80), stop("a", 10, 0.5)] }))).toBe(
      "linear-gradient(120deg, color-mix(in srgb, var(--color-a) 50%, transparent) 10%, var(--color-b) 80%)",
    );
  });

  it("builds presets from colour tokens only", () => {
    for (const p of GRADIENT_PRESETS) expect(gradientCss(p.gradient)).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });
});

describe("gradient uses", () => {
  it("text gradients clip to the text", () => {
    const d = gradientDecls({ ...defaultGradientUse(), target: "text" });
    expect(d).toContain("background-clip: text;");
    expect(d).toContain("-webkit-background-clip: text;");
    expect(d).toContain("-webkit-text-fill-color: transparent;");
  });
  it("border gradients use padding-box and border-box layers", () => {
    const d = gradientDecls({ ...defaultGradientUse(), target: "border", borderWidth: 3 });
    expect(d[0]).toBe("border: 3px solid transparent;");
    expect(d[1]).toMatch(/padding-box, linear-gradient\(.+\) border-box;$/);
  });
  it("animated gradients pan a double-size background and copy with their keyframes", () => {
    const u: GradientUse = { ...defaultGradientUse(), animated: true, duration: 5 };
    expect(gradientDecls(u)).toContain("background-size: 200% 200%;");
    expect(gradientRule(u)).toContain("@keyframes wb-gradient-pan");
    expect(gradientRule(u)).toContain("animation: wb-gradient-pan 5s");
  });
});

describe("gradientTailwind", () => {
  const cases: [string, GradientUse][] = [];
  for (const p of GRADIENT_PRESETS) for (const target of ["background", "text", "border"] as const) cases.push([`${p.name} ${target}`, { ...defaultGradientUse(), gradient: p.gradient, target, animated: target !== "border" }]);

  it.each(cases)("every class it writes is one Tailwind v4 generates (%s)", async (_name, u) => {
    const tw = await compile("@tailwind utilities;");
    for (const cls of gradientTailwind(u).split(" ")) {
      const out = tw.build([cls]);
      expect(out, cls).toMatch(/[{;]/);
      expect(out.length, cls).toBeGreaterThan(0);
    }
  });

  it("puts the gradient image into background-image", async () => {
    const tw = await compile("@tailwind utilities;");
    const u = defaultGradientUse();
    const css = tw.build(gradientTailwind(u).split(" "));
    expect(css).toContain("background-image: linear-gradient(120deg, var(--color-primary) 0%, var(--color-tertiary-container) 100%)");
  });
});
