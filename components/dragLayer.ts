import { animatePeer, type Join } from "./magnet";

/** The part in flight: one real copy of what is dragged, drawn with the page's own styles in a
 *  transparent frame above every panel, so it can be carried across the library and the inspector
 *  as well as the canvas. It rides a spring a little behind the pointer, so it reads as having weight. */

/** the copy's travel: a little lag reads as weight */
const CARRY = { stiffness: 620, damping: 38, mass: 0.7 };
/** its scale and fade: over the bin it shrinks and dims */
const LOOK = { stiffness: 520, damping: 34, mass: 0.6 };
/** a drop that lands nowhere: the copy shrinks away where it was let go */
export const VANISH_MS = 180;

const SHELL = `<!doctype html><html><head><style id="wb-css"></style><style>
html, body { margin: 0; background: transparent !important; min-height: 0 !important; overflow: hidden; }
#wb-copy { position: fixed; left: 0; top: 0; transform-origin: 0 0; will-change: transform, opacity; }
#wb-copy > * { position: relative; left: auto; top: auto; right: auto; bottom: auto; margin: 0; translate: none; }
#wb-copy > .wb-button::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: currentColor; opacity: .1; pointer-events: none; }
#wb-copy > .wb-listitem { background: var(--color-surface-container); border-radius: 32px; list-style: none; }
#wb-copy[data-fit] > .wb-listitem { width: 344px; }
#wb-copy[data-fixed] > * { width: var(--w) !important; height: var(--h) !important; min-width: 0 !important; max-width: none !important; }
#wb-copy[data-connect="vertical"] > * { width: var(--cross) !important; }
#wb-copy[data-connect="horizontal"] > * { height: var(--cross) !important; min-height: 0 !important; }
#wb-copy[data-connect] > [data-batch] { display: flex; gap: 3px; }
#wb-copy[data-connect] > [data-batch] > * { position: static !important; flex: none; }
#wb-copy[data-connect="horizontal"] > [data-batch] > * { order: var(--run-x); height: var(--cross) !important; min-height: 0 !important; }
#wb-copy[data-connect="vertical"] > [data-batch] { flex-direction: column; }
#wb-copy[data-connect="vertical"] > [data-batch] > * { order: var(--run-y); width: var(--cross) !important; }
#wb-copy.wb-vanish { transition: opacity ${VANISH_MS}ms cubic-bezier(.3, 0, .8, .15), scale ${VANISH_MS}ms cubic-bezier(.3, 0, .8, .15); opacity: 0 !important; scale: .6; }
</style><style>@layer base { #wb-copy[data-fit] > * { width: fit-content; } }</style></head><body><div id="wb-copy"></div></body></html>`;

/** text the copy takes from where it sits in the page: colour, type and alignment are inherited */
const INHERITED = ["color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "text-transform"] as const;

type Spring = { v: number; at: number; to: number };
const spring = (v: number): Spring => ({ v: 0, at: v, to: v });
function step(s: Spring, c: typeof CARRY, dt: number) {
  // Exact damped oscillator for both under- and over-damped presets. Euler
  // stepping changed the amount of pointer lag with the monitor refresh rate.
  const decay = c.damping / (2 * c.mass);
  const omega2 = c.stiffness / c.mass;
  const freq = Math.sqrt(Math.abs(omega2 - decay * decay));
  const under = omega2 > decay * decay;
  const cos = under ? Math.cos(freq * dt) : Math.cosh(freq * dt);
  const sin = freq ? (under ? Math.sin(freq * dt) : Math.sinh(freq * dt)) / freq : dt;
  const falloff = Math.exp(-decay * dt);
  const delta = s.at - s.to;
  s.at = s.to + falloff * (delta * cos + (s.v + decay * delta) * sin);
  s.v = falloff * (s.v * cos - (omega2 * delta + decay * s.v) * sin);
  if (Math.abs(s.at - s.to) < 0.05 && Math.abs(s.v) < 0.05) {
    s.at = s.to;
    s.v = 0;
  }
}

let frame: HTMLIFrameElement | null = null;
let raf = 0;
let last = 0;
let k = 1;
let vanish = 0;
const targets: {x: number; y: number; time: number}[] = [];
const pose = { x: spring(0), y: spring(0), scale: spring(1), fade: spring(1) };

function layer() {
  if (frame?.isConnected && frame.contentDocument?.getElementById("wb-copy")) return frame;
  frame = document.createElement("iframe");
  frame.title = "";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("data-testid", "drag-layer");
  Object.assign(frame.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", border: "0", padding: "0", background: "transparent", pointerEvents: "none", zIndex: "60", visibility: "hidden" });
  document.body.appendChild(frame);
  const d = frame.contentDocument!;
  d.open();
  d.write(SHELL);
  d.close();
  return frame;
}
const copyOf = () => frame?.contentDocument?.getElementById("wb-copy") ?? null;

function paint() {
  const c = copyOf();
  if (!c) return;
  c.style.transform = `translate(${pose.x.at}px, ${pose.y.at}px) scale(${k * pose.scale.at})`;
  c.style.opacity = String(pose.fade.at);
}
function tick(t: number) {
  const dt = Math.max(0, Math.min(0.064, (t - last) / 1000));
  last = t;
  // The reference updates its motion values on the render clock. Sample
  // pointer targets one 60 Hz render interval behind, even on high-Hz displays.
  while (targets.length && targets[0].time <= t) {
    const target = targets.shift()!;
    pose.x.to = target.x;
    pose.y.to = target.y;
  }
  step(pose.x, CARRY, dt);
  step(pose.y, CARRY, dt);
  step(pose.scale, LOOK, dt);
  step(pose.fade, LOOK, dt);
  paint();
  const still = !targets.length && [pose.x, pose.y, pose.scale, pose.fade].every((s) => s.at === s.to && !s.v);
  raf = still ? 0 : requestAnimationFrame(tick);
}
const run = () => {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
};

export type Lift = {
  /** the page's styles, with the dragged part's own rules */
  css: string;
  html: string;
  theme: string | null;
  lang: string;
  /** the page's stylesheet links (fonts, icons) */
  links: string[];
  /** the canvas's zoom: the copy is drawn at the size the page shows it */
  scale: number;
  /** where its top-left corner starts, in the builder window */
  at: { x: number; y: number };
  /** an element already on the page keeps its exact size */
  size?: { w: number; h: number };
};

/** picks the copy up: from now on it follows `carry` */
export function liftCopy(o: Lift) {
  const f = layer();
  const d = f.contentDocument!;
  clearTimeout(vanish);
  d.getElementById("wb-css")!.textContent = o.css;
  for (const l of d.querySelectorAll("link[data-wb-link]")) if (!o.links.includes(l.getAttribute("href")!)) l.remove();
  for (const href of o.links) {
    if (d.querySelector(`link[href="${CSS.escape(href)}"]`)) continue;
    const l = d.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.setAttribute("data-wb-link", "");
    d.head.appendChild(l);
  }
  const html = d.documentElement;
  html.lang = o.lang;
  if (o.theme) html.setAttribute("data-theme", o.theme);
  else html.removeAttribute("data-theme");
  const c = d.getElementById("wb-copy")!;
  c.className = "";
  cornerAnimation?.cancel();
  cornerAnimation = undefined;
  c.removeAttribute("data-connect");
  cornerKey = "";
  c.removeAttribute("style");
  c.toggleAttribute("data-fixed", !!o.size);
  if (o.size) {
    c.style.setProperty("--w", `${o.size.w}px`);
    c.style.setProperty("--h", `${o.size.h}px`);
  }
  c.innerHTML = o.html;
  /* a frame whose colour scheme differs from its element's is painted opaque */
  f.style.colorScheme = d.defaultView!.getComputedStyle(html).colorScheme;
  k = o.scale;
  targets.length = 0;
  pose.x = spring(o.at.x);
  pose.y = spring(o.at.y);
  pose.scale = spring(1);
  pose.fade = spring(1);
  paint();
  f.style.visibility = "visible";
}

/** moves the copy towards (x, y), its top-left corner in the builder window; `bin` dims and shrinks it */
export function carry(x: number, y: number, bin = false) {
  if (!copyOf()) return;
  targets.push({x, y, time: performance.now() + 1000 / 60});
  pose.scale.to = bin ? 0.84 : 1;
  pose.fade.to = bin ? 0.4 : 1;
  run();
}

/** puts the copy at (x, y) at once */
export function jumpCopy(x: number, y: number) {
  targets.length = 0;
  pose.x = spring(x);
  pose.y = spring(y);
  paint();
}

/** shapes a new part as it will land: as wide as its content when it is placed freely, or as the
 *  container's content box `width` when it goes into the layout; it takes its text from `from` */
export function shapeCopy(fit: boolean, width: number, from: Element | null) {
  const c = copyOf();
  if (!c) return;
  c.toggleAttribute("data-fit", fit);
  c.style.width = `${Math.max(48, width)}px`;
  inherit(c, from);
}

/** the copy takes the text styles it would inherit at its place in the page */
export function inherit(c: HTMLElement | null, from: Element | null) {
  c ??= copyOf();
  if (!c || !from) return;
  const cs = from.ownerDocument.defaultView!.getComputedStyle(from);
  for (const p of INHERITED) c.style.setProperty(p, cs.getPropertyValue(p));
}

/** the copy's own size, unscaled */
export function copySize() {
  const el = copyOf()?.firstElementChild as HTMLElement | null | undefined;
  return el ? { w: el.offsetWidth, h: el.offsetHeight } : { w: 0, h: 0 };
}

/** where the copy is drawn now, in the builder window */
export const copyElement = () => copyOf()?.firstElementChild;
export const copyAt = () => ({ x: pose.x.at, y: pose.y.at });

/** the drop landed: the page now shows the part, so the copy goes */
export function dropCopy() {
  targets.length = 0;
  cornerAnimation?.cancel();
  cornerAnimation = undefined;
  cancelAnimationFrame(raf);
  raf = 0;
  clearTimeout(vanish);
  if (!frame) return;
  frame.style.visibility = "hidden";
  const c = copyOf();
  if (c) c.innerHTML = "";
}

/** the drop landed nowhere: the copy shrinks and fades where it was let go */
export function vanishCopy() {
  const c = copyOf();
  if (!c || !c.firstElementChild) return dropCopy();
  cancelAnimationFrame(raf);
  raf = 0;
  c.classList.add("wb-vanish");
  clearTimeout(vanish);
  vanish = window.setTimeout(dropCopy, VANISH_MS);
}

/** the copy is shrinking away and goes by itself */
export const isVanishing = () => !!copyOf()?.classList.contains("wb-vanish");

let cornerAnimation: Animation | undefined;
let cornerKey = "";
export function previewCorners(slot?: Join | null) {
  const copy = copyOf();
  const el = copy?.firstElementChild;
  const key = slot ? [slot.id, slot.index, Math.round(slot.pull * 32)].join("/") : "";
  if (copy && slot) {
    copy.dataset.connect = slot.vertical ? "vertical" : "horizontal";
    copy.style.setProperty("--cross", (slot.vertical ? slot.box.w : slot.box.h) + "px");
  } else copy?.removeAttribute("data-connect");
  if (!el || el.hasAttribute("data-batch") || cornerKey === key) return;
  cornerKey = key;
  cornerAnimation = animatePeer(el, { left: !!slot?.index, right: !!slot && !slot.last, dx: 0, pull: slot?.pull, vertical: slot?.vertical }, cornerAnimation);
}
