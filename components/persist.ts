import { openShared } from "./projects";
import { parseProject } from "@/lib/schema";
import { DEVICE_WIDTHS, useStore, type LeftTab, type RightTab } from "@/lib/store";

export const PROJECT_KEY = "wb:project";
export const UI_KEY = "wb:ui";
const SAVE_MS = 400;

type UiPrefs = { width?: number; leftTab?: LeftTab; rightTab?: RightTab; pageId?: string };

/** restore the last session, then keep writing it back; returns the unsubscribe */
export function startPersistence(): () => void {
  const s = useStore.getState();
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (raw) {
      const res = parseProject(JSON.parse(raw));
      if (res.ok) s.setProject(res.project);
      else s.showToast(`Saved project could not be read (${res.error}); starting fresh`, "error");
    }
    const ui = JSON.parse(localStorage.getItem(UI_KEY) ?? "null") as UiPrefs | null;
    if (ui) {
      if (typeof ui.width === "number") s.setWidth(ui.width);
      if (ui.leftTab) s.setLeftTab(ui.leftTab);
      if (ui.rightTab) s.setRightTab(ui.rightTab);
      if (ui.pageId && useStore.getState().project.pages.some((p) => p.id === ui.pageId)) s.setPage(ui.pageId);
    } else if (window.matchMedia("(max-width: 840px)").matches) {
      s.setWidth(DEVICE_WIDTHS.mobile);
    }
  } catch {
    s.showToast("Saved project could not be read; starting fresh", "error");
  }
  useStore.setState({ hydrated: true });

  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    timer = null;
    const st = useStore.getState();
    try {
      localStorage.setItem(PROJECT_KEY, JSON.stringify(st.project));
      localStorage.setItem(UI_KEY, JSON.stringify({ width: st.width, leftTab: st.leftTab, rightTab: st.rightTab, pageId: st.pageId } satisfies UiPrefs));
      useStore.setState({ savedAt: Date.now() });
    } catch {
      st.showToast("Autosave failed: browser storage is full or blocked. Save the project as JSON.", "error");
    }
  };
  const unsub = useStore.subscribe((st, prev) => {
    if (st.project === prev.project && st.width === prev.width && st.leftTab === prev.leftTab && st.rightTab === prev.rightTab && st.pageId === prev.pageId) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, SAVE_MS);
  });
  const onHide = () => {
    if (timer) {
      clearTimeout(timer);
      flush();
    }
  };
  let active=true;
  const onLink=()=>{if(location.hash.startsWith("#pc="))void openShared(location.href,()=>active)};
  window.addEventListener("hashchange",onLink);
  onLink();
  window.addEventListener("pagehide", onHide);
  return () => {
    unsub();
    active=false;
    window.removeEventListener("hashchange",onLink);
    window.removeEventListener("pagehide", onHide);
    onHide();
  };
}
