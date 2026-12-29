import type { Tokens, ThemeMode } from "./types";

/* Default tokens are Material 3 Expressive values: purple light roles, the M3 baseline
 * dark scheme, and M3 elevation, shape and easing. */
export const DEFAULT_TOKENS: Tokens = {
  colors: [
    { name: "primary", light: "#6750A4", dark: "#D0BCFF" },
    { name: "on-primary", light: "#FFFFFF", dark: "#381E72" },
    { name: "primary-container", light: "#EADDFF", dark: "#4F378B" },
    { name: "on-primary-container", light: "#21005D", dark: "#EADDFF" },
    { name: "inverse-primary", light: "#D0BCFF", dark: "#6750A4" },
    { name: "secondary", light: "#625B71", dark: "#CCC2DC" },
    { name: "on-secondary", light: "#FFFFFF", dark: "#332D41" },
    { name: "secondary-container", light: "#E8DEF8", dark: "#4A4458" },
    { name: "on-secondary-container", light: "#1D192B", dark: "#E8DEF8" },
    { name: "tertiary", light: "#7D5260", dark: "#EFB8C8" },
    { name: "on-tertiary", light: "#FFFFFF", dark: "#492532" },
    { name: "tertiary-container", light: "#FFD8E4", dark: "#633B48" },
    { name: "on-tertiary-container", light: "#31111D", dark: "#FFD8E4" },
    { name: "surface", light: "#FEF7FF", dark: "#141218" },
    { name: "surface-container-low", light: "#F7F2FA", dark: "#1D1B20" },
    { name: "surface-container", light: "#F3EDF7", dark: "#211F26" },
    { name: "surface-container-high", light: "#ECE6F0", dark: "#2B2930" },
    { name: "surface-container-highest", light: "#E6E0E9", dark: "#36343B" },
    { name: "on-surface", light: "#1D1B20", dark: "#E6E0E9" },
    { name: "on-surface-variant", light: "#49454F", dark: "#CAC4D0" },
    { name: "inverse-surface", light: "#322F35", dark: "#E6E0E9" },
    { name: "inverse-on-surface", light: "#F5EFF7", dark: "#322F35" },
    { name: "outline", light: "#79747E", dark: "#938F99" },
    { name: "outline-variant", light: "#CAC4D0", dark: "#49454F" },
    { name: "error", light: "#B3261E", dark: "#F2B8B5" },
    { name: "on-error", light: "#FFFFFF", dark: "#601410" },
    { name: "error-container", light: "#F9DEDC", dark: "#8C1D18" },
    { name: "on-error-container", light: "#410E0B", dark: "#F9DEDC" },
    { name: "highlight", light: "#FFFFFF", dark: "#36343B" },
    { name: "shade", light: "#000000", dark: "#000000" },
  ],
  fonts: [
    { name: "body", stack: "Roboto, system-ui, sans-serif", google: "Roboto:wght@400;500;600;700" },
    { name: "heading", stack: "Roboto, system-ui, sans-serif", google: "Roboto:wght@400;500;600;700" },
  ],
  typeScale: [
    { name: "display", size: "clamp(2.5rem, 4vw + 1rem, 4.5rem)", lineHeight: "1.1", weight: "700" },
    { name: "headline", size: "clamp(1.75rem, 2vw + 1rem, 2.75rem)", lineHeight: "1.2", weight: "600" },
    { name: "title", size: "1.375rem", lineHeight: "1.3", weight: "600" },
    { name: "body-lg", size: "1.125rem", lineHeight: "1.6", weight: "400" },
    { name: "body", size: "1rem", lineHeight: "1.6", weight: "400" },
    { name: "label", size: "0.875rem", lineHeight: "1.4", weight: "500" },
  ],
  spacing: [
    { name: "0", value: "0px" },
    { name: "1", value: "4px" },
    { name: "2", value: "8px" },
    { name: "3", value: "12px" },
    { name: "4", value: "16px" },
    { name: "6", value: "24px" },
    { name: "8", value: "32px" },
    { name: "12", value: "48px" },
    { name: "16", value: "64px" },
    { name: "24", value: "96px" },
  ],
  radius: [
    { name: "none", value: "0px" },
    { name: "sm", value: "8px" },
    { name: "md", value: "12px" },
    { name: "lg", value: "16px" },
    { name: "xl", value: "28px" },
    { name: "full", value: "999px" },
  ],
  shadows: [
    { name: "1", value: "0 1px 3px rgba(0,0,0,0.20), 0 4px 8px rgba(0,0,0,0.10)" },
    { name: "2", value: "0 6px 18px rgba(0, 0, 0, 0.1)" },
    { name: "3", value: "0 12px 32px rgba(0, 0, 0, 0.16)" },
  ],
  easings: [
    { name: "standard", value: "cubic-bezier(0.2, 0, 0, 1)" },
    { name: "emphasized", value: "cubic-bezier(0.32, 0.72, 0, 1)" },
  ],
};

/** projects saved before a role existed get its default, so every component's colours resolve */
export function withDefaultColors(t: Tokens): Tokens {
  const have = new Set(t.colors.map((c) => c.name));
  const missing = DEFAULT_TOKENS.colors.filter((c) => !have.has(c.name));
  return missing.length ? { ...t, colors: [...t.colors, ...missing.map((c) => ({ ...c }))] } : t;
}

export const colorVar = (name: string) => `var(--color-${name})`;
export const spaceVar = (name: string) => `var(--space-${name})`;
export const radiusVar = (name: string) => `var(--radius-${name})`;
export const shadowVar = (name: string) => `var(--shadow-${name})`;
export const textVar = (name: string) => `var(--text-${name})`;
export const fontVar = (name: string) => `var(--font-${name})`;

/** the `:root` custom properties of a token set (colors in the given scheme) */
function rootVars(t: Tokens, scheme: "light" | "dark"): string[] {
  const lines = t.colors.map((c) => `--color-${c.name}: ${scheme === "light" ? c.light : c.dark};`);
  if (scheme === "dark") return lines;
  return [
    ...lines,
    ...t.fonts.map((f) => `--font-${f.name}: ${f.stack};`),
    ...t.typeScale.flatMap((s) => [`--text-${s.name}: ${s.size};`, `--leading-${s.name}: ${s.lineHeight};`, `--weight-${s.name}: ${s.weight};`]),
    ...t.spacing.map((s) => `--space-${s.name}: ${s.value};`),
    ...t.radius.map((r) => `--radius-${r.name}: ${r.value};`),
    ...t.shadows.map((s) => `--shadow-${s.name}: ${s.value};`),
    ...t.easings.map((e) => `--ease-${e.name}: ${e.value};`),
    "--duration-settle: 340ms;",
  ];
}

/** Tokens as CSS variables. `system` follows prefers-color-scheme; an explicit
 *  `data-theme` on <html> always wins, so the editor can preview either scheme. */
export function tokensCss(t: Tokens, mode: ThemeMode): string {
  const indent = (ls: string[]) => ls.map((l) => `    ${l}`).join("\n");
  const light = rootVars(t, "light");
  const dark = rootVars(t, "dark");
  const out = [`  :root {\n${indent(light)}\n    color-scheme: light;\n  }`];
  if (mode === "system") out.push(`  @media (prefers-color-scheme: dark) {\n    :root:not([data-theme="light"]) {\n${dark.map((l) => `      ${l}`).join("\n")}\n      color-scheme: dark;\n    }\n  }`);
  out.push(`  :root[data-theme="dark"] {\n${indent(dark)}\n    color-scheme: dark;\n  }`);
  return out.join("\n");
}

/** Google Fonts stylesheet for every font token that names a family */
export function googleFontsHref(t: Tokens): string | null {
  const fams = [...new Set(t.fonts.map((f) => f.google).filter((g): g is string => !!g))];
  if (!fams.length) return null;
  return `https://fonts.googleapis.com/css2?${fams.map((f) => `family=${f}`).join("&")}&display=swap`;
}

/** Material Symbols Rounded with a variable FILL axis, so a toggled icon can fill in */
export const ICON_FONT_HREF = "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400..700,0..1,0&display=block";

export const FONT_CHOICES: { label: string; stack: string; google?: string }[] = [
  { label: "Roboto", stack: "Roboto, system-ui, sans-serif", google: "Roboto:wght@400;500;600;700" },
  { label: "Roboto Flex", stack: "'Roboto Flex', Roboto, system-ui, sans-serif", google: "Roboto+Flex:wght@400;500;600;700" },
  { label: "Roboto Serif", stack: "'Roboto Serif', Georgia, serif", google: "Roboto+Serif:wght@400;500;600;700" },
  { label: "System", stack: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
];
