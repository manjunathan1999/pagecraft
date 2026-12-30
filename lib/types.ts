/** Mobile-first breakpoints: `base` applies everywhere, `md` from 768px, `lg` from 1280px. */
export type Bp = "base" | "md" | "lg";
export const BPS: Bp[] = ["base", "md", "lg"];
export const BP_MIN: Record<Bp, number> = { base: 0, md: 768, lg: 1280 };

/** kebab-case CSS property -> value */
export type StyleMap = Record<string, string>;

export type GradientKind = "linear" | "radial" | "conic" | "mesh";
export type GradientStop = { color: string; opacity: number; pos: number };
export type MeshPoint = { x: number; y: number; color: string; opacity: number; size: number };
export type Gradient = {
  kind: GradientKind;
  repeating: boolean;
  angle: number;
  shape: "circle" | "ellipse";
  x: number;
  y: number;
  stops: GradientStop[];
  /** mesh only: the radial layers painted over `stops[0].color` */
  mesh: MeshPoint[];
};
export type GradientTarget = "background" | "text" | "border";
export type GradientUse = {
  target: GradientTarget;
  gradient: Gradient;
  animated: boolean;
  /** seconds per animation cycle */
  duration: number;
  /** border target only, px */
  borderWidth: number;
};

export type HoverPreset = "none" | "lift" | "grow" | "glow" | "dim" | "tilt";
export type EntrancePreset = "none" | "fade" | "fade-up" | "zoom-in" | "slide-left";
export type LoopPreset = "none" | "pulse" | "spin" | "float" | "gradient-pan";
export type Anim = {
  hover: HoverPreset;
  entrance: EntrancePreset | string;
  entranceMs: number;
  entranceDelay: number;
  scroll: EntrancePreset;
  loop: LoopPreset | string;
  loopMs: number;
};

export type NodeType =
  | "page"
  | "section"
  | "container"
  | "heading"
  | "text"
  | "button"
  | "link"
  | "image"
  | "input"
  | "textarea"
  | "form"
  | "divider"
  | "accordion"
  | "modal"
  | "tabs"
  | "icon"
  | "chip"
  | "switch"
  | "checkbox"
  | "slider"
  | "list"
  | "listitem"
  | "search"
  | "fab"
  | "snackbar"
  | "badge"
  | "radio"
  | "select"
  | "segmented"
  | "progress";

export const NODE_TYPES: NodeType[] = [
  "page", "section", "container", "heading", "text", "button", "link", "image", "input", "textarea", "form", "divider", "accordion", "modal", "tabs",
  "icon", "chip", "switch", "checkbox", "slider", "list", "listitem", "search", "fab", "snackbar", "badge", "radio", "select", "segmented", "progress",
];

export type ProgressVariant = "linear" | "circular" | "loading";

export type ContainerTag = "div" | "section" | "header" | "footer" | "nav" | "main" | "article" | "aside" | "ul" | "li";

export type NodeProps = {
  text?: string;
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  href?: string;
  src?: string;
  alt?: string;
  /** images: purely decorative, rendered with an empty alt */
  decorative?: boolean;
  placeholder?: string;
  inputType?: "text" | "email" | "tel" | "url" | "number" | "password" | "date" | "time";
  name?: string;
  label?: string;
  required?: boolean;
  /** buttons: submit the surrounding form */
  submit?: boolean;
  summary?: string;
  open?: boolean;
  trigger?: string;
  tabs?: string[];
  tag?: ContainerTag;
  ariaLabel?: string;
  /** a Material Symbols name, e.g. "favorite" */
  icon?: string;
  /** buttons, chips, list items, FABs: link to another page of the project (wins over href) */
  pageId?: string;
  /** buttons and chips: flip on and off when pressed */
  toggle?: boolean;
  /** toggles: on at first */
  pressed?: boolean;
  /** toggles: the label while on; when set the label changes instead of using aria-pressed */
  toggledText?: string;
  toggledIcon?: string;
  /** switches and checkboxes */
  checked?: boolean;
  /** sliders */
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  /** list items: the second line, and the text at the end */
  supporting?: string;
  trailing?: string;
  /** FABs */
  size?: "small" | "medium" | "large";
  /** FABs: fixed to the bottom-right corner of the viewport */
  pinned?: boolean;
  /** FABs: show the label beside the icon */
  extended?: boolean;
  /** snackbars: the action button label and how long it stays, in ms */
  action?: string;
  duration?: number;
  /** radio groups, dropdowns and segmented buttons: one choice per entry; blank entries are skipped */
  options?: string[];
  /** radio groups, dropdowns and segmented buttons: the chosen option, counted among the non-blank ones */
  selected?: number;
  /** progress: the indicator's shape; `value` (0–100) makes it determinate */
  variant?: ProgressVariant;
  /** containers: reachable by keyboard, for regions that scroll (carousels) */
  focusable?: boolean;
  composite?: boolean;
  magnetic?: boolean;
  note?: string;
  transition?: Transition;
  back?: boolean;
  part?: "bar" | "nav" | "rail" | "toolbar" | "sheet" | "menu";

  locked?: boolean;
};

export type WNode = {
  id: string;
  type: NodeType;
  name: string;
  props: NodeProps;
  styles: Partial<Record<Bp, StyleMap>>;
  hidden?: Partial<Record<Bp, boolean>>;
  /** toggles: the styles that apply while on */
  pressedStyles?: StyleMap;
  customCss?: string;
  gradient?: GradientUse;
  anim?: Anim;
  children: WNode[];
};

export type ColorToken = { name: string; light: string; dark: string };
export type ValueToken = { name: string; value: string };
export type FontToken = { name: string; stack: string; google?: string };
export type TypeToken = { name: string; size: string; lineHeight: string; weight: string };

export type Tokens = {
  colors: ColorToken[];
  fonts: FontToken[];
  typeScale: TypeToken[];
  spacing: ValueToken[];
  radius: ValueToken[];
  shadows: ValueToken[];
  easings: ValueToken[];
};

export type ThemeMode = "light" | "dark" | "system";

export type Keyframes = { name: string; css: string };

export const transitions = ["none","left","right","up","down","fade","expand"] as const;
export type Transition = typeof transitions[number];
export type Direction = "left"|"right"|"up"|"down";
export type Page = { id: string; name: string; slug: string; root: WNode;
  device?: "phone"|"desktop"; length?: number;
  swipes?: Partial<Record<Direction,{to:string;transition:Transition}>>;
};

export type Project = {
  version: 1;
  name: string;
  /** BCP 47 language of the exported pages */
  lang: string;
  description: string;
  tokens: Tokens;
  dynamicColor?:boolean;
  themeMode: ThemeMode;
  globalCss: string;
  keyframes: Keyframes[];
  pages: Page[];
};

/** node types that accept children */
export const CONTAINERS: NodeType[] = ["page", "section", "container", "form", "accordion", "modal", "tabs", "list"];
export const acceptsChildren = (t: NodeType) => CONTAINERS.includes(t);

/** whether a `child` may sit directly in a `parent`: a list holds list items only (a <ul>
 *  with anything else is invalid HTML), and list items live in lists only */
export const canContain = (parent: NodeType, child: NodeType) =>
  acceptsChildren(parent) && (parent === "list" ? child === "listitem" : child !== "listitem");
