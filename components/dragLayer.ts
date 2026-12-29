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
#wb-copy[data-fixed] > * { width: var(--w) !important; height: var(--h) !important; min-width: 0 !important; max-width: none !important; }
#wb-copy[data-join] > * { transition: border-radius 130ms; }
#wb-copy[data-join~="left"] > * { border-top-left-radius: 5px; border-bottom-left-radius: 5px; }
#wb-copy[data-join~="right"] > * { border-top-right-radius: 5px; border-bottom-right-radius: 5px; }
#wb-copy.wb-vanish { transition: opacity ${VANISH_MS}ms cubic-bezier(.3, 0, .8, .15), scale ${VANISH_MS}ms cubic-bezier(.3, 0, .8, .15); opacity: 0 !important; scale: .6; }
</style><style>@layer base { #wb-copy[data-fit] > * { width: fit-content; } }</style></head><body><div id="wb-copy"></div></body></html>`;

/** text the copy takes from where it sits in the page: colour, type and alignment are inherited */
const INHERITED = ["color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "text-transform"] as const;

type Spring = { v: number; at: number; to: number };
const spring = (v: number): Spring => ({ v: 0, at: v, to: v });
function step(s: Spring, c: typeof CARRY, dt: number) {
  const a = (-c.stiffness * (s.at - s.to) - c.damping * s.v) / c.mass;
  s.v += a * dt;
  s.at += s.v * dt;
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
  const dt = Math.min(0.032, (t - (last || t)) / 1000 || 1 / 60);
  last = t;
  step(pose.x, CARRY, dt);
  step(pose.y, CARRY, dt);
  step(pose.scale, LOOK, dt);
  step(pose.fade, LOOK, dt);
  paint();
  const still = [pose.x, pose.y, pose.scale, pose.fade].every((s) => s.at === s.to && !s.v);
  raf = still ? 0 : requestAnimationFrame(tick);
}
const run = () => {
  if (raf) return;
  last = 0;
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
  c.removeAttribute("data-join");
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
  pose.x.to = x;
  pose.y.to = y;
  pose.scale.to = bin ? 0.84 : 1;
  pose.fade.to = bin ? 0.4 : 1;
  run();
}

/** puts the copy at (x, y) at once */
export function jumpCopy(x: number, y: number) {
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
export const copyAt = () => ({ x: pose.x.at, y: pose.y.at });

/** the drop landed: the page now shows the part, so the copy goes */
export function dropCopy() {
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

export function previewCorners(slot?: { index:number; last:boolean } | null) {
  const copy=copyOf();
  if (!slot) copy?.removeAttribute("data-join");
  else copy?.setAttribute("data-join", [slot.index>0?"left":"", slot.last?"":"right"].join(" ").trim());
}
