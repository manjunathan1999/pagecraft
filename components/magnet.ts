import { findNode, findParent, makeNode, removeNodes } from "@/lib/tree";
import type { Bp, WNode } from "@/lib/types";
import { elOf, type Rect } from "./dnd";
import { isFree, placeFree, unfree } from "./freePlace";

export type Join = { id: string; index: number; left: number; top: number; box: Rect; shift: string[]; last: boolean };
const GAP = 2;

// Only free siblings can join. Normal website content stays in document flow.
export function magnet(parent: WNode, host: HTMLElement, bp: Bp, type: string, moving: string | null, box: Rect, scale: number) {
  if (type !== "button" && type !== "chip") return null;
  const frame = host.getBoundingClientRect();
  const origin = frame.left + host.clientLeft - host.scrollLeft;
  let best: Join | null = null;
  let distance = 14 / scale;
  for (const n of parent.children) {
    if (n.id === moving || n.props.locked || !isFree(n,bp)) continue;
    const items = n.props.magnetic ? n.children : [n];
    if (!items.length || items.some(c => c.type !== type || c.id === moving || c.props.locked)) continue;
    const el = elOf(host.ownerDocument,n.id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || r.width + GAP + box.w > host.clientWidth) continue;
    const dy = Math.abs(box.y + box.h/2 - r.top - r.height/2);
    if (dy > distance) continue;
    let slot = r.left - box.w - GAP;
    for (let i=0;i<=items.length;i++) {
      const next = i < items.length ? elOf(host.ownerDocument,items[i].id) as HTMLElement | null : null;
      if (i > 0) slot = next ? r.left + next.offsetLeft : r.right + GAP;
      const score = Math.hypot(box.x-slot,dy);
      const start = i ? r.left : slot;
      if (score >= distance || start < origin || start+r.width+GAP+box.w > origin+host.clientWidth) continue;
      distance = score;
      best = {id:n.id,index:i,last:i===items.length,left:100*(start-origin)/host.clientWidth,
        top:r.top-frame.top-host.clientTop+host.scrollTop,
        box:{x:slot,y:r.top,w:box.w,h:r.height},shift:i ? items.slice(i).map(c=>c.id) : []};
    }
  }
  return best;
}

export function joinRow(root: WNode, parentId: string, node: WNode, join: Join, bp: Bp) {
  const parent = findNode(root,parentId)!;
  const old = findParent(root,node.id);
  if (old) removeNodes(root,[node.id]);
  const at = parent.children.findIndex(c=>c.id===join.id);
  const target = parent.children[at];
  const row = target.props.magnetic ? target : makeNode("container","Connected controls",{magnetic:true},[target],
    {display:"inline-flex", "align-items":"stretch", gap:"2px", "max-width":"100%", "flex-wrap":"wrap"});
  if (row !== target) {
    unfree(target);
    parent.children[at] = row;
  }
  unfree(node);
  row.children.splice(join.index,0,node);
  placeFree(row,bp,Number(join.left.toFixed(3)),Math.round(join.top));
  if (old) dissolve(root,old);
  return row.id;
}

export function dissolve(root: WNode, row: WNode) {
  if (!row.props.magnetic || row.children.length > 1) return;
  const p = findParent(root,row.id);
  if (!p) return;
  const child = row.children[0];
  if (child) for (const bp of ["base","md","lg"] as const) {
    const style = row.styles[bp];
    if (style?.position==="absolute") placeFree(child,bp,parseFloat(style.left),parseFloat(style.top));
  }
  p.children.splice(p.children.indexOf(row),1,...row.children);
}

// Animate the prospective insertion without changing the geometry used for hit testing.
export function previewGap(d:Document) {
  let key = "";
  let animations: Animation[] = [];
  return (join:Join|null) => {
    const next = join ? join.id + "/" + join.index : "";
    if (key===next) return;
    key=next;
    for (const animation of animations) animation.cancel();
    animations=[];
    if (!join) return;
    const duration = d.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240;
    for(const id of join.shift) {
      const el = elOf(d,id);
      if (el) animations.push(el.animate([{translate:"0px"},{translate:`${join.box.w+GAP}px`}],{duration,easing:"cubic-bezier(.2,1.35,.35,1)",fill:"forwards"}));
    }
  };
}
