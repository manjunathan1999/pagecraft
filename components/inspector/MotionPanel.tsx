"use client";

import type { Anim } from "@/lib/types";
import { BUILTIN_ENTRANCE, BUILTIN_LOOP } from "@/lib/css";
import { useStore } from "@/lib/store";
import { Button, Field, Range, Section } from "../ui";
import { useSelected } from "./shared";

export const DEFAULT_ANIM: Anim = { hover: "none", entrance: "none", entranceMs: 600, entranceDelay: 0, scroll: "none", loop: "none", loopMs: 2000 };

export default function MotionPanel() {
  const { first, ids, project } = useSelected();
  const updateNodes = useStore((s) => s.updateNodes);
  const setPlay = useStore((s) => s.setPlay);
  if (!first) return null;
  const a = { ...DEFAULT_ANIM, ...first.anim };
  const set = (patch: Partial<Anim>) =>
    updateNodes(ids, (n) => {
      const next = { ...DEFAULT_ANIM, ...n.anim, ...patch };
      const idle = next.hover === "none" && next.entrance === "none" && next.scroll === "none" && next.loop === "none";
      if (idle) delete n.anim;
      else n.anim = next;
    }, `anim:${ids.join(",")}:${Object.keys(patch).join(",")}`);
  const custom = project.keyframes.map((k) => k.name).filter(Boolean);

  return (
    <div data-testid="motion-panel">
      <p className="px-4 py-3 text-[12px] text-ui-on-surface-variant">
        Every animation stops for visitors who ask for reduced motion (prefers-reduced-motion), and scroll reveals show at once. The canvas holds still while you edit; press Preview to play.
      </p>
      <Section title="Hover & focus" open>
        <Field label="Hover effect (also on keyboard focus)">
          <select className="ui-select" value={a.hover} onChange={(e) => set({ hover: e.target.value as Anim["hover"] })} data-testid="anim-hover">
            {["none", "lift", "grow", "glow", "dim", "tilt"].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
      </Section>
      <Section title="Scroll-triggered" open>
        <Field label="Reveal when scrolled into view">
          <select className="ui-select" value={a.scroll} onChange={(e) => set({ scroll: e.target.value as Anim["scroll"] })} data-testid="anim-scroll">
            {["none", ...BUILTIN_ENTRANCE].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
      </Section>
      <Section title="Entrance" open>
        <Field label="On page load">
          <select className="ui-select" value={a.entrance} onChange={(e) => set({ entrance: e.target.value })} data-testid="anim-entrance">
            {["none", ...BUILTIN_ENTRANCE, ...custom].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        {a.entrance !== "none" && (
          <>
            <Range label="Duration" unit="ms" value={a.entranceMs} min={100} max={3000} step={50} onChange={(entranceMs) => set({ entranceMs })} />
            <Range label="Delay" unit="ms" value={a.entranceDelay} min={0} max={3000} step={50} onChange={(entranceDelay) => set({ entranceDelay })} />
          </>
        )}
      </Section>
      <Section title="Looping" open>
        <Field label="Loop">
          <select className="ui-select" value={a.loop} onChange={(e) => set({ loop: e.target.value })} data-testid="anim-loop">
            {["none", ...BUILTIN_LOOP, ...custom].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        {a.loop !== "none" && <Range label="Cycle" unit="ms" value={a.loopMs} min={200} max={20000} step={100} onChange={(loopMs) => set({ loopMs })} />}
        {a.loop === "gradient-pan" && !first.gradient && <p className="text-[12px] text-ui-error">gradient-pan needs a gradient with a 200% background size (Effects → Gradient → Animate).</p>}
      </Section>
      <div className="p-4">
        <Button icon="play_arrow" variant="tonal" onClick={() => setPlay(true)}>
          Preview animations
        </Button>
      </div>
      {custom.length === 0 && <p className="px-4 pb-4 text-[12px] text-ui-on-surface-variant">Add your own @keyframes under Site → Keyframes; they appear in these lists.</p>}
    </div>
  );
}
