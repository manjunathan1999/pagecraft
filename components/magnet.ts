import { findNode, findParent, makeNode, removeNodes } from "@/lib/tree";
import type { Bp, WNode } from "@/lib/types";
import { elOf, type Rect } from "./dnd";
import { isFree, placeFree, unfree } from "./freePlace";

// Coordinates along the connection axis. Lists run vertically, controls horizontally.
type Peer = { id: string; at: number; length: number };
type Row = { id: string; start: number; peers: Peer[]; vertical: boolean };
export type Join = Row & { index: number; left: number; top: number; box: Rect; last: boolean; pull: number };
const GAP = 3;
const MAIN = 44;
const CROSS = 24;

// Use layout offsets, never the animated screen positions, for hit testing.
function measure(n: WNode, el: Element, moving: string | null): Row | null {
  const peers: Peer[] = [];
  const vertical = n.type === "list";
  const bounds = el.getBoundingClientRect();
  let start = vertical ? bounds.top : bounds.left;
  if (!n.props.magnetic) {
    return { id: n.id, start, vertical, peers: [{ id: n.id, at: start, length: bounds.width }] };
  }
  for (const child of n.children) {
    if (child.id === moving) continue;
    const item = elOf(el.ownerDocument, child.id) as HTMLElement | null;
    if (!item?.offsetWidth) return null;
    const rect = item.getBoundingClientRect();
    peers.push({ id: child.id, at: start + (vertical ? item.offsetTop : item.offsetLeft), length: vertical ? rect.height : rect.width });
  }
  if (!peers.length) return null;
  if (n.children[0]?.id === moving) start = peers[0].at;
  return { id: n.id, start, peers, vertical };
}

export function departure(root: WNode, id: string, doc: Document) {
  const row = findParent(root, id);
  if (!row?.props.magnetic) return null;
  const el = elOf(doc, row.id);
  const parent = el?.parentElement;
  if (!el || !parent?.clientWidth) return null;
  const layout = measure(row, el, id);
  if (!layout) return null;
  const r = parent.getBoundingClientRect();
  const bounds = el.getBoundingClientRect();
  return { ...layout,
    left: 100 * ((layout.vertical ? bounds.left : layout.start) - r.left - parent.clientLeft + parent.scrollLeft) / parent.clientWidth,
    top: (layout.vertical ? layout.start : bounds.top) - r.top - parent.clientTop + parent.scrollTop,
  };
}

type Departure = ReturnType<typeof departure>;

export function magnet(parent: WNode, host: HTMLElement, bp: Bp, type: string, moving: string | null, box: Rect) {
  const vertical = type === "listitem";
  if (!vertical && type !== "button" && type !== "chip") return null;
  const frame = host.getBoundingClientRect();
  const ox = frame.left + host.clientLeft - host.scrollLeft;
  const oy = frame.top + host.clientTop - host.scrollTop;
  const origin = vertical ? oy : ox;
  const length = vertical ? box.h : box.w;
  const pointer = vertical ? box.y : box.x;
  let best: Join | null = null;
  let distance = 1;
  for (const n of parent.children) {
    if (n.id === moving || n.props.locked || !isFree(n, bp)) continue;
    const items = n.props.magnetic ? n.children : [n];
    if (!items.length || items.some(c => c.type !== type || c.props.locked)) continue;
    const el = elOf(host.ownerDocument, n.id);
    if (!el || el.hasAttribute("data-wb-moving")) continue;
    const r = el.getBoundingClientRect();
    const cross = vertical ? box.x + box.w / 2 - r.left - r.width / 2 : box.y + box.h / 2 - r.top - r.height / 2;
    if (!r.width || Math.abs(cross) >= CROSS) continue;
    const row = measure(n, el, moving);
    if (!row) continue;
    const { peers } = row;
    const total = peers.reduce((sum, item) => sum + item.length + GAP, length);
    if (!vertical && total > host.clientWidth) continue;
    let offset = 0;
    for (let i = 0; i <= peers.length; i++) {
      const limit = vertical ? Infinity : origin + host.clientWidth - total;
      const start = Math.max(origin, Math.min(row.start - (i ? 0 : length + GAP), limit));
      const slot = start + offset;
      // Only actual insertion slots attract. Passing the centre of a wide peer
      // must not throw the moving item a full button width ahead of the pointer.
      const score = Math.hypot((pointer - slot) / MAIN, cross / CROSS);
      if (score < distance) {
        distance = score;
        best = { ...row, start, index: i, last: i === peers.length, pull: (1 - score) ** 2.2,
          left: 100 * ((vertical ? r.left : start) - ox) / host.clientWidth,
          top: (vertical ? start : r.top) - oy,
          box: vertical ? { x: r.left, y: slot, w: r.width, h: box.h } : { x: slot, y: r.top, w: box.w, h: r.height },
        };
      }
      if (peers[i]) offset += peers[i].length + GAP;
    }
  }
  return best;
}

export function joinRow(root: WNode, parentId: string, node: WNode, join: Join, bp: Bp, source: Departure, rest: WNode[] = []) {
  const parent = findNode(root, parentId)!;
  const old = findParent(root,node.id);
  if (old) removeNodes(root,[node.id]);
  const at = parent.children.findIndex(c=>c.id===join.id);
  const target = parent.children[at];
  const row = target.props.magnetic ? target : makeNode("container","Connected controls",{magnetic:true},[target],
    {display:"inline-flex", "align-items":"stretch", gap:GAP + "px", "max-width":"100%", "flex-wrap":"wrap"});
  if (row !== target) {
    unfree(target);
    parent.children[at] = row;
  }
  const run = [node, ...rest];
  for (const item of run) {
    unfree(item);
    if (!join.vertical) {
      const style = item.styles[bp] ??= {};
      style.height = style["min-height"] = Math.round(join.box.h) + "px";
    }
  }
  (row.styles[bp] ??= {}).gap = GAP + "px";
  row.children.splice(join.index,0,...run);
  placeFree(row,bp,Number(join.left.toFixed(3)),Math.round(join.top));
  if (old && old.id !== row.id) dissolve(root, old, bp, source);
  return row.id;
}

export function dissolve(root: WNode, row: WNode, active: Bp, source: Departure) {
  if (!row.props.magnetic) return;
  if (source?.id === row.id && isFree(row, active)) {
    placeFree(row, active, Number(source.left.toFixed(3)), Math.round(source.top));
  }
  if (row.children.length > 1 || (row.type === "list" && row.children.length)) return;
  const p = findParent(root,row.id);
  if (!p) return;
  const child = row.children[0];
  if (child) for (const bp of ["base","md","lg"] as const) {
    const style = row.styles[bp];
    if (style?.position==="absolute") placeFree(child,bp,parseFloat(style.left),parseFloat(style.top));
  }
  p.children.splice(p.children.indexOf(row),1,...row.children);
}

// Preview only. Layout, history and exported styles remain untouched until commit.
type Pose = { left: boolean; right: boolean; dx: number; vertical?: boolean; pull?: number };
const neutral: Pose = { left: false, right: false, dx: 0 };

function poseFrame(el: Element, pose: Pose) {
  const css = el.ownerDocument.defaultView!.getComputedStyle(el);
  // Interpolating 999px directly would leave a pill visually unchanged until the final frame.
  const limit = Math.min(el.clientWidth, el.clientHeight) / 2;
  const inner = el.classList.contains("wb-chip") ? 4 : 8;
  const radius = (value: string, joined: boolean) => {
    const outer = value.endsWith("px") ? Math.min(limit, parseFloat(value)) : limit;
    return (joined ? outer + (inner - outer) * (pose.pull ?? 1) : outer) + "px";
  };
  return {
    translate: pose.vertical ? "0px " + pose.dx + "px" : pose.dx + "px",
    borderTopLeftRadius: radius(css.borderTopLeftRadius, pose.left),
    borderBottomLeftRadius: radius(css.borderBottomLeftRadius, pose.vertical ? pose.right : pose.left),
    borderTopRightRadius: radius(css.borderTopRightRadius, pose.vertical ? pose.left : pose.right),
    borderBottomRightRadius: radius(css.borderBottomRightRadius, pose.right),
  };
}

// Sample the reference gap spring (k=700, c=42, m=0.55) once. This spring is
// overdamped, so the space opens quickly without overshooting the final slot.
const spring = (() => {
  const discriminant = Math.sqrt(42 ** 2 - 4 * 700 * 0.55);
  const slow = (-42 + discriminant) / 1.1;
  const fast = (-42 - discriminant) / 1.1;
  const samples = Array.from({length: 33}, (_, i) => {
    const t = i / 100;
    return i === 32 ? 1 : +(1 + (fast * Math.exp(slow * t) - slow * Math.exp(fast * t)) / (slow - fast)).toFixed(5);
  });
  return "linear(" + samples.join(",") + ")";
})();

function easing(doc: Document) {
  return doc.defaultView?.CSS.supports("animation-timing-function", spring) ? spring : "cubic-bezier(.18,.8,.25,1)";
}

export function animatePeer(el: Element, pose: Pose, prior?: Animation) {
  const start = { ...poseFrame(el, neutral), translate: el.ownerDocument.defaultView!.getComputedStyle(el).translate };
  prior?.cancel();
  el.setAttribute("data-wb-preview", "");
  const end = poseFrame(el, pose);
  const reduced = el.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return el.animate([start, end], {
    duration: reduced ? 0 : 320,
    easing: easing(el.ownerDocument),
    fill: "forwards",
  });
}

export function previewGap(d: Document) {
  let key = "";
  const animations = new Map<Element, Animation>();
  return (join: Join | null, source: Departure = null) => {
    const next = [source?.id, join?.id, join?.index, join?.start, Math.round((join?.pull ?? 0) * 32)].join("/");
    if (key === next) return;
    key = next;
    const poses = new Map<Element, Pose>();
    function layout(row: Row, insert?: Join) {
      let x = row.start;
      for (const [i, peer] of row.peers.entries()) {
        if (insert && i === insert.index) x += (row.vertical ? insert.box.h : insert.box.w) + GAP;
        const el = elOf(d, peer.id);
        if (el) poses.set(el, {
          left: i > 0 || insert?.index === 0,
          right: i < row.peers.length - 1 || !!insert?.last,
          dx: x - peer.at,
          vertical: row.vertical,
          pull: insert && (i === insert.index || i === insert.index - 1) ? insert.pull : 1,
        });
        x += peer.length + GAP;
      }
    }
    if (source && source.id !== join?.id) layout(source);
    if (join) layout(join, join);
    for (const [el, animation] of animations) {
      if (poses.has(el)) continue;
      const start = { ...poseFrame(el, neutral), translate: d.defaultView!.getComputedStyle(el).translate };
      animation.cancel();
      animations.delete(el);
      el.removeAttribute("data-wb-preview");
      if (d.defaultView && !d.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.animate([start, poseFrame(el, neutral)], {duration: 320, easing: easing(d)});
      }
    }
    for (const [el, pose] of poses) animations.set(el, animatePeer(el, pose, animations.get(el)));
  };
}
