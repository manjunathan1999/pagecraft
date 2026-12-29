import type { Project } from "./types";
import { walk } from "./tree";

/** one arrow of the page flow: every part on `from` that links to `to` */
export type FlowLink = { from: string; to: string; labels: string[] };

/** the links between the project's pages; links to the page itself or to deleted pages are left out */
export function pageLinks(project: Project): FlowLink[] {
  const ids = new Set(project.pages.map((p) => p.id));
  const out = new Map<string, FlowLink>();
  for (const page of project.pages) {
    walk(page.root, (n) => {
      const to = n.props.pageId;
      if (!to || to === page.id || !ids.has(to)) return;
      const key = `${page.id}>${to}`;
      const link = out.get(key) ?? { from: page.id, to, labels: [] };
      link.labels.push(n.props.text?.trim() || n.props.ariaLabel?.trim() || n.name);
      out.set(key, link);
    });
  }
  return [...out.values()];
}

export type Box = { x: number; y: number; w: number; h: number };

/** An arrow from card `a` to card `b` as an SVG path. Cards side by side are joined edge to edge;
 *  cards further apart on one row arc over the cards between (forward) or under them (back);
 *  otherwise the arrow leaves and enters by the facing top or bottom edges. `bend` shifts the
 *  arrow sideways, so a link and its way back do not overlap. */
export function arrowPath(a: Box, b: Box, gap: number, bend = 0): string {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x;
  const sameRow = Math.abs(bc.y - ac.y) < Math.min(a.h, b.h) / 2;
  const c = (n: number) => Math.round(n * 10) / 10;
  if (sameRow && Math.abs(dx) <= a.w / 2 + b.w / 2 + gap * 1.5) {
    const s = Math.sign(dx) || 1;
    const p1 = { x: s > 0 ? a.x + a.w : a.x, y: ac.y + bend };
    const p2 = { x: s > 0 ? b.x : b.x + b.w, y: bc.y + bend };
    const k = Math.max(16, Math.abs(p2.x - p1.x) / 2);
    return `M${c(p1.x)},${c(p1.y)} C${c(p1.x + s * k)},${c(p1.y)} ${c(p2.x - s * k)},${c(p2.y)} ${c(p2.x)},${c(p2.y)}`;
  }
  if (sameRow) {
    const up = dx > 0;
    const p1 = { x: ac.x + bend, y: up ? a.y : a.y + a.h };
    const p2 = { x: bc.x + bend, y: up ? b.y : b.y + b.h };
    const lift = (up ? -1 : 1) * Math.min(160, 48 + Math.abs(dx) * 0.15);
    return `M${c(p1.x)},${c(p1.y)} C${c(p1.x)},${c(p1.y + lift)} ${c(p2.x)},${c(p2.y + lift)} ${c(p2.x)},${c(p2.y)}`;
  }
  const s = Math.sign(bc.y - ac.y);
  const p1 = { x: ac.x + bend, y: s > 0 ? a.y + a.h : a.y };
  const p2 = { x: bc.x + bend, y: s > 0 ? b.y : b.y + b.h };
  const k = Math.max(32, Math.abs(p2.y - p1.y) / 2);
  return `M${c(p1.x)},${c(p1.y)} C${c(p1.x)},${c(p1.y + s * k)} ${c(p2.x)},${c(p2.y - s * k)} ${c(p2.x)},${c(p2.y)}`;
}
