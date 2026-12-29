import type { NodeProps, NodeType, WNode } from "./types";
import { canContain } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

export function makeNode(type: NodeType, name: string, props: NodeProps = {}, children: WNode[] = [], base: Record<string, string> = {}): WNode {
  return { id: uid(), type, name, props, styles: Object.keys(base).length ? { base } : {}, children };
}

export function findNode(root: WNode, id: string): WNode | null {
  if (root.id === id) return root;
  for (const c of root.children) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return null;
}

export function findParent(root: WNode, id: string): WNode | null {
  for (const c of root.children) {
    if (c.id === id) return root;
    const hit = findParent(c, id);
    if (hit) return hit;
  }
  return null;
}

/** ids from the root down to `id`, inclusive */
export function pathTo(root: WNode, id: string): string[] {
  if (root.id === id) return [root.id];
  for (const c of root.children) {
    const p = pathTo(c, id);
    if (p.length) return [root.id, ...p];
  }
  return [];
}

export const contains = (ancestor: WNode, id: string) => !!findNode(ancestor, id);

export function walk(root: WNode, fn: (n: WNode, depth: number, parent: WNode | null) => void, depth = 0, parent: WNode | null = null) {
  fn(root, depth, parent);
  for (const c of root.children) walk(c, fn, depth + 1, root);
}

/** a deep copy with fresh ids, so a duplicate never shares identity with its source.
 *  JSON rather than structuredClone: `n` may be an immer draft (a Proxy), which cannot be cloned. */
export function cloneFresh(n: WNode): WNode {
  const copy = JSON.parse(JSON.stringify(n)) as WNode;
  const renew = (x: WNode): WNode => ({ ...x, id: uid(), children: x.children.map(renew) });
  return renew(copy);
}

/** Mutating helpers, meant for immer drafts. Each returns whether it changed anything. */
export function insertNode(root: WNode, parentId: string, index: number, node: WNode): boolean {
  const parent = findNode(root, parentId);
  if (!parent || !canContain(parent.type, node.type)) return false;
  parent.children.splice(Math.max(0, Math.min(index, parent.children.length)), 0, node);
  return true;
}

export function removeNodes(root: WNode, ids: string[]): WNode[] {
  const removed: WNode[] = [];
  for (const id of ids) {
    if (id === root.id) continue;
    const parent = findParent(root, id);
    if (!parent) continue;
    const i = parent.children.findIndex((c) => c.id === id);
    removed.push(...parent.children.splice(i, 1));
  }
  return removed;
}

/** moves `id` into `parentId` at `index` (index counted before removal); refuses to nest a node in itself */
export function moveNode(root: WNode, id: string, parentId: string, index: number): boolean {
  const node = findNode(root, id);
  const target = findNode(root, parentId);
  if (!node || !target || id === root.id || contains(node, parentId) || !canContain(target.type, node.type)) return false;
  const from = findParent(root, id)!;
  const fromIndex = from.children.findIndex((c) => c.id === id);
  from.children.splice(fromIndex, 1);
  const at = from.id === target.id && fromIndex < index ? index - 1 : index;
  target.children.splice(Math.max(0, Math.min(at, target.children.length)), 0, node);
  return true;
}

/** duplicates each node right after itself; returns the new ids */
export function duplicateNodes(root: WNode, ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const parent = findParent(root, id);
    if (!parent) continue;
    const i = parent.children.findIndex((c) => c.id === id);
    const copy = cloneFresh(parent.children[i]);
    parent.children.splice(i + 1, 0, copy);
    out.push(copy.id);
  }
  return out;
}

/** wraps sibling nodes in a new container at the position of the first one */
export function wrapNodes(root: WNode, ids: string[]): string | null {
  const parents = ids.map((id) => findParent(root, id));
  const parent = parents[0];
  if (!parent || parents.some((p) => p?.id !== parent.id) || !canContain(parent.type, "container")) return null;
  const idx = ids.map((id) => parent.children.findIndex((c) => c.id === id)).sort((a, b) => a - b);
  const moved = idx.map((i) => parent.children[i]);
  const wrapper = makeNode("container", "Group", {composite:true}, moved, { display: "flex", "flex-direction": "column", gap: "var(--space-4)" });
  for (let k = idx.length - 1; k >= 0; k--) parent.children.splice(idx[k], 1);
  parent.children.splice(idx[0], 0, wrapper);
  return wrapper.id;
}

/** moves a node one step among its siblings */
export function nudgeOrder(root: WNode, id: string, dir: -1 | 1): boolean {
  const parent = findParent(root, id);
  if (!parent) return false;
  const i = parent.children.findIndex((c) => c.id === id);
  const j = i + dir;
  if (j < 0 || j >= parent.children.length) return false;
  [parent.children[i], parent.children[j]] = [parent.children[j], parent.children[i]];
  return true;
}
