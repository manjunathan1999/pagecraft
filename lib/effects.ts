import { stopColor } from "./gradient";
import { colorVar } from "./tokens";

/* Generators turn a few knobs into plain declarations, which are then stored in the
 * element's style map like any other property (so they are per-breakpoint and exported). */

export type ShadowLayer = { x: number; y: number; blur: number; spread: number; color: string; opacity: number; inset: boolean };
export const defaultShadow = (): ShadowLayer => ({ x: 0, y: 8, blur: 24, spread: 0, color: colorVar("shade"), opacity: 0.16, inset: false });
export const boxShadowCss = (layers: ShadowLayer[]) =>
  layers.length ? layers.map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${stopColor(l.color, l.opacity)}`).join(", ") : "none";

export type Glass = { blur: number; saturate: number; tint: number; border: number };
export const defaultGlass = (): Glass => ({ blur: 16, saturate: 160, tint: 55, border: 18 });
export function glassDecls(g: Glass): Record<string, string> {
  const filter = `blur(${g.blur}px) saturate(${g.saturate}%)`;
  return {
    "background-color": stopColor(colorVar("surface"), g.tint / 100),
    "backdrop-filter": filter,
    "-webkit-backdrop-filter": filter,
    border: `1px solid ${stopColor(colorVar("highlight"), g.border / 100)}`,
  };
}

export type Neu = { distance: number; blur: number; intensity: number; pressed: boolean };
export const defaultNeu = (): Neu => ({ distance: 8, blur: 16, intensity: 18, pressed: false });
export function neuDecls(n: Neu): Record<string, string> {
  const inset = n.pressed ? "inset " : "";
  const dark = stopColor(colorVar("shade"), n.intensity / 100);
  const light = stopColor(colorVar("highlight"), 0.9);
  return {
    "background-color": colorVar("surface-container"),
    "box-shadow": `${inset}${n.distance}px ${n.distance}px ${n.blur}px ${dark}, ${inset}-${n.distance}px -${n.distance}px ${n.blur}px ${light}`,
  };
}

export type Filters = { blur: number; brightness: number; contrast: number; grayscale: number; hueRotate: number; invert: number; saturate: number; sepia: number };
export const defaultFilters = (): Filters => ({ blur: 0, brightness: 100, contrast: 100, grayscale: 0, hueRotate: 0, invert: 0, saturate: 100, sepia: 0 });
export function filterCss(f: Filters): string {
  const d = defaultFilters();
  const parts: string[] = [];
  if (f.blur !== d.blur) parts.push(`blur(${f.blur}px)`);
  if (f.brightness !== d.brightness) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== d.contrast) parts.push(`contrast(${f.contrast}%)`);
  if (f.grayscale !== d.grayscale) parts.push(`grayscale(${f.grayscale}%)`);
  if (f.hueRotate !== d.hueRotate) parts.push(`hue-rotate(${f.hueRotate}deg)`);
  if (f.invert !== d.invert) parts.push(`invert(${f.invert}%)`);
  if (f.saturate !== d.saturate) parts.push(`saturate(${f.saturate}%)`);
  if (f.sepia !== d.sepia) parts.push(`sepia(${f.sepia}%)`);
  return parts.join(" ") || "none";
}

export type Transform = { x: number; y: number; rotate: number; scale: number; skewX: number; skewY: number };
export const defaultTransform = (): Transform => ({ x: 0, y: 0, rotate: 0, scale: 1, skewX: 0, skewY: 0 });
export function transformCss(t: Transform): string {
  const parts: string[] = [];
  if (t.x || t.y) parts.push(`translate(${t.x}px, ${t.y}px)`);
  if (t.rotate) parts.push(`rotate(${t.rotate}deg)`);
  if (t.scale !== 1) parts.push(`scale(${t.scale})`);
  if (t.skewX || t.skewY) parts.push(`skew(${t.skewX}deg, ${t.skewY}deg)`);
  return parts.join(" ") || "none";
}

export type Transition = { property: string; duration: number; easing: string; delay: number };
export const defaultTransition = (): Transition => ({ property: "all", duration: 200, easing: "var(--ease-standard)", delay: 0 });
export const transitionCss = (t: Transition) => `${t.property} ${t.duration}ms ${t.easing}${t.delay ? ` ${t.delay}ms` : ""}`;

export const BLEND_MODES = ["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion", "hue", "saturation", "color", "luminosity"];

export const CLIP_PRESETS: { name: string; value: string }[] = [
  { name: "None", value: "none" },
  { name: "Circle", value: "circle(50% at 50% 50%)" },
  { name: "Ellipse", value: "ellipse(50% 40% at 50% 50%)" },
  { name: "Rounded inset", value: "inset(0 round var(--radius-xl))" },
  { name: "Triangle", value: "polygon(50% 0%, 100% 100%, 0% 100%)" },
  { name: "Hexagon", value: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)" },
  { name: "Slant", value: "polygon(0 0, 100% 0, 100% 85%, 0 100%)" },
];

export const MASK_PRESETS: { name: string; value: string }[] = [
  { name: "None", value: "none" },
  { name: "Fade bottom", value: `linear-gradient(to bottom, ${colorVar("shade")} 60%, transparent)` },
  { name: "Fade edges", value: `linear-gradient(to right, transparent, ${colorVar("shade")} 15%, ${colorVar("shade")} 85%, transparent)` },
  { name: "Spotlight", value: `radial-gradient(circle at 50% 50%, ${colorVar("shade")} 40%, transparent 70%)` },
];

export const EASING_PRESETS: { name: string; value: string }[] = [
  { name: "M3 standard", value: "var(--ease-standard)" },
  { name: "M3 emphasized", value: "var(--ease-emphasized)" },
  { name: "Ease", value: "ease" },
  { name: "Linear", value: "linear" },
  { name: "Ease in-out", value: "ease-in-out" },
];
