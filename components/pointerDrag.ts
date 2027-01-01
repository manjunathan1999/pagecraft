import { useSyncExternalStore } from "react";
import type { NodeType, WNode } from "@/lib/types";

/** a part from the library (made once per drag, so the preview is the part that lands) or an element already on the page */
export type DragSource = { kind: "part"; type: NodeType; make: () => WNode } | { kind: "node"; type: NodeType; id: string };

/** What the canvas does with a drag passing over it. Points are in the builder window's coordinates. */
export type DropHost = {
  /** shows where a drop here would land; the receiving container's name, or null where nothing would take it */
  hover: (x: number, y: number, src: DragSource, from: { x: number; y: number }) => string | null;
  /** lands the drag; false where nothing would take it */
  drop: (x: number, y: number, src: DragSource) => boolean;
  /** the drag is over; `landed` when its drop was taken */
  clear: (landed: boolean) => void;
  /** scrolls the page while the pointer is near the canvas's top or bottom edge; true when it moved */
  edgeScroll: (x: number, y: number) => boolean;
};
export const dropHost: { current: DropHost | null } = { current: null };
/** the modifier keys held during the drag: Ctrl/⌘ turns snapping off, Shift forces flow and Alt duplicates existing nodes */
export const dragMods = { ctrl: false, alt: false, shift: false };

export type Ghost = { icon: string; label: string; x: number; y: number; target: string | null };

let ghost: Ghost | null = null;
const listeners = new Set<() => void>();
const show = (g: Ghost | null) => {
  ghost = g;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** what is being dragged and where; null when nothing is */
export const useGhost = () => useSyncExternalStore(subscribe, () => ghost, () => null);

/** pointer travel before a press becomes a drag */
const START_PX = 5;
/** a touch rests this long before it picks something up, so a swipe still scrolls */
const HOLD_MS = 350;
const HOLD_SLOP_PX = 8;

let session: { cancel: () => void } | null = null;

type Press = Pick<PointerEvent, "pointerId" | "pointerType" | "button" | "clientX" | "clientY" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;
/** a press that started inside a frame: its window gets the events, and its points need moving into the builder's */
export type FrameOrigin = { win: Window; capture: Element; toHost: (x: number, y: number) => { x: number; y: number } };

/** Follows a press that may become a drag. Past START_PX (on touch: after resting HOLD_MS, unless
 *  `touchNow`) it asks the canvas where it would land. Escape, or letting go anywhere the canvas
 *  does not take it, cancels. A press that never moves stays a click. */
export function pressToDrag(e: Press & { currentTarget: EventTarget | null }, source: DragSource, look: { icon: string; label: string }, opts: { touchNow?: boolean; frame?: FrameOrigin } = {}) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  session?.cancel();
  let src = source;
  if (src.kind === "part") {
    const make = src.make;
    let made: WNode | null = null;
    src = { ...src, make: () => (made ??= make()) };
  }
  dragMods.ctrl = e.ctrlKey || e.metaKey;
  dragMods.alt = e.altKey;
  dragMods.shift = e.shiftKey;
  const frame = opts.frame;
  const win = frame?.win ?? window;
  const el = (frame?.capture ?? e.currentTarget) as Element;
  const id = e.pointerId;
  const touch = e.pointerType === "touch";
  const at = (ev: Press) => (frame ? frame.toHost(ev.clientX, ev.clientY) : { x: ev.clientX, y: ev.clientY });
  const { x: sx, y: sy } = at(e);
  let x = sx;
  let y = sy;
  let active = false;
  let travelled = false;
  let ready = !touch || !!opts.touchNow;
  let raf = 0;
  let dirty = false;
  /* in the builder the canvas frame stops taking the pointer; a press inside the frame keeps it */
  const root = frame ? win.document.documentElement : document.documentElement;
  const pressAttr = frame ? "data-wb-pressing" : "data-pressing";
  const dragAttr = frame ? "data-wb-dragging" : "data-dragging";
  /* Escape pressed while focus is inside a frame; sandboxed frames refuse listeners */
  const wins = [window, ...[...document.querySelectorAll("iframe")].map((f) => f.contentWindow).filter((w): w is Window => !!w)];
  const forWins = (fn: (w: Window) => void) => {
    for (const w of wins) {
      try {
        fn(w);
      } catch {
        /* a cross-origin (sandboxed) frame */
      }
    }
  };

  const update = () => {
    const target = dropHost.current?.hover(x, y, src, { x: sx, y: sy }) ?? null;
    show({ ...look, x, y, target });
  };
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const scrolled = dropHost.current?.edgeScroll(x, y);
    if (dirty || scrolled) { dirty = false; update(); }
  };
  const capture = () => {
    try {
      el.setPointerCapture(id);
    } catch {
      /* the element may already be gone; the window listeners still follow the pointer */
    }
  };
  const begin = () => {
    if (active) return;
    active = true;
    /* inside a frame, capturing at the press would aim the click at the capturing element, not the one pressed */
    if (frame) capture();
    root.setAttribute(dragAttr, "");
    if (touch) navigator.vibrate?.(8);
    update();
    raf = requestAnimationFrame(tick);
  };
  const hold = ready
    ? 0
    : window.setTimeout(() => {
        ready = true;
        begin();
      }, HOLD_MS);

  const mods = (ev: PointerEvent | KeyboardEvent) => {
    dragMods.ctrl = ev.ctrlKey || ev.metaKey;
    dragMods.alt = ev.altKey;
    dragMods.shift = ev.shiftKey;
  };
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    mods(ev);
    ({ x, y } = at(ev));
    const dist = Math.hypot(x - sx, y - sy);
    if (dist >= START_PX) travelled = true;
    if (active) { dirty = true; return; }
    if (!ready) {
      if (dist > HOLD_SLOP_PX) end(false);
      return;
    }
    if (dist >= START_PX) begin();
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    mods(ev);
    ({ x, y } = at(ev));
    // Flush the final pointer position before committing the drop.
    if (active) update();
    end(true);
  };
  const cancelled = (ev: PointerEvent) => {
    if (ev.pointerId === id) end(false);
  };
  const key = (ev: KeyboardEvent) => {
    if (ev.key === "Control" || ev.key === "Meta" || ev.key === "Alt" || ev.key === "Shift") {
      mods(ev);
      if (active) update();
      return;
    }
    if (ev.type === "keyup" || ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopPropagation();
    end(false);
  };
  const noScroll = (ev: TouchEvent) => {
    if (active) ev.preventDefault();
  };
  const noMenu = (ev: Event) => ev.preventDefault();

  function end(commit: boolean) {
    clearTimeout(hold);
    cancelAnimationFrame(raf);
    win.removeEventListener("pointermove", move);
    win.removeEventListener("pointerup", up);
    win.removeEventListener("pointercancel", cancelled);
    win.removeEventListener("touchmove", noScroll);
    win.removeEventListener("contextmenu", noMenu, true);
    forWins((w) => w.removeEventListener("keydown", key, true));
    forWins((w) => w.removeEventListener("keyup", key, true));
    root.removeAttribute(pressAttr);
    root.removeAttribute(dragAttr);
    try {
      if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
    } catch {
      /* already released */
    }
    session = null;
    if (!active) return;
    const host = dropHost.current;
    // A stationary palette press is still a normal click-to-add.
    if (commit && src.kind === "part" && !touch && !travelled) {
      host?.clear(false);
      show(null);
      return;
    }
    const landed = commit && !!host?.drop(x, y, src);
    host?.clear(landed);
    show(null);
    /* the click that follows the release must not add the part a second time, or select what is under it */
    const swallow = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    forWins((w) => w.addEventListener("click", swallow, { capture: true, once: true }));
    setTimeout(() => forWins((w) => w.removeEventListener("click", swallow, true)), 0);
  }

  if (!frame) capture();
  root.setAttribute(pressAttr, "");
  win.addEventListener("pointermove", move);
  win.addEventListener("pointerup", up);
  win.addEventListener("pointercancel", cancelled);
  win.addEventListener("touchmove", noScroll, { passive: false });
  if (touch) win.addEventListener("contextmenu", noMenu, true);
  forWins((w) => w.addEventListener("keydown", key, true));
  forWins((w) => w.addEventListener("keyup", key, true));
  session = { cancel: () => end(false) };
  if (src.kind === "part" && !touch) begin();
}
