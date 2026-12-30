"use client";

import { locked } from "./selection";
import { create } from "zustand";
import { produce, type Draft } from "immer";
import type { Bp, NodeType, Page, Project, WNode } from "./types";
import { canContain } from "./types";
import { cloneFresh, duplicateNodes, findNode, findParent, insertNode, moveNode, nudgeOrder, removeNodes, uid, wrapNodes } from "./tree";
import { makePage, TEMPLATES } from "./templates";

/** undo depth */
export const HISTORY_MAX = 100;
/** edits with the same key inside this window become one undo step (slider drags, typing) */
const COALESCE_MS = 800;

export const DEVICE_WIDTHS = { mobile: 375, tablet: 768, desktop: 1280 } as const;
export const bpOfWidth = (w: number): Bp => (w >= 1280 ? "lg" : w >= 768 ? "md" : "base");

export type LeftTab = "add" | "layers" | "tokens" | "templates" | "a11y" | "site";
export type RightTab = "style" | "effects" | "motion" | "css";
export type View = "canvas" | "flow";

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 2;
const ZOOM_STOPS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
/** the next zoom stop in or out from the scale shown now */
export function zoomStep(scale: number, dir: 1 | -1): number {
  if (dir > 0) return ZOOM_STOPS.find((z) => z > scale + 0.001) ?? ZOOM_MAX;
  return ZOOM_STOPS.findLast((z) => z < scale - 0.001) ?? ZOOM_MIN;
}

type State = {
  project: Project;
  pageId: string;
  selection: string[];
  hoverId: string | null;
  past: Project[];
  future: Project[];
  lastKey: string | null;
  lastAt: number;
  clipboard: WNode[];
  width: number;
  previewTheme: "project" | "light" | "dark";
  play: boolean;
  /** canvas zoom; null fits the page's width into the canvas */
  zoom: number | null;
  /** the scale the canvas shows now, whether fitted or zoomed */
  scale: number;
  view: View;
  /** drops land where they are let go ("free"), or slot into the layout ("flow") */
  place: "free" | "flow";
  leftTab: LeftTab;
  rightTab: RightTab;
  toast: { text: string; tone: "info" | "error" } | null;
  /** when autosave last wrote the project to localStorage */
  savedAt: number | null;
  /** the last session has been restored (the builder renders only after this) */
  hydrated: boolean;
};

type Actions = {
  setProject: (p: Project) => void;
  /** swap in another project as one undoable step */
  replaceProject: (p: Project) => void;
  update: (recipe: (d: Draft<Project>) => void, key?: string) => void;
  updateRoot: (recipe: (root: Draft<WNode>) => void, key?: string) => void;
  updateNodes: (ids: string[], recipe: (n: Draft<WNode>) => void, key?: string) => void;
  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  setHover: (id: string | null) => void;
  addNode: (node: WNode, at?: { parentId: string; index: number }) => void;
  moveTo: (id: string, parentId: string, index: number) => void;
  removeSelection: () => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  paste: () => void;
  groupSelection: () => void;
  nudge: (dir: -1 | 1) => void;
  undo: () => void;
  redo: () => void;
  setPage: (id: string) => void;
  addPage: (name: string) => void;
  removePage: (id: string) => void;
  setWidth: (w: number) => void;
  setPreviewTheme: (t: State["previewTheme"]) => void;
  setPlay: (v: boolean) => void;
  setZoom: (z: number | null) => void;
  setView: (v: View) => void;
  setPlace: (p: State["place"]) => void;
  setLeftTab: (t: LeftTab) => void;
  setRightTab: (t: RightTab) => void;
  showToast: (text: string, tone?: "info" | "error") => void;
};

export type Store = State & Actions;

const initial = TEMPLATES.find((t) => t.key === "landing")!.make();

export const currentPage = (s: Pick<State, "project" | "pageId">): Page => s.project.pages.find((p) => p.id === s.pageId) ?? s.project.pages[0];

/** where a new part of `type` goes when no drop target is given: into the selected container,
 *  else after the selection in the nearest ancestor that may hold it, else at the end of the
 *  page's <main> (or the page itself). Null when nothing may hold it. */
export function defaultTarget(root: WNode, selection: string[], type: NodeType): { parentId: string; index: number } | null {
  const sel = selection[0] ? findNode(root, selection[0]) : null;
  if (sel && !sel.props.magnetic && !sel.props.composite && sel.type !== "tabs" && canContain(sel.type, type)) return { parentId: sel.id, index: sel.children.length };
  for (let cur = sel; cur; ) {
    const parent = findParent(root, cur.id);
    if (!parent) break;
    if (!parent.props.magnetic && !parent.props.composite && canContain(parent.type, type)) return { parentId: parent.id, index: parent.children.findIndex((c) => c.id === cur!.id) + 1 };
    cur = parent;
  }
  const main = root.children.find((c) => c.type === "section" && c.props.tag === "main");
  const host = main ?? root;
  return canContain(host.type, type) ? { parentId: host.id, index: host.children.length } : null;
}

/** a list item with no list to go into arrives in a list of its own */
const placeable = (node: WNode): WNode => (node.type === "listitem" ? { id: uid(), type: "list", name: "List", props: {}, styles: {}, children: [node] } : node);

export const useStore = create<Store>()((set, get) => {
  const commit = (next: Project, key?: string, extra: Partial<State> = {}) => {
    const s = get();
    if (next === s.project) return;
    const now = Date.now();
    const merge = !!key && key === s.lastKey && now - s.lastAt < COALESCE_MS;
    set({
      project: next,
      past: merge ? s.past : [...s.past, s.project].slice(-HISTORY_MAX),
      future: [],
      lastKey: key ?? null,
      lastAt: now,
      ...extra,
    });
  };
  const pageIndex = () => {
    const s = get();
    const i = s.project.pages.findIndex((p) => p.id === s.pageId);
    return i < 0 ? 0 : i;
  };
  const withRoot = (recipe: (root: Draft<WNode>) => void) => produce(get().project, (d) => recipe(d.pages[pageIndex()].root));

  return {
    project: initial,
    pageId: initial.pages[0].id,
    selection: [],
    hoverId: null,
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,
    clipboard: [],
    width: DEVICE_WIDTHS.desktop,
    previewTheme: "project",
    play: false,
    zoom: null,
    scale: 1,
    view: "canvas",
    place: "free",
    leftTab: "add",
    rightTab: "style",
    toast: null,
    savedAt: null,
    hydrated: false,

    setProject: (p) => set({ project: p, pageId: p.pages[0].id, selection: [], past: [], future: [], lastKey: null }),
    replaceProject: (p) => commit(p, undefined, { pageId: p.pages[0].id, selection: [] }),
    update: (recipe, key) => commit(produce(get().project, recipe), key),
    updateRoot: (recipe, key) => commit(withRoot(recipe), key),
    updateNodes: (ids, recipe, key) =>
      commit(
        withRoot((root) => {
          for (const id of ids) {
            const n = findNode(root as WNode, id) as Draft<WNode> | null;
            if (n) recipe(n);
          }
        }),
        key,
      ),

    select: (ids) => set({ selection: ids }),
    toggleSelect: (id) => {
      const sel = get().selection;
      set({ selection: sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id] });
    },
    setHover: (id) => set({ hoverId: id }),

    addNode: (node, at) => {
      const root = currentPage(get()).root;
      let target = at ?? defaultTarget(root, get().selection, node.type);
      let put = node;
      const host = target && findNode(root, target.parentId);
      if (!host || !canContain(host.type, node.type)) {
        put = placeable(node);
        target = at ?? defaultTarget(root, get().selection, put.type);
      }
      if (!target) return;
      const { parentId, index } = target;
      const next = withRoot((r) => {
        insertNode(r as WNode, parentId, index, put);
      });
      commit(next, undefined, { selection: [node.id] });
    },
    moveTo: (id, parentId, index) => !locked(currentPage(get()).root,id) && !locked(currentPage(get()).root,parentId) && commit(withRoot((r) => void moveNode(r as WNode, id, parentId, index))),
    removeSelection: () => {
      const root = currentPage(get()).root;
      const ids = get().selection.filter((id) => id !== root.id && !locked(root,id));
      if (!ids.length) return;
      commit(withRoot((r) => void removeNodes(r as WNode, ids)), undefined, { selection: [] });
    },
    duplicateSelection: () => {
      let fresh: string[] = [];
      const ids = get().selection.filter((id) => id !== currentPage(get()).root.id);
      if (!ids.length) return;
      const next = withRoot((r) => {
        fresh = duplicateNodes(r as WNode, ids);
      });
      commit(next, undefined, { selection: fresh });
    },
    copySelection: () => {
      const root = currentPage(get()).root;
      const nodes = get().selection.map((id) => findNode(root, id)).filter((n): n is WNode => !!n && n.id !== root.id);
      set({ clipboard: nodes.map((n) => structuredClone(n)) });
      if (nodes.length) get().showToast(`Copied ${nodes.length} element${nodes.length > 1 ? "s" : ""}`);
    },
    paste: () => {
      const clip = get().clipboard;
      if (!clip.length) return;
      const root = currentPage(get()).root;
      const copies = clip.map(cloneFresh).map((c) => (defaultTarget(root, get().selection, c.type) ? c : placeable(c)));
      const target = defaultTarget(root, get().selection, copies[0].type);
      if (!target) return;
      const next = withRoot((r) => {
        copies.forEach((c, i) => insertNode(r as WNode, target.parentId, target.index + i, c));
      });
      commit(next, undefined, { selection: copies.map((c) => c.id) });
    },
    groupSelection: () => {
      let wrapper: string | null = null;
      const next = withRoot((r) => {
        wrapper = wrapNodes(r as WNode, get().selection);
      });
      if (!wrapper) {
        get().showToast("Only siblings can be grouped", "error");
        return;
      }
      commit(next, undefined, { selection: [wrapper] });
    },
    nudge: (dir) => {
      const id = get().selection[0];
      if (id && !locked(currentPage(get()).root,id)) commit(withRoot((r) => void nudgeOrder(r as WNode, id, dir)));
    },

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      set({ project: prev, past: s.past.slice(0, -1), future: [s.project, ...s.future], lastKey: null, pageId: prev.pages.some((p) => p.id === s.pageId) ? s.pageId : prev.pages[0].id });
      if(currentPage(get()).device!==currentPage(s).device) get().setPage(get().pageId);
    },
    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      set({ project: next, past: [...s.past, s.project], future: s.future.slice(1), lastKey: null, pageId: next.pages.some((p) => p.id === s.pageId) ? s.pageId : next.pages[0].id });
      if(currentPage(get()).device!==currentPage(s).device) get().setPage(get().pageId);
    },

    setPage: (id) => {
      const device=get().project.pages.find(p=>p.id===id)?.device;
      set({pageId:id,selection:[],...(device ? {width:device==="phone"?412:1280,zoom:null}: {})});
    },
    addPage: (name) => {
      const page = makePage(name);
      const taken = new Set(get().project.pages.map((p) => p.slug));
      if (taken.has(page.slug)) page.slug = `${page.slug}-${uid().slice(0, 4)}`;
      commit(produce(get().project, (d) => void d.pages.push(page)), undefined, { pageId: page.id, selection: [] });
    },
    removePage: (id) => {
      const s = get();
      if (s.project.pages.length < 2) return;
      const next = produce(s.project, (d) => {
        d.pages = d.pages.filter((p) => p.id !== id);
      });
      commit(next, undefined, { pageId: s.pageId === id ? next.pages[0].id : s.pageId, selection: [] });
    },

    setWidth: (w) => set({ width: Math.round(Math.min(2560, Math.max(320, w))) }),
    setPreviewTheme: (t) => set({ previewTheme: t }),
    setPlay: (v) => set(v ? { play: true, view: "canvas" } : { play: false }),
    setZoom: (z) => set({ zoom: z === null ? null : Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) }),
    setView: (v) => set(v === "flow" ? { view: v, play: false } : { view: v }),
    setPlace: (p) => set({ place: p }),
    setLeftTab: (t) => set({ leftTab: t }),
    setRightTab: (t) => set({ rightTab: t }),
    showToast: (text, tone = "info") => set({ toast: { text, tone } }),
  };
});
