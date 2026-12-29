"use client";

import { useState } from "react";
import { LIBRARY } from "@/lib/library";
import { useStore } from "@/lib/store";
import { pressToDrag } from "../pointerDrag";
import { Icon } from "../ui";

const GROUPS = ["Blocks", "Components", "Material", "Basics"] as const;

export default function LibraryPanel() {
  const addNode = useStore((s) => s.addNode);
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const items = query ? LIBRARY.filter((i) => i.label.toLowerCase().includes(query) || i.key.includes(query)) : LIBRARY;
  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[12px] text-ui-on-surface-variant">Drag onto the canvas (on touch, hold first), or tap to add after the selection. Esc cancels a drag.</p>
      <label className="ui-label">
        <span className="sr-only">Search parts</span>
        <input className="ui-input" type="search" placeholder="Search parts" value={q} onChange={(e) => setQ(e.target.value)} data-testid="lib-search" />
      </label>
      {GROUPS.map((g) => {
        const group = items.filter((i) => i.group === g);
        if (!group.length) return null;
        return (
          <section key={g} aria-labelledby={`lib-${g}`}>
            <h3 id={`lib-${g}`} className="mb-2 text-[12px] font-medium tracking-[0.5px] text-ui-on-surface-variant uppercase">
              {g}
            </h3>
            <ul className="grid grid-cols-3 gap-2">
              {group.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className="ui-tile w-full"
                    data-testid={`lib-${item.key}`}
                    onPointerDown={(e) => pressToDrag(e, { kind: "part", type: item.make().type, make: item.make }, { icon: item.icon, label: item.label })}
                    onClick={() => addNode(item.make())}
                  >
                    <Icon name={item.icon} size={24} />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!items.length && (
        <output className="block py-6 text-center text-[13px] text-ui-on-surface-variant">
          No parts match “{q.trim()}”.
        </output>
      )}
    </div>
  );
}
