"use client";

import { useEffect, useState } from "react";
import type { Bp, WNode } from "@/lib/types";
import { BPS } from "@/lib/types";
import { effectiveHidden } from "@/lib/css";
import { useStore } from "@/lib/store";
import { Button, ColorField, Field, Icon, Row, Section, Seg, TokenInput } from "../ui";
import { elOf } from "../dnd";
import { placeFree, isFree, styleAt, unfree } from "../freePlace";
import { BP_LABEL, inherited, setStyle, useSelected } from "./shared";

function SI({ n, ids, bp, prop, label, suggestions, testId }: { n: WNode; ids: string[]; bp: Bp; prop: string; label: string; suggestions?: string[]; testId?: string }) {
  return (
    <TokenInput
      label={label}
      value={n.styles[bp]?.[prop]}
      placeholder={inherited(n, bp, prop) ?? ""}
      suggestions={suggestions}
      onChange={(v) => setStyle(ids, bp, prop, v)}
      testId={testId ?? `style-${prop}`}
    />
  );
}

function Pick({ n, ids, bp, prop, label, options }: { n: WNode; ids: string[]; bp: Bp; prop: string; label: string; options: string[] }) {
  const v = n.styles[bp]?.[prop] ?? "";
  const inh = inherited(n, bp, prop);
  return (
    <Field label={label}>
      <select className="ui-select" value={v} onChange={(e) => setStyle(ids, bp, prop, e.target.value || undefined)} data-testid={`style-${prop}`}>
        <option value="">{inh ? `Inherit (${inh})` : "Default"}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Color({ n, ids, bp, prop, label }: { n: WNode; ids: string[]; bp: Bp; prop: string; label: string }) {
  return <ColorField label={label} value={n.styles[bp]?.[prop]} onChange={(v) => setStyle(ids, bp, prop, v)} />;
}

const GRID_SUGGEST = ["repeat(2, minmax(0, 1fr))", "repeat(3, minmax(0, 1fr))", "repeat(4, minmax(0, 1fr))", "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", "1fr 2fr", "subgrid"];

export default function StylePanel() {
  const { first, ids, bp, project } = useSelected();
  const t = project.tokens;
  if (!first) return null;
  const n = first;
  const p = { n, ids, bp };
  const space = ["0", ...t.spacing.map((s) => `var(--space-${s.name})`), "auto", `clamp(var(--space-4), 5vw, var(--space-16))`];
  const radius = t.radius.map((r) => `var(--radius-${r.name})`);
  const shadows = ["none", ...t.shadows.map((s) => `var(--shadow-${s.name})`)];
  const text = [...t.typeScale.map((s) => `var(--text-${s.name})`), "clamp(1rem, 2vw + 0.5rem, 1.5rem)"];
  const fonts = t.fonts.map((f) => `var(--font-${f.name})`);
  const sizes = ["100%", "auto", "fit-content", "min(100%, 720px)", "100vw", "clamp(240px, 50%, 640px)", ...space.slice(1, -2)];
  const hiddenHere = effectiveHidden(n, bp);
  const setHidden = (b: Bp, h: boolean | undefined) =>
    useStore.getState().updateNodes(ids, (d) => {
      const next = { ...d.hidden };
      if (h === undefined) delete next[b];
      else next[b] = h;
      d.hidden = next;
    });

  return (
    <div data-testid="style-panel">
      <p className="px-4 py-3 text-[12px] text-ui-on-surface-variant">
        Editing <strong className="text-ui-on-surface">{BP_LABEL[bp]}</strong>. Styles cascade mobile-first: empty fields inherit the value shown in grey.
      </p>
      {ids.length===1 && ["button","chip","fab","search","segmented"].includes(n.type) && (
        <div className="mx-4 mb-3 flex items-center gap-1 text-xs">
          <span className="mr-auto">Height</span>
          {[40,48,56,64].map(size=><button type="button" key={size} className="rounded-full bg-ui-surface-container-high p-2 hover:bg-ui-secondary-container" onClick={()=>useStore.getState().updateNodes(ids,item=>{
            const m=item.styles[bp]??={};
            m.height=m["min-height"]=size+"px";
            if(item.type==="fab" && !item.props.text) m.width=m["min-width"]=size+"px";
          })}>{size}</button>)}
        </div>
      )}
      {isFree(n, bp) && (
        <div className="mx-4 mb-3 flex flex-col items-start gap-2 rounded-[12px] bg-ui-surface-container-high px-3 py-3 text-[13px]" data-testid="free-note">
          <p className="flex items-center gap-2">
            <Icon name="drag_pan" />
            <span>
              Placed freely at {styleAt(n, bp, "left")}, {styleAt(n, bp, "top")}. Drag the element or use the arrow keys to move it.
            </span>
          </p>
          {ids.length===1 && <PositionFields node={n} bp={bp} />}
          <Button onClick={() => useStore.getState().updateNodes(ids, (d) => unfree(d as WNode))} testId="unfree">
            Put back in the layout
          </Button>
        </div>
      )}
      <Section title="Layout" open>
        <Pick {...p} prop="display" label="Display" options={["block", "flex", "grid", "inline-flex", "inline-grid", "inline-block", "inline", "contents", "none"]} />
        {/(flex)/.test(n.styles[bp]?.display ?? inherited(n, bp, "display") ?? "") && (
          <>
            <Row>
              <Pick {...p} prop="flex-direction" label="Direction" options={["row", "column", "row-reverse", "column-reverse"]} />
              <Pick {...p} prop="flex-wrap" label="Wrap" options={["nowrap", "wrap"]} />
            </Row>
          </>
        )}
        {/(grid)/.test(n.styles[bp]?.display ?? inherited(n, bp, "display") ?? "") && (
          <>
            <SI {...p} prop="grid-template-columns" label="Grid columns" suggestions={GRID_SUGGEST} />
            <SI {...p} prop="grid-template-rows" label="Grid rows" suggestions={["auto", "repeat(2, auto)", "subgrid"]} />
          </>
        )}
        <Row>
          <Pick {...p} prop="justify-content" label="Justify" options={["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly", "stretch"]} />
          <Pick {...p} prop="align-items" label="Align" options={["stretch", "flex-start", "center", "flex-end", "baseline"]} />
        </Row>
        <SI {...p} prop="gap" label="Gap" suggestions={space} />
        <Row>
          <SI {...p} prop="grid-column" label="Grid column" suggestions={["span 2", "1 / -1", "auto"]} />
          <SI {...p} prop="order" label="Order" suggestions={["-1", "0", "1"]} />
        </Row>
        <Row>
          <SI {...p} prop="flex" label="Flex" suggestions={["1", "none", "0 0 auto", "1 1 240px"]} />
          <Pick {...p} prop="align-self" label="Align self" options={["auto", "flex-start", "center", "flex-end", "stretch"]} />
        </Row>
        <Row>
          <Pick {...p} prop="position" label="Position" options={["static", "relative", "absolute", "fixed", "sticky"]} />
          <SI {...p} prop="z-index" label="Z-index" suggestions={["0", "1", "10", "100"]} />
        </Row>
        <Row cols={4}>
          <SI {...p} prop="top" label="Top" suggestions={space} />
          <SI {...p} prop="right" label="Right" suggestions={space} />
          <SI {...p} prop="bottom" label="Bottom" suggestions={space} />
          <SI {...p} prop="left" label="Left" suggestions={space} />
        </Row>
        <Row>
          <Pick {...p} prop="overflow" label="Overflow" options={["visible", "hidden", "auto", "clip"]} />
          <Pick {...p} prop="container-type" label="Container query" options={["inline-size", "size", "normal"]} />
        </Row>
        <Row>
          <Pick {...p} prop="scroll-snap-type" label="Scroll snap" options={["x mandatory", "y mandatory", "x proximity", "y proximity", "none"]} />
          <Pick {...p} prop="scroll-snap-align" label="Snap align" options={["start", "center", "end", "none"]} />
        </Row>
      </Section>

      <Section title="Spacing" open>
        <SI {...p} prop="padding" label="Padding" suggestions={space} testId="style-padding" />
        <Row>
          <SI {...p} prop="padding-block" label="Padding block" suggestions={space} />
          <SI {...p} prop="padding-inline" label="Padding inline" suggestions={space} />
        </Row>
        <SI {...p} prop="margin" label="Margin" suggestions={space} />
        <Row>
          <SI {...p} prop="margin-block" label="Margin block" suggestions={space} />
          <SI {...p} prop="margin-inline" label="Margin inline" suggestions={space} />
        </Row>
      </Section>

      <Section title="Size">
        <Row>
          <SI {...p} prop="width" label="Width" suggestions={sizes} />
          <SI {...p} prop="height" label="Height" suggestions={sizes} />
        </Row>
        <Row>
          <SI {...p} prop="min-width" label="Min width" suggestions={sizes} />
          <SI {...p} prop="max-width" label="Max width" suggestions={sizes} />
        </Row>
        <Row>
          <SI {...p} prop="min-height" label="Min height" suggestions={["100vh", "100dvh", "50vh", "240px"]} />
          <SI {...p} prop="max-height" label="Max height" suggestions={["100vh", "480px"]} />
        </Row>
        <Row>
          <SI {...p} prop="aspect-ratio" label="Aspect ratio" suggestions={["1", "4 / 3", "16 / 9", "3 / 4", "auto"]} />
          <Pick {...p} prop="object-fit" label="Object fit" options={["cover", "contain", "fill", "none", "scale-down"]} />
        </Row>
      </Section>

      <Section title="Typography">
        <Row>
          <SI {...p} prop="font-family" label="Font" suggestions={fonts} />
          <SI {...p} prop="font-size" label="Size" suggestions={text} />
        </Row>
        <Row>
          <Pick {...p} prop="font-weight" label="Weight" options={["300", "400", "500", "600", "700", "800"]} />
          <SI {...p} prop="line-height" label="Line height" suggestions={["1", "1.2", "1.5", "1.7", ...t.typeScale.map((s) => `var(--leading-${s.name})`)]} />
        </Row>
        <Row>
          <SI {...p} prop="letter-spacing" label="Letter spacing" suggestions={["-0.02em", "0", "0.02em", "0.1em"]} />
          <Pick {...p} prop="text-transform" label="Case" options={["none", "uppercase", "lowercase", "capitalize"]} />
        </Row>
        <Row>
          <Pick {...p} prop="text-align" label="Align" options={["start", "center", "end", "justify"]} />
          <Pick {...p} prop="text-wrap" label="Wrap" options={["wrap", "balance", "pretty", "nowrap"]} />
        </Row>
        <Color {...p} prop="color" label="Text colour" />
        <Pick {...p} prop="text-decoration" label="Decoration" options={["none", "underline", "line-through"]} />
      </Section>

      <Section title="Background">
        <Color {...p} prop="background-color" label="Background colour" />
        <SI {...p} prop="background-image" label="Background image" suggestions={["none", 'url("…")']} />
        <Row>
          <SI {...p} prop="background-size" label="Size" suggestions={["cover", "contain", "auto", "200% 200%"]} />
          <SI {...p} prop="background-position" label="Position" suggestions={["center", "top", "50% 0%"]} />
        </Row>
        <p className="text-[12px] text-ui-on-surface-variant">Gradients, glass and blend modes are under Effects.</p>
      </Section>

      <Section title="Border">
        <Row>
          <SI {...p} prop="border-width" label="Width" suggestions={["0", "1px", "2px", "4px"]} />
          <Pick {...p} prop="border-style" label="Style" options={["none", "solid", "dashed", "dotted", "double"]} />
        </Row>
        <Color {...p} prop="border-color" label="Border colour" />
        <SI {...p} prop="border-radius" label="Radius" suggestions={radius} />
        <SI {...p} prop="outline" label="Outline" suggestions={["2px solid var(--color-primary)"]} />
      </Section>

      <Section title="Shadow">
        <SI {...p} prop="box-shadow" label="Box shadow" suggestions={shadows} />
        <SI {...p} prop="text-shadow" label="Text shadow" suggestions={["none", "0 1px 2px color-mix(in srgb, var(--color-shade) 30%, transparent)"]} />
        <p className="text-[12px] text-ui-on-surface-variant">Build layered shadows in Effects → Box shadow.</p>
      </Section>

      <Section title="Visibility">
        <SI {...p} prop="opacity" label="Opacity" suggestions={["1", "0.8", "0.5", "0"]} />
        <Pick {...p} prop="visibility" label="Visibility" options={["visible", "hidden"]} />
        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <legend className="mb-2 text-[12px] font-medium text-ui-on-surface-variant">Show per breakpoint ({hiddenHere ? "hidden here" : "visible here"})</legend>
          {BPS.map((b) => (
            <div key={b} className="flex items-center justify-between gap-2">
              <span className="text-[13px]">{BP_LABEL[b]}</span>
              <Seg
                label={`Visibility at ${BP_LABEL[b]}`}
                value={n.hidden?.[b] === undefined ? "inherit" : n.hidden[b] ? "hide" : "show"}
                options={[
                  { value: "inherit", label: "Inherit" },
                  { value: "show", label: "Show" },
                  { value: "hide", label: "Hide" },
                ]}
                onChange={(v) => setHidden(b, v === "inherit" ? undefined : v === "hide")}
              />
            </div>
          ))}
        </fieldset>
      </Section>
    </div>
  );
}

function PositionFields({node,bp}:{node:WNode;bp:Bp}){
  const [width, setWidth] = useState(0);
  const element = () => {
    const doc = document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')?.contentDocument;
    return doc && elOf(doc, node.id) as HTMLElement | null;
  };
  // Canvas replaces its iframe contents after the inspector renders.
  useEffect(() => {
    const observer = new ResizeObserver(() => setWidth(element()?.offsetParent?.clientWidth ?? 0));
    const frame = requestAnimationFrame(() => {
      const parent = element()?.offsetParent;
      setWidth(parent?.clientWidth ?? 0);
      if (parent) observer.observe(parent);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [node, bp]);
  if(!width) return null;
  const raw=styleAt(node,bp,"left")??"0";
  const x=(parseFloat(raw)||0)*(raw.endsWith("%")?width/100:1);
  const y=parseFloat(styleAt(node,bp,"top")??"0")||0;
  return <Row>{(["X","Y"] as const).map(axis=><Field key={axis} label={axis+" (px)"}>
    <input className="ui-input" type="number" min={0} data-testid={"pos-"+axis}
      key={node.id+bp+axis+Math.round(axis==="X"?x:y)}
      defaultValue={Math.round(axis==="X"?x:y)}
      onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
      onBlur={e=>{
        const v=e.currentTarget.valueAsNumber;
        if(!Number.isFinite(v))return;
        const nextX=axis==="X"?Math.max(0,Math.min(width-(element()?.offsetWidth ?? 0),v)):x;
        useStore.getState().updateNodes([node.id],item=>placeFree(item,bp,100*nextX/width,axis==="Y"?Math.max(0,v):y));
      }}/>
    </Field>)}</Row>;
}
