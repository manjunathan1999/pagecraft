import type { NodeProps, Page, Project, WNode } from "./types";
import { acceptsChildren } from "./types";
import { nodeClass, pageCss } from "./css";
import { googleFontsHref, ICON_FONT_HREF } from "./tokens";
import { RUNTIME_SCRIPT } from "./runtime";
import { walk } from "./tree";

/** One element tree feeds the canvas, the HTML export and the React export alike. */
export type El = { tag: string; attrs: Record<string, string | true>; children: (El | string)[] };

export type RenderOpts = {
  editor?: boolean;
  /** the project's pages, so links to a page resolve to its file */
  pages?: Pick<Page, "id" | "slug">[];
  /** the page being rendered: links to it carry aria-current="page" */
  current?: string;
};

/** a part's options without the blank lines left while typing */
export const choices = (p: NodeProps) => (p.options ?? []).map((s) => s.trim()).filter(Boolean);

const el = (tag: string, attrs: El["attrs"], children: El["children"] = []): El => ({ tag, attrs, children });

const icon = (name: string, extra = "") => el("span", { class: `wb-icon${extra ? ` ${extra}` : ""}`, "aria-hidden": "true" }, [name]);

/** the file a page is exported to */
export const pageFile = (p: Pick<Page, "slug">) => `${p.slug}.html`;

/** where a part links to: another page of the project wins over a typed href */
export function hrefOf(p: NodeProps, o: RenderOpts): string | undefined {
  if (p.pageId) {
    const target = o.pages?.find((x) => x.id === p.pageId);
    return target ? pageFile(target) : "#";
  }
  return p.href || undefined;
}

const linkAttrs = (p: NodeProps, o: RenderOpts, href: string): El["attrs"] => ({
  href,
  ...(p.pageId && p.pageId === o.current ? { "aria-current": "page" } : {}),
  ...(o.editor && p.pageId ? { "data-wb-page": p.pageId } : {}),
});

/** a toggle's attributes: `data-wb-on` drives its style; the state is aria-pressed unless the
 *  label itself changes (then the label is the state, as the ARIA practices advise) */
function toggleAttrs(p: NodeProps): El["attrs"] {
  if (!p.toggle) return {};
  const a: El["attrs"] = { "data-wb-toggle": true };
  if (p.pressed) a["data-wb-on"] = true;
  if (p.toggledText) {
    a["data-wb-text-on"] = p.toggledText;
    a["data-wb-text-off"] = p.text ?? "";
  } else a["aria-pressed"] = p.pressed ? "true" : "false";
  if (p.icon && p.toggledIcon) {
    a["data-wb-icon-on"] = p.toggledIcon;
    a["data-wb-icon-off"] = p.icon;
  }
  return a;
}

/** a button-like part's content: optional icon, then the label (in a span when the runtime may swap it) */
function labelled(p: NodeProps, wrap: boolean): El["children"] {
  const on = p.toggle && p.pressed;
  const name = on && p.toggledIcon ? p.toggledIcon : p.icon;
  const text = on && p.toggledText ? p.toggledText : (p.text ?? "");
  const out: El["children"] = [];
  if (name) out.push(icon(name));
  if (text || !name) out.push(wrap || name ? el("span", { class: "wb-label" }, [text]) : text);
  return out;
}

export const VOID = new Set(["img", "input", "hr", "br", "meta", "link"]);

function baseAttrs(n: WNode, extraClass: string[], o: RenderOpts): El["attrs"] {
  const a: El["attrs"] = { class: [`wb-${n.type}`, ...extraClass, nodeClass(n)].join(" ") };
  const moving = (n.anim && ((n.anim.entrance && n.anim.entrance !== "none") || (n.anim.loop && n.anim.loop !== "none"))) || n.gradient?.animated;
  if (moving) a["data-wb-anim"] = true;
  if (n.anim?.scroll && n.anim.scroll !== "none") a["data-wb-reveal"] = n.anim.scroll;
  if (n.props.ariaLabel) a["aria-label"] = n.props.ariaLabel;
  if (o.editor) {
    a["data-wb-id"] = n.id;
    if (acceptsChildren(n.type) && n.type !== "page" && !n.children.length) a["data-wb-empty"] = true;
  }
  return a;
}

const kids = (n: WNode, o: RenderOpts) => n.children.map((c) => buildEl(c, o));

export function buildEl(n: WNode, o: RenderOpts = {}): El {
  const p = n.props;
  switch (n.type) {
    case "page":
      return el("div", baseAttrs(n, [], o), kids(n, o));
    case "section":
      return el(p.tag ?? "section", baseAttrs(n, [], o), kids(n, o));
    case "container": {
      const a = baseAttrs(n, [], o);
      if (p.focusable) {
        a.tabindex = "0";
        if (!p.tag && p.ariaLabel) a.role = "region";
      }
      return el(p.tag ?? "div", a, kids(n, o));
    }
    case "heading":
      return el(`h${p.level ?? 2}`, baseAttrs(n, [], o), [p.text ?? ""]);
    case "text":
      return el("p", baseAttrs(n, [], o), [p.text ?? ""]);
    case "button": {
      const href = hrefOf(p, o);
      const extra = p.icon && !p.text && !p.toggledText ? ["wb-button--icon"] : [];
      return href
        ? el("a", { ...baseAttrs(n, extra, o), ...linkAttrs(p, o, href) }, labelled(p, false))
        : el("button", { ...baseAttrs(n, extra, o), type: p.submit ? "submit" : "button", ...toggleAttrs(p) }, labelled(p, !!p.toggledText));
    }
    case "link":
      return el("a", { ...baseAttrs(n, [], o), ...linkAttrs(p, o, hrefOf(p, o) ?? "#") }, [p.text ?? ""]);
    case "icon": {
      const a = baseAttrs(n, [], o);
      if (p.ariaLabel) a.role = "img";
      else a["aria-hidden"] = "true";
      return el("span", a, [p.icon || "star"]);
    }
    case "chip": {
      const href = hrefOf(p, o);
      const content: El["children"] = [];
      if (p.toggle) content.push(icon("check", "wb-chip-check"));
      content.push(...labelled(p, !!p.toggle));
      return href && !p.toggle
        ? el("a", { ...baseAttrs(n, [], o), ...linkAttrs(p, o, href) }, content)
        : el("button", { ...baseAttrs(n, [], o), type: "button", ...toggleAttrs(p) }, content);
    }
    case "switch":
    case "checkbox": {
      const input: El["attrs"] = { type: "checkbox", name: p.name || n.id };
      if (n.type === "switch") input.role = "switch";
      if (p.checked) input.checked = true;
      if (p.required) input.required = true;
      const label = el("span", { class: "wb-control-label" }, [p.label ?? ""]);
      const box = el("input", input);
      return el("label", baseAttrs(n, [], o), n.type === "switch" ? [label, box] : [box, label]);
    }
    case "slider": {
      const id = `s-${n.id}`;
      const min = p.min ?? 0;
      const max = p.max ?? 100;
      const value = Math.min(max, Math.max(min, p.value ?? Math.round((min + max) / 2)));
      return el("div", baseAttrs(n, [], o), [
        el("div", { class: "wb-slider-head" }, [el("label", { for: id }, [p.label ?? ""]), el("output", { for: id, "data-wb-output": true }, [String(value)])]),
        el("input", { type: "range", id, name: p.name || n.id, min: String(min), max: String(max), step: String(p.step ?? 1), value: String(value), "data-wb-slider": true }),
      ]);
    }
    case "list":
      return el("ul", { ...baseAttrs(n, [], o), role: "list" }, kids(n, o));
    case "listitem": {
      const href = hrefOf(p, o);
      const lines = el("span", { class: "wb-list-text" }, [
        el("span", { class: "wb-list-headline" }, [p.text ?? ""]),
        ...(p.supporting ? [el("span", { class: "wb-list-supporting" }, [p.supporting])] : []),
      ]);
      const row: El["children"] = [...(p.icon ? [icon(p.icon, "wb-list-leading")] : []), lines, ...(p.trailing ? [el("span", { class: "wb-list-trailing" }, [p.trailing])] : [])];
      return el("li", baseAttrs(n, [], o), [href ? el("a", { class: "wb-list-row", ...linkAttrs(p, o, href) }, row) : el("div", { class: "wb-list-row" }, row)]);
    }
    case "search": {
      const action = hrefOf(p, o);
      const a: El["attrs"] = { ...baseAttrs(n, [], o), role: "search", method: "get" };
      if (action) a.action = action;
      else a["data-wb-search"] = true;
      const input: El["attrs"] = { type: "search", name: p.name || "q", "aria-label": p.label || "Search" };
      if (p.placeholder) input.placeholder = p.placeholder;
      return el("form", a, [icon("search", "wb-search-icon"), el("input", input)]);
    }
    case "fab": {
      const href = hrefOf(p, o);
      const size = p.size ?? "medium";
      const extra = [`wb-fab--${size}`, ...(p.extended ? ["wb-fab--extended"] : []), ...(p.pinned ? ["wb-fab--pinned"] : [])];
      const a = baseAttrs(n, extra, o);
      if (!p.extended && !p.ariaLabel && p.text) a["aria-label"] = p.text;
      const content = [icon(p.icon || "add"), ...(p.extended ? [el("span", { class: "wb-label" }, [p.text ?? ""])] : [])];
      return href ? el("a", { ...a, ...linkAttrs(p, o, href) }, content) : el("button", { ...a, type: "button" }, content);
    }
    case "snackbar": {
      const id = `sb-${n.id}`;
      return el("div", baseAttrs(n, [], o), [
        el("button", { class: "wb-button", type: "button", "data-wb-snack": id }, [p.trigger ?? ""]),
        el("div", { class: "wb-snackbar-region", role: "status" }, [
          el("div", { class: "wb-snackbar-toast", id, hidden: true, "data-wb-duration": String(p.duration ?? 4000) }, [
            el("span", { class: "wb-snackbar-text" }, [p.text ?? ""]),
            ...(p.action ? [el("button", { class: "wb-snackbar-action", type: "button", "data-wb-snack-close": true }, [p.action])] : []),
            el("button", { class: "wb-snackbar-close", type: "button", "aria-label": "Dismiss", "data-wb-snack-close": true }, [icon("close")]),
          ]),
        ]),
      ]);
    }
    case "badge": {
      const a = baseAttrs(n, p.text ? [] : ["wb-badge--dot"], o);
      delete a["aria-label"];
      const sr = p.ariaLabel ? [el("span", { class: "wb-sr" }, [p.ariaLabel])] : [];
      return el("span", a, sr.length ? [el("span", { "aria-hidden": "true" }, [p.text ?? ""]), ...sr] : [p.text ?? ""]);
    }
    case "radio": {
      const name = p.name || n.id;
      return el("fieldset", baseAttrs(n, [], o), [
        el("legend", { class: "wb-radio-legend" }, [p.label ?? ""]),
        ...choices(p).map((c, i) => {
          const input: El["attrs"] = { type: "radio", name, value: c };
          if (i === p.selected) input.checked = true;
          if (p.required) input.required = true;
          return el("label", { class: "wb-radio-option" }, [el("input", input), el("span", {}, [c])]);
        }),
      ]);
    }
    case "select": {
      const control: El["attrs"] = { name: p.name || n.id };
      if (p.required) control.required = true;
      const options = choices(p).map((c, i) => el("option", i === p.selected ? { selected: true } : {}, [c]));
      return el("label", baseAttrs(n, ["wb-field"], o), [el("span", {}, [p.label ?? ""]), el("select", control, options)]);
    }
    case "segmented": {
      const a = baseAttrs(n, [], o);
      a.role = "group";
      a["aria-label"] = p.ariaLabel || p.label || n.name;
      return el(
        "div",
        a,
        choices(p).map((c, i) =>
          el("button", { class: "wb-segment", type: "button", "aria-pressed": i === p.selected ? "true" : "false", "data-wb-segment": true }, [icon("check", "wb-segment-check"), el("span", {}, [c])]),
        ),
      );
    }
    case "progress": {
      const variant = p.variant ?? "linear";
      const value = p.value === undefined || variant === "loading" ? null : Math.min(100, Math.max(0, p.value));
      const name = p.ariaLabel || p.label || "Loading";
      if (variant === "linear") {
        const a: El["attrs"] = { ...baseAttrs(n, [], o), max: "100", "aria-label": name };
        if (value !== null) a.value = String(value);
        return el("progress", a, []);
      }
      const a: El["attrs"] = { ...baseAttrs(n, [`wb-progress--${variant}`], o), role: "progressbar", "aria-label": name, "aria-valuemin": "0", "aria-valuemax": "100" };
      if (value !== null) a["aria-valuenow"] = String(value);
      else a["data-wb-indeterminate"] = true;
      if (variant === "loading") return el("div", a, [el("span", { class: "wb-loading-shape" })]);
      const ring = (cls: string, dash?: string) => el("circle", { class: cls, cx: "24", cy: "24", r: "20", pathLength: "100", ...(dash ? { "stroke-dasharray": dash } : {}) });
      return el("div", a, [el("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }, [ring("wb-progress-track"), ring("wb-progress-arc", `${value ?? 30} 100`)])]);
    }
    case "image":
      return el("img", { ...baseAttrs(n, [], o), src: p.src ?? "", alt: p.decorative ? "" : (p.alt ?? "") });
    case "input":
    case "textarea": {
      const control: El["attrs"] = { name: p.name || n.id };
      if (p.placeholder) control.placeholder = p.placeholder;
      if (p.required) control.required = true;
      const field = n.type === "input" ? el("input", { type: p.inputType ?? "text", ...control }) : el("textarea", { rows: "4", ...control }, [""]);
      return el("label", baseAttrs(n, ["wb-field"], o), [el("span", {}, [p.label ?? ""]), field]);
    }
    case "form":
      return el("form", { ...baseAttrs(n, [], o), "data-wb-form": true, "data-wb-success": p.text ?? "" }, [
        ...kids(n, o),
        el("p", { class: "wb-form-status", role: "status", "data-wb-status": true }, [""]),
      ]);
    case "divider":
      return el("hr", baseAttrs(n, [], o));
    case "accordion":
      return el("details", { ...baseAttrs(n, [], o), ...(p.open ? { open: true } : {}) }, [
        el("summary", {}, [p.summary ?? ""]),
        el("div", { class: "wb-accordion-body" }, kids(n, o)),
      ]);
    case "modal": {
      const dialogId = `d-${n.id}`;
      return el("div", baseAttrs(n, [], o), [
        el("button", { class: "wb-button", type: "button", "data-wb-open": dialogId, "aria-haspopup": "dialog" }, [p.trigger ?? ""]),
        el("dialog", { class: "wb-dialog", id: dialogId, "aria-label": p.trigger || "Dialog" }, [
          el("div", { class: "wb-dialog-body" }, kids(n, o)),
          el("form", { method: "dialog", class: "wb-dialog-actions" }, [el("button", { class: "wb-button", type: "submit" }, ["Close"])]),
        ]),
      ]);
    }
    case "tabs": {
      const labels = n.children.map((_, i) => p.tabs?.[i] || `Tab ${i + 1}`);
      const tabs = labels.map((label, i) =>
        el(
          "button",
          { class: "wb-tab", type: "button", role: "tab", id: `t-${n.id}-${i}`, "aria-controls": `p-${n.id}-${i}`, "aria-selected": i === 0 ? "true" : "false", tabindex: i === 0 ? "0" : "-1" },
          [label],
        ),
      );
      const panels = n.children.map((c, i) => {
        const inner = buildEl(c, o);
        inner.attrs = { ...inner.attrs, class: `${inner.attrs.class} wb-tabpanel`, role: "tabpanel", id: `p-${n.id}-${i}`, "aria-labelledby": `t-${n.id}-${i}`, tabindex: "0", ...(i > 0 ? { hidden: true } : {}) };
        return inner;
      });
      return el("div", baseAttrs(n, [], o), [el("div", { class: "wb-tablist", role: "tablist", "aria-label": n.name }, tabs), ...panels]);
    }
  }
}

/* ---------- serializers ---------- */

export const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escAttr = (s: string) => escText(s).replace(/"/g, "&quot;");

const attrHtml = (a: El["attrs"]) =>
  Object.entries(a)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${escAttr(v)}"`))
    .join("");

/** Pretty HTML. Children that are all text stay on one line, so no whitespace is invented inside text. */
export function toHtml(e: El | string, depth = 0): string {
  const pad = "  ".repeat(depth);
  if (typeof e === "string") return pad + escText(e);
  const open = `<${e.tag}${attrHtml(e.attrs)}>`;
  if (VOID.has(e.tag)) return pad + open;
  if (e.children.every((c) => typeof c === "string")) return `${pad}${open}${e.children.map((c) => escText(c as string)).join("")}</${e.tag}>`;
  return `${pad}${open}\n${e.children.map((c) => toHtml(c, depth + 1)).join("\n")}\n${pad}</${e.tag}>`;
}

const JSX_NAMES: Record<string, string> = { class: "className", for: "htmlFor", tabindex: "tabIndex", novalidate: "noValidate", readonly: "readOnly", autocomplete: "autoComplete", "stroke-dasharray": "strokeDasharray" };
/** form state is the initial state in React: uncontrolled inputs take defaultValue / defaultChecked */
const FORM_STATE: Record<string, string> = { checked: "defaultChecked", value: "defaultValue" };
const STATEFUL = new Set(["input", "textarea", "select"]);

const jsxText = (s: string) => (/[{}<>&]/.test(s) || s !== s.trim() ? `{${JSON.stringify(s)}}` : s);

const attrJsx = (a: El["attrs"], tag: string) =>
  Object.entries(a)
    .map(([k, v]) => {
      const submitted = k === "value" && (a.type === "radio" || a.type === "checkbox");
      const name = (STATEFUL.has(tag) && !submitted && FORM_STATE[k]) || JSX_NAMES[k] || k;
      if (v === true) return name.startsWith("data-") || name.startsWith("aria-") ? ` ${name}=""` : ` ${name}`;
      return ` ${name}=${JSON.stringify(v)}`;
    })
    .join("");

/** React reads a select's choice from defaultValue, not from `selected` on an option */
function selectForJsx(e: El): El {
  const chosen = e.children.find((c): c is El => typeof c !== "string" && !!c.attrs.selected);
  if (!chosen) return e;
  return {
    ...e,
    attrs: { ...e.attrs, value: chosen.children.join("") },
    children: e.children.map((c) => (c === chosen ? { ...c, attrs: Object.fromEntries(Object.entries(c.attrs).filter(([k]) => k !== "selected")) } : c)),
  };
}

export function toJsx(node: El | string, depth = 0): string {
  const pad = "  ".repeat(depth);
  if (typeof node === "string") return node ? pad + jsxText(node) : "";
  const e = node.tag === "select" ? selectForJsx(node) : node;
  const open = `<${e.tag}${attrJsx(e.attrs, e.tag)}`;
  const texts = e.children.filter((c) => typeof c === "string" ? c !== "" : true);
  if (VOID.has(e.tag) || !texts.length) return `${pad}${open} />`;
  if (texts.every((c) => typeof c === "string")) return `${pad}${open}>${texts.map((c) => jsxText(c as string)).join("")}</${e.tag}>`;
  return `${pad}${open}>\n${texts.map((c) => toJsx(c, depth + 1)).filter(Boolean).join("\n")}\n${pad}</${e.tag}>`;
}

/* ---------- documents ---------- */

export const pageBody = (page: Page, o: RenderOpts = {}) => toHtml(buildEl(page.root, o), 1);

const ICON_TYPES = new Set(["icon", "search", "fab", "snackbar", "segmented"]);

/** whether a page draws any Material Symbols, so the icon font is only fetched when needed */
export function usesIcons(page: Page): boolean {
  let found = false;
  walk(page.root, (n) => {
    if (ICON_TYPES.has(n.type) || n.props.icon || (n.type === "chip" && n.props.toggle)) found = true;
  });
  return found;
}

export type DocOpts = RenderOpts & {
  /** inline the stylesheet and script instead of linking them */
  inline?: boolean;
  cssHref?: string;
  scriptHref?: string;
};

export function documentHtml(project: Project, page: Page, o: DocOpts = {}): string {
  const fonts = googleFontsHref(project.tokens);
  const theme = project.themeMode === "system" ? "" : ` data-theme="${project.themeMode}"`;
  const icons = usesIcons(page);
  const css = pageCss(project, page, o);
  const links = { ...o, pages: o.pages ?? project.pages, current: o.current ?? page.id };
  const head = [
    `  <meta charset="utf-8">`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1">`,
    `  <title>${escText(page.name === "Home" ? project.name : `${page.name} · ${project.name}`)}</title>`,
    ...(project.description ? [`  <meta name="description" content="${escAttr(project.description)}">`] : []),
    ...(fonts || icons ? [`  <link rel="preconnect" href="https://fonts.googleapis.com">`, `  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`] : []),
    ...(fonts ? [`  <link id="wb-fonts" rel="stylesheet" href="${escAttr(fonts)}">`] : []),
    ...(icons ? [`  <link id="wb-icons" rel="stylesheet" href="${ICON_FONT_HREF}">`] : []),
    o.inline ? `  <style id="wb-style">\n${css}  </style>` : `  <link rel="stylesheet" href="${escAttr(o.cssHref ?? "styles.css")}">`,
    `  <noscript><style>[data-wb-reveal] { opacity: 1 !important; transform: none !important; }</style></noscript>`,
  ];
  const script = o.editor ? "" : o.inline ? `\n  <script>\n${RUNTIME_SCRIPT}  </script>` : `\n  <script src="${escAttr(o.scriptHref ?? "script.js")}" defer></script>`;
  return `<!doctype html>\n<html lang="${escAttr(project.lang || "en")}"${theme}>\n<head>\n${head.join("\n")}\n</head>\n<body>\n${pageBody(page, links)}${script}\n</body>\n</html>\n`;
}
