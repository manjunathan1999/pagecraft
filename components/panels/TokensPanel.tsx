"use client";

import { useMemo, useState } from "react";
import { colord } from "colord";
import type { ThemeMode, Tokens, ValueToken } from "@/lib/types";
import { DEFAULT_TOKENS, FONT_CHOICES, tokensCss } from "@/lib/tokens";
import { applyScheme, isHexColor, schemeFromSeed, SEED_VARIANTS, type SeedContrast, type SeedVariant } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { Button, Code, CopyButton, Field, IconButton, Section, Seg } from "../ui";

const NAME_RE = /^[a-z][a-z0-9-]*$/;
const hex = (v: string) => {
  const c = colord(v);
  return c.isValid() ? c.toHex().slice(0, 7) : "#000000";
};

const PREVIEW = ["primary", "primary-container", "secondary-container", "tertiary-container", "surface-container", "on-surface"];

/** a whole M3 colour scheme, light and dark, generated from one seed colour */
function SeedSection() {
  const dynamic=useStore(s=>s.project.dynamicColor);
  const primary = useStore((s) => s.project.tokens.colors.find((c) => c.name === "primary")?.light);
  const update = useStore((s) => s.update);
  const toast = useStore((s) => s.showToast);
  const [seed, setSeed] = useState(() => (primary && isHexColor(hex(primary)) ? hex(primary) : "#6750a4"));
  const [variant, setVariant] = useState<SeedVariant>("tonal-spot");
  const [contrast, setContrast] = useState<SeedContrast>("standard");
  const scheme = useMemo(() => (isHexColor(seed) ? schemeFromSeed(seed, variant, contrast) : null), [seed, variant, contrast]);

  return (
    <Section title="Theme from a seed colour" open testId="section-seed">
      <div className="flex justify-between">
        {["#6750A4","#006A6A","#365CAA","#8C4156","#815512","#446732","#735573"].map(color=>
          <button type="button" key={color} aria-label={"Seed "+color} className="size-6 rounded-full" style={{background:color}} onClick={()=>setSeed(color)}/>)}
      </div>
      <div className="flex items-end gap-2">
        <input type="color" className="ui-swatch" aria-label="Seed colour" value={isHexColor(seed) ? seed.toLowerCase() : "#000000"} onChange={(e) => setSeed(e.target.value)} data-testid="seed-color" />
        <Field label="Seed (hex)">
          <input className="ui-input font-mono text-[12px]" value={seed} spellCheck={false} onChange={(e) => setSeed(e.target.value.trim())} data-testid="seed-hex" />
        </Field>
      </div>
      <Field label="Style">
        <select className="ui-select" value={variant} onChange={(e) => setVariant(e.target.value as SeedVariant)} data-testid="seed-variant">
          {SEED_VARIANTS.map((v) => (
            <option key={v.value} value={v.value}>
              {v.label}
            </option>
          ))}
        </select>
      </Field>
      <label className="text-xs"><input type="checkbox" checked={!!dynamic} onChange={e=>update(d=>{d.dynamicColor=e.target.checked})}/> Dynamic color in preview & prompt</label>
      <Seg<SeedContrast>
        label="Contrast"
        value={contrast}
        options={[
          { value: "standard", label: "Standard" },
          { value: "medium", label: "Medium" },
          { value: "high", label: "High" },
        ]}
        onChange={setContrast}
      />
      {scheme ? (
        <div className="grid gap-1" aria-hidden="true" data-testid="seed-preview">
          {(["light", "dark"] as const).map((mode) => (
            <div key={mode} className="flex overflow-hidden rounded-[8px]">
              {PREVIEW.map((name) => (
                <span key={name} className="h-[24px] flex-1" style={{ backgroundColor: scheme.find((c) => c.name === name)?.[mode] }} title={`${name} (${mode})`} />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[12px] text-ui-error" role="alert">
          Enter a colour as #RRGGBB.
        </p>
      )}
      <Button
        icon="palette"
        variant="tonal"
        disabled={!scheme}
        testId="seed-apply"
        onClick={() => {
          if (!scheme) return;
          update((d) => void (d.tokens.colors = applyScheme(d.tokens.colors, scheme)), "tokens:seed");
          toast("Colour scheme applied. Undo restores the old colours.");
        }}
      >
        Apply to light and dark
      </Button>
    </Section>
  );
}

export default function TokensPanel() {
  const tokens = useStore((s) => s.project.tokens);
  const themeMode = useStore((s) => s.project.themeMode);
  const update = useStore((s) => s.update);
  const toast = useStore((s) => s.showToast);
  const setT = (recipe: (t: Tokens) => void, key: string) => update((d) => recipe(d.tokens as Tokens), `tokens:${key}`);

  const valueList = (group: "spacing" | "radius" | "shadows" | "easings", label: string, prefix: string) => (
    <Section title={label}>
      {tokens[group].map((t: ValueToken, i: number) => (
        <div key={i} className="grid grid-cols-[88px_1fr_44px] items-end gap-2">
          <Field label="Name">
            <input className="ui-input" value={t.name} onChange={(e) => NAME_RE.test(e.target.value) || /^\d+$/.test(e.target.value) ? setT((d) => void (d[group][i].name = e.target.value), `${group}${i}n`) : toast("Names use a-z, 0-9 and -", "error")} />
          </Field>
          <Field label={`--${prefix}-${t.name}`}>
            <input className="ui-input" value={t.value} spellCheck={false} onChange={(e) => setT((d) => void (d[group][i].value = e.target.value), `${group}${i}v`)} />
          </Field>
          <IconButton icon="close" label={`Remove ${prefix} ${t.name}`} onClick={() => setT((d) => void d[group].splice(i, 1), `${group}-rm`)} />
        </div>
      ))}
      <Button icon="add" variant="outlined" onClick={() => setT((d) => void d[group].push({ name: `new-${d[group].length}`, value: d[group][d[group].length - 1]?.value ?? "0" }), `${group}-add`)}>
        Add
      </Button>
    </Section>
  );

  const css = tokensCss(tokens, themeMode);
  return (
    <div data-testid="tokens-panel">
      <Section title="Global shape & motion">
        <Field label="Corners"><select className="ui-select" value="" onChange={e=>setT(d=>{
          for(const token of d.radius) if(token.name!=="none") token.value=e.target.value==="rounded"?
            DEFAULT_TOKENS.radius.find(r=>r.name===token.name)?.value??token.value:e.target.value;
        },"all-radius")}>
          <option value="" disabled>Apply to all</option><option value="0px">Square</option><option value="rounded">Rounded</option><option value="999px">Full</option>
        </select></Field>
        <Field label="Motion"><select className="ui-select" value="" onChange={e=>setT(d=>{
          for(const token of d.easings) token.value=e.target.value==="standard"?
            DEFAULT_TOKENS.easings.find(r=>r.name===token.name)?.value??token.value:"linear(0, .36 12%, .78 25%, 1.04 43%, 1.015 65%, 1)";
        },"all-motion")}>
          <option value="" disabled>Apply to all</option><option value="standard">Standard</option><option value="expressive">Expressive</option>
        </select></Field>
      </Section>
      <div className="grid gap-2 p-4">
        <span className="text-[12px] font-medium text-ui-on-surface-variant">Exported theme</span>
        <Seg<ThemeMode>
          label="Theme mode"
          value={themeMode}
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(m) => update((d) => void (d.themeMode = m))}
        />
        <p className="text-[12px] text-ui-on-surface-variant">System follows the visitor's prefers-color-scheme. Every value below becomes a CSS variable.</p>
      </div>

      <SeedSection />

      <Section title="Colours" open>
        {tokens.colors.map((c, i) => (
          <div key={i} className="grid gap-2 rounded-[12px] bg-ui-surface-container-low p-2">
            <div className="flex items-end gap-2">
              <Field label="Name">
                <input className="ui-input" value={c.name} onChange={(e) => (NAME_RE.test(e.target.value) ? setT((d) => void (d.colors[i].name = e.target.value), `c${i}n`) : toast("Names use a-z, 0-9 and -", "error"))} />
              </Field>
              <IconButton icon="close" label={`Remove colour ${c.name}`} onClick={() => setT((d) => void d.colors.splice(i, 1), "c-rm")} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as const).map((scheme) => (
                <div key={scheme} className="flex items-end gap-2">
                  <input type="color" className="ui-swatch" aria-label={`${c.name} ${scheme}`} value={hex(c[scheme])} onChange={(e) => setT((d) => void (d.colors[i][scheme] = e.target.value), `c${i}${scheme}`)} data-testid={`token-${c.name}-${scheme}`} />
                  <Field label={scheme === "light" ? "Light" : "Dark"}>
                    <input className="ui-input font-mono text-[12px]" value={c[scheme]} spellCheck={false} onChange={(e) => setT((d) => void (d.colors[i][scheme] = e.target.value), `c${i}${scheme}t`)} />
                  </Field>
                </div>
              ))}
            </div>
          </div>
        ))}
        <Button icon="add" variant="outlined" onClick={() => setT((d) => void d.colors.push({ name: `color-${d.colors.length}`, light: "#6750A4", dark: "#D0BCFF" }), "c-add")}>
          Add colour
        </Button>
      </Section>

      <Section title="Fonts">
        {tokens.fonts.map((f, i) => (
          <Field key={i} label={`--font-${f.name}`}>
            <select
              className="ui-select"
              value={FONT_CHOICES.find((c) => c.stack === f.stack)?.label ?? ""}
              onChange={(e) => {
                const c = FONT_CHOICES.find((x) => x.label === e.target.value);
                if (c) setT((d) => void (d.fonts[i] = { name: f.name, stack: c.stack, ...(c.google ? { google: c.google } : {}) }), `f${i}`);
              }}
            >
              {!FONT_CHOICES.some((c) => c.stack === f.stack) && <option value="">{f.stack}</option>}
              {FONT_CHOICES.map((c) => <option key={c.label}>{c.label}</option>)}
            </select>
          </Field>
        ))}
      </Section>

      <Section title="Type scale">
        {tokens.typeScale.map((s, i) => (
          <fieldset key={i} className="grid gap-2 rounded-[12px] border border-ui-outline-variant p-2">
            <legend className="px-1 text-[12px] font-medium">--text-{s.name}</legend>
            <Field label="Size (clamp() for fluid type)">
              <input className="ui-input" value={s.size} spellCheck={false} onChange={(e) => setT((d) => void (d.typeScale[i].size = e.target.value), `t${i}s`)} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Line height">
                <input className="ui-input" value={s.lineHeight} onChange={(e) => setT((d) => void (d.typeScale[i].lineHeight = e.target.value), `t${i}l`)} />
              </Field>
              <Field label="Weight">
                <input className="ui-input" value={s.weight} onChange={(e) => setT((d) => void (d.typeScale[i].weight = e.target.value), `t${i}w`)} />
              </Field>
            </div>
          </fieldset>
        ))}
      </Section>

      {valueList("spacing", "Spacing (4/8 px scale)", "space")}
      {valueList("radius", "Radius", "radius")}
      {valueList("shadows", "Shadows", "shadow")}
      {valueList("easings", "Easings", "ease")}

      <Section title="CSS variables">
        <Code>{css}</Code>
        <CopyButton text={css} label="Copy CSS" />
      </Section>
    </div>
  );
}
