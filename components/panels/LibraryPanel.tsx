"use client";

import { useState } from "react";
import { LIBRARY } from "@/lib/library";
import { useStore } from "@/lib/store";
import { pressToDrag } from "../pointerDrag";
import { Icon } from "../ui";

const GROUPS = ["Blocks", "Components", "Material", "Basics"] as const;

export default function LibraryPanel() {
  const addNode = useStore((s) => s.addNode);
  const [favorites,setFavorites]=useState<string[]>(()=>{
    try{
      const keys:unknown=JSON.parse(localStorage.getItem("wb:favorites")??"[]");
      if(Array.isArray(keys)) return keys.filter(key=>typeof key==="string");
    }catch{ /* storage can be blocked */ }
    return [];
  });
  const [buttonsOnly,setButtonsOnly]=useState(false);
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const items = LIBRARY.filter(i=>(!buttonsOnly || ["button","iconbutton","fab","fab-extended","fab-menu","split-button","toggles"].includes(i.key))
    && (!query || i.label.toLowerCase().includes(query) || i.key.includes(query)));
  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[12px] text-ui-on-surface-variant">Drag onto the canvas (on touch, hold first), or tap to add after the selection. Esc cancels a drag.</p>
      <label className="ui-label">
        <span className="sr-only">Search parts</span>
        <input className="ui-input" type="search" placeholder="Search parts" value={q} onChange={(e) => setQ(e.target.value)} data-testid="lib-search" />
      </label>
      <label className="text-xs min-[841px]:hidden"><input type="checkbox" checked={buttonsOnly} onChange={e=>setButtonsOnly(e.target.checked)}/> Buttons only</label>
      {GROUPS.map((g) => {
        const group = items.filter((i) => i.group === g).sort((a,b)=>Number(favorites.includes(b.key))-Number(favorites.includes(a.key)));
        if (!group.length) return null;
        return (
          <section key={g} aria-labelledby={`lib-${g}`}>
            <h3 id={`lib-${g}`} className="mb-2 text-[12px] font-medium tracking-[0.5px] text-ui-on-surface-variant uppercase">
              {g}
            </h3>
            <ul className="grid grid-cols-3 gap-2">
              {group.map((item) => (
                <li className="group relative" key={item.key}>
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
                  <button type="button" aria-label={"Favorite "+item.label} aria-pressed={favorites.includes(item.key)}
                    className="absolute right-0 top-0 grid size-6 place-items-center rounded-full bg-ui-surface text-ui-primary opacity-0 group-hover:opacity-100 focus:opacity-100 aria-pressed:opacity-100 [@media(hover:none)]:opacity-100"
                    onClick={()=>{
                      const next=favorites.includes(item.key)?favorites.filter(k=>k!==item.key):[...favorites,item.key];
                      setFavorites(next);
                      try{localStorage.setItem("wb:favorites",JSON.stringify(next))}catch{ /* keep session favorites */ }
                    }}><Icon name="star" size={16}/></button>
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
