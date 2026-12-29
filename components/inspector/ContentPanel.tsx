"use client";

import type { ContainerTag, NodeProps, NodeType } from "@/lib/types";
import { useStore } from "@/lib/store";
import { choices } from "@/lib/render";
import { ColorField, Field, Row, Section, Toggle } from "../ui";
import { useSelected } from "./shared";

const TAGS: ContainerTag[] = ["div", "section", "header", "footer", "nav", "main", "article", "aside", "ul", "li"];

const TEXTUAL = new Set<NodeType>(["heading", "text", "button", "link", "chip", "listitem", "fab", "snackbar", "badge"]);
const TEXT_LABEL: Partial<Record<NodeType, string>> = { fab: "Label", snackbar: "Message", badge: "Count or short label", listitem: "Headline" };
const ICONIC = new Set<NodeType>(["button", "chip", "listitem", "fab", "icon"]);
const LINKABLE = new Set<NodeType>(["button", "link", "chip", "listitem", "fab", "search"]);
const CHOOSING = new Set<NodeType>(["radio", "select", "segmented"]);
const INPUT_TYPES = ["text", "email", "tel", "url", "number", "password", "date", "time"] as const;

export default function ContentPanel() {
  const { first, ids } = useSelected();
  const updateNodes = useStore((s) => s.updateNodes);
  const pages = useStore((s) => s.project.pages);
  if (!first) return null;
  const n = first;
  const p = n.props;
  const set = (patch: Partial<NodeProps>) =>
    updateNodes([n.id], (d) => {
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "") delete (d.props as Record<string, unknown>)[k];
        else (d.props as Record<string, unknown>)[k] = v;
      }
    }, `props:${n.id}:${Object.keys(patch).join(",")}`);
  const text = (label: string, key: keyof NodeProps, opts: { multiline?: boolean; testId?: string; placeholder?: string } = {}) => (
    <Field label={label}>
      {opts.multiline ? (
        <textarea className="ui-textarea font-[inherit] text-[14px]" value={(p[key] as string) ?? ""} placeholder={opts.placeholder} onChange={(e) => set({ [key]: e.target.value })} data-testid={opts.testId} />
      ) : (
        <input className="ui-input" value={(p[key] as string) ?? ""} placeholder={opts.placeholder} onChange={(e) => set({ [key]: e.target.value })} data-testid={opts.testId} />
      )}
    </Field>
  );
  const num = (label: string, key: "min" | "max" | "step" | "value" | "duration", fallback: number) => (
    <Field label={label}>
      <input
        className="ui-input"
        type="number"
        inputMode="decimal"
        value={p[key] ?? fallback}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v) && (key !== "step" || v > 0) && (key !== "duration" || v >= 0)) set({ [key]: v });
        }}
      />
    </Field>
  );
  const setPressed = (prop: string, v: string | undefined) =>
    updateNodes([n.id], (d) => {
      const m = (d.pressedStyles ??= {});
      if (v) m[prop] = v;
      else delete m[prop];
      if (!Object.keys(m).length) delete d.pressedStyles;
    }, `pressed:${n.id}:${prop}`);

  return (
    <Section title="Content" open testId="section-content">
      <Field label="Layer name">
        <input className="ui-input" value={n.name} onChange={(e) => updateNodes(ids.length === 1 ? ids : [n.id], (d) => void (d.name = e.target.value), `name:${n.id}`)} data-testid="prop-name" />
      </Field>
      {(n.type === "section" || n.type === "container") && (
        <Field label="HTML element">
          <select className="ui-select" value={p.tag ?? (n.type === "section" ? "section" : "div")} onChange={(e) => set({ tag: e.target.value as ContainerTag })}>
            {TAGS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
      )}
      {n.type === "container" && <Toggle label="Keyboard-focusable region (for scrolling rows)" checked={!!p.focusable} onChange={(focusable) => set({ focusable: focusable || undefined })} />}
      {CHOOSING.has(n.type) && (
        <>
          {text(n.type === "segmented" ? "Group label (read aloud)" : n.type === "radio" ? "Question (legend)" : "Label", "label")}
          <Field label="Options" hint="One per line">
            <textarea
              className="ui-textarea font-[inherit] text-[14px]"
              value={(p.options ?? []).join("\n")}
              onChange={(e) => set({ options: e.target.value.split("\n") })}
              data-testid="prop-options"
            />
          </Field>
          <Field label="Selected">
            <select className="ui-select" value={p.selected ?? ""} onChange={(e) => set({ selected: e.target.value === "" ? undefined : Number(e.target.value) })} data-testid="prop-selected">
              <option value="">{n.type === "select" ? "First (browser default)" : "None"}</option>
              {choices(p).map((c, i) => (
                <option key={`${i}-${c}`} value={i}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          {n.type !== "segmented" && (
            <>
              {text("Name", "name")}
              <Toggle label="Required" checked={!!p.required} onChange={(required) => set({ required: required || undefined })} />
            </>
          )}
        </>
      )}
      {n.type === "progress" && (
        <>
          <Field label="Style">
            <select className="ui-select" value={p.variant ?? "linear"} onChange={(e) => set({ variant: e.target.value === "linear" ? undefined : (e.target.value as NodeProps["variant"]) })} data-testid="prop-variant">
              <option value="linear">Linear bar</option>
              <option value="circular">Circular</option>
              <option value="loading">Loading indicator (shape morph)</option>
            </select>
          </Field>
          {text("Label (read aloud)", "label", { placeholder: "Loading" })}
          {p.variant !== "loading" && (
            <>
              <Toggle label="Shows how far along it is (determinate)" checked={p.value !== undefined} onChange={(on) => set({ value: on ? 50 : undefined })} />
              {p.value !== undefined && num("Value (0–100)", "value", 50)}
            </>
          )}
        </>
      )}
      {n.type === "heading" && (
        <Field label="Level">
          <select className="ui-select" value={p.level ?? 2} onChange={(e) => set({ level: Number(e.target.value) as NodeProps["level"] })} data-testid="prop-level">
            {[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>h{l}</option>)}
          </select>
        </Field>
      )}
      {TEXTUAL.has(n.type) && text(TEXT_LABEL[n.type] ?? "Text", "text", { multiline: n.type === "text", testId: "prop-text", placeholder: n.type === "badge" ? "Empty for a dot" : undefined })}
      {n.type === "listitem" && (
        <Row>
          {text("Supporting text", "supporting")}
          {text("Trailing text", "trailing")}
        </Row>
      )}
      {ICONIC.has(n.type) && (
        <Field label="Icon" hint="A Material Symbols name, e.g. star, favorite, search">
          <input className="ui-input" value={p.icon ?? ""} placeholder={n.type === "fab" ? "add" : n.type === "icon" ? "star" : "None"} onChange={(e) => set({ icon: e.target.value.trim() })} data-testid="prop-icon" />
        </Field>
      )}
      {LINKABLE.has(n.type) && !(p.toggle && (n.type === "button" || n.type === "chip")) && (
        <>
          <Field label={n.type === "search" ? "Results page" : "Link to"}>
            <select className="ui-select" value={p.pageId ?? ""} onChange={(e) => set({ pageId: e.target.value })} data-testid="prop-link-page">
              <option value="">{n.type === "search" ? "None (stay on the page)" : "Web address (href)"}</option>
              {pages.map((pg) => (
                <option key={pg.id} value={pg.id}>
                  Page: {pg.name}
                </option>
              ))}
              {p.pageId && !pages.some((pg) => pg.id === p.pageId) && <option value={p.pageId}>Deleted page</option>}
            </select>
          </Field>
          {!p.pageId && n.type !== "search" && text("Web address (href)", "href", { placeholder: n.type === "link" ? "https://… or #section" : "Leave empty for no link" })}
        </>
      )}
      {n.type === "button" && !p.href && !p.pageId && !p.toggle && <Toggle label="Submits its form" checked={!!p.submit} onChange={(submit) => set({ submit: submit || undefined })} />}
      {(n.type === "button" || n.type === "chip") && !p.href && !p.pageId && (
        <>
          <Toggle label={n.type === "chip" ? "Filter chip (toggles on and off)" : "Toggle button"} checked={!!p.toggle} onChange={(toggle) => set({ toggle: toggle || undefined, ...(toggle ? { submit: undefined } : { pressed: undefined }) })} />
          {p.toggle && (
            <>
              <Toggle label="On at first" checked={!!p.pressed} onChange={(pressed) => set({ pressed: pressed || undefined })} />
              <Row>
                {text("Text when on", "toggledText", { placeholder: "Same as off" })}
                {p.icon ? text("Icon when on", "toggledIcon", { placeholder: "Same, filled" }) : <span />}
              </Row>
              <span className="text-[12px] font-medium text-ui-on-surface-variant">Style when on</span>
              <Row>
                <ColorField label="Background" value={n.pressedStyles?.["background-color"]} onChange={(v) => setPressed("background-color", v)} />
                <ColorField label="Text colour" value={n.pressedStyles?.color} onChange={(v) => setPressed("color", v)} />
              </Row>
              <ColorField label="Border colour" value={n.pressedStyles?.["border-color"]} onChange={(v) => setPressed("border-color", v)} />
            </>
          )}
        </>
      )}
      {(n.type === "switch" || n.type === "checkbox") && (
        <>
          {text("Label", "label")}
          {text("Name", "name")}
          <Toggle label="On at first" checked={!!p.checked} onChange={(checked) => set({ checked: checked || undefined })} />
          <Toggle label="Required" checked={!!p.required} onChange={(required) => set({ required: required || undefined })} />
        </>
      )}
      {n.type === "slider" && (
        <>
          <Row>
            {text("Label", "label")}
            {text("Name", "name")}
          </Row>
          <Row cols={4}>
            {num("Min", "min", 0)}
            {num("Max", "max", 100)}
            {num("Step", "step", 1)}
            {num("Value", "value", 50)}
          </Row>
        </>
      )}
      {n.type === "search" && (
        <Row>
          {text("Label (read aloud)", "label", { placeholder: "Search" })}
          {text("Placeholder", "placeholder")}
        </Row>
      )}
      {n.type === "fab" && (
        <>
          <Field label="Size">
            <select className="ui-select" value={p.size ?? "medium"} onChange={(e) => set({ size: e.target.value === "medium" ? undefined : (e.target.value as NodeProps["size"]) })}>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </Field>
          <Toggle label="Show the label (extended)" checked={!!p.extended} onChange={(extended) => set({ extended: extended || undefined })} />
          <Toggle label="Pin to the bottom-right corner" checked={!!p.pinned} onChange={(pinned) => set({ pinned: pinned || undefined })} />
        </>
      )}
      {n.type === "snackbar" && (
        <>
          {text("Trigger button label", "trigger")}
          <Row>
            {text("Action label", "action", { placeholder: "None" })}
            {num("Hide after (ms, 0 = stays)", "duration", 4000)}
          </Row>
        </>
      )}
      {n.type === "image" && (
        <>
          {text("Image URL", "src")}
          <Toggle label="Decorative (empty alt)" checked={!!p.decorative} onChange={(decorative) => set({ decorative: decorative || undefined })} />
          {!p.decorative && text("Alt text", "alt", { testId: "prop-alt", placeholder: "Describe the image" })}
        </>
      )}
      {(n.type === "input" || n.type === "textarea") && (
        <>
          {text("Label", "label")}
          <Row>
            {text("Name", "name")}
            {text("Placeholder", "placeholder")}
          </Row>
          {n.type === "input" && (
            <Field label="Type">
              <select className="ui-select" value={p.inputType ?? "text"} onChange={(e) => set({ inputType: e.target.value as NodeProps["inputType"] })}>
                {INPUT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
          )}
          <Toggle label="Required" checked={!!p.required} onChange={(required) => set({ required: required || undefined })} />
        </>
      )}
      {n.type === "form" && text("Success message", "text")}
      {n.type === "accordion" && (
        <>
          {text("Summary", "summary")}
          <Toggle label="Open by default" checked={!!p.open} onChange={(open) => set({ open: open || undefined })} />
        </>
      )}
      {n.type === "modal" && text("Trigger button label", "trigger")}
      {n.type === "tabs" && (
        <div className="grid gap-2">
          <span className="text-[12px] font-medium text-ui-on-surface-variant">Tab labels (one per child panel)</span>
          {n.children.map((c, i) => (
            <input
              key={c.id}
              className="ui-input"
              aria-label={`Tab ${i + 1} label`}
              value={p.tabs?.[i] ?? ""}
              placeholder={`Tab ${i + 1}`}
              onChange={(e) => {
                const tabs = [...(p.tabs ?? [])];
                while (tabs.length < n.children.length) tabs.push("");
                tabs[i] = e.target.value;
                set({ tabs });
              }}
            />
          ))}
        </div>
      )}
      {text("Accessible label (aria-label)", "ariaLabel", { placeholder: "Optional" })}
    </Section>
  );
}
