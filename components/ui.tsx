"use client";

import { useId, type ReactNode } from "react";
import { colord } from "colord";
import { useStore } from "@/lib/store";

export function Icon({ name, fill, size }: { name: string; fill?: boolean; size?: number }) {
  return (
    <span className="msr" data-fill={fill ? "1" : undefined} aria-hidden="true" style={size ? { fontSize: size } : undefined}>
      {name}
    </span>
  );
}

type BtnProps = { icon: string; label: string; onClick?: () => void; pressed?: boolean; disabled?: boolean; variant?: "filled" | "tonal" | "outlined"; testId?: string };

export function IconButton({ icon, label, onClick, pressed, disabled, variant, testId }: BtnProps) {
  return (
    <button type="button" className="ui-btn ui-icon-btn m3-press" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} data-variant={variant} onClick={onClick} data-testid={testId}>
      <Icon name={icon} fill={pressed} />
    </button>
  );
}

export function Button({ children, icon, onClick, variant, disabled, testId, type = "button" }: { children: ReactNode; icon?: string; onClick?: () => void; variant?: "filled" | "tonal" | "outlined" | "danger"; disabled?: boolean; testId?: string; type?: "button" | "submit" }) {
  return (
    <button type={type} className="ui-btn m3-press" data-variant={variant} onClick={onClick} disabled={disabled} data-testid={testId}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function Section({ title, children, open = false, testId }: { title: string; children: ReactNode; open?: boolean; testId?: string }) {
  return (
    <details className="ui-section" open={open} data-testid={testId}>
      <summary>
        {title}
        <Icon name="expand_more" />
      </summary>
      <div className="ui-section-body">{children}</div>
    </details>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="ui-label">
      <span>{label}</span>
      {children}
      {hint && <span className="font-normal text-ui-on-surface-variant">{hint}</span>}
    </label>
  );
}

export function Row({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  return <div className={cols === 2 ? "grid grid-cols-2 gap-2" : cols === 3 ? "grid grid-cols-3 gap-2" : "grid grid-cols-4 gap-2"}>{children}</div>;
}

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; icon?: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="ui-seg">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} title={o.label} aria-label={o.icon ? o.label : undefined}>
          {o.icon ? <Icon name={o.icon} /> : o.label}
        </button>
      ))}
    </fieldset>
  );
}

export function Range({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="grid grid-cols-[1fr_72px] items-end gap-2">
      <label className="ui-label" htmlFor={id}>
        <span>{label}</span>
        <input id={id} className="m3-range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      </label>
      <input className="ui-input text-right" type="number" aria-label={`${label}${unit ? ` (${unit})` : ""}`} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-[14px]">
      <span>{label}</span>
      <input type="checkbox" className="h-[20px] w-[20px] accent-ui-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

const TOKEN_RE = /^var\(--color-([\w-]+)\)$/;

/** a colour: one of the design tokens (the default), or a custom value */
export function ColorField({ label, value, onChange, allowEmpty = true }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; allowEmpty?: boolean }) {
  const colors = useStore((s) => s.project.tokens.colors);
  const tok = value ? TOKEN_RE.exec(value)?.[1] : undefined;
  const mode = !value ? "" : tok ? tok : "custom";
  const hex = (() => {
    const t = tok ? colors.find((c) => c.name === tok)?.light : value;
    const c = t ? colord(t) : null;
    return c && c.isValid() ? c.toHex().slice(0, 7) : "#000000";
  })();
  return (
    <div className="ui-label">
      <span>{label}</span>
      <div className="flex gap-2">
        <input type="color" className="ui-swatch" aria-label={`${label} custom colour`} value={hex} onChange={(e) => onChange(e.target.value)} />
        <select className="ui-select" aria-label={`${label} token`} value={mode} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value === "custom" ? hex : `var(--color-${e.target.value})`)}>
          {allowEmpty && <option value="">Default</option>}
          {colors.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
          <option value="custom">Custom…</option>
        </select>
      </div>
      {mode === "custom" && <input className="ui-input" aria-label={`${label} value`} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} />}
    </div>
  );
}

/** a text value with token suggestions (spacing, radius, …) */
export function TokenInput({ label, value, placeholder, suggestions, onChange, testId }: { label: string; value: string | undefined; placeholder?: string; suggestions?: string[]; onChange: (v: string | undefined) => void; testId?: string }) {
  const id = useId();
  return (
    <label className="ui-label">
      <span>{label}</span>
      <input className="ui-input" list={suggestions?.length ? id : undefined} value={value ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)} data-testid={testId} spellCheck={false} />
      {suggestions?.length ? (
        <datalist id={id}>
          {suggestions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </datalist>
      ) : null}
    </label>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const toast = useStore((s) => s.showToast);
  return (
    <Button
      icon="content_copy"
      variant="tonal"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => toast(`${label} copied`),
          () => toast("Clipboard is not available here", "error"),
        );
      }}
    >
      {label}
    </Button>
  );
}

export function Code({ children, testId, label = "Code" }: { children: string; testId?: string; label?: string }) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard-reachable (WCAG 2.1.1, axe scrollable-region-focusable)
    <pre tabIndex={0} aria-label={label} className="no-scrollbar max-h-[160px] overflow-auto rounded-[12px] bg-ui-surface-container-high p-3 font-mono text-[11px] leading-[16px] break-all whitespace-pre-wrap" data-testid={testId}>
      {children}
    </pre>
  );
}
