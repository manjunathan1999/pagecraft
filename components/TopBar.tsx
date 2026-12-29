"use client";

import { useRef, useState } from "react";
import { bpOfWidth, currentPage, DEVICE_WIDTHS, useStore } from "@/lib/store";
import { download, fileSlug, singleHtml } from "@/lib/exporter";
import { parseProject } from "@/lib/schema";
import ExportDialog from "./ExportDialog";
import { Button, Icon, IconButton } from "./ui";

const DEVICES = [
  { key: "mobile", label: "Mobile 375", icon: "smartphone", w: DEVICE_WIDTHS.mobile },
  { key: "tablet", label: "Tablet 768", icon: "tablet", w: DEVICE_WIDTHS.tablet },
  { key: "desktop", label: "Desktop 1280", icon: "desktop_windows", w: DEVICE_WIDTHS.desktop },
] as const;

export default function TopBar({ compact }: { compact: boolean }) {
  const width = useStore((s) => s.width);
  const setWidth = useStore((s) => s.setWidth);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const play = useStore((s) => s.play);
  const view = useStore((s) => s.view);
  const place = useStore((s) => s.place);
  const previewTheme = useStore((s) => s.previewTheme);
  const savedAt = useStore((s) => s.savedAt);
  const name = useStore((s) => s.project.name);
  const pageName = useStore((s) => currentPage(s).name);
  const s = useStore.getState;
  const fileRef = useRef<HTMLInputElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const custom = !DEVICES.some((d) => d.w === width);
  const bp = bpOfWidth(width);

  const save = () => download(`${fileSlug(s().project.name)}.json`, JSON.stringify(s().project, null, 2), "application/json");
  const open = () => fileRef.current?.click();
  const previewTab = () => {
    const st = s();
    const url = URL.createObjectURL(new Blob([singleHtml(st.project, currentPage(st))], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const themeNext = previewTheme === "project" ? "light" : previewTheme === "light" ? "dark" : "project";

  const fileActions = (
    <>
      <Button icon="folder_open" onClick={open} testId="open-json">
        Open
      </Button>
      <Button icon="save" onClick={save} testId="save-json">
        Save
      </Button>
      <Button icon="open_in_new" onClick={previewTab}>
        New tab
      </Button>
    </>
  );

  return (
    <header className={`flex min-h-[64px] items-center gap-2 px-2 ${compact ? "flex-wrap justify-between pt-2" : ""}`} data-testid="topbar">
      <div className="flex min-w-0 items-center gap-2 pl-2">
        <span className="flex h-[40px] w-[40px] flex-none items-center justify-center rounded-[12px] bg-ui-primary-container text-ui-on-primary-container">
          <Icon name="web" fill />
        </span>
        {!compact && (
          <div className="min-w-0">
            <h1 className="truncate text-[16px] leading-[20px] font-medium">{name}</h1>
            <p className="truncate text-[12px] text-ui-on-surface-variant" aria-live="polite">
              {pageName} · {savedAt ? "Saved in this browser" : "Not saved yet"}
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center">
        <IconButton icon="undo" label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => s().undo()} testId="undo" />
        <IconButton icon="redo" label="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => s().redo()} testId="redo" />
      </div>

      <div className={compact ? "order-last flex basis-full items-center justify-center gap-2 pb-2" : "mx-auto flex items-center gap-2"}>
        <fieldset className="ui-seg">
          <legend className="sr-only">Breakpoint</legend>
          {DEVICES.map((d) => (
            <button key={d.key} type="button" aria-pressed={width === d.w} onClick={() => setWidth(d.w)} title={d.label} aria-label={d.label} data-testid={`bp-${d.key}`}>
              <Icon name={d.icon} />
              {!compact && <span>{d.w}</span>}
            </button>
          ))}
        </fieldset>
        <label className="flex items-center gap-1 text-[12px] text-ui-on-surface-variant">
          <span className={compact ? "sr-only" : ""}>Width</span>
          <input
            type="number"
            className="ui-input w-[84px] text-right"
            min={320}
            max={2560}
            step={1}
            value={width}
            aria-label="Custom canvas width in pixels"
            data-custom={custom || undefined}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 320) setWidth(v);
            }}
            data-testid="bp-custom"
          />
        </label>
        {!compact && <span className="ui-chip" title="Styles you edit now apply from this breakpoint up">{bp === "base" ? "base" : bp === "md" ? "md ≥768" : "lg ≥1280"}</span>}
      </div>

      <div className="flex items-center gap-1">
        <IconButton
          icon={previewTheme === "dark" ? "dark_mode" : previewTheme === "light" ? "light_mode" : "contrast"}
          label={`Canvas theme: ${previewTheme === "project" ? "as exported" : previewTheme} (switch to ${themeNext === "project" ? "as exported" : themeNext})`}
          onClick={() => s().setPreviewTheme(themeNext)}
          testId="theme-preview"
        />
        <IconButton
          icon="drag_pan"
          label={place === "free" ? "Free placement is on: parts land where you let go (Shift slots into the layout) (G)" : "Free placement is off: parts slot into the layout (G)"}
          pressed={place === "free"}
          onClick={() => s().setPlace(place === "free" ? "flow" : "free")}
          testId="place-free"
        />
        <IconButton icon="account_tree" label={view === "flow" ? "Back to the canvas (F)" : "Page flow (F)"} pressed={view === "flow"} onClick={() => s().setView(view === "flow" ? "canvas" : "flow")} testId="flow-view" />
        <IconButton icon={play ? "stop" : "play_arrow"} label={play ? "Back to editing (P)" : "Preview (P)"} pressed={play} onClick={() => s().setPlay(!play)} testId="preview" />
        {!compact && fileActions}
        {compact && (
          <div className="relative">
            <IconButton icon="more_vert" label="More" pressed={menu} onClick={() => setMenu(!menu)} />
            {menu && (
              <div className="absolute top-[48px] right-0 z-30 flex w-[200px] flex-col rounded-[16px] bg-ui-surface-container p-2 shadow-ui-1" onClick={() => setMenu(false)} role="presentation">
                {fileActions}
              </div>
            )}
          </div>
        )}
        {compact ? (
          <IconButton icon="ios_share" label="Export" variant="filled" onClick={() => setExportOpen(true)} testId="export" />
        ) : (
          <Button icon="ios_share" variant="filled" onClick={() => setExportOpen(true)} testId="export">
            Export
          </Button>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Open project JSON"
        data-testid="open-file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const res = parseProject(JSON.parse(await f.text()));
            if (!res.ok) throw new Error(res.error);
            s().replaceProject(res.project);
            s().showToast(`Opened “${res.project.name}”`);
          } catch (err) {
            s().showToast(`That file is not a project: ${err instanceof Error ? err.message : err}`, "error");
          }
        }}
      />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
    </header>
  );
}
