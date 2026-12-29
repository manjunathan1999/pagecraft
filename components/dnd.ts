import { composite, pickNode } from "@/lib/selection";
import type { NodeType, WNode } from "@/lib/types";
import { canContain } from "@/lib/types";
import { findNode, findParent } from "@/lib/tree";

export type Rect = { x: number; y: number; w: number; h: number };
/** `target` is the box of the container the drop goes into, `name` its layer name */
export type Drop = { parentId: string; index: number; name: string; target: Rect; indicator: { kind: "line" | "box"; rect: Rect } };

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
export const elOf = (doc: Document, id: string) => doc.querySelector(`[data-wb-id="${CSS.escape(id)}"]`);

/** the element that holds a container's children in the DOM */
function contentEl(el: Element, n: WNode): Element {
  if (n.type === "accordion") return el.querySelector(":scope > .wb-accordion-body") ?? el;
  if (n.type === "modal") return el.querySelector(":scope > dialog > .wb-dialog-body") ?? el;
  return el;
}

function axisOf(doc: Document, el: Element): "x" | "y" | "grid" {
  const cs = doc.defaultView!.getComputedStyle(el);
  if (cs.display.includes("grid")) return "grid";
  if (cs.display.includes("flex") && cs.flexDirection.startsWith("row")) return "x";
  return "y";
}

function indexIn(doc: Document, parent: WNode, parentEl: Element, x: number, y: number, skip: string | null): number {
  const axis = axisOf(doc, contentEl(parentEl, parent));
  let i = 0;
  for (const c of parent.children) {
    if (c.id === skip) {
      i++;
      continue;
    }
    const el = elOf(doc, c.id);
    const r = el?.getBoundingClientRect();
    if (r && (r.width || r.height)) {
      if (axis === "x" && x < r.left + r.width / 2) return i;
      if (axis === "y" && y < r.top + r.height / 2) return i;
      if (axis === "grid" && (y < r.top || (y < r.bottom && x < r.left + r.width / 2))) return i;
    }
    i++;
  }
  return parent.children.length;
}

function lineFor(doc: Document, parent: WNode, parentEl: Element, index: number, skip: string | null): Rect {
  const axis = axisOf(doc, contentEl(parentEl, parent));
  const sibs = parent.children.filter((c) => c.id !== skip);
  const at = parent.children[index]?.id === skip ? parent.children[index + 1] : parent.children[index];
  const ref = at ? elOf(doc, at.id) : sibs.length ? elOf(doc, sibs[sibs.length - 1].id) : null;
  if (!ref) {
    const r = rectOf(contentEl(parentEl, parent));
    return { x: r.x + 4, y: r.y + r.h / 2, w: Math.max(0, r.w - 8), h: 0 };
  }
  const r = rectOf(ref);
  const before = !!at;
  if (axis === "y") return { x: r.x, y: before ? r.y : r.y + r.h, w: r.w, h: 0 };
  return { x: before ? r.x : r.x + r.w, y: r.y, w: 0, h: r.h };
}

/** where a drop at (x, y) — in the page's own coordinates — of a `type` node would land.
 *  It goes into the container under the pointer, or beside it in the nearest ancestor that
 *  may hold that type (a list item finds its list; anything else steps out of a list).
 *  A point outside the page's viewport is no drop at all. */
export function dropAt(doc: Document, root: WNode, x: number, y: number, moving: string | null, type: NodeType): Drop | null {
  const win = doc.defaultView;
  if (!win || x < 0 || y < 0 || x >= win.innerWidth || y >= win.innerHeight) return null;
  let hit = doc.elementFromPoint(x, y)?.closest("[data-wb-id]") ?? null;
  if (!hit) hit = elOf(doc, root.id);
  if (hit) hit = elOf(doc, pickNode(root, hit.getAttribute("data-wb-id")!));
  if (hit) {
    const id = hit.getAttribute("data-wb-id")!;
    const row = findParent(root,id);
    if (row?.props.magnetic) hit = elOf(doc,row.id);
  }
  while (hit) {
    const id = hit.getAttribute("data-wb-id")!;
    const node = findNode(root, id);
    if (!node) return null;
    const up = hit.parentElement?.closest("[data-wb-id]") ?? null;
    if (moving && isInside(root, moving, id)) {
      hit = up;
      continue;
    }
    const r = hit.getBoundingClientRect();
    const edge = Math.min(16, Math.min(r.width, r.height) / 4);
    const nearEdge = y < r.top + edge || y > r.bottom - edge || x < r.left + edge || x > r.right - edge;
    const parent = findParent(root, id);
    if (!node.props.magnetic && !composite(node) && node.type !== "tabs" && canContain(node.type, type) && (!nearEdge || !parent)) {
      const index = indexIn(doc, node, hit, x, y, moving);
      const target = rectOf(contentEl(hit, node));
      const indicator = node.children.filter((c) => c.id !== moving).length
        ? { kind: "line" as const, rect: lineFor(doc, node, hit, index, moving) }
        : { kind: "box" as const, rect: target };
      return { parentId: node.id, index, name: node.name, target, indicator };
    }
    if (!parent) return null;
    const parentEl = elOf(doc, parent.id);
    if (!parentEl) return null;
    if (!canContain(parent.type, type)) {
      hit = up;
      continue;
    }
    const index = indexIn(doc, parent, parentEl, x, y, moving);
    return { parentId: parent.id, index, name: parent.name, target: rectOf(contentEl(parentEl, parent)), indicator: { kind: "line", rect: lineFor(doc, parent, parentEl, index, moving) } };
  }
  return null;
}

/** is `id` the node `ancestor` or somewhere inside it */
function isInside(root: WNode, ancestor: string, id: string): boolean {
  const a = findNode(root, ancestor);
  return !!a && !!findNode(a, id);
}
