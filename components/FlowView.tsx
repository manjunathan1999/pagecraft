"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { documentHtml } from "@/lib/render";
import { arrowPath, pageLinks, type Box } from "@/lib/flow";

const THUMB_W = 240;
const THUMB_H = 300;
const GAP = 96;

/** Every page as a card, with an arrow for each "Link to" between them. A card opens its page. */
export default function FlowView() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const width = useStore((s) => s.width);
  const links = useMemo(() => pageLinks(project), [project]);
  const docs = useMemo(() => project.pages.map((p) => documentHtml(project, p, { inline: true })), [project]);
  const listRef = useRef<HTMLOListElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const k = THUMB_W / width;
  const order = project.pages.map((p) => p.id);
  const nameOf = (id: string) => project.pages.find((p) => p.id === id)?.name ?? "";

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const base = list.getBoundingClientRect();
      const next: Record<string, Box> = {};
      for (const el of list.querySelectorAll<HTMLElement>("[data-flow-card]")) {
        const r = el.getBoundingClientRect();
        next[el.dataset.flowCard!] = { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
      }
      setBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [project.pages]);

  const open = (id: string) => {
    const s = useStore.getState();
    s.setPage(id);
    s.setView("canvas");
  };

  return (
    <div className="ui-stage no-scrollbar h-full w-full overflow-auto" data-testid="flow">
      <div className="px-6 pt-6">
        <h2 className="text-[16px] font-medium">Page flow</h2>
        <p className="text-[13px] text-ui-on-surface-variant">
          Each card is a page and each arrow is a part that links to another page (set it with “Link to”). Pick a card to edit that page.
        </p>
      </div>
      <div className="relative w-max min-w-full">
        <ol ref={listRef} className="relative flex flex-wrap items-start px-12 py-20" style={{ gap: GAP }}>
          {project.pages.map((p, i) => {
            const out = links.filter((l) => l.from === p.id);
            const current = p.id === pageId;
            return (
              <li key={p.id} className="flex flex-col gap-2" style={{ width: THUMB_W }}>
                <div className={`relative overflow-hidden rounded-[16px] bg-ui-surface shadow-ui-1 ${current ? "outline-2 outline-offset-4 outline-ui-primary outline-solid" : ""}`}>
                  <div data-flow-card={p.id} className="relative overflow-hidden" style={{ width: THUMB_W, height: THUMB_H }}>
                    <iframe
                      title={`Preview of ${p.name}`}
                      aria-hidden="true"
                      tabIndex={-1}
                      sandbox=""
                      srcDoc={docs[i]}
                      loading="lazy"
                      className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
                      style={{ width, height: THUMB_H / k, transform: `scale(${k})` }}
                    />
                  </div>
                  <button
                    type="button"
                    className="absolute inset-0 cursor-pointer rounded-[16px] hover:bg-ui-primary/5"
                    aria-label={`Edit ${p.name}`}
                    aria-current={current ? "page" : undefined}
                    onClick={() => open(p.id)}
                    data-testid={`flow-page-${p.slug}`}
                  />
                </div>
                <div className="px-1">
                  <p className="text-[14px] font-medium">{p.name}</p>
                  <p className="text-[12px] text-ui-on-surface-variant">{p.slug}.html</p>
                  {out.length ? (
                    <ul className="mt-1 flex flex-col gap-[2px] text-[12px]">
                      {out.map((l) => (
                        <li key={l.to}>
                          → {nameOf(l.to)}: <span className="text-ui-on-surface-variant">{l.labels.join(", ")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[12px] text-ui-on-surface-variant">No links to other pages</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="fill-ui-primary" />
            </marker>
          </defs>
          {links.map((l) => {
            const a = boxes[l.from];
            const b = boxes[l.to];
            if (!a || !b) return null;
            const back = links.some((x) => x.from === l.to && x.to === l.from);
            const bend = back ? (order.indexOf(l.from) < order.indexOf(l.to) ? -12 : 12) : 0;
            return <path key={`${l.from}>${l.to}`} d={arrowPath(a, b, GAP, bend)} className="fill-none stroke-ui-primary" strokeWidth={2} markerEnd="url(#flow-arrow)" data-testid="flow-arrow" />;
          })}
        </svg>
      </div>
    </div>
  );
}
