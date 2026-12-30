import { z } from "zod";
import type { NodeType, Project, WNode } from "./types";
import { NODE_TYPES, transitions } from "./types";
import { withDefaultColors } from "./tokens";

const styleMap = z.record(z.string(), z.string());
const bpRecord = <T extends z.ZodType>(v: T) => z.object({ base: v.optional(), md: v.optional(), lg: v.optional() });

const stop = z.object({ color: z.string(), opacity: z.number(), pos: z.number() });
const gradient = z.object({
  kind: z.enum(["linear", "radial", "conic", "mesh"]),
  repeating: z.boolean(),
  angle: z.number(),
  shape: z.enum(["circle", "ellipse"]),
  x: z.number(),
  y: z.number(),
  stops: z.array(stop),
  mesh: z.array(z.object({ x: z.number(), y: z.number(), color: z.string(), opacity: z.number(), size: z.number() })),
});
const gradientUse = z.object({ target: z.enum(["background", "text", "border"]), gradient, animated: z.boolean(), duration: z.number(), borderWidth: z.number() });
const anim = z.object({
  hover: z.enum(["none", "lift", "grow", "glow", "dim", "tilt"]),
  entrance: z.string(),
  entranceMs: z.number(),
  entranceDelay: z.number(),
  scroll: z.enum(["none", "fade", "fade-up", "zoom-in", "slide-left"]),
  loop: z.string(),
  loopMs: z.number(),
});

const props = z.object({
  text: z.string().optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]).optional(),
  href: z.string().optional(),
  src: z.string().optional(),
  alt: z.string().optional(),
  decorative: z.boolean().optional(),
  placeholder: z.string().optional(),
  inputType: z.enum(["text", "email", "tel", "url", "number", "password", "date", "time"]).optional(),
  name: z.string().optional(),
  label: z.string().optional(),
  required: z.boolean().optional(),
  submit: z.boolean().optional(),
  summary: z.string().optional(),
  open: z.boolean().optional(),
  trigger: z.string().optional(),
  tabs: z.array(z.string()).optional(),
  tag: z.enum(["div", "section", "header", "footer", "nav", "main", "article", "aside", "ul", "li"]).optional(),
  ariaLabel: z.string().optional(),
  icon: z.string().optional(),
  pageId: z.string().optional(),
  toggle: z.boolean().optional(),
  pressed: z.boolean().optional(),
  toggledText: z.string().optional(),
  toggledIcon: z.string().optional(),
  checked: z.boolean().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
  value: z.number().optional(),
  supporting: z.string().optional(),
  trailing: z.string().optional(),
  size: z.enum(["small", "medium", "large"]).optional(),
  pinned: z.boolean().optional(),
  extended: z.boolean().optional(),
  action: z.string().optional(),
  duration: z.number().min(0).optional(),
  options: z.array(z.string()).optional(),
  selected: z.number().int().min(0).optional(),
  variant: z.enum(["linear", "circular", "loading"]).optional(),
  focusable: z.boolean().optional(),
  composite: z.boolean().optional(),
  magnetic: z.boolean().optional(),
  note:z.string().optional(), back:z.boolean().optional(),
  transition:z.enum(transitions).optional(),
  part:z.enum(["bar","nav","rail","toolbar","sheet","menu"]).optional(),
  locked: z.boolean().optional(),
});

export const nodeSchema: z.ZodType<WNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.enum(NODE_TYPES as [NodeType, ...NodeType[]]),
    name: z.string(),
    props,
    styles: bpRecord(styleMap),
    hidden: bpRecord(z.boolean()).optional(),
    pressedStyles: styleMap.optional(),
    customCss: z.string().optional(),
    gradient: gradientUse.optional(),
    anim: anim.optional(),
    children: z.array(nodeSchema),
  }),
) as z.ZodType<WNode>;

const valueToken = z.object({ name: z.string(), value: z.string() });

export const projectSchema = z.object({
  version: z.literal(1),
  name: z.string(),
  lang: z.string(),
  description: z.string(),
  tokens: z.object({
    colors: z.array(z.object({ name: z.string(), light: z.string(), dark: z.string() })),
    fonts: z.array(z.object({ name: z.string(), stack: z.string(), google: z.string().optional() })),
    typeScale: z.array(z.object({ name: z.string(), size: z.string(), lineHeight: z.string(), weight: z.string() })),
    spacing: z.array(valueToken),
    radius: z.array(valueToken),
    shadows: z.array(valueToken),
    easings: z.array(valueToken),
  }),
  dynamicColor:z.boolean().optional(),
  themeMode: z.enum(["light", "dark", "system"]),
  globalCss: z.string(),
  keyframes: z.array(z.object({ name: z.string(), css: z.string() })),
  pages: z
    .array(z.object({ id: z.string(), name: z.string(), slug: z.string(), root: nodeSchema,
      device:z.enum(["phone","desktop"]).optional(), length:z.number().min(1).max(3).optional(),
      swipes:z.partialRecord(z.enum(["left","right","up","down"]),z.object({to:z.string(),transition:z.enum(transitions)})).optional() }))
    .min(1),
});

/** a parsed file as a project, or the reason it is not one */
export function parseProject(value: unknown): { ok: true; project: Project } | { ok: false; error: string } {
  const r = projectSchema.safeParse(value);
  if (r.success) {
    const project = r.data as Project;
    return { ok: true, project: { ...project, tokens: withDefaultColors(project.tokens) } };
  }
  const first = r.error.issues[0];
  return { ok: false, error: first ? `${first.path.join(".") || "(root)"}: ${first.message}` : "invalid project" };
}
