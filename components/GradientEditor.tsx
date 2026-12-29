"use client";

import type { CSSProperties } from "react";
import type { Gradient, GradientKind, GradientTarget, GradientUse, Tokens } from "@/lib/types";
import { defaultGradientUse, GRADIENT_PRESETS, gradientCss, gradientRule, gradientTailwind } from "@/lib/gradient";
import { colorVar } from "@/lib/tokens";
import { useStore } from "@/lib/store";
import { Button, Code, ColorField, CopyButton, IconButton, Range, Seg, Toggle } from "./ui";

/** the project's colour tokens as custom properties, so previews in the builder chrome resolve them */
export function tokenVars(t: Tokens): CSSProperties {
  const out: Record<string, string> = {};
  for (const c of t.colors) out[`--color-${c.name}`] = c.light;
  return out as CSSProperties;
}

const KINDS: { value: GradientKind; label: string }[] = [
  { value: "linear", label: "Linear" },
  { value: "radial", label: "Radial" },
  { value: "conic", label: "Conic" },
  { value: "mesh", label: "Mesh" },
];
const TARGETS: { value: GradientTarget; label: string }[] = [
  { value: "background", label: "Fill" },
  { value: "text", label: "Text" },
  { value: "border", label: "Border" },
];

export default function GradientEditor({ value, onChange }: { value: GradientUse | undefined; onChange: (u: GradientUse | undefined) => void }) {
  const tokens = useStore((s) => s.project.tokens);
  if (!value) {
    return (
      <Button icon="gradient" variant="tonal" onClick={() => onChange(defaultGradientUse())} testId="gradient-add">
        Add gradient
      </Button>
    );
  }
  const u = value;
  const g = u.gradient;
  const setG = (patch: Partial<Gradient>) => onChange({ ...u, gradient: { ...g, ...patch } });
  const setStop = (i: number, patch: Partial<Gradient["stops"][number]>) => setG({ stops: g.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setMesh = (i: number, patch: Partial<Gradient["mesh"][number]>) => setG({ mesh: g.mesh.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const vars = tokenVars(tokens);

  const addStopAt = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (g.kind === "mesh") return;
    const r = e.currentTarget.getBoundingClientRect();
    const pos = Math.round(((e.clientX - r.left) / r.width) * 100);
    setG({ stops: [...g.stops, { color: colorVar("secondary-container"), opacity: 1, pos }].sort((a, b) => a.pos - b.pos) });
  };

  return (
    <div className="grid gap-3" data-testid="gradient-editor">
      <div className="flex items-center justify-between gap-2">
        <Seg label="Apply gradient to" value={u.target} options={TARGETS} onChange={(target) => onChange({ ...u, target })} />
        <IconButton icon="delete" label="Remove gradient" onClick={() => onChange(undefined)} />
      </div>

      <div style={vars}>
        <button
          type="button"
          aria-label={g.kind === "mesh" ? "Gradient preview" : "Gradient preview — click to add a stop"}
          onClick={addStopAt}
          className="relative block h-[64px] w-full overflow-hidden rounded-[12px] border border-ui-outline-variant"
          style={{ backgroundImage: gradientCss(g) }}
        >
          {g.kind !== "mesh" &&
            g.stops.map((s, i) => (
              <span key={i} className="pointer-events-none absolute bottom-0 h-[12px] w-[4px] -translate-x-1/2 rounded-full bg-ui-on-surface" style={{ left: `${s.pos}%` }} />
            ))}
        </button>
      </div>

      <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
        <legend className="mb-2 text-[12px] font-medium text-ui-on-surface-variant">Presets</legend>
        <div className="flex flex-wrap gap-2" style={vars}>
          {GRADIENT_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              className="m3-press h-[44px] w-[44px] rounded-full border border-ui-outline-variant"
              style={{ backgroundImage: gradientCss(p.gradient) }}
              aria-label={`Preset: ${p.name}`}
              title={p.name}
              onClick={() => onChange({ ...u, gradient: structuredClone(p.gradient) })}
            />
          ))}
        </div>
      </fieldset>

      <Seg label="Gradient type" value={g.kind} options={KINDS} onChange={(kind) => setG(kind === "mesh" && !g.mesh.length ? { kind, mesh: structuredClone(GRADIENT_PRESETS[5].gradient.mesh) } : { kind })} />
      {g.kind !== "mesh" && <Toggle label="Repeating" checked={g.repeating} onChange={(repeating) => setG({ repeating })} />}
      {(g.kind === "linear" || g.kind === "conic") && <Range label="Angle" unit="deg" value={g.angle} min={0} max={360} onChange={(angle) => setG({ angle })} />}
      {g.kind === "radial" && (
        <Seg label="Shape" value={g.shape} options={[{ value: "ellipse", label: "Ellipse" }, { value: "circle", label: "Circle" }]} onChange={(shape) => setG({ shape })} />
      )}
      {(g.kind === "radial" || g.kind === "conic") && (
        <>
          <Range label="Center X" unit="%" value={g.x} min={0} max={100} onChange={(x) => setG({ x })} />
          <Range label="Center Y" unit="%" value={g.y} min={0} max={100} onChange={(y) => setG({ y })} />
        </>
      )}

      {g.kind === "mesh" ? (
        <>
          <ColorField label="Base colour" allowEmpty={false} value={g.stops[0]?.color} onChange={(c) => setG({ stops: [{ color: c ?? colorVar("surface"), opacity: 1, pos: 0 }] })} />
          {g.mesh.map((m, i) => (
            <fieldset key={i} className="grid gap-2 rounded-[12px] border border-ui-outline-variant p-3">
              <legend className="px-1 text-[12px] font-medium">Point {i + 1}</legend>
              <ColorField label="Colour" allowEmpty={false} value={m.color} onChange={(c) => setMesh(i, { color: c ?? colorVar("primary") })} />
              <Range label="X" unit="%" value={m.x} min={0} max={100} onChange={(x) => setMesh(i, { x })} />
              <Range label="Y" unit="%" value={m.y} min={0} max={100} onChange={(y) => setMesh(i, { y })} />
              <Range label="Size" unit="%" value={m.size} min={5} max={100} onChange={(size) => setMesh(i, { size })} />
              <Range label="Opacity" unit="%" value={Math.round(m.opacity * 100)} min={0} max={100} onChange={(o) => setMesh(i, { opacity: o / 100 })} />
              <Button icon="delete" onClick={() => setG({ mesh: g.mesh.filter((_, j) => j !== i) })}>
                Remove point
              </Button>
            </fieldset>
          ))}
          <Button icon="add" variant="outlined" onClick={() => setG({ mesh: [...g.mesh, { x: 50, y: 50, color: colorVar("primary-container"), opacity: 1, size: 50 }] })}>
            Add point
          </Button>
        </>
      ) : (
        <>
          {g.stops.map((s, i) => (
            <fieldset key={i} className="grid gap-2 rounded-[12px] border border-ui-outline-variant p-3" data-testid={`stop-${i}`}>
              <legend className="px-1 text-[12px] font-medium">Stop {i + 1}</legend>
              <ColorField label="Colour" allowEmpty={false} value={s.color} onChange={(c) => setStop(i, { color: c ?? colorVar("primary") })} />
              <Range label="Position" unit="%" value={s.pos} min={0} max={100} onChange={(pos) => setStop(i, { pos })} />
              <Range label="Opacity" unit="%" value={Math.round(s.opacity * 100)} min={0} max={100} onChange={(o) => setStop(i, { opacity: o / 100 })} />
              {g.stops.length > 2 && (
                <Button icon="delete" onClick={() => setG({ stops: g.stops.filter((_, j) => j !== i) })}>
                  Remove stop
                </Button>
              )}
            </fieldset>
          ))}
          <Button icon="add" variant="outlined" testId="stop-add" onClick={() => setG({ stops: [...g.stops, { color: colorVar("secondary-container"), opacity: 1, pos: 100 }] })}>
            Add stop
          </Button>
        </>
      )}

      {u.target === "border" && <Range label="Border width" unit="px" value={u.borderWidth} min={1} max={16} onChange={(borderWidth) => onChange({ ...u, borderWidth })} />}
      <Toggle label="Animate (pans; still when reduced motion is on)" checked={u.animated} onChange={(animated) => onChange({ ...u, animated })} />
      {u.animated && <Range label="Cycle" unit="s" value={u.duration} min={1} max={30} onChange={(duration) => onChange({ ...u, duration })} />}

      <Code testId="gradient-css">{gradientRule(u)}</Code>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={gradientRule(u)} label="Copy CSS" />
        <CopyButton text={gradientTailwind(u)} label="Copy Tailwind" />
      </div>
    </div>
  );
}
