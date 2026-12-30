import type { Bp, NodeType, StyleMap, WNode } from "@/lib/types";
import { BPS } from "@/lib/types";
import { nearest, type Guide } from "./guides";
import type { Rect } from "./dnd";

/** Free placement: a part lands where it is let go, as `position: absolute` inside the container
 *  under the pointer. `left` is a percentage of the container's width, so it follows the width;
 *  `top` is in px, and the container grows (`min-height`) to keep it inside. */

/** containers a part can be placed freely inside */
const FREE_PARENTS = new Set<NodeType>(["page", "section", "container"]);
/** parts that always go into the layout: whole sections, and list items (they belong in a list) */
const FLOW_ONLY = new Set<NodeType>(["page", "section", "listitem"]);
export const canPlaceFreely = (type: NodeType, parentType: NodeType) => !FLOW_ONLY.has(type) && FREE_PARENTS.has(parentType);

/** the value in effect at `bp`: set there, or at the nearest smaller breakpoint */
export function styleAt(n: WNode, bp: Bp, prop: string): string | undefined {
  for (let i = BPS.indexOf(bp); i >= 0; i--) {
    const v = n.styles[BPS[i]]?.[prop];
    if (v !== undefined && v !== "") return v;
  }
  return undefined;
}
export const isFree = (n: WNode, bp: Bp) => styleAt(n, bp, "position") === "absolute";

/** the max-width free placement adds so the part does not run past the container's right edge */
const FREE_MAX = /^calc\(100% - [\d.]+%\)$/;

export type Spot = { join?: import('./magnet').Join | null; distance?: string; left: number; top: number; box: Rect; guide: Guide };

/** Where a part whose top-left corner is wanted at `at` (frame coordinates) lands inside `parent`.
 *  Its edges and middle snap to the container's content edges and middle and to the other children's
 *  edges and middles, within `threshold`, unless `snap` is off. */
export function freeSpot(parent: HTMLElement, at: { x: number; y: number }, size: { w: number; h: number }, skip: string | null, snap: boolean, threshold: number): Spot {
  const r = parent.getBoundingClientRect();
  const ox = r.left + parent.clientLeft - parent.scrollLeft;
  const oy = r.top + parent.clientTop - parent.scrollTop;
  const W = parent.clientWidth || 1;
  let x = at.x - ox;
  let y = at.y - oy;
  const guide: Guide = { x: null, y: null };
  const peers: Rect[] = [];
  let distance: string | undefined;
  if (snap) {
    const cs = parent.ownerDocument.defaultView!.getComputedStyle(parent);
    const xs = [parseFloat(cs.paddingLeft), W / 2, W - parseFloat(cs.paddingRight)];
    const ys = [parseFloat(cs.paddingTop),parent.clientHeight/2,parent.clientHeight-parseFloat(cs.paddingBottom)];
    for (const c of [...parent.children].flatMap(el =>
      el.querySelector(":scope > [data-wb-moving]") ? [...el.children] : [el])) {
      const id = c.getAttribute("data-wb-id");
      if (!id || id === skip || c.hasAttribute("data-wb-moving")) continue;
      const b = c.getBoundingClientRect();
      if (!b.width && !b.height) continue;
      peers.push({x:b.left-ox,y:b.top-oy,w:b.width,h:b.height});
      xs.push(b.left - ox, b.left - ox + b.width / 2, b.right - ox);
      ys.push(b.top - oy, b.top - oy + b.height / 2, b.bottom - oy);
    }
    const best = (v: number, len: number, lines: number[]) => {
      let out: { line: number; at: number } | null = null;
      for (const a of len ? [0, len / 2, len] : [0]) {
        const n = nearest(v + a, lines, threshold);
        if (n !== null && (!out || Math.abs(n - v - a) < Math.abs(out.line - v - out.at))) out = { line: n, at: a };
      }
      return out;
    };
    // Match spacing even for controls of different heights on a shared centre line.
    // Preserve the chosen spacing rather than snapping it again to an unrelated edge.
    const equalGap = (horizontal: boolean) => {
      const axis = horizontal ? "x" : "y";
      const length = horizontal ? "w" : "h";
      const cross = horizontal ? "y" : "x";
      const extent = horizontal ? "h" : "w";
      const initial = horizontal ? x : y;
      const across = horizontal ? y : x;
      const limit = horizontal ? W - size.w : Infinity;
      let match: { at: number; gap: number } | undefined;
      let delta = threshold;
      for (const factor of [0, 0.5, 1]) {
        const line = peers.filter(b => Math.abs(across - b[cross] + factor * (size[extent] - b[extent])) < threshold)
          .sort((a, b) => a[axis] - b[axis]);
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1], b = line[i];
          const end = a[axis] + a[length];
          const gap = b[axis] - end;
          if (gap < 0) continue;
          const half = (gap - size[length]) / 2;
          for (const [candidate, space] of [[b[axis] + b[length] + gap, gap], [a[axis] - gap - size[length], gap], [end + half, half]]) {
            const diff = Math.abs(candidate - initial);
            if (space < 0 || candidate < 0 || candidate > limit || diff >= delta) continue;
            delta = diff;
            match = { at: candidate, gap: space };
          }
        }
      }
      return match;
    };
    const horizontal = equalGap(true);
    const vertical = equalGap(false);
    if (horizontal) x = horizontal.at;
    if (vertical) y = vertical.at;
    const gaps = [horizontal, vertical].flatMap(m => m ? [Math.round(m.gap)] : []);
    if (gaps.length) distance = "Equal gap · " + gaps.join(" × ") + " px";
    const bx = !horizontal && best(x, size.w, xs);
    const by = !vertical && best(y, size.h, ys);
    // Guides use raw coordinates. Only grid-round axes the guides leave free.
    if (!horizontal && !bx) x = Math.round(x / 4) * 4;
    if (!vertical && !by) y = Math.round(y / 4) * 4;
    if (bx) {
      x = bx.line - bx.at;
      guide.x = ox + bx.line;
    }
    if (by) {
      y = by.line - by.at;
      guide.y = oy + by.line;
    }
  }
  x = Math.max(0, Math.min(x, Math.max(0, W - size.w)));
  y = Math.max(0, y);
  if (snap && !distance) {
    const gaps = [
      ...peers.flatMap(b => [
        ...(y < b.y+b.h && y+size.h>b.y ? [x-b.x-b.w,b.x-x-size.w] : []),
        ...(x < b.x+b.w && x+size.w>b.x ? [y-b.y-b.h,b.y-y-size.h] : []),
      ]),
      x, W-x-size.w, y, parent.clientHeight-y-size.h,
    ].filter(g=>g>=0);
    if (gaps.length) distance = Math.round(Math.min(...gaps))+" px";
  }
  const left = Math.round((x / W) * 100000) / 1000;
  const top = Math.round(y);
  return { left, top, distance, box: { x: ox + (left / 100) * W, y: oy + top, w: size.w, h: size.h }, guide };
}

/** puts a node at a free spot at `bp` and up */
export function placeFree(n: WNode, bp: Bp, left: number, top: number) {
  const m: StyleMap = (n.styles[bp] ??= {});
  m.position = "absolute";
  m.left = `${left}%`;
  m.top = `${top}px`;
  delete m.right;
  delete m.bottom;
  const max = styleAt(n, bp, "max-width");
  if (!max || FREE_MAX.test(max)) m["max-width"] = `calc(100% - ${left}%)`;
}

/** takes a freely placed node back into the layout */
export function unfree(n: WNode) {
  for (const bp of BPS) {
    const m = n.styles[bp];
    if (!m) continue;
    if (m.position === "absolute") delete m.position;
    delete m.left;
    delete m.top;
    if (m["max-width"] && FREE_MAX.test(m["max-width"])) delete m["max-width"];
  }
}

/** the container must be positioned for its free children to be placed against it */
export function anchorFor(parent: WNode, bp: Bp, computedPosition: string) {
  if (computedPosition === "static") (parent.styles[bp] ??= {}).position = "relative";
}
