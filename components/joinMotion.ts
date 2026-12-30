import { elOf } from "./dnd";
import { copyAt, copyElement } from "./dragLayer";
import type { Join } from "./magnet";

const SETTLE_MS = 340;
const corners = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"] as const;

function radii(el: Element) {
  const css = el.ownerDocument.defaultView!.getComputedStyle(el);
  return corners.map(key => Math.min(parseFloat(css[key]) || 0, el.clientWidth / 2, el.clientHeight / 2));
}

export type JoinFrame = { x: number; y: number; corners: number[] };

// Capture the last painted pose before the iframe replaces its nodes. A single
// store commit keeps undo and export correct even if another drag interrupts.
export function captureJoin(doc: Document, join: Join, id: string | null, wrap: HTMLElement, scale: number) {
  const frames = new Map<string, JoinFrame>();
  const copy = copyElement();
  if (copy) {
    const at = copyAt();
    const r = wrap.getBoundingClientRect();
    const x=(at.x-r.left)/scale, y=(at.y-r.top)/scale;
    if(id) frames.set(id,{x,y,corners:radii(copy)});
    else {
      const base=copy.getBoundingClientRect();
      const ratio=copy.clientWidth?base.width/copy.clientWidth:1;
      for(const el of copy.querySelectorAll("[data-wb-id]")){
        if(el.querySelector("[data-wb-id]"))continue;
        const rect=el.getBoundingClientRect();
        frames.set(el.getAttribute("data-wb-id")!,{x:x+(rect.left-base.left)/ratio,y:y+(rect.top-base.top)/ratio,corners:radii(el)});
      }
    }
  }
  for (const peer of join.peers) {
    const el = elOf(doc, peer.id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    frames.set(peer.id, {x: r.x, y: r.y, corners: radii(el)});
  }
  return frames;
}

// The incoming control keeps travelling during release while both facing
// corners finish rounding together. No duplicate element remains on the canvas.
export function settleJoin(doc: Document, frames: Map<string, JoinFrame>) {
  const animations: Animation[] = [];
  for (const [id, start] of frames) {
    const el = elOf(doc, id);
    if (!el) continue;
    const to = el.getBoundingClientRect();
    const end = radii(el);
    const dx = start.x - to.left, dy = start.y - to.top;
    if (Math.hypot(dx, dy) < 0.25 && end.every((v, i) => Math.abs(v - start.corners[i]) < 0.1)) continue;
    const keyframes = Array.from({length: 35}, (_, i) => {
      const t = i / 100;
      // Analytic residual displacement of the 620 / 38 / 0.7 carry spring.
      const alpha = 38 / 1.4;
      const omega = Math.sqrt(620 / 0.7 - alpha * alpha);
      const rest = i === 34 ? 0 : Math.exp(-alpha * t) * (Math.cos(omega * t) + alpha / omega * Math.sin(omega * t));
      const key: Keyframe = {translate: (dx * rest) + "px " + (dy * rest) + "px"};
      corners.forEach((corner, j) => {
        key[corner] = (end[j] + (start.corners[j] - end[j]) * rest) + "px";
      });
      return key;
    });
    animations.push(el.animate(keyframes, {id: "join-settle", duration: SETTLE_MS}));
  }
  return animations;
}
