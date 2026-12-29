"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useStore, type LeftTab } from "@/lib/store";
import Canvas from "./Canvas";
import FlowView from "./FlowView";
import TopBar from "./TopBar";
import Inspector from "./inspector/Inspector";
import A11yPanel from "./panels/A11yPanel";
import LayersPanel from "./panels/LayersPanel";
import LibraryPanel from "./panels/LibraryPanel";
import SitePanel from "./panels/SitePanel";
import TemplatesPanel from "./panels/TemplatesPanel";
import TokensPanel from "./panels/TokensPanel";
import { startPersistence } from "./persist";
import { handleKey } from "./shortcuts";
import { Icon, IconButton } from "./ui";

/** where the builder switches to its phone layout (bottom navigation and sheet) */
export const COMPACT_QUERY = "(max-width: 840px), (pointer: coarse) and (max-width: 1024px)";

const subscribeCompact = (cb: () => void) => {
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useCompact = () => useSyncExternalStore(subscribeCompact, () => window.matchMedia(COMPACT_QUERY).matches, () => false);

/** the UI easings from globals.css (--ease-ui, --ease-ui-rail) */
const EASE_UI = [0.2, 0, 0, 1] as const;
const EASE_RAIL = [0.32, 0.72, 0, 1] as const;

const LEFT: { id: LeftTab; label: string; icon: string }[] = [
  { id: "add", label: "Add", icon: "add_circle" },
  { id: "layers", label: "Layers", icon: "layers" },
  { id: "tokens", label: "Tokens", icon: "palette" },
  { id: "templates", label: "Templates", icon: "dashboard" },
  { id: "a11y", label: "Access", icon: "accessibility_new" },
  { id: "site", label: "Site", icon: "settings" },
];

function LeftContent({ tab }: { tab: LeftTab }) {
  if (tab === "add") return <LibraryPanel />;
  if (tab === "layers") return <LayersPanel />;
  if (tab === "tokens") return <TokensPanel />;
  if (tab === "templates") return <TemplatesPanel />;
  if (tab === "a11y") return <A11yPanel />;
  return <SitePanel />;
}

function Toast() {
  const toast = useStore((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useStore.setState({ toast: null }), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <output aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[96px] z-50 flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: EASE_UI } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className={`pointer-events-auto rounded-[8px] px-4 py-3 text-[14px] shadow-ui-1 ${toast.tone === "error" ? "bg-ui-error-container text-ui-on-error-container" : "bg-ui-inverse-surface text-ui-inverse-on-surface"}`}
            data-testid="toast"
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </output>
  );
}

function Rail({ tab, onPick, vertical }: { tab: LeftTab | "inspect" | null; onPick: (t: LeftTab | "inspect") => void; vertical: boolean }) {
  const items: { id: LeftTab | "inspect"; label: string; icon: string }[] = vertical ? LEFT : [LEFT[0], LEFT[1], { id: "inspect", label: "Style", icon: "tune" }, LEFT[2], LEFT[5]];
  return (
    <nav aria-label="Panels" className={vertical ? "flex w-[80px] flex-none flex-col items-center gap-1 py-2" : "flex h-[80px] flex-none items-stretch justify-around bg-ui-surface-container px-1"}>
      {items.map((t) => {
        const on = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(t.id)}
            data-testid={`nav-${t.id}`}
            className="m3-press flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-1 text-[12px] font-medium text-ui-on-surface-variant aria-pressed:text-ui-on-surface"
          >
            <span className={`flex h-[32px] w-[56px] items-center justify-center rounded-full ${on ? "bg-ui-secondary-container text-ui-on-secondary-container" : ""}`}>
              <Icon name={t.icon} fill={on} />
            </span>
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}

function Workspace() {
  const compact = useCompact();
  const leftTab = useStore((s) => s.leftTab);
  const setLeftTab = useStore((s) => s.setLeftTab);
  const play = useStore((s) => s.play);
  const view = useStore((s) => s.view);
  const stage = view === "flow" ? <FlowView /> : <Canvas />;
  const [sheet, setSheet] = useState<LeftTab | "inspect" | null>(null);
  const still = useReducedMotion() ?? false;
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => void handleKey(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (compact) {
    return (
      <div className="app-root flex flex-col bg-ui-surface" data-layout="compact">
        <TopBar compact />
        <main className="relative min-h-0 flex-1 px-1.5" aria-label="Canvas">
          {stage}
        </main>
        <AnimatePresence initial={false}>
          {sheet && !play && (
            <motion.section
              key="sheet"
              initial={{ height: 0 }}
              animate={{ height: "55dvh", transition: { duration: still ? 0 : 0.4, ease: EASE_RAIL } }}
              exit={{ height: 0, transition: { duration: still ? 0 : 0.2, ease: EASE_UI } }}
              aria-label={sheet === "inspect" ? "Style" : LEFT.find((l) => l.id === sheet)?.label}
              className="flex flex-none flex-col overflow-hidden rounded-t-[28px] bg-ui-surface-container-low shadow-ui-1"
              data-testid="sheet"
              onAnimationStart={() => setSheetOpen(false)}
              onAnimationComplete={() => setSheetOpen(true)}
            >
              <div className="flex items-center justify-between px-4 pt-1">
                <span aria-hidden="true" className="mx-auto mt-2 block h-[4px] w-[32px] rounded-full bg-ui-outline" />
                <IconButton icon="close" label="Close panel" onClick={() => setSheet(null)} />
              </div>
              {/* scrolls only once open: a half-grown sheet would be an unfocusable scroll region */}
              <div className={`no-scrollbar min-h-0 flex-1 ${sheetOpen ? "overflow-y-auto" : "overflow-hidden"}`}>{sheet === "inspect" ? <Inspector /> : <LeftContent tab={sheet} />}</div>
            </motion.section>
          )}
        </AnimatePresence>
        <Rail
          vertical={false}
          tab={sheet}
          onPick={(t) => {
            if (t !== "inspect") setLeftTab(t);
            setSheet(sheet === t ? null : t);
          }}
        />
        <Toast />
      </div>
    );
  }

  return (
    <div className="app-root flex flex-col" data-layout="wide">
      <TopBar compact={false} />
      <div className="flex min-h-0 flex-1 gap-2 px-2 pb-2">
        <aside aria-label="Build" className="flex w-[380px] flex-none overflow-hidden rounded-[16px] bg-ui-surface">
          <Rail vertical tab={leftTab} onPick={(t) => t !== "inspect" && setLeftTab(t)} />
          <div className="no-scrollbar min-w-0 flex-1 overflow-y-auto bg-ui-surface-container-low">
            <h2 className="sr-only">{LEFT.find((l) => l.id === leftTab)?.label}</h2>
            <LeftContent tab={leftTab} />
          </div>
        </aside>
        <main className="relative min-w-0 flex-1" aria-label="Canvas">
          {stage}
        </main>
        <aside aria-label="Inspector" className="flex w-[320px] flex-none flex-col overflow-hidden rounded-[16px] bg-ui-surface">
          <Inspector />
        </aside>
      </div>
      <Toast />
    </div>
  );
}

export default function Builder() {
  const ready = useStore((s) => s.hydrated);
  useEffect(() => startPersistence(), []);
  if (!ready) {
    return (
      <div className="app-root flex items-center justify-center" aria-busy="true">
        <span className="text-[14px] text-ui-on-surface-variant">Loading builder…</span>
      </div>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <Workspace />
    </MotionConfig>
  );
}
