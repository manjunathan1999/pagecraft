"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { bpOfWidth, currentPage, useStore, ZOOM_MAX, ZOOM_MIN, zoomStep } from "@/lib/store";
import { captureJoin, settleJoin, type JoinFrame } from "./joinMotion";
import { previewColors, previewController, prototypeCss } from "./prototype";
import { departure, dissolve, joinRow, magnet, previewGap } from "./magnet";
import { layoutSelection, selectionHTML, type Layout } from "./arrange";
import { locked, pickNode } from "@/lib/selection";
import { pageCss } from "@/lib/css";
import { TYPE_ICON } from "@/lib/library";
import { buildEl, documentHtml, toHtml, usesIcons } from "@/lib/render";
import { RUNTIME_JS } from "@/lib/runtime";
import { googleFontsHref, ICON_FONT_HREF } from "@/lib/tokens";
import { cloneFresh, findNode, findParent, insertNode, makeNode, moveNode } from "@/lib/tree";
import { BPS, type Bp, type WNode } from "@/lib/types";
import { dropAt, elOf, type Drop, type Rect } from "./dnd";
import { isFree, anchorFor, canPlaceFreely, freeSpot, placeFree, unfree, type Spot } from "./freePlace";
import { previewCorners, carry, copySize, dropCopy, inherit, isVanishing, jumpCopy, liftCopy, shapeCopy, vanishCopy } from "./dragLayer";
import { dragMods, dropHost, pressToDrag, useGhost, type DragSource } from "./pointerDrag";
import { edgeCandidates, nearest, type Guide } from "./guides";
import { handleKey } from "./shortcuts";
import { IconButton } from "./ui";

type FrameWin = Window & { initSite?: (d: Document) => void };
type WbDoc = Document & { __wb?: { selectTab: (tab: Element, focus: boolean) => void } };

const TEXT_EDITABLE = new Set(["heading", "text", "button", "link", "chip"]);
const PAD = 16;
/** how close to the canvas's top or bottom edge a drag starts scrolling the page */
const EDGE_ZONE = 56;
/** a cancelled element's copy glides back to its place for this long before the element shows again */
const RETURN_MS = 220;
const snap = (v: number) => Math.max(4, Math.round(v / 4) * 4);
/** an HTML element of the canvas frame (it has its own `HTMLElement`, so `instanceof` here fails) */
const isHtml = (el: Element | null | undefined): el is HTMLElement => !!el && el instanceof (el.ownerDocument.defaultView?.HTMLElement ?? HTMLElement);
/** while typing, Space types; on the builder's own controls it presses them */
const TYPING = 'input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"]';
const CONTROLS = `${TYPING}, button, a[href], summary, [role="button"], [role="tab"], [role="treeitem"]`;

/** which accordions, dialogs and tabs are open, so swapping the body keeps them as they were */
function snapshotUi(doc: Document) {
  const open = [...doc.querySelectorAll("details[open][data-wb-id]")].map((d) => d.getAttribute("data-wb-id")!);
  const dialogs = [...doc.querySelectorAll("dialog[open]")].map((d) => ({ id: d.id, modal: d.matches(":modal") }));
  const tabs = [...doc.querySelectorAll('[role="tab"][aria-selected="true"]')].map((t) => t.id);
  return { open, dialogs, tabs };
}
function restoreUi(doc: WbDoc, ui: ReturnType<typeof snapshotUi>) {
  for (const id of ui.open) {
    const d = elOf(doc, id);
    if (d instanceof HTMLDetailsElement) d.open = true;
  }
  for (const t of ui.tabs) {
    const tab = doc.getElementById(t);
    if (tab && doc.__wb) doc.__wb.selectTab(tab, false);
  }
  for (const d of ui.dialogs) {
    const dlg = doc.getElementById(d.id);
    if (!(dlg instanceof HTMLDialogElement) || dlg.open) continue;
    if (d.modal) dlg.showModal();
    else dlg.show();
  }
}

/** a selection inside a closed accordion, a hidden tab or a closed dialog: bring it into view */
function reveal(doc: WbDoc, el: Element) {
  let cur: Element | null = el;
  while (cur) {
    if (cur instanceof HTMLDetailsElement && !cur.open && cur !== el) cur.open = true;
    if (cur.getAttribute("role") === "tabpanel" && (cur as HTMLElement).hidden) {
      const tab = doc.getElementById(cur.getAttribute("aria-labelledby") ?? "");
      if (tab && doc.__wb) doc.__wb.selectTab(tab, false);
    }
    if (cur instanceof HTMLDialogElement && !cur.open) cur.show();
    cur = cur.parentElement;
  }
}

export default function Canvas() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const selection = useStore((s) => s.selection);
  const width = useStore((s) => s.width);
  const play = useStore((s) => s.play);
  const previewTheme = useStore((s) => s.previewTheme);
  const zoom = useStore((s) => s.zoom);
  const ghost=useGhost();
  const [joining, setJoining] = useState(false);
  const dragging = !!ghost || joining;
  const [marquee,setMarquee]=useState<Rect|null>(null);
  const [binActive, setBinActive] = useState(false);
  const page = currentPage({ project, pageId });

  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const lastHtml = useRef("");
  const lastPlay = useRef(play);
  const lengthDrag = useRef<{y:number;length:number}|null>(null);
  const [prototype]=useState(previewController);
  const editing = useRef<string | null>(null);
  const fromCanvas = useRef(false);
  const scaleRef = useRef(1);
  /** the element a drop just put down, lit briefly once it is on the page */
  const landed = useRef<string | null>(null);
  /** where the pointer holds what is dragged, from its top-left corner, and its size (page px) */
  const lift = useRef<{ dx: number; dy: number; w: number; h: number } | null>(null);
  /** where a dragged element was picked up from, in the builder window: a cancelled drag takes it back there */
  const home = useRef<{ x: number; y: number } | null>(null);
  /** the shape a new part's copy has now: the container it would land in, and whether freely */
  const shaped = useRef<string | null>(null);
  /** the drag was let go over the parts panel, and deleted what it carried */
  const binned = useRef(false);
  /** a cancelled element on its way back; finishing it puts the element back at once */
  const returning = useRef<(() => void) | null>(null);
  /** the drop changed the project: the copy holds the spot until the page re-renders */
  const kept = useRef(false);
  /** a kept drag's leftovers (the copy, the hidden element) to clear when the dropped state renders */
  const stale = useRef(false);
  const joinStart = useRef<Map<string, JoinFrame> | null>(null);
  const finishJoin = useRef<(() => void) | null>(null);
  /** a part just placed freely: its container grows to hold it once it is on the page */
  const grow = useRef<{ id: string; parentId: string; key: string; bp: Bp } | null>(null);
  /** the last pointer position of a pan in progress */
  const panFrom = useRef<{ x: number; y: number } | null>(null);
  /** the point a zoom keeps under the pointer; the canvas's middle when null */
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const [srcDoc] = useState(() => documentHtml(project, page, { editor: true, inline: true }));
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState({ w: 1200, h: 800 });
  const [boxes, setBoxes] = useState<{ sel: (Rect & { id: string; name: string; radius: string })[]; hover: Rect | null }>({ sel: [], hover: null });
  const [dropBox, setDropBox] = useState<Drop["indicator"] | null>(null);
  const [targetBox, setTargetBox] = useState<Rect | null>(null);
  const [freeBox, setFreeSpot] = useState<Spot | null>(null);
  const [guide, setGuide] = useState<(Guide & { w: number; h: number }) | null>(null);
  /** Space held (`held`) or a pan drag under way (`grabbing`): a surface over the canvas takes the pointer */
  const [pan, setPan] = useState<{ held: boolean; grabbing: boolean } | null>(null);

  const screenH = page.device==="phone"?892:page.device==="desktop"?800:0;
  const fit = Math.max(0.1, Math.min(1, (stage.w - PAD * 2) / width,screenH?(stage.h-PAD*2-(play?0:56))/screenH:1));
  const scale = zoom ?? fit;
  const frameH = screenH || Math.max(200, (stage.h - PAD * 2) / scale);
  const left = Math.max(PAD, (stage.w - width * scale) / 2);
  const contentW = Math.max(stage.w, width * scale + PAD * 2);
  useLayoutEffect(() => {
    scaleRef.current = scale;
  }, [scale]);
  useEffect(() => {
    if (useStore.getState().scale !== scale) useStore.setState({ scale });
  }, [scale]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---- zoom keeps the point under the pointer (or the canvas's middle) where it was ---- */
  const view = useRef({ scale, left, width, scrollLeft: 0 });
  useLayoutEffect(() => {
    const prev = view.current;
    const st = stageRef.current;
    const win = frameRef.current?.contentWindow;
    if (st && win && prev.scale !== scale && prev.width === width) {
      const r = st.getBoundingClientRect();
      const a = anchor.current ?? { x: r.left + st.clientWidth / 2, y: r.top + st.clientHeight / 2 };
      const px = (a.x - r.left + prev.scrollLeft - prev.left) / prev.scale;
      const py = (a.y - r.top - PAD) / prev.scale + win.scrollY;
      st.scrollLeft = left + px * scale - (a.x - r.left);
      win.scrollTo(0, py - (a.y - r.top - PAD) / scale);
    }
    anchor.current = null;
    view.current = { scale, left, width, scrollLeft: st?.scrollLeft ?? 0 };
  }, [scale, left, width]);

  const zoomAt = (next: number, x: number, y: number) => {
    anchor.current = { x, y };
    useStore.getState().setZoom(next);
  };
  /** a wheel's worth of zoom; trackpad pinches arrive as small Ctrl + wheel steps */
  const wheelZoom = (e: WheelEvent, x: number, y: number) => {
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(scaleRef.current * Math.exp(-dy * 0.002), x, y);
  };

  const panBy = (dx: number, dy: number) => {
    const st = stageRef.current;
    if (st) st.scrollLeft -= dx;
    frameRef.current?.contentWindow?.scrollBy(0, -dy / scaleRef.current);
  };
  const startPan = (x: number, y: number) => {
    panFrom.current = { x, y };
    setPan((p) => ({ held: p?.held ?? false, grabbing: true }));
  };
  const endPan = () => {
    panFrom.current = null;
    setPan((p) => (p?.held ? { held: true, grabbing: false } : null));
  };
  /** Space pans; returns whether the key was taken */
  const spaceKey = (e: KeyboardEvent, down: boolean, inFrame: boolean): boolean => {
    if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (!down) {
      setPan((p) => (p?.grabbing ? { held: false, grabbing: true } : null));
      return false;
    }
    const t = e.target;
    if (useStore.getState().play || editing.current || (t instanceof Element && t.closest(inFrame ? TYPING : CONTROLS))) return false;
    e.preventDefault();
    if (!e.repeat) setPan((p) => ({ held: true, grabbing: p?.grabbing ?? false }));
    return true;
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => void spaceKey(e, true, false);
    const up = (e: KeyboardEvent) => void spaceKey(e, false, false);
    const blur = () => {
      panFrom.current = null;
      setPan(null);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
    // spaceKey reads live state through refs and setters only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pan?.grabbing) return;
    window.addEventListener("pointerup", endPan);
    return () => window.removeEventListener("pointerup", endPan);
  }, [pan?.grabbing]);

  /* wheel over the floor around the page: Ctrl zooms, otherwise it scrolls the page */
  useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        wheelZoom(e, e.clientX, e.clientY);
        return;
      }
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const win = frameRef.current?.contentWindow;
      if (!win) return;
      e.preventDefault();
      win.scrollBy(0, (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) / scaleRef.current);
    };
    st.addEventListener("wheel", onWheel, { passive: false });
    return () => st.removeEventListener("wheel", onWheel);
    // wheelZoom reads live state through refs only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doc = () => frameRef.current?.contentDocument as WbDoc | null | undefined;

  /* ---- drags: one real copy of what is dragged rides above every panel; the element itself steps out of the page ---- */
  useEffect(() => {
    /** a point in the builder window as a point in the page */
    const pagePoint = (x: number, y: number) => {
      const w = wrapRef.current!.getBoundingClientRect();
      return { px: (x - w.left) / scaleRef.current, py: (y - w.top) / scaleRef.current };
    };
    /** a point in the page as a point in the builder window */
    const hostPoint = (x: number, y: number) => {
      const w = wrapRef.current!.getBoundingClientRect();
      return { x: w.left + x * scaleRef.current, y: w.top + y * scaleRef.current };
    };
    const covers = (x: number, y: number) => {
      const wrap = wrapRef.current;
      const st = stageRef.current;
      if (!wrap || !st || useStore.getState().play) return false;
      const w = wrap.getBoundingClientRect();
      const s = st.getBoundingClientRect();
      return x >= Math.max(w.left, s.left) && x <= Math.min(w.right, s.right) && y >= Math.max(w.top, s.top) && y <= Math.min(w.bottom, s.bottom);
    };
    let batch: Layout | undefined;
    let source: ReturnType<typeof departure> = null;
    const overBin = (x: number, y: number) => {
      const r = document.querySelector('[data-testid="delete-zone"]')?.getBoundingClientRect();
      return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    const contentWidth = (el: Element) => {
      const cs = el.ownerDocument.defaultView!.getComputedStyle(el);
      return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    };
    /** what the copy is drawn with: the page's styles, theme and stylesheet links */
    const looks = (d: Document) => ({
      theme: d.documentElement.getAttribute("data-theme"),
      lang: d.documentElement.lang,
      links: [...new Set([...d.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href).concat(ICON_FONT_HREF))],
      scale: scaleRef.current,
    });
    /** picks up what is dragged: an element is copied as it shows and steps out of the page; a new part is drawn fresh */
    const pickUp = (d: Document, src: DragSource, from: { x: number; y: number }) => {
      finishJoin.current?.();
      returning.current?.();
      returning.current = null;
      const s = useStore.getState();
      const pg = currentPage(s);
      if (src.kind === "node") {
        const el = elOf(d, src.id);
        if (!isHtml(el)) return false;
        if ((s.selection.length>1 && s.selection.includes(src.id)) || (s.selection.length===1 && s.selection[0]===src.id && findNode(pg.root,src.id)?.props.magnetic)) {
          const owner = findParent(pg.root, src.id);
          const whole = owner?.props.magnetic && owner.children.every(c => s.selection.includes(c.id));
          batch=layoutSelection(pg.root,whole ? [owner.id] : s.selection,d);
          if (batch?.parent.props.magnetic) {
            // Lift a subset in the coordinate system of the row's parent.
            const outer = layoutSelection(pg.root,[batch.parent.id],d);
            if (!outer) return false;
            const {x,y} = outer;
            batch = {...batch, parent:outer.parent, host:outer.host, width:outer.width,
              x:batch.x+x,y:batch.y+y,items:batch.items.map(i=>({...i,x:i.x+x,y:i.y+y}))};
          }
          if(!batch) return false;
          const {items,w,h}=batch;
          const minX=Math.min(...items.map(b=>b.el.getBoundingClientRect().left));
          const top=Math.min(...items.map(b=>b.el.getBoundingClientRect().top));
          const point=pagePoint(from.x,from.y);
          lift.current={dx:point.px-minX,dy:point.py-top,w,h};
          home.current=hostPoint(minX,top);
          liftCopy({...looks(d),css:d.getElementById("wb-style")?.textContent??"",html:selectionHTML(batch),at:home.current,size:{w,h}});
          inherit(null,batch.host);
          for(const item of items) item.el.setAttribute("data-wb-moving","");
          return true;
        }
        source = departure(pg.root, src.id, d);
        /* its place in the page, without a pressed state's scale */
        const t = el.style.transform;
        el.style.transform = "none";
        const rect = el.getBoundingClientRect();
        el.style.transform = t;
        const p = pagePoint(from.x, from.y);
        lift.current = { dx: p.px - rect.left, dy: p.py - rect.top, w: el.offsetWidth, h: el.offsetHeight };
        liftCopy({ ...looks(d), css: d.getElementById("wb-style")?.textContent ?? "", html: el.outerHTML, at: hostPoint(rect.left, rect.top), size: { w: el.offsetWidth, h: el.offsetHeight } });
        inherit(null, el.parentElement);
        home.current = hostPoint(rect.left, rect.top);
        el.setAttribute("data-wb-moving", "");
        return true;
      }
      const node = src.make();
      const css = pageCss(previewColors(s.project), { ...pg, root: { ...pg.root, children: [...pg.root.children, node] } }, { editor: true });
      liftCopy({ ...looks(d), css, html: toHtml(buildEl(node, { editor: true, pages: s.project.pages, current: pg.id }), 0), at: from });
      shaped.current = null;
      shape(d, null, s.place === "free" && canPlaceFreely(node.type, "section"));
      const g = lift.current!;
      jumpCopy(from.x - g.dx * scaleRef.current, from.y - g.dy * scaleRef.current);
      return true;
    };
    /** a new part takes the shape it would land in: as wide as its content when placed freely, as its container when it goes into the layout */
    const shape = (d: Document, parentId: string | null, freely: boolean) => {
      const key = `${parentId}:${freely}`;
      if (shaped.current === key) return;
      shaped.current = key;
      const host = (parentId && elOf(d, parentId)) || d.querySelector("[data-wb-id]");
      shapeCopy(freely, host ? contentWidth(host) : 360, host);
      const { w, h } = copySize();
      /* a new part is held near its middle */
      lift.current = { dx: Math.min(w / 2, 90), dy: Math.min(h / 2, 40), w, h };
    };
    /** where a drag at (x, y) lands, and where the dragged thing's top-left corner shows (page coordinates) */
    const locate = (x: number, y: number, src: DragSource) => {
      const d = doc();
      const s = useStore.getState();
      if (!d || !wrapRef.current) return null;
      const { px, py } = pagePoint(x, y);
      const root = currentPage(s).root;
      const moving = src.kind === "node" ? src.id : null;
      let t = covers(x, y) ? (dropAt(d, root, px, py, moving, src.type) ?? (src.type === "listitem" && (src.kind === "part" || s.place === "free") ? dropAt(d, root, px, py, moving, "list") : null)) : null;
      if(batch && covers(x,y)){
        const r=batch.host.getBoundingClientRect();
        if(px<r.left || px>r.right || py<r.top) return null;
        const target={x:r.left,y:r.top,w:r.width,h:r.height};
        t={parentId:batch.parent.id,name:batch.parent.name,index:0,target,indicator:{kind:"box",rect:target}};
      }
      if(t && locked(root,t.parentId)) return null;
      const parentOf = t ? findNode(root, t.parentId) : null;
      const freely = !!t && !!parentOf && s.place === "free" && !dragMods.shift && !(src.kind==="part" && dragMods.alt) && canPlaceFreely(src.type === "listitem" ? "list" : src.type, parentOf.type);
      if (src.kind === "part" && t) shape(d, t.parentId, freely);
      const g = lift.current;
      const want = { x: px - (g?.dx ?? 0), y: py - (g?.dy ?? 0) };
      const pel = t && elOf(d, t.parentId);
      if (g && src.type === "listitem" && src.kind === "part" && freely) want.x = px - g.w / 2;
      if (!t || !freely || !isHtml(pel)) return { d, t, free: null, at: want };
      const free = freeSpot(pel, want, g ? { w: g.w, h: g.h } : { w: 0, h: 0 }, moving, !dragMods.ctrl, 7 / scaleRef.current);
      if (parentOf && !dragMods.ctrl) {
        const run = batch?.items.map(i=>findNode(root,i.id)!);
        const members = run?.flatMap(n=>n.props.magnetic ? n.children : [n]);
        const kind = members?.[0]?.type ?? src.type;
        const vertical = kind === "listitem";
        const size = {...free.box,...want};
        if (batch) {
          const length = batch.items.reduce((sum,i)=>sum+(vertical?i.h:i.w)+3,-3);
          if (vertical) size.h=length;
          else size.w=length;
        }
        if (!members || (members.every(n=>n.type===kind && !n.props.locked) && run!.every(n=>parentOf.children.includes(n)))) {
          free.join = magnet(parentOf,pel,bpOfWidth(s.width),kind,dragMods.alt ? null : moving,size);
        }
        if (free.join) {
          const { box, pull } = free.join;
          const heldX = g?.w ? px - g.dx * box.w / g.w : want.x;
          const heldY = g?.h ? py - g.dy * box.h / g.h : want.y;
          free.box = { ...box, x: heldX + (box.x - heldX) * pull, y: heldY + (box.y - heldY) * pull };
          free.guide={x:null,y:null};
          free.distance="Connect";
        }
      }
      const at = { x: free.box.x, y: free.box.y };
      if (!free.join && !free.distance?.startsWith("Equal gap")) {
        // The 4px grid applies on release. Only real alignment guides steer the carry.
        if (free.guide.x === null) at.x = want.x;
        if (free.guide.y === null) at.y = want.y;
      }
      return { d, t, free, at };
    };
    let preview: ReturnType<typeof previewGap> | undefined;
    dropHost.current = {
      hover: (x, y, src, from) => {
        const d = doc();
        if (!d || !wrapRef.current) return null;
        if (!lift.current && !pickUp(d, src, from)) return null;
        const bin = src.kind === "node" && !dragMods.alt && overBin(x, y);
        setBinActive(bin);
        const r = bin ? null : locate(x, y, src);
        const g = lift.current!;
        /* off the canvas the copy is held where it was picked up; on it, it shows where it would land */
        const at = r?.free ? hostPoint(r.at.x, r.at.y) : { x: x - g.dx * scaleRef.current, y: y - g.dy * scaleRef.current };
        preview ??= previewGap(d);
        preview(r?.free?.join ?? null, dragMods.alt ? null : source);
        previewCorners(r?.free?.join);
        carry(at.x, at.y, bin);
        setDropBox(r?.t && !r.free ? r.t.indicator : null);
        setTargetBox(r?.t?.target ?? null);
        setFreeSpot(r?.free ?? null);
        return r?.t?.name ?? null;
      },
      drop: (x, y, src) => {
        if (src.kind === "node" && overBin(x, y)) {
          if(dragMods.alt || !lift.current) return false;
          const s = useStore.getState();
          if(!batch) s.select([src.id]);
          if (source && !batch) {
            const leaving = source;
            const id = src.id;
            s.updateRoot(root => {
              const row = findNode(root, leaving.id)!;
              row.children = row.children.filter(item => item.id !== id);
              dissolve(root, row, bpOfWidth(s.width), leaving);
            });
            s.select([]);
          } else s.removeSelection();
          s.showToast("Deleted · Undo with Ctrl/⌘ Z");
          binned.current = true;
          kept.current = true;
          return true;
        }
        if (!lift.current) return false;
        const found = locate(x, y, src);
        const t = found?.t ? { ...found.t, free: found.free } : null;
        if (!t) return false;
        const s = useStore.getState();
        const before = s.project;
        const settle = () => {
          kept.current = useStore.getState().project !== before;
          return true;
        };
        const d = doc();
        const bp = bpOfWidth(s.width);
        const root = currentPage(s).root;
        const pel = d && elOf(d, t.parentId);
        const position = pel && d.defaultView ? d.defaultView.getComputedStyle(pel).position : "static";
        if (batch) {
          if(!t.free || !isHtml(pel)) return false;
          const {items,width:parentWidth,x:minX,y:top}=batch;
          const pos=t.free;
          const ids:string[]=[];
          const key="batch-"+Date.now();
          if(pos.join && d && wrapRef.current && !dragMods.alt)
            joinStart.current=captureJoin(d,pos.join,null,wrapRef.current,scaleRef.current);
          s.updateRoot(tree=>{
            const parent=findNode(tree,t.parentId)!;
            anchorFor(parent,bp,position);
            if (pos.join) {
              const join=pos.join;
              const ordered=[...items].sort((a,b)=>join.vertical?(a.y-b.y || a.x-b.x):(a.x-b.x || a.y-b.y));
              const run=ordered.flatMap(i=>{
                const node=findNode(tree,i.id)!;
                const n=dragMods.alt?cloneFresh(node):node;
                return n.props.magnetic ? n.children : [n];
              });
              if (!dragMods.alt) parent.children=parent.children.filter(c=>!items.some(i=>i.id===c.id));
              ids.push(joinRow(tree,parent.id,run[0],join,bp,null,run.slice(1)));
              return;
            }
            const owner=findParent(tree,items[0].id)!;
            const detached=owner.id!==parent.id;
            const copies=items.map(item=>{
              const original=findNode(tree,item.id)!;
              return dragMods.alt?cloneFresh(original):original;
            });
            if(detached && !dragMods.alt){
              owner.children=owner.children.filter(c=>!items.some(i=>i.id===c.id));
              dissolve(tree,owner,bp,null);
            }
            for(const [index,item] of items.entries()){
              let n=copies[index];
              if(detached && n.type==="listitem") n=makeNode("list","Connected list",{magnetic:true},[n],{width:item.w+"px",padding:"0",gap:"3px","list-style":"none"});
              if(dragMods.alt || detached) parent.children.push(n);
              placeFree(n,bp,pos.left+100*(item.x-minX)/parentWidth,pos.top+item.y-top);
              ids.push(n.id);
            }
            const height=Math.ceil(pos.top+pos.box.h);
            if(height>pel.clientHeight) (parent.styles[bp]??={})["min-height"]=height+"px";
          },key);
          s.select(ids);
          if(pos.join) grow.current={id:ids[0],parentId:t.parentId,key,bp};
          return settle();
        }
        if(src.kind==="node" && dragMods.alt){
          const copy=cloneFresh(findNode(root,src.id)!);
          src={kind:"part",type:copy.type,make:()=>copy};
          if(!t.free) unfree(copy);
        }
        if (t.free) {
          const spot = t.free;
          const id = src.kind === "part" ? null : src.id;
          const node = src.kind === "part" ? src.make() : null;
          const key = `free-${id ?? node!.id}-${Date.now()}`;
          if (spot.join) {
            const join=spot.join;
            if (d && wrapRef.current) {
              joinStart.current = captureJoin(d, join, id ?? node!.id, wrapRef.current, scaleRef.current);
            }
            let rowId="";
            s.updateRoot(r=>{
              const tree=r as WNode;
              rowId=joinRow(tree,t.parentId,node ?? findNode(tree,id!)!,join,bp,dragMods.alt ? null : source);
              anchorFor(findNode(tree,t.parentId)!,bp,position);
            },key);
            useStore.setState({selection:[id ?? node!.id]});
            grow.current={id:rowId,parentId:t.parentId,key,bp};
            return settle();
          }
          if (src.type === "listitem") {
            // Never export a loose li. A detached item becomes a one-item list.
            const item = node ?? findNode(root, id!)!;
            const list = makeNode("list", "Connected list", {magnetic: true}, [item], {
              width: Math.ceil(spot.box.w) + "px", padding: "0", gap: "3px", "list-style": "none",
            });
            placeFree(list, bp, spot.left, spot.top);
            s.updateRoot(tree => {
              const old = id && findParent(tree, id);
              if (old) {
                old.children = old.children.filter(n => n.id !== id);
                dissolve(tree, old, bp, source);
              }
              insertNode(tree, t.parentId, t.index, list);
              anchorFor(findNode(tree, t.parentId)!, bp, position);
            }, key);
            s.select([item.id]);
            grow.current = { id: list.id, parentId: t.parentId, key, bp };
            return settle();
          }
          if (node) placeFree(node, bp, spot.left, spot.top);
          s.updateRoot((r) => {
            const rr = r as WNode;
            const old = id && findParent(rr,id);
            if (node) insertNode(rr, t.parentId, t.index, node);
            else if (findParent(rr, id!)?.id !== t.parentId) moveNode(rr, id!, t.parentId, t.index);
            const n = findNode(rr, id ?? node!.id);
            if (old) dissolve(rr, old, bp, source);
            if (id && n) placeFree(n, bp, spot.left, spot.top);
            const parent = findNode(rr, t.parentId);
            if (parent) anchorFor(parent, bp, position);
          }, key);
          const placed = id ?? node!.id;
          useStore.setState({ selection: [placed] });
          grow.current = { id: placed, parentId: t.parentId, key, bp };
          return settle();
        }
        if (src.kind === "part") {
          const node = src.make();
          s.addNode(node, { parentId: t.parentId, index: t.index });
          landed.current = node.id;
          return settle();
        }
        const moved = findNode(root, src.id);
        const wasFree = !!moved && BPS.some((b) => moved.styles[b]?.position === "absolute");
        const from = findParent(root, src.id);
        const at = from?.children.findIndex((c) => c.id === src.id) ?? -1;
        if (!wasFree && from?.id === t.parentId && (t.index === at || t.index === at + 1)) return settle();
        s.updateRoot((r) => {
          const rr = r as WNode;
          const old=findParent(rr,src.id);
          moveNode(rr, src.id, t.parentId, t.index);
          if(old) dissolve(rr, old, bp, source);
          const n = findNode(rr, src.id);
          if (n && wasFree) unfree(n);
        });
        useStore.setState({ selection: [src.id] });
        landed.current = src.id;
        return settle();
      },
      clear: (ok) => {
        const d = doc();
        if(batch)previewCorners(null);
        batch=undefined;
        source=null;
        preview?.(null);
        const back = () => {
          for (const el of d?.querySelectorAll<HTMLElement>("[data-wb-moving]") ?? []) el.removeAttribute("data-wb-moving");
        };
        if (binned.current || (!ok && !home.current)) vanishCopy();
        if (!ok && home.current) {
          /* an element let go where nothing takes it goes back to its place */
          carry(home.current.x, home.current.y);
          const t = setTimeout(() => {
            dropCopy();
            back();
          }, RETURN_MS);
          returning.current = () => {
            clearTimeout(t);
            dropCopy();
            back();
          };
        } else if (!kept.current) {
          /* a drop that changed nothing: the element is where it was */
          dropCopy();
          back();
        }
        /* a drop that changed the page: the copy holds the spot until the page shows the element there */
        stale.current = kept.current;
        kept.current = false;
        setBinActive(false);
        binned.current = false;
        home.current = null;
        lift.current = null;
        shaped.current = null;
        setDropBox(null);
        setTargetBox(null);
        setFreeSpot(null);
      },
      edgeScroll: (x, y) => {
        const wrap = wrapRef.current;
        const st = stageRef.current;
        const win = frameRef.current?.contentWindow;
        if (!wrap || !st || !win) return false;
        const w = wrap.getBoundingClientRect();
        const s = st.getBoundingClientRect();
        if (x < w.left || x > w.right) return false;
        const top = Math.max(w.top, s.top);
        const bottom = Math.min(w.bottom, s.bottom);
        let v = 0;
        if (y < top + EDGE_ZONE && y > top - EDGE_ZONE) v = -(top + EDGE_ZONE - y) / EDGE_ZONE;
        else if (y > bottom - EDGE_ZONE && y < bottom + EDGE_ZONE) v = (y - bottom + EDGE_ZONE) / EDGE_ZONE;
        if (!v) return false;
        const before = win.scrollY;
        win.scrollBy(0, (Math.max(-2, Math.min(2, v)) * 16) / scaleRef.current);
        return win.scrollY !== before;
      },
    };
    return () => {
      dropHost.current = null;
    };
  }, []);

  /* ---- listeners inside the page ---- */
  const onLoad = () => {
    const d = doc();
    const win = frameRef.current?.contentWindow as FrameWin | null;
    if (!d || !win) return;
    const sc = d.createElement("script");
    sc.textContent = RUNTIME_JS;
    d.head.appendChild(sc);
    lastHtml.current = "";

    d.addEventListener("keydown", (e) => {
      if (editing.current) return;
      if (spaceKey(e, true, true)) return;
      handleKey(e);
    });
    d.addEventListener("keyup", (e) => void spaceKey(e, false, true));
    d.addEventListener(
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const w = wrapRef.current!.getBoundingClientRect();
        wheelZoom(e, w.left + e.clientX * scaleRef.current, w.top + e.clientY * scaleRef.current);
      },
      { passive: false },
    );
    const toHost = (x: number, y: number) => {
      const w = wrapRef.current!.getBoundingClientRect();
      return { x: w.left + x * scaleRef.current, y: w.top + y * scaleRef.current };
    };
    d.addEventListener("pointerdown", (e) => {
      const s = useStore.getState();
      if (s.play) return;
      if (e.button === 1) {
        e.preventDefault();
        const p = toHost(e.clientX, e.clientY);
        startPan(p.x, p.y);
        return;
      }
      if (e.button !== 0 || editing.current) return;
      /* press an element and drag it; inside the selection, the selected element is what moves */
      const hit = (e.target as Element).closest?.("[data-wb-id]");
      if (!hit) return;
      const root = currentPage(s).root;
      const raw=hit.getAttribute("data-wb-id")!;
      const background=findNode(root,raw);
      if(background && (background===root || ((background.type==="section" || background.type==="container") && !isFree(background,bpOfWidth(s.width)) && (e.shiftKey || background.props.tag==="main")))){
        const start={x:e.clientX,y:e.clientY};
        let box:Rect|null=null;
        const move=(ev:PointerEvent)=>{
          if(!box && Math.hypot(ev.clientX-start.x,ev.clientY-start.y)<5) return;
          d.documentElement.setPointerCapture(ev.pointerId);
          box={x:Math.min(start.x,ev.clientX),y:Math.min(start.y,ev.clientY),w:Math.abs(ev.clientX-start.x),h:Math.abs(ev.clientY-start.y)};
          setMarquee(box);
        };
        const done=(ev:PointerEvent)=>{
          win.removeEventListener("pointermove",move);
          win.removeEventListener("pointerup",done);
          win.removeEventListener("pointercancel",done);
          setMarquee(null);
          if(!box || ev.type==="pointercancel") return;
          const chosen:string[]=[];
          const visit=(n:WNode)=>{
            const rect=elOf(d,n.id)?.getBoundingClientRect();
            if(!rect || !rect.width || locked(root,n.id))return;
            if(n!==root && n!==background && rect.left>=box!.x && rect.top>=box!.y && rect.right<=box!.x+box!.w && rect.bottom<=box!.y+box!.h) {
              chosen.push(pickNode(root,n.id));
            } else n.children.forEach(visit);
          };
          visit(root);
          fromCanvas.current=true;
          s.select([...new Set(chosen)]);
          const swallow=(click:MouseEvent)=>click.stopImmediatePropagation();
          win.addEventListener("click",swallow,true);
          setTimeout(()=>win.removeEventListener("click",swallow,true),0);
        };
        win.addEventListener("pointermove",move);
        win.addEventListener("pointerup",done);
        win.addEventListener("pointercancel",done);
        return;
      }
      const id = pickNode(root, raw, s.selection);
      if (locked(root, raw)) {
        // Keep the click on the locked item even if the press ends over its parent.
        hit.setPointerCapture(e.pointerId);
        return;
      }
      if(s.selection.includes(id) && s.selection.length>1 && !layoutSelection(root,s.selection,d)){
        s.showToast("Select unlocked siblings to move together");
        return;
      }
      const node = id !== root.id ? findNode(root, id) : null;
      if (!node) return;
      /* a press picks the element up: it is chosen at once, as it is in the layers */
      if (!s.selection.includes(id) && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        fromCanvas.current = true;
        s.select([id]);
      }
      pressToDrag(e, { kind: "node", id, type: node.type }, { icon: TYPE_ICON[node.type], label: node.name }, { frame: { win, capture: d.documentElement, toHost } });
    });
    /* links and images would start the browser's own drag */
    d.addEventListener("dragstart", (e) => {
      if (!useStore.getState().play) e.preventDefault();
    });
    d.addEventListener("mousedown", (e) => {
      if (e.button === 1) e.preventDefault();
      // a dropdown on the page does not open while editing; clicking it selects it
      else if (!useStore.getState().play && (e.target as Element).closest?.("select")) e.preventDefault();
    });
    d.addEventListener("auxclick", (e) => {
      if (e.button === 1) e.preventDefault();
    });
    d.addEventListener("mousemove", (e) => {
      const s = useStore.getState();
      if (s.play) return;
      const id = (e.target as Element).closest?.("[data-wb-id]")?.getAttribute("data-wb-id") ?? null;
      if (id !== s.hoverId) s.setHover(id);
    });
    d.documentElement.addEventListener("mouseleave", () => useStore.getState().setHover(null));
    prototype.listen(d);
    d.addEventListener(
      "click",
      (e) => {
        const s = useStore.getState();
        const t = e.target as Element;
        const a = t.closest?.("a");
        if (s.play) {
          if(prototype.tap(t)){e.preventDefault();return;}
          const to = a?.getAttribute("data-wb-page");
          if (to && s.project.pages.some((p) => p.id === to)) {
            e.preventDefault();
            s.setPage(to);
            return;
          }
          if (a && !(a.getAttribute("href") ?? "").startsWith("#")) e.preventDefault();
          return;
        }
        if (a) e.preventDefault();
        if (t.closest?.("[data-wb-toggle], [data-wb-snack], [data-wb-segment]")) e.stopPropagation();
        if (editing.current) return;
        const raw = t.closest?.("[data-wb-id]")?.getAttribute("data-wb-id");
        if (!raw) return;
        const id = pickNode(currentPage(s).root, raw);
        fromCanvas.current = true;
        if (e.shiftKey || e.ctrlKey || e.metaKey) s.toggleSelect(id);
        else s.select([id]);
      },
      true,
    );
    d.addEventListener("submit", (e) => {
      const f = e.target as HTMLFormElement;
      if (f.getAttribute("method") !== "dialog") e.preventDefault();
    });
    d.addEventListener("dblclick", (e) => {
      const s = useStore.getState();
      if (s.play) return;
      const el = (e.target as Element).closest?.("[data-wb-id]") as HTMLElement | null;
      const id = el?.getAttribute("data-wb-id");
      const node = id ? findNode(currentPage(s).root, id) : null;
      if (id && locked(currentPage(s).root,id)) return;
      if (node && id && pickNode(currentPage(s).root, id) !== id) s.select([id]);
      if (!el || !node || !TEXT_EDITABLE.has(node.type)) return;
      if (node.props.toggle && node.props.pressed && node.props.toggledText) return;
      const label = el.querySelector<HTMLElement>(":scope > .wb-label");
      if (!label && el.querySelector(":scope > .wb-icon")) return;
      e.preventDefault();
      startEdit(label ?? el, node.id);
    });
    setReady(true);
  };

  const startEdit = (el: HTMLElement, id: string) => {
    const before = el.textContent ?? "";
    editing.current = id;
    el.contentEditable = "true";
    el.focus();
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    const sel = el.ownerDocument.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    let cancelled = false;
    const finish = () => {
      el.removeEventListener("blur", finish);
      el.removeEventListener("keydown", onKey);
      el.removeAttribute("contenteditable");
      editing.current = null;
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (cancelled) el.textContent = before;
      else if (text !== before) useStore.getState().updateNodes([id], (n) => void (n.props.text = text));
    };
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        cancelled = true;
        el.blur();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        el.blur();
      }
    };
    el.addEventListener("blur", finish);
    el.addEventListener("keydown", onKey);
  };

  /* ---- render the page into the frame ---- */
  useEffect(() => {
    const d = doc();
    const win = frameRef.current?.contentWindow as FrameWin | null;
    if (!ready || !d || !win) return;
    const style = d.getElementById("wb-style");
    if (style) style.textContent = pageCss(previewColors(project), page, { editor: true }) + prototypeCss(page,play);
    if (stale.current) {
      stale.current = false;
      for (const el of d.querySelectorAll<HTMLElement>("[data-wb-moving]")) el.removeAttribute("data-wb-moving");
      if (!isVanishing()) dropCopy();
    }
    const href = googleFontsHref(project.tokens);
    let fonts = d.getElementById("wb-fonts") as HTMLLinkElement | null;
    if (href && !fonts) {
      fonts = d.createElement("link");
      fonts.id = "wb-fonts";
      fonts.rel = "stylesheet";
      d.head.appendChild(fonts);
    }
    if (fonts && href && fonts.getAttribute("href") !== href) fonts.href = href;
    if (usesIcons(page) && !d.getElementById("wb-icons")) {
      const icons = d.createElement("link");
      icons.id = "wb-icons";
      icons.rel = "stylesheet";
      icons.href = ICON_FONT_HREF;
      d.head.appendChild(icons);
    }
    const html = d.documentElement;
    html.lang = project.lang || "en";
    const theme = previewTheme === "project" ? (project.themeMode === "system" ? null : project.themeMode) : previewTheme;
    if (theme) html.setAttribute("data-theme", theme);
    else html.removeAttribute("data-theme");
    html.toggleAttribute("data-wb-still", !play);
    if (editing.current) return;
    const body = toHtml(buildEl(page.root, { editor: true, pages: project.pages, current: page.id }), 0);
    const replay = play && !lastPlay.current;
    lastPlay.current = play;
    if (body !== lastHtml.current || replay) {
    const ui = snapshotUi(d);
    d.body.innerHTML = body;
    lastHtml.current = body;
    win.initSite?.(d);
    restoreUi(d, ui);
    }
    prototype.render(d,play);
    const start = joinStart.current;
    joinStart.current = null;
    if (start && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishJoin.current?.();
      const animations = settleJoin(d, start);
      if (animations.length) {
        setJoining(true);
        const finish = () => {
          if (finishJoin.current !== finish) return;
          finishJoin.current = null;
          for (const animation of animations) animation.cancel();
          setJoining(false);
        };
        finishJoin.current = finish;
        Promise.allSettled(animations.map(a => a.finished)).then(finish);
      }
    }
    const lit = landed.current && elOf(d, landed.current);
    landed.current = null;
    if (lit) {
      lit.setAttribute("data-wb-landed", "");
      setTimeout(() => lit.removeAttribute("data-wb-landed"), 700);
    }
    const g = grow.current;
    grow.current = null;
    const el = g && elOf(d, g.id);
    const host = g && elOf(d, g.parentId);
    if (g && isHtml(el) && isHtml(host)) {
      const cs = win.getComputedStyle(host);
      const need = Math.ceil(el.offsetTop + el.offsetHeight + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth));
      if (need > host.offsetHeight + 0.5) useStore.getState().updateNodes([g.parentId], (n) => void ((n.styles[g.bp] ??= {})["min-height"] = `${need}px`), g.key);
    }
  }, [ready, project, page, play, previewTheme]);

  /* ---- keep the selection visible ---- */
  useEffect(() => {
    const d = doc();
    if (!ready || !d || !selection[0]) return;
    const el = elOf(d, selection[0]);
    if (!el) return;
    reveal(d, el);
    if (!fromCanvas.current) el.scrollIntoView({ block: "nearest" });
    fromCanvas.current = false;
  }, [ready, selection, pageId]);

  /* ---- the overlay follows the page every frame (scrolling, animation, layout) ---- */
  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const d = doc();
      const s = useStore.getState();
      if (!d || s.play) {
        if (last !== "none") {
          last = "none";
          setBoxes({ sel: [], hover: null });
        }
        return;
      }
      const k = scaleRef.current;
      const r = (el: Element | null): Rect | null => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return b.width || b.height ? { x: b.left * k, y: b.top * k, w: b.width * k, h: b.height * k } : null;
      };
      const root = currentPage(s).root;
      const sel = s.selection
        .map((id) => {
          const el = elOf(d, id);
          const rect = r(el);
          if (!rect || !el) return null;
          const css = d.defaultView!.getComputedStyle(el);
          const radius = [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius]
            .map(value => value.endsWith("px") ? parseFloat(value) * k + "px" : value).join(" ");
          return { ...rect, id, radius, name: findNode(root, id)?.name ?? "" };
        })
        .filter((x): x is Rect & { id: string; name: string; radius: string } => !!x);
      const hover = s.hoverId && !s.selection.includes(s.hoverId) ? r(elOf(d, s.hoverId)) : null;
      const key = JSON.stringify([sel, hover]);
      if (key !== last) {
        last = key;
        setBoxes({ sel, hover });
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---- resize by the edges of a single selection ---- */
  const onResizeDown = (e: React.PointerEvent, id: string, edge: "x" | "y" | "xy" | "left" | "top") => {
    const axis = edge === "left" ? "x" : edge === "top" ? "y" : edge;
    e.preventDefault();
    e.stopPropagation();
    const d = doc();
    const el = d && elOf(d, id);
    if (!el) return;
    const start = el.getBoundingClientRect();
    const ox = e.clientX;
    const oy = e.clientY;
    const target = e.target as Element;
    target.setPointerCapture(e.pointerId);
    const bp = bpOfWidth(useStore.getState().width);
    const edges = edgeCandidates(el, start);
    const parent = (el as HTMLElement).offsetParent;
    const origin = parent?.getBoundingClientRect();
    const startLeft = start.left - (origin?.left ?? 0) - (parent?.clientLeft ?? 0) + (parent?.scrollLeft ?? 0);
    const top = start.top - (origin?.top ?? 0) - (parent?.clientTop ?? 0) + (parent?.scrollTop ?? 0);
    const move = (ev: PointerEvent) => {
      const k = scaleRef.current;
      const reverseX = edge === "left", reverseY = edge === "top";
      const dx = (ev.clientX - ox) / k, dy = (ev.clientY - oy) / k;
      const gx = axis !== "y" && !ev.altKey ? nearest((reverseX ? start.left : start.right) + dx, edges.xs, 6 / k) : null;
      const gy = axis !== "x" && !ev.altKey ? nearest((reverseY ? start.top : start.bottom) + dy, edges.ys, 6 / k) : null;
      const rawW = gx === null ? snap(start.width + (reverseX ? -dx : dx)) : Math.round(reverseX ? start.right - gx : gx - start.left);
      const rawH = gy === null ? snap(start.height + (reverseY ? -dy : dy)) : Math.round(reverseY ? start.bottom - gy : gy - start.top);
      const w = Math.max(4, Math.min(rawW, reverseX ? start.width + startLeft : Infinity));
      const h = Math.max(4, Math.min(rawH, reverseY ? start.height + top : Infinity));
      setGuide({ x: gx, y: gy, w: axis !== "y" ? w : Math.round(start.width), h: axis !== "x" ? h : Math.round(start.height) });
      useStore.getState().updateNodes(
        [id],
        (n) => {
          const m = (n.styles[bp] ??= {});
          if (axis !== "y") {
            m.width = `${w}px`;
            m["max-width"] = "100%";
          }
          if (axis !== "x") m.height = `${h}px`;
          if (reverseX && parent?.clientWidth) placeFree(n, bp, 100 * (startLeft + start.width - w) / parent.clientWidth, top);
          if (reverseY && parent?.clientWidth) placeFree(n, bp, 100 * startLeft / parent.clientWidth, top + start.height - h);
        },
        `resize-${id}`,
      );
    };
    const up = () => {
      setGuide(null);
      target.removeEventListener("pointermove", move as EventListener);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move as EventListener);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const root = page.root;
  const one = boxes.sel.length === 1 && boxes.sel[0].id !== root.id ? boxes.sel[0] : null;
  const oneNode = one ? findNode(root, one.id) : null;
  const connected = !!one && !!findParent(root, one.id)?.props.magnetic;
  const freeControl = oneNode && isFree(oneNode, bpOfWidth(width)) && ["button", "chip", "fab"].includes(oneNode.type);
  /* small elements keep most of their area for pressing and dragging */
  const handle = one ? Math.round(Math.max(12, Math.min(24, Math.min(one.w, one.h) / 2))) : 16;
  const pct = Math.round(scale * 100);
  const px = (r: Rect) => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });

  return (
    <div className="relative h-full w-full">
      {ghost && home.current && !dragMods.alt && (
        <div data-testid="delete-zone" className={`pointer-events-none absolute bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full border px-5 py-3 text-sm transition-colors ${binActive ? "bg-ui-error text-ui-on-error" : "border-ui-error bg-ui-surface text-ui-error"}`}>Drop to delete</div>
      )}
      <div ref={stageRef} className="ui-stage no-scrollbar relative h-full w-full overflow-x-auto overflow-y-hidden" data-testid="stage" onScroll={(e) => void (view.current.scrollLeft = e.currentTarget.scrollLeft)}>
        <div
          className="relative h-full"
          style={{ width: contentW }}
          onPointerDown={(e) => {
            if (e.button === 1 && !play) {
              e.preventDefault();
              startPan(e.clientX, e.clientY);
            }
          }}
        >
          <div ref={wrapRef} className="absolute overflow-hidden rounded-[16px] shadow-ui-1" style={{ left, top: PAD, width: width * scale, height: frameH * scale }}>
            {/* oxlint-disable-next-line react/iframe-missing-sandbox -- the editor must script and measure this same-origin frame; it only ever holds generated markup and user CSS, never user JS */}
            <iframe
              ref={frameRef}
              title="Page canvas"
              srcDoc={srcDoc}
              onLoad={onLoad}
              data-testid="canvas-frame"
              className="block border-0 bg-ui-surface"
              style={{ width, height: frameH, transform: `scale(${scale})`, transformOrigin: "0 0" }}
            />
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {marquee && <div className="absolute border border-ui-primary bg-ui-primary/15" style={px(marquee)} />}
              {boxes.hover && !marquee && !dragging && !connected && <div className="absolute rounded-[2px] outline-1 outline-ui-selection outline-dashed" style={{ left: boxes.hover.x, top: boxes.hover.y, width: boxes.hover.w, height: boxes.hover.h }} />}
              {!dragging && boxes.sel.map((b) => (
                <div key={b.id} className="absolute outline-2 outline-ui-selection outline-solid" style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: b.radius, outlineOffset: 3 }} />
              ))}
              {targetBox && dropBox?.kind === "line" && <div data-testid="drop-target" className="absolute rounded-[8px] bg-ui-primary/5 outline-1 outline-ui-primary outline-dashed" style={px(targetBox)} />}
              {freeBox?.distance?.startsWith("Equal gap") && <div data-testid="snap-hint" className="absolute rounded-full bg-ui-primary px-2 py-1 text-xs text-ui-on-primary" style={{left:freeBox.box.x*scale,top:Math.max(0,freeBox.box.y*scale-30)}}>{freeBox.distance}</div>}
              {freeBox?.guide.x != null && <div data-testid="guide-x" className="absolute top-0 bottom-0 w-px bg-ui-guide" style={{ left: freeBox.guide.x * scale }} />}
              {freeBox?.guide.y != null && <div data-testid="guide-y" className="absolute right-0 left-0 h-px bg-ui-guide" style={{ top: freeBox.guide.y * scale }} />}
              {dropBox &&
                (dropBox.kind === "box" ? (
                  <div data-testid="drop-target" className="absolute rounded-[8px] bg-ui-primary/15 outline-2 outline-ui-primary outline-dashed" style={px(dropBox.rect)} />
                ) : (
                  <div data-testid="drop-line" className="absolute rounded-full bg-ui-primary" style={{ left: dropBox.rect.x * scale - 2, top: dropBox.rect.y * scale - 2, width: Math.max(4, dropBox.rect.w * scale + 4), height: Math.max(4, dropBox.rect.h * scale + 4) }} />
                ))}
              {guide?.x != null && <div data-testid="guide-x" className="absolute top-0 bottom-0 w-px bg-ui-guide" style={{ left: guide.x * scale }} />}
              {guide?.y != null && <div data-testid="guide-y" className="absolute right-0 left-0 h-px bg-ui-guide" style={{ top: guide.y * scale }} />}
              {guide && one && (
                <div data-testid="size-label" className="absolute rounded-full bg-ui-guide px-2 py-[2px] text-[12px] font-medium text-ui-on-guide tabular-nums" style={{ left: one.x + one.w + 8, top: one.y + one.h + 8 }}>
                  {guide.w} × {guide.h}
                </div>
              )}
            </div>
            {one && oneNode && !connected && !dragging && !locked(root,one.id) && (
              <div className="pointer-events-none absolute" style={{ left: one.x, top: one.y, width: one.w, height: one.h }}>
                {!freeControl && <div className="absolute left-0 rounded-md bg-ui-primary px-1.5 py-0.5 text-[10px] font-medium text-ui-on-primary" style={{ top: one.y >= 28 ? -26 : one.h + handle + 2 }} data-testid="selection-label">
                  <span className="block max-w-[160px] truncate">{one.name}</span>
                </div>}
                {(freeControl ? (["x", "y", "left", "top"] as const) : (["x", "y", "xy"] as const)).map((axis) => (
                  <div
                    key={axis}
                    role="presentation"
                    title="Drag to resize"
                    onPointerDown={(e) => onResizeDown(e, one.id, axis)}
                    className="pointer-events-auto absolute flex touch-none items-center justify-center"
                    data-testid={`resize-${axis}`}
                    style={{
                      width: handle,
                      height: handle,
                      cursor: axis === "x" || axis === "left" ? "ew-resize" : axis === "y" || axis === "top" ? "ns-resize" : "nwse-resize",
                      left: axis === "left" ? 2 - handle : axis === "y" || axis === "top" ? `calc(50% - ${handle / 2}px)` : `calc(100% - 2px)`,
                      top: axis === "top" ? 2 - handle : axis === "x" || axis === "left" ? `calc(50% - ${handle / 2}px)` : `calc(100% - 2px)`,
                    }}
                  >
                    {freeControl ? (
                      <span className="pointer-events-none absolute rounded-full border border-ui-surface bg-ui-selection"
                        style={axis === "x" || axis === "left"
                          ? { width: 6, height: Math.min(30, one.h * 0.55), [axis === "x" ? "left" : "right"]: 3 }
                          : { height: 6, width: Math.min(30, one.w * 0.55), [axis === "y" ? "top" : "bottom"]: 3 }} />
                    ) : <span className="pointer-events-none block h-[9px] w-[9px] rounded-full border-2 border-ui-selection bg-ui-surface" />}
                  </div>
                ))}
              </div>
            )}
          </div>
          {!!screenH && !play && <button aria-label="Resize scroll length" title={"Scroll length "+(page.length??1)+"×"}
            className="absolute z-20 h-4 w-16 touch-none cursor-ns-resize rounded-full after:mx-auto after:block after:h-1 after:w-10 after:rounded-full after:bg-ui-outline"
            style={{left:left+width*scale/2-32,top:PAD+frameH*scale-2}}
            onPointerDown={e=>{
              e.currentTarget.setPointerCapture(e.pointerId);
              lengthDrag.current={y:e.clientY,length:page.length??1};
            }}
            onPointerMove={e=>{
              const start=lengthDrag.current;
              if(!start || !e.currentTarget.hasPointerCapture(e.pointerId))return;
              const length=Math.max(1,Math.min(3,Math.round(10*(start.length+(e.clientY-start.y)/Math.max(28,Math.min(140,(stage.h-PAD-frameH*scale)/2))))/10));
              useStore.getState().update(projectDraft=>{projectDraft.pages.find(p=>p.id===page.id)!.length=length},"length-"+page.id);
            }}
            onLostPointerCapture={()=>{lengthDrag.current=null}}
            onClick={e=>{
              if(e.detail===0)useStore.getState().update(d=>{d.pages.find(p=>p.id===page.id)!.length=(page.length??1)>=3?1:Math.min(3,(page.length??1)+0.5)});
            }}/>}
          {pan && (
            <div
              className="absolute inset-0 z-20 touch-none"
              style={{ cursor: pan.grabbing ? "grabbing" : "grab" }}
              data-testid="pan-surface"
              onPointerDown={(e) => {
                if (e.button !== 0 && e.button !== 1) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                startPan(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                const p = panFrom.current;
                if (!p) return;
                panBy(e.clientX - p.x, e.clientY - p.y);
                panFrom.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={endPan}
              onPointerCancel={endPan}
            />
          )}
        </div>
      </div>
      <fieldset aria-label="Zoom" className="absolute right-3 bottom-3 z-30 m-0 flex items-center rounded-full border-0 bg-ui-surface-container p-1 shadow-ui-1">
        <IconButton icon="remove" label="Zoom out (−)" disabled={scale <= ZOOM_MIN + 0.001} onClick={() => useStore.getState().setZoom(zoomStep(scale, -1))} testId="zoom-out" />
        <button type="button" className="ui-btn min-w-[60px] px-1 text-[13px] tabular-nums" title="Zoom to 100%" aria-label={`Zoom ${pct}%. Set to 100%`} onClick={() => useStore.getState().setZoom(1)} data-testid="zoom-level">
          {pct}%
        </button>
        <IconButton icon="add" label="Zoom in (+)" disabled={scale >= ZOOM_MAX - 0.001} onClick={() => useStore.getState().setZoom(zoomStep(scale, 1))} testId="zoom-in" />
        <IconButton icon="fit_width" label="Fit the width (0)" pressed={zoom === null} onClick={() => useStore.getState().setZoom(null)} testId="zoom-fit" />
      </fieldset>
    </div>
  );
}
