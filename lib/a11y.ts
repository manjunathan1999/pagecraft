import { colord, extend } from "colord";
import a11yPlugin from "colord/plugins/a11y";
import type { Bp, Page, Project, Tokens, WNode } from "./types";
import { effectiveStyle } from "./css";
import { walk } from "./tree";

extend([a11yPlugin]);

export type Rule = "contrast" | "alt" | "heading-order" | "focus" | "keyboard" | "label";
export type Issue = { rule: Rule; severity: "error" | "warning"; nodeId?: string; message: string };

type Rgba = { r: number; g: number; b: number; a: number };

/** a colour value as RGBA, following token references and `color-mix(... transparent)` */
export function resolveColor(value: string | undefined, tokens: Tokens, scheme: "light" | "dark", depth = 0): Rgba | null {
  if (!value || depth > 4) return null;
  const v = value.trim();
  if (v === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const tok = /^var\(--color-([\w-]+)\)$/.exec(v);
  if (tok) {
    const t = tokens.colors.find((c) => c.name === tok[1]);
    return t ? resolveColor(scheme === "light" ? t.light : t.dark, tokens, scheme, depth + 1) : null;
  }
  const mix = /^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%,\s*transparent\)$/.exec(v);
  if (mix) {
    const c = resolveColor(mix[1], tokens, scheme, depth + 1);
    return c ? { ...c, a: c.a * (Number(mix[2]) / 100) } : null;
  }
  const c = colord(v);
  return c.isValid() ? c.toRgb() : null;
}

const over = (top: Rgba, under: Rgba): Rgba => {
  const a = top.a + under.a * (1 - top.a);
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const ch = (t: number, u: number) => (t * top.a + u * under.a * (1 - top.a)) / a;
  return { r: ch(top.r, under.r), g: ch(top.g, under.g), b: ch(top.b, under.b), a };
};

export const contrastRatio = (fg: Rgba, bg: Rgba) => colord(fg).contrast(colord(bg));

/** a length in px at a given viewport width (px, rem, em, vw, and clamp/min/max of sums of those) */
export function evalLength(v: string | undefined, vw: number): number | null {
  if (!v) return null;
  const s = v.trim();
  const fn = /^(clamp|min|max)\((.*)\)$/.exec(s);
  if (fn) {
    const args = splitArgs(fn[2]).map((a) => evalLength(a, vw));
    if (args.some((a) => a === null)) return null;
    const n = args as number[];
    if (fn[1] === "clamp") return Math.min(n[2], Math.max(n[0], n[1]));
    return fn[1] === "min" ? Math.min(...n) : Math.max(...n);
  }
  const terms = s.replace(/^calc\((.*)\)$/, "$1").split(/\s+(?=[+-]\s)/);
  let total = 0;
  for (const raw of terms) {
    const t = raw.replace(/\s+/g, "");
    const m = /^([+-]?[\d.]+)(px|rem|em|vw)?$/.exec(t);
    if (!m) return null;
    const num = Number(m[1]);
    total += m[2] === "rem" || m[2] === "em" ? num * 16 : m[2] === "vw" ? (num * vw) / 100 : num;
  }
  return total;
}

function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((a) => a.trim());
}

const TEXT_TYPES = new Set(["heading", "text", "button", "link", "input", "textarea", "accordion", "chip", "listitem", "fab", "badge", "switch", "checkbox", "slider", "radio", "select", "segmented"]);
const TYPE_TEXT: Record<number, string> = { 1: "display", 2: "headline", 3: "title" };
const NAMED = new Set(["button", "link", "chip", "fab", "listitem"]);
const LABELLED = new Set(["input", "textarea", "switch", "checkbox", "slider", "radio", "select"]);
const CHOOSING = new Set(["radio", "select", "segmented"]);

/** a toggle in its "off" state shows the base toggle look, not the filled button */
const offToggle = (n: WNode) => !!n.props.toggle && !n.props.pressed;

function defaultFg(n: WNode): string | undefined {
  if (n.type === "button") return offToggle(n) ? "var(--color-primary)" : "var(--color-on-primary)";
  if (n.type === "link") return "var(--color-primary)";
  if (n.type === "chip") return n.props.toggle && n.props.pressed ? "var(--color-on-secondary-container)" : "var(--color-on-surface-variant)";
  if (n.type === "fab") return "var(--color-on-primary-container)";
  if (n.type === "badge") return "var(--color-on-error)";
  return undefined;
}
function defaultBg(n: WNode): string | undefined {
  if (n.type === "button") return offToggle(n) ? "var(--color-surface-container-highest)" : "var(--color-primary)";
  if (n.type === "accordion") return "var(--color-surface-container-low)";
  if (n.type === "chip" && n.props.toggle && n.props.pressed) return "var(--color-secondary-container)";
  if (n.type === "fab") return "var(--color-primary-container)";
  if (n.type === "badge") return "var(--color-error)";
  return undefined;
}

function fontPx(n: WNode, st: Record<string, string>, tokens: Tokens, vw: number): { px: number; bold: boolean } {
  const tokenSize = (name: string) => tokens.typeScale.find((t) => t.name === name);
  let size: string | undefined = st["font-size"];
  let weight: string | undefined = st["font-weight"];
  if (!size && n.type === "heading") {
    const t = tokenSize(TYPE_TEXT[n.props.level ?? 2] ?? "body-lg");
    size = t?.size;
    weight ??= n.props.level && n.props.level > 3 ? "600" : t?.weight;
  }
  const tok = size && /^var\(--text-([\w-]+)\)$/.exec(size);
  if (tok) size = tokenSize(tok[1])?.size;
  return { px: evalLength(size, vw) ?? 16, bold: Number(weight ?? 400) >= 700 };
}

/** Static checks on one page. Contrast is checked in both the light and the dark scheme. */
export function auditPage(project: Project, page: Page, bp: Bp = "base", vw = 375): Issue[] {
  const issues: Issue[] = [];
  const { tokens } = project;

  const visit = (n: WNode, chain: WNode[]) => {
    const st = effectiveStyle(n, bp);
    if (TEXT_TYPES.has(n.type)) checkContrast(n, st, chain);
    for (const c of n.children) visit(c, [...chain, n]);
  };

  const checkContrast = (n: WNode, st: Record<string, string>, chain: WNode[]) => {
    const lineage = [...chain, n];
    if (n.gradient?.target === "text") {
      issues.push({ rule: "contrast", severity: "warning", nodeId: n.id, message: `"${n.name}" uses gradient text; check its contrast against the background by eye.` });
      return;
    }
    let fgValue: string | undefined;
    for (let i = lineage.length - 1; i >= 0 && !fgValue; i--) fgValue = effectiveStyle(lineage[i], bp).color ?? (i === lineage.length - 1 ? defaultFg(lineage[i]) : undefined);
    fgValue ??= "var(--color-on-surface)";
    for (const scheme of ["light", "dark"] as const) {
      if (project.themeMode !== "system" && project.themeMode !== scheme) continue;
      const layers: Rgba[] = [];
      let unknown = false;
      for (let i = lineage.length - 1; i >= 0; i--) {
        const s = effectiveStyle(lineage[i], bp);
        if (lineage[i].gradient && lineage[i].gradient!.target === "background") {
          unknown = true;
          break;
        }
        const bgv = s["background-color"] ?? (s.background && !/gradient|url\(/.test(s.background) ? s.background : undefined) ?? (i === lineage.length - 1 ? defaultBg(lineage[i]) : undefined);
        const c = resolveColor(bgv, tokens, scheme);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      if (unknown) {
        issues.push({ rule: "contrast", severity: "warning", nodeId: n.id, message: `"${n.name}" sits on a gradient; check its contrast by eye (${scheme}).` });
        return;
      }
      let bg = resolveColor("var(--color-surface)", tokens, scheme) ?? { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
      const fgRaw = resolveColor(fgValue, tokens, scheme);
      if (!fgRaw) continue;
      const fg = fgRaw.a < 1 ? over(fgRaw, bg) : fgRaw;
      const { px, bold } = fontPx(n, st, tokens, vw);
      const large = px >= 24 || (bold && px >= 18.66);
      const need = large ? 3 : 4.5;
      const ratio = contrastRatio(fg, bg);
      if (ratio < need) {
        issues.push({ rule: "contrast", severity: "error", nodeId: n.id, message: `"${n.name}" has ${ratio.toFixed(2)}:1 contrast in ${scheme} mode; WCAG AA needs ${need}:1.` });
      }
    }
  };

  visit(page.root, []);

  const pageIds = new Set(project.pages.map((pg) => pg.id));
  let prevLevel = 0;
  let h1s = 0;
  walk(page.root, (n) => {
    if (n.type === "heading") {
      const lvl = n.props.level ?? 2;
      if (lvl === 1) h1s++;
      if (prevLevel === 0 && lvl !== 1) issues.push({ rule: "heading-order", severity: "warning", nodeId: n.id, message: `The first heading is h${lvl}; pages should start with an h1.` });
      if (prevLevel && lvl > prevLevel + 1) issues.push({ rule: "heading-order", severity: "error", nodeId: n.id, message: `"${n.name}" jumps from h${prevLevel} to h${lvl}.` });
      prevLevel = lvl;
    }
    if (n.type === "image" && !n.props.decorative && !n.props.alt?.trim()) issues.push({ rule: "alt", severity: "error", nodeId: n.id, message: `"${n.name}" has no alt text (mark it decorative if it carries no meaning).` });
    const p = n.props;
    if (NAMED.has(n.type) && !p.text?.trim() && !p.ariaLabel?.trim()) issues.push({ rule: "keyboard", severity: "error", nodeId: n.id, message: `"${n.name}" has no accessible name.` });
    if (p.pageId && !pageIds.has(p.pageId)) issues.push({ rule: "keyboard", severity: "error", nodeId: n.id, message: `"${n.name}" links to a page that no longer exists.` });
    if (n.type === "link" && !p.pageId && (!p.href || p.href === "#")) issues.push({ rule: "keyboard", severity: "warning", nodeId: n.id, message: `"${n.name}" points nowhere yet (href "#").` });
    if (LABELLED.has(n.type) && !p.label?.trim()) issues.push({ rule: "label", severity: "error", nodeId: n.id, message: `"${n.name}" has no label.` });
    if ((n.type === "modal" || n.type === "snackbar") && !p.trigger?.trim()) issues.push({ rule: "keyboard", severity: "error", nodeId: n.id, message: `"${n.name}" has no trigger label.` });
    if (n.type === "snackbar" && !p.text?.trim()) issues.push({ rule: "label", severity: "error", nodeId: n.id, message: `"${n.name}" has no message.` });
    if (n.type === "badge" && p.text?.trim() && !p.ariaLabel?.trim()) issues.push({ rule: "label", severity: "warning", nodeId: n.id, message: `"${n.name}" is read out as just "${p.text.trim()}"; give it an accessible label such as "3 new messages".` });
    if (n.type === "slider" && (p.max ?? 100) <= (p.min ?? 0)) issues.push({ rule: "keyboard", severity: "error", nodeId: n.id, message: `"${n.name}" has a maximum that is not above its minimum.` });
    if (CHOOSING.has(n.type) && !p.options?.some((o) => o.trim())) issues.push({ rule: "label", severity: "error", nodeId: n.id, message: `"${n.name}" has no options.` });
    if (n.type === "container" && p.focusable && !p.ariaLabel?.trim()) issues.push({ rule: "label", severity: "warning", nodeId: n.id, message: `"${n.name}" can be focused but has no accessible label; name it so screen readers announce the region.` });
    const own = Object.values(n.styles).some((m) => m && /^(none|0)/.test((m.outline ?? "").trim()));
    if (own || (n.customCss && removesOutline(n.customCss))) issues.push({ rule: "focus", severity: "error", nodeId: n.id, message: `"${n.name}" removes its focus outline without a :focus-visible replacement.` });
  });
  if (h1s > 1) issues.push({ rule: "heading-order", severity: "warning", message: `The page has ${h1s} h1 headings; one is usual.` });
  if (removesOutline(project.globalCss)) issues.push({ rule: "focus", severity: "error", message: "Global CSS removes focus outlines without a :focus-visible replacement." });
  return issues;
}

export const removesOutline = (css: string) => /outline\s*:\s*(none|0)\b/.test(css) && !/:focus-visible/.test(css);
