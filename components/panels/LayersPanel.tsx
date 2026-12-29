"use client";

import { locked } from "@/lib/selection";
import { useRef, useState } from "react";
import type { WNode } from "@/lib/types";
import { canContain } from "@/lib/types";
import { bpOfWidth, currentPage, useStore } from "@/lib/store";
import { effectiveHidden } from "@/lib/css";
import { TYPE_ICON } from "@/lib/library";
import { findNode, findParent } from "@/lib/tree";
import { Icon } from "../ui";

type Row = { node: WNode; depth: number; parentId: string | null };
type DropPos = { id: string; where: "before" | "after" | "into" };

export default function LayersPanel() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const selection = useStore((s) => s.selection);
  const width = useStore((s) => s.width);
  const bp = bpOfWidth(width);
  const root = currentPage({ project, pageId }).root;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [focusId, setFocusId] = useState<string | null>(null);
  const [dropPos, setDropPos] = useState<DropPos | null>(null);
  const dragId = useRef<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const rows: Row[] = [];
  const visit = (n: WNode, depth: number, parentId: string | null) => {
    rows.push({ node: n, depth, parentId });
    if (!collapsed.has(n.id)) n.children.forEach((c) => visit(c, depth + 1, n.id));
  };
  visit(root, 0, null);

  const s = useStore.getState;
  const current = focusId && rows.some((r) => r.node.id === focusId) ? focusId : (selection[0] ?? root.id);

  const focusRow = (id: string) => {
    setFocusId(id);
    const find = () => listRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
    const el = find();
    // focus now, so a key pressed right after the arrow acts on the new row
    if (el) el.focus();
    else requestAnimationFrame(() => find()?.focus());
  };
  const toggle = (id: string, open?: boolean) =>
    setCollapsed((c) => {
      const next = new Set(c);
      const shut = open === undefined ? !next.has(id) : !open;
      if (shut) next.add(id);
      else next.delete(id);
      return next;
    });

  const onKey = (e: React.KeyboardEvent, r: Row, i: number) => {
    const has = r.node.children.length > 0;
    if (e.key === "ArrowDown" && rows[i + 1]) focusRow(rows[i + 1].node.id);
    else if (e.key === "ArrowUp" && rows[i - 1]) focusRow(rows[i - 1].node.id);
    else if (e.key === "ArrowRight" && has) {
      if (collapsed.has(r.node.id)) toggle(r.node.id, true);
      else focusRow(r.node.children[0].id);
    } else if (e.key === "ArrowLeft") {
      if (has && !collapsed.has(r.node.id)) toggle(r.node.id, false);
      else if (r.parentId) focusRow(r.parentId);
    }
    else if (e.key === "Home") focusRow(rows[0].node.id);
    else if (e.key === "End") focusRow(rows[rows.length - 1].node.id);
    else if (e.key === "Enter" || e.key === " ") {
      if (e.shiftKey || e.ctrlKey || e.metaKey) s().toggleSelect(r.node.id);
      else s().select([r.node.id]);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const posFor = (e: React.DragEvent, n: WNode): DropPos["where"] => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const f = (e.clientY - b.top) / b.height;
    if (n.id === root.id) return "into";
    const moving = dragId.current ? findNode(root, dragId.current) : null;
    if (moving && canContain(n.type, moving.type) && f > 0.25 && f < 0.75) return "into";
    return f < 0.5 ? "before" : "after";
  };
  const commitDrop = (pos: DropPos) => {
    const id = dragId.current;
    if (!id || id === pos.id) return;
    const moving = findNode(root, id);
    if (moving && findNode(moving, pos.id)) return;
    if (pos.where === "into") {
      const target = findNode(root, pos.id)!;
      s().moveTo(id, target.id, target.children.length);
      return;
    }
    const parent = findParent(root, pos.id);
    if (!parent) return;
    const idx = parent.children.findIndex((c) => c.id === pos.id);
    s().moveTo(id, parent.id, pos.where === "before" ? idx : idx + 1);
  };

  return (
    <div className="p-2">
      <p className="px-2 pb-2 text-[12px] text-ui-on-surface-variant">
        Drag rows to reorder or nest. The eye hides an element at the current breakpoint ({bp === "base" ? "mobile" : bp === "md" ? "tablet" : "desktop"}) and up.
      </p>
      <ul ref={listRef} role="tree" aria-label="Layers" aria-multiselectable="true" className="flex flex-col" data-testid="layers">
        {rows.map((r, i) => {
          const n = r.node;
          const sel = selection.includes(n.id);
          const hidden = effectiveHidden(n, bp);
          const has = n.children.length > 0;
          const dp = dropPos?.id === n.id ? dropPos.where : null;
          return (
            <li
              key={n.id}
              role="treeitem"
              aria-level={r.depth + 1}
              aria-selected={sel}
              aria-expanded={has ? !collapsed.has(n.id) : undefined}
              aria-label={`${n.name}${hidden ? " (hidden)" : ""}`}
              tabIndex={n.id === current ? 0 : -1}
              data-row={n.id}
              draggable={n.id !== root.id && !locked(root,n.id)}
              onFocus={() => setFocusId(n.id)}
              onKeyDown={(e) => onKey(e, r, i)}
              onClick={(e) => (e.shiftKey || e.ctrlKey || e.metaKey ? s().toggleSelect(n.id) : s().select([n.id]))}
              onMouseEnter={() => s().setHover(n.id)}
              onMouseLeave={() => s().setHover(null)}
              onDragStart={(e) => {
                dragId.current = n.id;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", n.name);
              }}
              onDragOver={(e) => {
                if (!dragId.current) return;
                e.preventDefault();
                const where = posFor(e, n);
                if (dropPos?.id !== n.id || dropPos.where !== where) setDropPos({ id: n.id, where });
              }}
              onDragLeave={() => setDropPos((p) => (p?.id === n.id ? null : p))}
              onDrop={(e) => {
                e.preventDefault();
                commitDrop({ id: n.id, where: posFor(e, n) });
                setDropPos(null);
                dragId.current = null;
              }}
              onDragEnd={() => {
                dragId.current = null;
                setDropPos(null);
              }}
              className={[
                "relative flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full pr-1 text-[13px] outline-offset-[-2px]",
                sel ? "bg-ui-secondary-container text-ui-on-secondary-container" : "hover:bg-ui-surface-container-high",
                hidden ? "opacity-60" : "",
                dp === "into" ? "outline-2 outline-ui-primary outline-dashed" : "",
              ].join(" ")}
              style={{ paddingLeft: 4 + r.depth * 16 }}
            >
              {dp === "before" && <span className="pointer-events-none absolute top-0 right-2 left-2 h-[2px] rounded-full bg-ui-primary" />}
              {dp === "after" && <span className="pointer-events-none absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-ui-primary" />}
              <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className={`flex h-[32px] w-[24px] items-center justify-center ${has ? "" : "invisible"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(n.id);
                }}
              >
                <Icon name={collapsed.has(n.id) ? "chevron_right" : "expand_more"} />
              </button>
              <Icon name={TYPE_ICON[n.type]} />
              <span className="min-w-0 flex-1 truncate pl-1">{n.name}</span>
              {n.id !== root.id && <button type="button" className="ui-btn ui-icon-btn" tabIndex={-1}
                aria-label={`${n.props.locked?"Unlock":"Lock"} ${n.name}`}
                onClick={e=>{e.stopPropagation();s().updateNodes([n.id],item=>{item.props.locked=!item.props.locked;});}}>
                <Icon name={n.props.locked?"lock":"lock_open"} />
              </button>}
              {n.id !== root.id && (
                <button
                  type="button"
                  tabIndex={-1}
                  className="ui-btn ui-icon-btn"
                  aria-label={hidden ? `Show ${n.name} at this breakpoint` : `Hide ${n.name} at this breakpoint`}
                  title={hidden ? "Show at this breakpoint" : "Hide at this breakpoint"}
                  onClick={(e) => {
                    e.stopPropagation();
                    s().updateNodes([n.id], (d) => {
                      d.hidden = { ...d.hidden, [bp]: !hidden };
                    });
                  }}
                >
                  <Icon name={hidden ? "visibility_off" : "visibility"} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
