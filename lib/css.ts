import type { Anim, Bp, Page, Project, StyleMap, WNode } from "./types";
import { BPS, BP_MIN } from "./types";
import { gradientDecls, PAN_KEYFRAMES } from "./gradient";
import { tokensCss } from "./tokens";
import { walk } from "./tree";

export const LAYER_ORDER = "@layer reset, tokens, base, components, user;";

export const nodeClass = (n: Pick<WNode, "id">) => `n-${n.id}`;
export const nodeSelector = (n: Pick<WNode, "id">) => `.${nodeClass(n)}`;

const RESET = `@layer reset {
  *, *::before, *::after { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  body { margin: 0; min-height: 100vh; }
  img, svg, video { max-width: 100%; display: block; }
  h1, h2, h3, h4, h5, h6, p, figure, blockquote { margin: 0; }
  ul[class], ol[class] { margin: 0; padding: 0; list-style: none; }
  button, input, textarea, select { font: inherit; color: inherit; }
}`;

/** A rounded star as a polygon: `k` lobes bulging by `a` (0 is a circle). Every shape has the
 *  same number of points, so the loading indicator can morph between them. */
function blob(k: number, a: number, points = 48): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i++) {
    const t = (i / points) * Math.PI * 2;
    const r = (50 * (1 + a * Math.cos(k * t))) / (1 + a);
    pts.push(`${(50 + r * Math.cos(t)).toFixed(1)}% ${(50 + r * Math.sin(t)).toFixed(1)}%`);
  }
  return `polygon(${pts.join(", ")})`;
}

/** the loading indicator's shapes: keyframe %, lobes, bulge; it ends where it starts */
const MORPH: [number, number, number][] = [
  [0, 0, 0],
  [25, 4, 0.14],
  [50, 9, 0.08],
  [75, 5, 0.16],
  [100, 0, 0],
];

/* Component defaults are drawn from tokens only: 44px targets, the m3-press 120ms
 * scale(0.94) feedback, 28px dialog corners, the standard easing. */
const BASE = `@layer base {
  body {
    font-family: var(--font-body);
    font-size: var(--text-body);
    line-height: var(--leading-body);
    color: var(--color-on-surface);
    background-color: var(--color-surface);
  }
  :focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  .wb-page { display: flex; flex-direction: column; min-height: 100vh; }
  .wb-heading { font-family: var(--font-heading); }
  h1.wb-heading { font-size: var(--text-display); line-height: var(--leading-display); font-weight: var(--weight-display); }
  h2.wb-heading { font-size: var(--text-headline); line-height: var(--leading-headline); font-weight: var(--weight-headline); }
  h3.wb-heading { font-size: var(--text-title); line-height: var(--leading-title); font-weight: var(--weight-title); }
  :is(h4, h5, h6).wb-heading { font-size: var(--text-body-lg); line-height: var(--leading-body-lg); font-weight: 600; }
  .wb-button {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 44px; min-width: 44px; padding: 0 var(--space-6);
    border: none; border-radius: var(--radius-full);
    background-color: var(--color-primary); color: var(--color-on-primary);
    font-size: var(--text-label); font-weight: var(--weight-label); line-height: var(--leading-label);
    text-decoration: none; cursor: pointer; user-select: none;
    transition: transform 120ms var(--ease-standard), background-color 120ms, box-shadow 120ms;
  }
  html:not([data-wb-still]) .wb-button:active { transform: scale(0.94); }
  .wb-link { display: inline-flex; align-items: center; min-height: 44px; color: var(--color-primary); text-underline-offset: 0.2em; }
  .wb-field { display: flex; flex-direction: column; gap: var(--space-1); font-size: var(--text-label); font-weight: var(--weight-label); }
  .wb-field :is(input, textarea) {
    min-height: 44px; padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-outline); border-radius: var(--radius-sm);
    background-color: var(--color-surface); color: var(--color-on-surface);
    font-size: var(--text-body); font-weight: 400;
  }
  .wb-field textarea { min-height: 120px; resize: vertical; }
  .wb-field:has(:user-invalid) { color: var(--color-error); }
  .wb-field:has(:user-invalid) :is(input, textarea) { border-color: var(--color-error); }
  .wb-form { display: flex; flex-direction: column; gap: var(--space-4); }
  .wb-form-status:empty { display: none; }
  .wb-divider { width: 100%; margin: 0; border: none; border-top: 1px solid var(--color-outline-variant); }
  .wb-accordion { border-radius: var(--radius-md); background-color: var(--color-surface-container-low); }
  .wb-accordion > summary {
    display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
    min-height: 44px; padding: var(--space-3) var(--space-4);
    font-weight: 600; cursor: pointer; list-style: none;
  }
  .wb-accordion > summary::-webkit-details-marker { display: none; }
  .wb-accordion > summary::after { content: "+"; font-size: 1.25em; line-height: 1; transition: transform 200ms var(--ease-standard); }
  .wb-accordion[open] > summary::after { transform: rotate(45deg); }
  .wb-accordion-body { padding: 0 var(--space-4) var(--space-4); }
  .wb-dialog {
    width: min(560px, calc(100vw - 32px)); padding: var(--space-6);
    border: none; border-radius: var(--radius-xl);
    background-color: var(--color-surface-container-high); color: var(--color-on-surface);
    box-shadow: var(--shadow-3);
  }
  .wb-dialog::backdrop { background-color: color-mix(in srgb, var(--color-shade) 40%, transparent); }
  .wb-dialog-body { display: flex; flex-direction: column; gap: var(--space-4); }
  .wb-dialog-actions { display: flex; justify-content: flex-end; margin: var(--space-6) 0 0; }
  .wb-tablist {
    display: flex; gap: var(--space-1); overflow-x: auto;
    border-bottom: 1px solid var(--color-outline-variant);
    scroll-snap-type: x mandatory;
  }
  .wb-tab {
    flex: none; min-height: 44px; padding: 0 var(--space-4);
    border: none; border-bottom: 3px solid transparent; background: transparent;
    color: var(--color-on-surface-variant); font-weight: 500; cursor: pointer;
    scroll-snap-align: start;
  }
  .wb-tab[aria-selected="true"] { color: var(--color-primary); border-bottom-color: var(--color-primary); }
  .wb-tabpanel { padding-top: var(--space-4); }
  .wb-tabpanel[hidden] { display: none; }
  .wb-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  .wb-icon {
    display: inline-block; flex: none; width: 1em; height: 1em; overflow: hidden;
    font-family: "Material Symbols Rounded"; font-weight: normal; font-style: normal; font-size: 24px; line-height: 1;
    letter-spacing: normal; text-transform: none; white-space: nowrap; overflow-wrap: normal; direction: ltr;
    font-feature-settings: "liga"; -webkit-font-smoothing: antialiased; user-select: none;
    font-variation-settings: "FILL" 0, "wght" 400, "GRAD" 0, "opsz" 24;
  }
  [data-wb-on] .wb-icon { font-variation-settings: "FILL" 1, "wght" 400, "GRAD" 0, "opsz" 24; }
  .wb-button .wb-icon { font-size: var(--wb-button-icon-size, 18px); }
  .wb-button--icon { width: 44px; padding: 0; }
  .wb-button--icon .wb-icon { font-size: 24px; }
  .wb-button[data-wb-toggle]:not([data-wb-on]) { background-color: var(--color-surface-container-highest); color: var(--color-primary); }
  .wb-chip {
    position: relative; display: inline-flex; align-items: center; gap: var(--space-2);
    min-height: 32px; padding: 0 var(--space-4);
    border: 1px solid var(--color-outline-variant); border-radius: var(--radius-sm);
    background-color: transparent; color: var(--color-on-surface-variant);
    font-size: var(--text-label); font-weight: var(--weight-label); line-height: var(--leading-label);
    text-decoration: none; cursor: pointer; user-select: none;
    transition: transform 120ms var(--ease-standard), background-color 120ms, border-color 120ms;
  }
  .wb-chip::before { content: ""; position: absolute; inset: -6px 0; }
  html:not([data-wb-still]) .wb-chip:active { transform: scale(0.94); }
  .wb-chip .wb-icon { font-size: 18px; color: var(--color-primary); }
  .wb-chip[data-wb-on] { border-color: transparent; background-color: var(--color-secondary-container); color: var(--color-on-secondary-container); }
  .wb-chip[data-wb-on] .wb-icon { color: inherit; }
  .wb-chip-check { display: none; }
  .wb-chip[data-wb-on] .wb-chip-check { display: inline-block; }
  .wb-switch, .wb-checkbox { display: inline-flex; align-items: center; gap: var(--space-4); min-height: 44px; cursor: pointer; }
  .wb-switch input {
    flex: none; width: 52px; height: 32px; margin: 0; appearance: none; cursor: pointer;
    border: 2px solid var(--color-outline); border-radius: var(--radius-full);
    background-color: var(--color-surface-container-highest);
    background-image: radial-gradient(circle, var(--color-outline) 7.5px, transparent 8px);
    background-size: 28px 28px; background-repeat: no-repeat; background-position: left center;
    transition: background-position 200ms var(--ease-standard), background-color 200ms, border-color 200ms;
  }
  .wb-switch input:checked {
    border-color: var(--color-primary); background-color: var(--color-primary);
    background-image: radial-gradient(circle, var(--color-on-primary) 11.5px, transparent 12px);
    background-position: right center;
  }
  .wb-checkbox { gap: var(--space-3); }
  .wb-checkbox input { flex: none; width: 18px; height: 18px; margin: 0 3px; accent-color: var(--color-primary); cursor: pointer; }
  .wb-slider { display: flex; flex-direction: column; gap: var(--space-1); }
  .wb-slider-head { display: flex; justify-content: space-between; gap: var(--space-4); font-size: var(--text-label); font-weight: var(--weight-label); }
  .wb-slider-head output { color: var(--color-on-surface-variant); font-variant-numeric: tabular-nums; }
  .wb-slider input { width: 100%; min-height: 44px; margin: 0; accent-color: var(--color-primary); cursor: pointer; }
  .wb-list { display: flex; flex-direction: column; padding: var(--space-2) 0; }
  .wb-list-row {
    display: flex; align-items: center; gap: var(--space-4);
    min-height: 56px; padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-sm); color: inherit; text-decoration: none;
  }
  a.wb-list-row { transition: background-color 120ms; }
  @media (hover: hover) { a.wb-list-row:hover { background-color: color-mix(in srgb, var(--color-on-surface) 8%, transparent); } }
  .wb-list-leading, .wb-list-trailing, .wb-list-supporting { color: var(--color-on-surface-variant); }
  .wb-list-text { display: flex; flex: 1; flex-direction: column; min-width: 0; }
  .wb-list-supporting, .wb-list-trailing { font-size: var(--text-label); line-height: var(--leading-label); }
  .wb-list-trailing { flex: none; }
  .wb-search {
    display: flex; align-items: center; gap: var(--space-3);
    min-height: 56px; padding: 0 var(--space-4);
    border-radius: var(--radius-full); background-color: var(--color-surface-container-high); color: var(--color-on-surface);
  }
  .wb-search:focus-within { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  .wb-search-icon { color: var(--color-on-surface-variant); }
  .wb-search input { flex: 1; min-width: 0; min-height: 44px; padding: 0; border: none; background: transparent; font-size: var(--text-body); }
  .wb-search input:focus-visible { outline: none; }
  .wb-search input::placeholder { color: var(--color-on-surface-variant); opacity: 1; }
  .wb-fab {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-3);
    width: 56px; height: 56px; padding: 0; border: none; border-radius: var(--radius-lg);
    background-color: var(--color-primary-container); color: var(--color-on-primary-container);
    box-shadow: var(--shadow-2); font-size: var(--text-label); font-weight: var(--weight-label);
    text-decoration: none; cursor: pointer; user-select: none;
    transition: transform 120ms var(--ease-standard), box-shadow 120ms;
  }
  html:not([data-wb-still]) .wb-fab:active { transform: scale(0.94); }
  .wb-fab--small { width: 44px; height: 44px; border-radius: var(--radius-md); }
  .wb-fab--large { width: 96px; height: 96px; border-radius: var(--radius-xl); }
  .wb-fab--large .wb-icon { font-size: 36px; }
  .wb-fab--extended { width: auto; min-width: 80px; padding: 0 var(--space-4); }
  .wb-fab--pinned { position: fixed; right: var(--space-4); bottom: calc(var(--space-4) + env(safe-area-inset-bottom, 0px)); z-index: 10; }
  .wb-snackbar-region { position: fixed; left: 50%; bottom: calc(var(--space-4) + env(safe-area-inset-bottom, 0px)); z-index: 20; width: max-content; max-width: calc(100vw - 32px); transform: translateX(-50%); }
  .wb-snackbar-toast {
    display: flex; align-items: center; gap: var(--space-2);
    min-height: 48px; padding: var(--space-1) var(--space-1) var(--space-1) var(--space-4);
    border-radius: var(--radius-sm); background-color: var(--color-inverse-surface); color: var(--color-inverse-on-surface);
    box-shadow: var(--shadow-3); animation: wb-fade-up 200ms var(--ease-standard) both;
  }
  .wb-snackbar-toast[hidden] { display: none; }
  .wb-snackbar-text { flex: 1; }
  .wb-snackbar-action, .wb-snackbar-close {
    display: inline-flex; align-items: center; justify-content: center; flex: none;
    min-width: 44px; min-height: 44px; padding: 0 var(--space-3);
    border: none; border-radius: var(--radius-full); background: transparent; cursor: pointer;
  }
  .wb-snackbar-action { color: var(--color-inverse-primary); font-weight: var(--weight-label); }
  .wb-snackbar-close { padding: 0; color: inherit; }
  .wb-snackbar-close .wb-icon { font-size: 20px; }
  .wb-badge {
    display: inline-flex; align-items: center; justify-content: center;
    min-width: 16px; height: 16px; padding: 0 var(--space-1);
    border-radius: var(--radius-full); background-color: var(--color-error); color: var(--color-on-error);
    font-size: 0.6875rem; font-weight: 500; line-height: 1; font-variant-numeric: tabular-nums;
  }
  .wb-badge--dot { width: 6px; min-width: 6px; height: 6px; padding: 0; }
  .wb-field select {
    min-height: 44px; padding: 0 var(--space-4);
    border: 1px solid var(--color-outline); border-radius: var(--radius-sm);
    background-color: var(--color-surface); color: var(--color-on-surface);
    font-size: var(--text-body); font-weight: 400; cursor: pointer;
  }
  .wb-radio { display: flex; flex-direction: column; min-width: 0; margin: 0; padding: 0; border: none; }
  .wb-radio-legend { padding: 0; margin-bottom: var(--space-1); font-size: var(--text-label); font-weight: var(--weight-label); }
  .wb-radio-option { display: flex; align-items: center; gap: var(--space-3); min-height: 44px; cursor: pointer; }
  .wb-radio-option input {
    flex: none; width: 20px; height: 20px; margin: 0 2px; appearance: none; cursor: pointer;
    border: 2px solid var(--color-on-surface-variant); border-radius: 50%; background-color: transparent;
  }
  .wb-radio-option input:checked { border-color: var(--color-primary); background-image: radial-gradient(circle, var(--color-primary) 0 4px, transparent 4.5px); }
  .wb-radio-option input:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  .wb-segmented { display: inline-flex; max-width: 100%; border: 1px solid var(--color-outline); border-radius: var(--radius-full); overflow: hidden; }
  .wb-segment {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); flex: 1 1 0;
    min-width: 48px; min-height: 44px; padding: 0 var(--space-4);
    border: none; border-left: 1px solid var(--color-outline); background-color: transparent; color: var(--color-on-surface);
    font-size: var(--text-label); font-weight: var(--weight-label); line-height: var(--leading-label);
    white-space: nowrap; cursor: pointer; user-select: none; transition: background-color 120ms;
  }
  .wb-segment:first-child { border-left: none; }
  .wb-segment:focus-visible { outline-offset: -4px; }
  .wb-segment[aria-pressed="true"] { background-color: var(--color-secondary-container); color: var(--color-on-secondary-container); }
  .wb-segment-check { display: none; font-size: 18px; }
  .wb-segment[aria-pressed="true"] .wb-segment-check { display: inline-block; }
  progress.wb-progress {
    display: block; width: 100%; height: 4px; border: none; border-radius: var(--radius-full);
    appearance: none; overflow: hidden; background-color: var(--color-secondary-container); color: var(--color-primary);
  }
  progress.wb-progress::-webkit-progress-bar { background-color: transparent; }
  progress.wb-progress::-webkit-progress-value { border-radius: var(--radius-full); background-color: var(--color-primary); }
  progress.wb-progress::-moz-progress-bar { border-radius: var(--radius-full); background-color: var(--color-primary); }
  progress.wb-progress:indeterminate {
    background-image: linear-gradient(90deg, transparent 40%, var(--color-primary) 40% 60%, transparent 60%);
    background-size: 250% 100%; animation: wb-indeterminate 1.6s var(--ease-standard) infinite;
  }
  progress.wb-progress:indeterminate::-moz-progress-bar { background-color: transparent; }
  .wb-progress--circular, .wb-progress--loading { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; color: var(--color-primary); }
  .wb-progress--circular svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .wb-progress--circular circle { fill: none; stroke-width: 4; stroke-linecap: round; }
  .wb-progress-track { stroke: var(--color-secondary-container); }
  .wb-progress-arc { stroke: currentColor; }
  .wb-progress--circular[data-wb-indeterminate] svg { animation: wb-spin 1.2s linear infinite; }
  .wb-loading-shape { width: 80%; height: 80%; background-color: currentColor; clip-path: ${blob(0, 0)}; animation: wb-morph 3.2s var(--ease-standard) infinite; }
  [data-wb-reveal] { transition: opacity 600ms var(--ease-standard), transform 600ms var(--ease-standard); }
  [data-wb-reveal]:not(.is-inview) { opacity: 0; }
  [data-wb-reveal="fade-up"]:not(.is-inview) { transform: translateY(24px); }
  [data-wb-reveal="zoom-in"]:not(.is-inview) { transform: scale(0.92); }
  [data-wb-reveal="slide-left"]:not(.is-inview) { transform: translateX(32px); }
}`;

const KEYFRAMES = `@keyframes wb-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wb-fade-up { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
@keyframes wb-zoom-in { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: none; } }
@keyframes wb-slide-left { from { opacity: 0; transform: translateX(32px); } to { opacity: 1; transform: none; } }
@keyframes wb-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
@keyframes wb-spin { to { transform: rotate(360deg); } }
@keyframes wb-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@keyframes wb-indeterminate { from { background-position: 125% 0; } to { background-position: -25% 0; } }
@keyframes wb-morph {
${MORPH.map(([at, k, a], i) => `  ${at}% { clip-path: ${blob(k, a)}; transform: rotate(${i * 90}deg); }`).join("\n")}
}
${PAN_KEYFRAMES}`;

const REDUCED_MOTION = `@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  [data-wb-reveal] { opacity: 1 !important; transform: none !important; }
}`;

/** editor-only rules: they change nothing a visitor could see except in the editor's still mode */
const EDITOR = `html[data-wb-still] [data-wb-anim] { animation: none !important; }
html[data-wb-still] [data-wb-reveal] { opacity: 1 !important; transform: none !important; transition: none !important; }
[data-wb-empty] { min-height: 64px; outline: 1px dashed var(--color-outline-variant); outline-offset: -4px; }
html[data-wb-still] body { -webkit-user-select: none; user-select: none; }
html[data-wb-still] [contenteditable] { -webkit-user-select: text; user-select: text; }
[data-wb-moving] { visibility: hidden !important; pointer-events: none; transition: none !important; animation: none !important; }
html[data-wb-dragging], html[data-wb-dragging] * { cursor: grabbing !important; }
[data-wb-landed] { animation: wb-landed 700ms var(--ease-standard); }
@keyframes wb-landed { from { outline: 3px solid var(--color-primary); outline-offset: 6px; } to { outline: 3px solid transparent; outline-offset: 0; } }`;

export const BUILTIN_ENTRANCE = ["fade", "fade-up", "zoom-in", "slide-left"];
export const BUILTIN_LOOP = ["pulse", "spin", "float", "gradient-pan"];

const HOVER: Record<string, string> = {
  lift: "transform: translateY(-4px); box-shadow: var(--shadow-3);",
  grow: "transform: scale(1.04);",
  glow: "box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-primary) 35%, transparent);",
  dim: "opacity: 0.8;",
  tilt: "transform: rotate(-2deg);",
};

const kfName = (preset: string) => (BUILTIN_ENTRANCE.includes(preset) || BUILTIN_LOOP.includes(preset) ? `wb-${preset}` : preset);

/** the `animation` shorthand an element's entrance and loop add up to */
export function animationValue(a: Anim | undefined): string | null {
  if (!a) return null;
  const parts: string[] = [];
  if (a.entrance && a.entrance !== "none") parts.push(`${kfName(a.entrance)} ${a.entranceMs}ms var(--ease-standard) ${a.entranceDelay}ms both`);
  if (a.loop && a.loop !== "none") {
    const delay = a.entrance && a.entrance !== "none" ? a.entranceMs + a.entranceDelay : 0;
    parts.push(`${kfName(a.loop)} ${a.loopMs}ms ease-in-out ${delay}ms infinite`);
  }
  return parts.length ? parts.join(", ") : null;
}

/** a mobile-first cascade: the value a property takes at `bp` */
export function effectiveStyle(n: WNode, bp: Bp): StyleMap {
  const out: StyleMap = {};
  for (const b of BPS) {
    Object.assign(out, n.styles[b] ?? {});
    if (b === bp) break;
  }
  return out;
}

export function effectiveHidden(n: WNode, bp: Bp): boolean {
  let h = false;
  for (const b of BPS) {
    if (n.hidden?.[b] !== undefined) h = !!n.hidden[b];
    if (b === bp) break;
  }
  return h;
}

const decl = (k: string, v: string) => `${k}: ${v};`;

/** the declarations one element gets at one breakpoint */
function nodeDecls(n: WNode, bp: Bp): string[] {
  const out = Object.entries(n.styles[bp] ?? {})
    .filter(([k, v]) => k && v !== "")
    .map(([k, v]) => decl(k, v));
  if (bp === "base") {
    const anims: string[] = [];
    for (const d of n.gradient ? gradientDecls(n.gradient) : []) {
      if (d.startsWith("animation: ")) anims.push(d.slice("animation: ".length, -1));
      else out.push(d);
    }
    const anim = animationValue(n.anim);
    if (anim) anims.push(anim);
    if (anims.length) out.push(decl("animation", anims.join(", ")));
    if (n.anim?.hover && n.anim.hover !== "none" && !n.styles.base?.transition) {
      out.push(decl("transition", "transform 200ms var(--ease-standard), box-shadow 200ms var(--ease-standard), opacity 200ms var(--ease-standard)"));
    }
  }
  const h = n.hidden?.[bp];
  if (h === true) out.push("display: none;");
  else if (h === false) {
    const idx = BPS.indexOf(bp);
    const wasHidden = BPS.slice(0, idx).some((b) => n.hidden?.[b] !== undefined) && effectiveHidden(n, BPS[idx - 1]);
    if (wasHidden) out.push(decl("display", effectiveStyle(n, bp).display ?? "revert-layer"));
  }
  return out;
}

/** Plain top-level declarations are wrapped in a rule for the element; in rules, `&` is the
 *  element's selector. Both may be mixed in one block. */
export function scopeCustomCss(css: string, selector: string): string {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (!src) return "";
  const decls: string[] = [];
  const rules: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of src) {
    buf += ch;
    if (ch === "{") depth++;
    else if (ch === "}" && depth > 0) {
      depth--;
      if (depth === 0) {
        rules.push(buf.trim());
        buf = "";
      }
    } else if (ch === ";" && depth === 0) {
      decls.push(buf.trim());
      buf = "";
    }
  }
  if (buf.trim()) (depth === 0 ? decls : rules).push(depth === 0 && !buf.trim().endsWith(";") ? `${buf.trim()};` : buf.trim());
  const out: string[] = [];
  if (decls.length) out.push(`${selector} {\n${decls.map((d) => `  ${d}`).join("\n")}\n}`);
  for (const r of rules) out.push(r.replace(/&/g, selector));
  return out.join("\n");
}

const indent = (s: string, pad = "  ") => s.split("\n").map((l) => (l ? pad + l : l)).join("\n");

/** Every rule a page needs, in cascade layers: reset < tokens < base < components < user. */
export function pageCss(project: Project, page: Page, opts: { editor?: boolean } = {}): string {
  const nodes: WNode[] = [];
  walk(page.root, (n) => nodes.push(n));

  const comp: string[] = [];
  for (const bp of BPS) {
    const rules = nodes
      .map((n) => {
        const d = nodeDecls(n, bp);
        return d.length ? `${nodeSelector(n)} {\n${d.map((x) => `  ${x}`).join("\n")}\n}` : "";
      })
      .filter(Boolean);
    if (!rules.length) continue;
    comp.push(bp === "base" ? rules.join("\n") : `@media (min-width: ${BP_MIN[bp]}px) {\n${indent(rules.join("\n"))}\n}`);
  }
  for (const n of nodes.filter(item=>item.props.magnetic)) {
    const sel = nodeSelector(n);
    if (n.type === "list") {
      comp.push(`${sel} > li { background: var(--color-surface-container); border-radius: 32px; }
${sel} > li:not([data-wb-preview]):not(:first-child) { border-top-left-radius: 8px; border-top-right-radius: 8px; }
${sel} > li:not([data-wb-preview]):not(:last-child) { border-bottom-left-radius: 8px; border-bottom-right-radius: 8px; }`);
      continue;
    }
    const inner = n.children[0]?.type === "chip" ? "4px" : "8px";
    comp.push(`${sel} > * { flex: none; }
${sel} > :not([data-wb-preview]):not(:first-child) { border-top-left-radius: ${inner}; border-bottom-left-radius: ${inner}; }
${sel} > :not([data-wb-preview]):not(:last-child) { border-top-right-radius: ${inner}; border-bottom-right-radius: ${inner}; }`);
  }
  const pressed = nodes
    .map((n) => {
      const d = Object.entries(n.pressedStyles ?? {}).filter(([k, v]) => k && v !== "");
      return n.props.toggle && d.length ? `${nodeSelector(n)}[data-wb-on] {\n${d.map(([k, v]) => `  ${decl(k, v)}`).join("\n")}\n}` : "";
    })
    .filter(Boolean);
  if (pressed.length) comp.push(pressed.join("\n"));
  const hovered = nodes.filter((n) => n.anim?.hover && HOVER[n.anim.hover]);
  if (hovered.length) {
    const on = (n: WNode, pseudo: string) => `${nodeSelector(n)}${pseudo} { ${HOVER[n.anim!.hover]} }`;
    comp.push(`@media (hover: hover) {\n${indent(hovered.map((n) => on(n, ":hover")).join("\n"))}\n}`);
    comp.push(hovered.map((n) => on(n, ":focus-visible")).join("\n"));
  }

  const user = [project.globalCss.trim(), ...nodes.map((n) => (n.customCss ? scopeCustomCss(n.customCss, nodeSelector(n)) : ""))].filter(Boolean);
  const userKf = project.keyframes.filter((k) => /^[a-zA-Z_][\w-]*$/.test(k.name) && k.css.trim()).map((k) => `@keyframes ${k.name} {\n${indent(k.css.trim())}\n}`);

  return [
    LAYER_ORDER,
    RESET,
    `@layer tokens {\n${tokensCss(project.tokens, project.themeMode)}\n}`,
    BASE,
    `@layer components {\n${indent(comp.join("\n"))}\n}`,
    `@layer user {\n${indent(user.join("\n"))}\n}`,
    KEYFRAMES,
    ...userKf,
    REDUCED_MOTION,
    ...(opts.editor ? [EDITOR] : []),
  ].join("\n\n") + "\n";
}
