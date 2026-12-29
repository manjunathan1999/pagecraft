"use client";

import type { Bp, WNode } from "@/lib/types";
import { BPS } from "@/lib/types";
import { bpOfWidth, currentPage, useStore } from "@/lib/store";
import { findNode } from "@/lib/tree";

export function useSelected() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const selection = useStore((s) => s.selection);
  const width = useStore((s) => s.width);
  const root = currentPage({ project, pageId }).root;
  const nodes = selection.map((id) => findNode(root, id)).filter((n): n is WNode => !!n);
  return { nodes, first: nodes[0] as WNode | undefined, ids: nodes.map((n) => n.id), bp: bpOfWidth(width), project };
}

/** set (or with undefined, clear) one property at one breakpoint on every selected element */
export function setStyle(ids: string[], bp: Bp, prop: string, value: string | undefined) {
  useStore.getState().updateNodes(
    ids,
    (n) => {
      const m = (n.styles[bp] ??= {});
      if (value === undefined || value === "") delete m[prop];
      else m[prop] = value;
      if (!Object.keys(m).length) delete n.styles[bp];
    },
    `style:${ids.join(",")}:${bp}:${prop}`,
  );
}

export function setStyles(ids: string[], bp: Bp, decls: Record<string, string>) {
  useStore.getState().updateNodes(ids, (n) => {
    const m = (n.styles[bp] ??= {});
    for (const [k, v] of Object.entries(decls)) {
      if (v === "" || v === "none") delete m[k];
      else m[k] = v;
    }
    if (!Object.keys(m).length) delete n.styles[bp];
  });
}

/** the value the property inherits from smaller breakpoints (shown as a placeholder) */
export function inherited(n: WNode, bp: Bp, prop: string): string | undefined {
  let v: string | undefined;
  for (const b of BPS) {
    if (b === bp) break;
    v = n.styles[b]?.[prop] ?? v;
  }
  return v;
}

export const BP_LABEL: Record<Bp, string> = { base: "Mobile (base)", md: "Tablet ≥768", lg: "Desktop ≥1280" };
