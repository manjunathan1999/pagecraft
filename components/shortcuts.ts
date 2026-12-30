import { locked } from "@/lib/selection";
import { arrange, tidyPage } from "./arrange";
import { bpOfWidth, currentPage, DEVICE_WIDTHS, useStore, zoomStep } from "@/lib/store";
import { findNode, findParent } from "@/lib/tree";
import { elOf } from "./dnd";
import { isFree, placeFree, styleAt } from "./freePlace";
import { download, fileSlug } from "@/lib/exporter";

const editable = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"]');

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Shift T", action: "Tidy free layers · repeat to undo" },
  { keys: "Ctrl/⌘ Z", action: "Undo" },
  { keys: "Ctrl/⌘ Shift Z · Ctrl Y", action: "Redo" },
  { keys: "Delete · Backspace", action: "Delete selection" },
  { keys: "Ctrl/⌘ D", action: "Duplicate" },
  { keys: "Ctrl/⌘ C · V", action: "Copy · paste" },
  { keys: "Ctrl/⌘ G", action: "Group into a container" },
  { keys: "Alt ↑ · ↓", action: "Move earlier · later" },
  { keys: "Esc", action: "Select parent, then nothing" },
  { keys: "Shift/Ctrl click", action: "Add to selection" },
  { keys: "Double-click", action: "Edit text in place" },
  { keys: "1 · 2 · 3", action: "Mobile · tablet · desktop" },
  { keys: "P", action: "Toggle preview" },
  { keys: "F", action: "Page flow · canvas" },
  { keys: "G", action: "Free placement on · off" },
  { keys: "Alt drag", action: "Duplicate an element" },
  { keys: "Shift drag", action: "Select a rectangle on the background or drop into flow" },
  { keys: "Ctrl/⌘ Shift G", action: "Ungroup" },
  { keys: "Ctrl/⌘ [ · ]", action: "Send to back · bring to front" },
  { keys: "Ctrl/⌘ while dropping", action: "Place without snapping" },
  { keys: "Arrows · Shift arrows", action: "Move a freely placed element 1 · 10 px" },
  { keys: "+ · − · 0", action: "Zoom in · out · fit the width" },
  { keys: "Ctrl/⌘ wheel", action: "Zoom at the pointer" },
  { keys: "Space drag · middle drag", action: "Pan the canvas" },
  { keys: "Esc while dragging", action: "Cancel the drag" },
  { keys: "Ctrl/⌘ S", action: "Save project JSON" },
];

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** widgets whose arrow keys are their own */
const OWN_ARROWS = '[role="tree"], [role="tablist"], [role="slider"], [role="listbox"], [role="radiogroup"], [role="menu"]';

/** moves freely placed elements by `step` px; `left` stays a percentage of the container */
function nudgeFree(ids: string[], [dx, dy]: [number, number], step: number) {
  const s = useStore.getState();
  const bp = bpOfWidth(s.width);
  const root = currentPage(s).root;
  const frame = document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')?.contentDocument;
  s.updateNodes(
    ids,
    (n) => {
      const parent = findParent(root, n.id);
      const W = (parent && frame && elOf(frame, parent.id)?.clientWidth) || 1;
      const rawLeft = styleAt(n, bp, "left") ?? "0";
      const left = rawLeft.endsWith("%") ? parseFloat(rawLeft) : (parseFloat(rawLeft) / W) * 100 || 0;
      const top = parseFloat(styleAt(n, bp, "top") ?? "0") || 0;
      placeFree(n, bp, Math.min(100, Math.max(0, Math.round((left + ((dx * step) / W) * 100) * 1000) / 1000)), Math.max(0, Math.round(top + dy * step)));
    },
    "nudge-free",
  );
}

/** returns true when the key was handled */
export function handleKey(e: KeyboardEvent): boolean {
  if (editable(e.target)) return false;
  const s = useStore.getState();
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  const run = (fn: () => void) => {
    e.preventDefault();
    fn();
    return true;
  };
  if (mod && k === "z") return run(e.shiftKey ? s.redo : s.undo);
  if (mod && k === "y") return run(s.redo);
  if (mod && k === "s") return run(() => download(`${fileSlug(s.project.name)}.json`, JSON.stringify(s.project, null, 2), "application/json"));
  if (s.view === "canvas" && !e.altKey && (k === "=" || k === "+" || k === "-" || k === "0")) {
    return run(() => s.setZoom(k === "0" ? null : zoomStep(s.scale, k === "-" ? -1 : 1)));
  }
  if (!mod && !e.altKey && k === "f") return run(() => s.setView(s.view === "flow" ? "canvas" : "flow"));
  if (!mod && !e.altKey && k === "g") return run(() => s.setPlace(s.place === "free" ? "flow" : "free"));
  if (s.play) {
    if (!mod && k === "p") return run(() => s.setPlay(false));
    return false;
  }
  if (!mod && !e.altKey && e.shiftKey && k === "t" && s.view==="canvas") return run(tidyPage);
  if (mod && k === "d") return run(s.duplicateSelection);
  if (mod && k === "c" && s.selection.length) return run(s.copySelection);
  if (mod && k === "v" && s.clipboard.length) return run(s.paste);
  if (mod && k === "g" && s.selection.length) return run(()=>arrange(e.shiftKey?"ungroup":"group"));
  if (mod && (k==="[" || k==="]")) return run(()=>arrange(k==="]"?"front":"back"));
  if ((e.key === "Delete" || e.key === "Backspace") && s.selection.length) return run(s.removeSelection);
  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && s.selection.length === 1) return run(() => s.nudge(e.key === "ArrowUp" ? -1 : 1));
  if (e.key === "Escape" && s.selection.length) {
    return run(() => {
      const root = currentPage(s).root;
      const parent = s.selection.length === 1 ? findParent(root, s.selection[0]) : null;
      s.select(parent && parent.id !== root.id ? [parent.id] : []);
    });
  }
  if (mod || e.altKey) return false;
  if (e.key in ARROWS && s.selection.length && !(e.target instanceof Element && e.target.closest(OWN_ARROWS))) {
    const bp = bpOfWidth(s.width);
    const root = currentPage(s).root;
    const all = s.selection.map((id) => findNode(root, id));
    if (all.every((n) => n && !locked(root,n.id) && isFree(n, bp))) return run(() => nudgeFree(s.selection, ARROWS[e.key], e.shiftKey ? 10 : 1));
  }
  if (k === "p") return run(() => s.setPlay(true));
  if (k === "1") return run(() => s.setWidth(DEVICE_WIDTHS.mobile));
  if (k === "2") return run(() => s.setWidth(DEVICE_WIDTHS.tablet));
  if (k === "3") return run(() => s.setWidth(DEVICE_WIDTHS.desktop));
  return false;
}
