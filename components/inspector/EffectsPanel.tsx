"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import {
  BLEND_MODES, boxShadowCss, CLIP_PRESETS, defaultFilters, defaultGlass, defaultNeu, defaultShadow, defaultTransform, defaultTransition,
  EASING_PRESETS, filterCss, glassDecls, MASK_PRESETS, neuDecls, transformCss, transitionCss,
  type Filters, type ShadowLayer,
} from "@/lib/effects";
import GradientEditor from "../GradientEditor";
import { Button, Code, ColorField, CopyButton, Field, Range, Section, Toggle } from "../ui";
import { setStyle, setStyles, useSelected } from "./shared";

const declsCss = (d: Record<string, string>) => Object.entries(d).map(([k, v]) => `${k}: ${v};`).join("\n");

function Output({ css, onApply, testId }: { css: string; onApply: () => void; testId?: string }) {
  return (
    <>
      <Code>{css}</Code>
      <div className="flex flex-wrap gap-2">
        <Button icon="check" variant="filled" onClick={onApply} testId={testId}>
          Apply
        </Button>
        <CopyButton text={css} label="Copy CSS" />
      </div>
    </>
  );
}

export default function EffectsPanel() {
  const { first, ids, bp } = useSelected();
  const updateNodes = useStore((s) => s.updateNodes);
  const [shadows, setShadows] = useState<ShadowLayer[]>([defaultShadow()]);
  const [glass, setGlass] = useState(defaultGlass());
  const [neu, setNeu] = useState(defaultNeu());
  const [filters, setFilters] = useState<Filters>(defaultFilters());
  const [backdrop, setBackdrop] = useState(false);
  const [transform, setTransform] = useState(defaultTransform());
  const [transition, setTransition] = useState(defaultTransition());
  if (!first) return null;
  const st = first.styles[bp] ?? {};
  const setSh = (i: number, patch: Partial<ShadowLayer>) => setShadows((l) => l.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const filterDecl: Record<string, string> = backdrop ? { "backdrop-filter": filterCss(filters), "-webkit-backdrop-filter": filterCss(filters) } : { filter: filterCss(filters) };

  return (
    <div data-testid="effects-panel">
      <Section title="Gradient" open testId="section-gradient">
        <GradientEditor value={first.gradient} onChange={(g) => updateNodes(ids, (n) => void (g ? (n.gradient = g) : delete n.gradient), `gradient:${ids.join(",")}`)} />
      </Section>

      <Section title="Box shadow">
        {shadows.map((s, i) => (
          <fieldset key={i} className="grid gap-2 rounded-[12px] border border-ui-outline-variant p-3">
            <legend className="px-1 text-[12px] font-medium">Layer {i + 1}</legend>
            <Range label="X" unit="px" value={s.x} min={-64} max={64} onChange={(x) => setSh(i, { x })} />
            <Range label="Y" unit="px" value={s.y} min={-64} max={64} onChange={(y) => setSh(i, { y })} />
            <Range label="Blur" unit="px" value={s.blur} min={0} max={128} onChange={(blur) => setSh(i, { blur })} />
            <Range label="Spread" unit="px" value={s.spread} min={-32} max={32} onChange={(spread) => setSh(i, { spread })} />
            <ColorField label="Colour" allowEmpty={false} value={s.color} onChange={(color) => setSh(i, { color: color ?? "var(--color-shade)" })} />
            <Range label="Opacity" unit="%" value={Math.round(s.opacity * 100)} min={0} max={100} onChange={(o) => setSh(i, { opacity: o / 100 })} />
            <Toggle label="Inset" checked={s.inset} onChange={(inset) => setSh(i, { inset })} />
            {shadows.length > 1 && <Button icon="delete" onClick={() => setShadows((l) => l.filter((_, j) => j !== i))}>Remove layer</Button>}
          </fieldset>
        ))}
        <Button icon="add" variant="outlined" onClick={() => setShadows((l) => [...l, defaultShadow()])}>
          Add layer
        </Button>
        <Output css={`box-shadow: ${boxShadowCss(shadows)};`} onApply={() => setStyle(ids, bp, "box-shadow", boxShadowCss(shadows))} />
      </Section>

      <Section title="Glassmorphism">
        <Range label="Blur" unit="px" value={glass.blur} min={0} max={40} onChange={(blur) => setGlass({ ...glass, blur })} />
        <Range label="Saturation" unit="%" value={glass.saturate} min={100} max={200} onChange={(saturate) => setGlass({ ...glass, saturate })} />
        <Range label="Tint" unit="%" value={glass.tint} min={0} max={100} onChange={(tint) => setGlass({ ...glass, tint })} />
        <Range label="Edge" unit="%" value={glass.border} min={0} max={100} onChange={(border) => setGlass({ ...glass, border })} />
        <Output css={declsCss(glassDecls(glass))} onApply={() => setStyles(ids, bp, glassDecls(glass))} />
      </Section>

      <Section title="Neumorphism">
        <Range label="Distance" unit="px" value={neu.distance} min={1} max={32} onChange={(distance) => setNeu({ ...neu, distance })} />
        <Range label="Blur" unit="px" value={neu.blur} min={0} max={64} onChange={(blur) => setNeu({ ...neu, blur })} />
        <Range label="Intensity" unit="%" value={neu.intensity} min={0} max={60} onChange={(intensity) => setNeu({ ...neu, intensity })} />
        <Toggle label="Pressed" checked={neu.pressed} onChange={(pressed) => setNeu({ ...neu, pressed })} />
        <Output css={declsCss(neuDecls(neu))} onApply={() => setStyles(ids, bp, neuDecls(neu))} />
      </Section>

      <Section title="Filters">
        <Toggle label="Apply to backdrop (backdrop-filter)" checked={backdrop} onChange={setBackdrop} />
        <Range label="Blur" unit="px" value={filters.blur} min={0} max={40} onChange={(blur) => setFilters({ ...filters, blur })} />
        <Range label="Brightness" unit="%" value={filters.brightness} min={0} max={200} onChange={(brightness) => setFilters({ ...filters, brightness })} />
        <Range label="Contrast" unit="%" value={filters.contrast} min={0} max={200} onChange={(contrast) => setFilters({ ...filters, contrast })} />
        <Range label="Grayscale" unit="%" value={filters.grayscale} min={0} max={100} onChange={(grayscale) => setFilters({ ...filters, grayscale })} />
        <Range label="Hue rotate" unit="deg" value={filters.hueRotate} min={0} max={360} onChange={(hueRotate) => setFilters({ ...filters, hueRotate })} />
        <Range label="Invert" unit="%" value={filters.invert} min={0} max={100} onChange={(invert) => setFilters({ ...filters, invert })} />
        <Range label="Saturate" unit="%" value={filters.saturate} min={0} max={300} onChange={(saturate) => setFilters({ ...filters, saturate })} />
        <Range label="Sepia" unit="%" value={filters.sepia} min={0} max={100} onChange={(sepia) => setFilters({ ...filters, sepia })} />
        <Output css={declsCss(filterDecl)} onApply={() => setStyles(ids, bp, filterDecl)} />
      </Section>

      <Section title="Blend modes">
        <Field label="Mix blend mode">
          <select className="ui-select" value={st["mix-blend-mode"] ?? ""} onChange={(e) => setStyle(ids, bp, "mix-blend-mode", e.target.value || undefined)}>
            <option value="">Default</option>
            {BLEND_MODES.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Background blend mode">
          <select className="ui-select" value={st["background-blend-mode"] ?? ""} onChange={(e) => setStyle(ids, bp, "background-blend-mode", e.target.value || undefined)}>
            <option value="">Default</option>
            {BLEND_MODES.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Isolation">
          <select className="ui-select" value={st.isolation ?? ""} onChange={(e) => setStyle(ids, bp, "isolation", e.target.value || undefined)}>
            <option value="">Default</option>
            <option>isolate</option>
            <option>auto</option>
          </select>
        </Field>
      </Section>

      <Section title="Mask">
        <Field label="Preset">
          <select
            className="ui-select"
            value={MASK_PRESETS.find((m) => m.value === st["mask-image"])?.name ?? ""}
            onChange={(e) => {
              const m = MASK_PRESETS.find((x) => x.name === e.target.value);
              const v = !m || m.value === "none" ? "" : m.value;
              setStyles(ids, bp, { "mask-image": v, "-webkit-mask-image": v });
            }}
          >
            <option value="">Custom / none</option>
            {MASK_PRESETS.map((m) => <option key={m.name}>{m.name}</option>)}
          </select>
        </Field>
        <Code>{st["mask-image"] ? `mask-image: ${st["mask-image"]};\n-webkit-mask-image: ${st["mask-image"]};` : "/* no mask */"}</Code>
      </Section>

      <Section title="Clip path">
        <Field label="Preset">
          <select className="ui-select" value={CLIP_PRESETS.find((c) => c.value === st["clip-path"])?.name ?? ""} onChange={(e) => {
            const c = CLIP_PRESETS.find((x) => x.name === e.target.value);
            setStyle(ids, bp, "clip-path", !c || c.value === "none" ? undefined : c.value);
          }}>
            <option value="">Custom / none</option>
            {CLIP_PRESETS.map((c) => <option key={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Clip path value">
          <input className="ui-input" value={st["clip-path"] ?? ""} onChange={(e) => setStyle(ids, bp, "clip-path", e.target.value || undefined)} spellCheck={false} />
        </Field>
      </Section>

      <Section title="Transform">
        <Range label="Move X" unit="px" value={transform.x} min={-200} max={200} onChange={(x) => setTransform({ ...transform, x })} />
        <Range label="Move Y" unit="px" value={transform.y} min={-200} max={200} onChange={(y) => setTransform({ ...transform, y })} />
        <Range label="Rotate" unit="deg" value={transform.rotate} min={-180} max={180} onChange={(rotate) => setTransform({ ...transform, rotate })} />
        <Range label="Scale" value={transform.scale} min={0.1} max={3} step={0.05} onChange={(scale) => setTransform({ ...transform, scale })} />
        <Range label="Skew X" unit="deg" value={transform.skewX} min={-45} max={45} onChange={(skewX) => setTransform({ ...transform, skewX })} />
        <Range label="Skew Y" unit="deg" value={transform.skewY} min={-45} max={45} onChange={(skewY) => setTransform({ ...transform, skewY })} />
        <Output css={`transform: ${transformCss(transform)};`} onApply={() => setStyle(ids, bp, "transform", transformCss(transform) === "none" ? undefined : transformCss(transform))} />
      </Section>

      <Section title="Transition">
        <Field label="Property">
          <select className="ui-select" value={transition.property} onChange={(e) => setTransition({ ...transition, property: e.target.value })}>
            {["all", "transform", "opacity", "background-color", "color", "box-shadow"].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Range label="Duration" unit="ms" value={transition.duration} min={0} max={2000} step={10} onChange={(duration) => setTransition({ ...transition, duration })} />
        <Range label="Delay" unit="ms" value={transition.delay} min={0} max={2000} step={10} onChange={(delay) => setTransition({ ...transition, delay })} />
        <Field label="Easing">
          <select className="ui-select" value={transition.easing} onChange={(e) => setTransition({ ...transition, easing: e.target.value })}>
            {EASING_PRESETS.map((x) => <option key={x.name} value={x.value}>{x.name}</option>)}
          </select>
        </Field>
        <Output css={`transition: ${transitionCss(transition)};`} onApply={() => setStyle(ids, bp, "transition", transitionCss(transition))} />
      </Section>
    </div>
  );
}
