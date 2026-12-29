import {
  argbFromHex,
  DynamicColor,
  DynamicScheme,
  Hct,
  hexFromArgb,
  MaterialDynamicColors as M,
  SchemeContent,
  SchemeExpressive,
  SchemeFidelity,
  SchemeMonochrome,
  SchemeNeutral,
  SchemeTonalSpot,
  SchemeVibrant,
} from "@material/material-color-utilities";
import type { ColorToken } from "./types";

export type SeedVariant = "tonal-spot" | "vibrant" | "expressive" | "fidelity" | "content" | "neutral" | "monochrome";
export type SeedContrast = "standard" | "medium" | "high";

export const SEED_VARIANTS: { value: SeedVariant; label: string }[] = [
  { value: "tonal-spot", label: "Tonal spot" },
  { value: "vibrant", label: "Vibrant" },
  { value: "expressive", label: "Expressive" },
  { value: "fidelity", label: "Fidelity" },
  { value: "content", label: "Content" },
  { value: "neutral", label: "Neutral" },
  { value: "monochrome", label: "Monochrome" },
];

const CONTRAST: Record<SeedContrast, number> = { standard: 0, medium: 0.5, high: 1 };

const SCHEMES = {
  "tonal-spot": SchemeTonalSpot,
  vibrant: SchemeVibrant,
  expressive: SchemeExpressive,
  fidelity: SchemeFidelity,
  content: SchemeContent,
  neutral: SchemeNeutral,
  monochrome: SchemeMonochrome,
} satisfies Record<SeedVariant, new (hct: Hct, dark: boolean, contrast: number, spec?: "2021" | "2025") => DynamicScheme>;

/** token name -> M3 role. `highlight` is the light edge the neumorphism generator uses. */
export const ROLE_OF: Record<string, DynamicColor> = {
  primary: M.primary,
  "on-primary": M.onPrimary,
  "primary-container": M.primaryContainer,
  "on-primary-container": M.onPrimaryContainer,
  "inverse-primary": M.inversePrimary,
  secondary: M.secondary,
  "on-secondary": M.onSecondary,
  "secondary-container": M.secondaryContainer,
  "on-secondary-container": M.onSecondaryContainer,
  tertiary: M.tertiary,
  "on-tertiary": M.onTertiary,
  "tertiary-container": M.tertiaryContainer,
  "on-tertiary-container": M.onTertiaryContainer,
  error: M.error,
  "on-error": M.onError,
  "error-container": M.errorContainer,
  "on-error-container": M.onErrorContainer,
  surface: M.surface,
  "surface-container-low": M.surfaceContainerLow,
  "surface-container": M.surfaceContainer,
  "surface-container-high": M.surfaceContainerHigh,
  "surface-container-highest": M.surfaceContainerHighest,
  "on-surface": M.onSurface,
  "on-surface-variant": M.onSurfaceVariant,
  "inverse-surface": M.inverseSurface,
  "inverse-on-surface": M.inverseOnSurface,
  outline: M.outline,
  "outline-variant": M.outlineVariant,
  highlight: M.surfaceBright,
};

export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v.trim());

/** A full Material 3 colour scheme, light and dark, from one seed colour. */
export function schemeFromSeed(seed: string, variant: SeedVariant = "tonal-spot", contrast: SeedContrast = "standard"): ColorToken[] {
  const hct = Hct.fromInt(argbFromHex(seed));
  const Scheme = SCHEMES[variant];
  const light = new Scheme(hct, false, CONTRAST[contrast], "2025");
  const dark = new Scheme(hct, true, CONTRAST[contrast], "2025");
  return Object.entries(ROLE_OF).map(([name, role]) => ({
    name,
    light: hexFromArgb(role.getArgb(light)).toUpperCase(),
    dark: hexFromArgb(role.getArgb(dark)).toUpperCase(),
  }));
}

/** Replaces the M3 roles in `colors` with the generated ones and appends roles that were
 *  missing. Tokens that are not M3 roles (custom colours, `shade`) are kept as they are. */
export function applyScheme(colors: ColorToken[], scheme: ColorToken[]): ColorToken[] {
  const byName = new Map(scheme.map((c) => [c.name, c]));
  const out = colors.map((c) => byName.get(c.name) ?? c);
  for (const c of scheme) if (!colors.some((x) => x.name === c.name)) out.push(c);
  return out;
}
