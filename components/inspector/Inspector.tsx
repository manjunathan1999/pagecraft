"use client";

import { arrange } from "../arrange";
import { locked } from "@/lib/selection";
import { currentPage, useStore, type RightTab } from "@/lib/store";
import { Button, Icon, IconButton } from "../ui";
import { Trigger } from "../Triggers";
import ContentPanel from "./ContentPanel";
import CssPanel from "./CssPanel";
import EffectsPanel from "./EffectsPanel";
import MotionPanel from "./MotionPanel";
import StylePanel from "./StylePanel";
import { useSelected } from "./shared";

const TABS: { id: RightTab; label: string; icon: string }[] = [
  { id: "style", label: "Style", icon: "palette" },
  { id: "effects", label: "Effects", icon: "auto_awesome" },
  { id: "motion", label: "Motion", icon: "animation" },
  { id: "css", label: "CSS", icon: "code" },
];

export default function Inspector() {
  const tab = useStore((s) => s.rightTab);
  const setTab = useStore((s) => s.setRightTab);
  const { nodes, first } = useSelected();
  const s = useStore.getState;

  if (!first) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center text-[14px] text-ui-on-surface-variant" data-testid="inspector-empty">
        <Icon name="touch_app" size={32} />
        <p>Select an element on the canvas or in Layers to edit it.</p>
      </div>
    );
  }
  const root=currentPage(s()).root;
  const protectedSelection=nodes.some(n=>locked(root,n.id));
  const many=nodes.length>1;
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="inspector">
      <div className="flex items-center gap-2 border-b border-ui-outline-variant px-4 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-medium">{nodes.length > 1 ? `${nodes.length} elements` : first.name}</div>
          <div className="text-[12px] text-ui-on-surface-variant">{nodes.length > 1 ? "Edits apply to all of them" : first.type}</div>
        </div>
        <Button disabled={protectedSelection} icon="content_copy" onClick={() => s().duplicateSelection()}>
          Duplicate
        </Button>
        <button type="button" className="ui-btn ui-icon-btn m3-press" disabled={protectedSelection} aria-label="Delete selection" title="Delete" onClick={() => s().removeSelection()} data-testid="delete-selection">
          <Icon name="delete" />
        </button>
      </div>
      {first.id!==root.id && <div className="flex flex-wrap items-center justify-center gap-1 border-b border-ui-outline-variant px-1 py-1">
        <IconButton icon={protectedSelection?"lock":"lock_open"} label={protectedSelection?"Unlock selection":"Lock selection"} testId="lock-selection" onClick={()=>s().updateNodes(nodes.map(n=>n.id),n=>{n.props.locked=!protectedSelection;})}/>
        <IconButton icon="flip_to_front" label="Bring to front" testId="front" disabled={protectedSelection} onClick={()=>arrange("front")}/>
        <IconButton icon="flip_to_back" label="Send to back" testId="back" disabled={protectedSelection} onClick={()=>arrange("back")}/>
        {many && <IconButton icon="group_work" label="Group selection" testId="group" disabled={protectedSelection} onClick={()=>arrange("group")}/>}
        {!many && first.type==="container" && !!first.children.length && <IconButton icon="workspaces" label="Ungroup" testId="ungroup" disabled={protectedSelection} onClick={()=>arrange("ungroup")}/>}
        {many && <IconButton icon="auto_awesome_motion" label="Tidy selection" testId="tidy" disabled={protectedSelection} onClick={()=>arrange("tidy")}/>}
      </div>}
      <div role="tablist" aria-label="Inspector" className="flex gap-1 border-b border-ui-outline-variant px-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`insp-tab-${t.id}`}
            aria-controls="insp-panel"
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const i = TABS.findIndex((x) => x.id === tab);
              const next = e.key === "ArrowRight" ? TABS[(i + 1) % TABS.length] : e.key === "ArrowLeft" ? TABS[(i - 1 + TABS.length) % TABS.length] : null;
              if (next) {
                e.preventDefault();
                setTab(next.id);
                requestAnimationFrame(() => document.getElementById(`insp-tab-${next.id}`)?.focus());
              }
            }}
            data-testid={`insp-${t.id}`}
            className={`flex min-h-[48px] flex-1 items-center justify-center gap-1 border-b-[3px] text-[13px] font-medium ${tab === t.id ? "border-ui-primary text-ui-primary" : "border-transparent text-ui-on-surface-variant"}`}
          >
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </div>
      <div id="insp-panel" role="tabpanel" aria-labelledby={`insp-tab-${tab}`} className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        {protectedSelection && <p className="p-4 text-sm">Locked. Unlock this layer or its parent in Layers to edit.</p>}
        <fieldset disabled={protectedSelection} className="m-0 min-w-0 border-0 p-0">
        {tab === "style" && (
          <>
            {nodes.length === 1 && <ContentPanel />}
            {nodes.length===1 && <Trigger node={first}/>}
            <StylePanel />
          </>
        )}
        {tab === "effects" && <EffectsPanel />}
        {tab === "motion" && <MotionPanel />}
        {tab === "css" && <CssPanel />}
        </fieldset>
      </div>
    </div>
  );
}
