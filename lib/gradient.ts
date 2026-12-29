import type { Gradient, GradientStop, GradientUse, MeshPoint } from "./types";
import { colorVar } from "./tokens";

const pct = (n: number) => `${Math.round(n * 100) / 100}%`;

/** a stop's colour with its opacity applied; works for hex, named colours and var() alike */
export function stopColor(color: string, opacity: number): string {
  if (opacity >= 1) return color;
  return `color-mix(in srgb, ${color} ${pct(Math.max(0, opacity) * 100)}, transparent)`;
}

const stopList = (stops: GradientStop[]) =>
  [...stops].sort((a, b) => a.pos - b.pos).map((s) => `${stopColor(s.color, s.opacity)} ${pct(s.pos)}`).join(", ");

const meshLayer = (m: MeshPoint) => `radial-gradient(at ${pct(m.x)} ${pct(m.y)}, ${stopColor(m.color, m.opacity)} 0px, transparent ${pct(m.size)})`;

/** the CSS <image> value of a gradient; a mesh is its radial layers over a flat base */
export function gradientCss(g: Gradient): string {
  const rep = g.repeating ? "repeating-" : "";
  switch (g.kind) {
    case "linear":
      return `${rep}linear-gradient(${g.angle}deg, ${stopList(g.stops)})`;
    case "radial":
      return `${rep}radial-gradient(${g.shape} at ${pct(g.x)} ${pct(g.y)}, ${stopList(g.stops)})`;
    case "conic":
      return `${rep}conic-gradient(from ${g.angle}deg at ${pct(g.x)} ${pct(g.y)}, ${stopList(g.stops)})`;
    case "mesh": {
      const base = g.stops[0] ? stopColor(g.stops[0].color, g.stops[0].opacity) : colorVar("surface");
      return [...g.mesh.map(meshLayer), `linear-gradient(${base}, ${base})`].join(", ");
    }
  }
}

/** the declarations a gradient use puts on its element */
export function gradientDecls(u: GradientUse): string[] {
  const img = gradientCss(u.gradient);
  const anim = u.animated ? [`animation: wb-gradient-pan ${u.duration}s var(--ease-standard) infinite;`] : [];
  switch (u.target) {
    case "background":
      return [`background-image: ${img};`, ...(u.animated ? ["background-size: 200% 200%;"] : []), ...anim];
    case "text":
      return [
        `background-image: ${img};`,
        ...(u.animated ? ["background-size: 200% 200%;"] : []),
        "-webkit-background-clip: text;",
        "background-clip: text;",
        "color: transparent;",
        "-webkit-text-fill-color: transparent;",
        ...anim,
      ];
    case "border": {
      const fill = `var(--wb-fill, ${colorVar("surface")})`;
      return [
        `border: ${u.borderWidth}px solid transparent;`,
        `background: linear-gradient(${fill}, ${fill}) padding-box, ${img} border-box;`,
        ...(u.animated ? ["background-size: 100% 100%, 200% 200%;"] : []),
        ...anim,
      ];
    }
  }
}

/** Tailwind v4 arbitrary-value classes for the same result */
export function gradientTailwind(u: GradientUse): string {
  const arb = (v: string) => v.replace(/_/g, "\\_").replace(/\s+/g, "_");
  const img = arb(gradientCss(u.gradient));
  const anim = u.animated ? [`animate-[wb-gradient-pan_${u.duration}s_var(--ease-standard)_infinite]`] : [];
  switch (u.target) {
    case "background":
      return [`bg-[image:${img}]`, ...(u.animated ? ["bg-size-[200%_200%]"] : []), ...anim].join(" ");
    case "text":
      return [`bg-[image:${img}]`, ...(u.animated ? ["bg-size-[200%_200%]"] : []), "bg-clip-text", "text-transparent", ...anim].join(" ");
    case "border": {
      const fill = arb(`var(--wb-fill, ${colorVar("surface")})`);
      return [`border-[${u.borderWidth}px]`, "border-transparent", `[background:linear-gradient(${fill},${fill})_padding-box,${img}_border-box]`, ...anim].join(" ");
    }
  }
}

/** the whole rule, as "Copy CSS" hands it out */
export function gradientRule(u: GradientUse, selector = ".element"): string {
  const body = gradientDecls(u).map((d) => `  ${d}`).join("\n");
  const kf = u.animated ? `\n\n${PAN_KEYFRAMES}` : "";
  return `${selector} {\n${body}\n}${kf}`;
}

export const PAN_KEYFRAMES = "@keyframes wb-gradient-pan {\n  0% { background-position: 0% 50%; }\n  50% { background-position: 100% 50%; }\n  100% { background-position: 0% 50%; }\n}";

export const stop = (name: string, pos: number, opacity = 1): GradientStop => ({ color: colorVar(name), opacity, pos });

export const defaultGradient = (): Gradient => ({
  kind: "linear",
  repeating: false,
  angle: 120,
  shape: "ellipse",
  x: 50,
  y: 50,
  stops: [stop("primary", 0), stop("tertiary-container", 100)],
  mesh: [],
});

export const defaultGradientUse = (): GradientUse => ({ target: "background", gradient: defaultGradient(), animated: false, duration: 8, borderWidth: 2 });

/* Presets are built from colour tokens only. */
export const GRADIENT_PRESETS: { name: string; gradient: Gradient }[] = [
  {
    name: "Draft drift",
    gradient: {
      ...defaultGradient(),
      stops: [stop("primary-container", 0), stop("tertiary-container", 25), stop("primary", 50), stop("secondary-container", 75), stop("primary-container", 100)],
    },
  },
  { name: "Primary fade", gradient: { ...defaultGradient(), angle: 180, stops: [stop("primary", 0), stop("primary", 100, 0)] } },
  { name: "Spotlight", gradient: { ...defaultGradient(), kind: "radial", shape: "circle", x: 50, y: 0, stops: [stop("primary-container", 0), stop("surface", 70)] } },
  { name: "Color wheel", gradient: { ...defaultGradient(), kind: "conic", angle: 0, stops: [stop("primary", 0), stop("tertiary-container", 33), stop("secondary-container", 66), stop("primary", 100)] } },
  { name: "Stripes", gradient: { ...defaultGradient(), repeating: true, angle: 45, stops: [stop("primary-container", 0), stop("primary-container", 5), stop("surface", 5), stop("surface", 10)] } },
  {
    name: "Mesh aurora",
    gradient: {
      ...defaultGradient(),
      kind: "mesh",
      stops: [stop("surface", 0)],
      mesh: [
        { x: 10, y: 10, color: colorVar("primary-container"), opacity: 1, size: 50 },
        { x: 90, y: 20, color: colorVar("tertiary-container"), opacity: 1, size: 50 },
        { x: 50, y: 100, color: colorVar("secondary-container"), opacity: 1, size: 60 },
      ],
    },
  },
];
