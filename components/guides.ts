/** Resize guides: while an edge is dragged it snaps to nearby edges it could line up with. */

export type Guide = { x: number | null; y: number | null };

/** the nearest candidate within `threshold` of `value`, or null */
export function nearest(value: number, candidates: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const c of candidates) if (Math.abs(c - value) <= threshold && (best === null || Math.abs(c - value) < Math.abs(best - value))) best = c;
  return best;
}

/** Edges the right and bottom of `el` may line up with, in the frame's client coordinates:
 *  the parent's content box, every other element's edges, and the widths/heights of its siblings. */
export function edgeCandidates(el: Element, start: DOMRect): { xs: number[]; ys: number[] } {
  const doc = el.ownerDocument;
  const xs: number[] = [];
  const ys: number[] = [];
  const parent = el.parentElement;
  if (parent) {
    const r = parent.getBoundingClientRect();
    const cs = doc.defaultView!.getComputedStyle(parent);
    xs.push(r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth));
    ys.push(r.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth));
    for (const sib of parent.children) {
      if (sib === el || !sib.hasAttribute("data-wb-id")) continue;
      const b = sib.getBoundingClientRect();
      if (b.width) xs.push(start.left + b.width);
      if (b.height) ys.push(start.top + b.height);
    }
  }
  for (const other of doc.querySelectorAll("[data-wb-id]")) {
    if (other === el || el.contains(other) || other.contains(el)) continue;
    const b = other.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    xs.push(b.left, b.right);
    ys.push(b.top, b.bottom);
  }
  return { xs: xs.filter((x) => x > start.left + 4), ys: ys.filter((y) => y > start.top + 4) };
}
