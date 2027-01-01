import type { NodeType, WNode } from "./types";
import { makeNode } from "./tree";
import { colorVar, radiusVar, shadowVar, spaceVar, textVar } from "./tokens";
import { defaultGradientUse, GRADIENT_PRESETS } from "./gradient";

/* The component library. Every value is a token reference, so a library block follows
 * whatever colours, spacing and radii the project's tokens say. */

const S = spaceVar;
const C = colorVar;

/** a placeholder picture that stands alone in an exported file (no network, no external asset) */
export const placeholderSrc = (label = "Image") =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="#E8DEF8"/><circle cx="560" cy="170" r="70" fill="#D0BCFF"/><path d="M0 500 L260 240 L420 400 L540 300 L800 500Z" fill="#CAC4D0"/><text x="40" y="70" font-family="sans-serif" font-size="36" fill="#1D192B">${label}</text></svg>`)}`;

const inner = (children: WNode[], extra: Record<string, string> = {}) =>
  makeNode("container", "Inner", {}, children, { width: "100%", "max-width": "1200px", "margin-inline": "auto", "padding-inline": S("4"), ...extra });

const section = (name: string, children: WNode[], base: Record<string, string> = {}, tag?: "section" | "header" | "footer") =>
  makeNode("section", name, tag ? { tag } : {}, children, { "padding-block": S("16"), ...base });

const heading = (text: string, level: 1 | 2 | 3 = 2, base: Record<string, string> = {}) => makeNode("heading", `Heading ${level}`, { text, level }, [], base);
const text = (t: string, base: Record<string, string> = {}) => makeNode("text", "Text", { text: t }, [], { color: C("on-surface-variant"), ...base });
const button = (t: string, variant: "filled" | "tonal" | "outlined" = "filled", href?: string) => {
  const look: Record<string, Record<string, string>> = {
    filled: {},
    tonal: { "background-color": C("secondary-container"), color: C("on-secondary-container") },
    outlined: { "background-color": "transparent", color: C("primary"), border: `1px solid ${C("outline")}` },
  };
  return makeNode("button", "Button", { text: t, ...(href ? { href } : {}) }, [], look[variant]);
};
const row = (children: WNode[], base: Record<string, string> = {}) =>
  makeNode("container", "Row", {}, children, { display: "flex", "flex-wrap": "wrap", gap: S("3"), "align-items": "center", ...base });
const grid = (children: WNode[], min = "240px") =>
  makeNode("container", "Grid", {}, children, { display: "grid", "grid-template-columns": `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))`, gap: S("6") });

export function card(title = "Card title", body = "Short supporting text for this card."): WNode {
  return makeNode(
    "container",
    "Card",
    { tag: "article" },
    [makeNode("heading", "Heading 3", { text: title, level: 3 }), text(body)],
    { display: "flex", "flex-direction": "column", gap: S("2"), padding: S("6"), "border-radius": radiusVar("lg"), "background-color": C("surface-container-low"), "box-shadow": shadowVar("1") },
  );
}

export function navbar(): WNode {
  const link = (t: string) => makeNode("link", "Nav link", { text: t, href: "#" }, [], { color: C("on-surface"), "text-decoration": "none", "padding-inline": S("2") });
  const nav = makeNode("container", "Nav", { tag: "nav", ariaLabel: "Main" }, [link("Features"), link("Pricing"), link("Contact")], { display: "flex", gap: S("1"), "flex-wrap": "wrap" });
  const bar = inner([makeNode("text", "Brand", { text: "Brand" }, [], { "font-weight": "700", "font-size": textVar("title"), color: C("primary") }), nav], {
    display: "flex", "align-items": "center", "justify-content": "space-between", gap: S("4"), "flex-wrap": "wrap",
  });
  return section("Navbar", [bar], { "padding-block": S("3"), "background-color": C("surface-container"), position: "sticky", top: "0px", "z-index": "10" }, "header");
}

export function hero(): WNode {
  const h = heading("Build something people remember", 1, { "max-width": "16ch" });
  const g = defaultGradientUse();
  g.target = "text";
  g.gradient = structuredClone(GRADIENT_PRESETS[0].gradient);
  g.gradient.stops = [
    { color: C("primary"), opacity: 1, pos: 0 },
    { color: C("on-tertiary-container"), opacity: 1, pos: 100 },
  ];
  h.gradient = g;
  const content = inner(
    [h, text("A short, confident line about what you offer and who it is for.", { "font-size": textVar("body-lg"), "max-width": "52ch" }), row([button("Get started"), button("Learn more", "outlined")])],
    { display: "flex", "flex-direction": "column", gap: S("6"), "align-items": "flex-start" },
  );
  const s = section("Hero", [content], { "padding-block": "clamp(64px, 10vw, 128px)", "background-color": C("surface") });
  const bg = defaultGradientUse();
  bg.gradient = structuredClone(GRADIENT_PRESETS[5].gradient);
  s.gradient = bg;
  return s;
}

export function features(): WNode {
  return section("Features", [
    inner([heading("Everything you need"), grid([card("Fast", "Pages load quickly on every device."), card("Accessible", "Built on semantic HTML with visible focus."), card("Themeable", "Every colour and size is a token.")])], {
      display: "flex", "flex-direction": "column", gap: S("8"),
    }),
  ]);
}

function priceCard(name: string, price: string, perks: string[], featured = false): WNode {
  const c = makeNode(
    "container",
    `${name} plan`,
    { tag: "article" },
    [
      makeNode("heading", "Heading 3", { text: name, level: 3 }),
      makeNode("text", "Price", { text: price }, [], { "font-size": textVar("headline"), "font-weight": "700", color: featured ? C("on-primary-container") : C("on-surface") }),
      ...perks.map((p) => text(`✓ ${p}`, featured ? { color: C("on-primary-container") } : {})),
      button("Choose plan", featured ? "filled" : "tonal"),
    ],
    {
      display: "flex", "flex-direction": "column", gap: S("3"), padding: S("8"), "border-radius": radiusVar("xl"),
      "background-color": featured ? C("primary-container") : C("surface-container-low"), color: featured ? C("on-primary-container") : C("on-surface"),
    },
  );
  return c;
}

export function pricing(): WNode {
  return section("Pricing", [
    inner([heading("Simple pricing"), grid([priceCard("Starter", "$0", ["1 site", "Community support"]), priceCard("Pro", "$12/mo", ["10 sites", "Custom domains", "Priority support"], true), priceCard("Team", "$39/mo", ["Unlimited sites", "Roles and SSO"])], "220px")], {
      display: "flex", "flex-direction": "column", gap: S("8"),
    }),
  ], { "background-color": C("surface-container") });
}

export function testimonials(): WNode {
  const quote = (q: string, who: string) =>
    makeNode("container", "Testimonial", { tag: "article" }, [text(`“${q}”`, { "font-size": textVar("body-lg"), color: C("on-surface") }), text(who, { "font-weight": "600" })], {
      display: "flex", "flex-direction": "column", gap: S("3"), padding: S("6"), "border-radius": radiusVar("lg"), border: `1px solid ${C("outline-variant")}`,
    });
  return section("Testimonials", [inner([heading("Loved by teams"), grid([quote("We shipped our site in an afternoon.", "Ana, founder"), quote("The gradients alone are worth it.", "Kenji, designer")], "280px")], { display: "flex", "flex-direction": "column", gap: S("8") })]);
}

export function gallery(): WNode {
  const img = (i: number) =>
    makeNode("image", `Image ${i}`, { src: placeholderSrc(`Photo ${i}`), alt: `Sample photo ${i}` }, [], { width: "100%", "aspect-ratio": "4 / 3", "object-fit": "cover", "border-radius": radiusVar("lg"), "scroll-snap-align": "start" });
  const strip = makeNode("container", "Gallery grid", {}, [1, 2, 3, 4, 5, 6].map(img), {
    display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(min(220px, 100%), 1fr))", gap: S("4"),
  });
  return section("Gallery", [inner([heading("Gallery"), strip], { display: "flex", "flex-direction": "column", gap: S("8") })]);
}

export function contactForm(): WNode {
  const f = makeNode(
    "form",
    "Contact form",
    { text: "Thanks — we'll be in touch." },
    [
      makeNode("input", "Name field", { label: "Name", name: "name", required: true, placeholder: "Your name" }),
      makeNode("input", "Email field", { label: "Email", name: "email", inputType: "email", required: true, placeholder: "you@example.com" }),
      makeNode("textarea", "Message field", { label: "Message", name: "message", placeholder: "How can we help?" }),
      makeNode("button", "Submit", { text: "Send message", submit: true }),
    ],
    { "max-width": "560px" },
  );
  return section("Contact", [inner([heading("Get in touch"), f], { display: "flex", "flex-direction": "column", gap: S("6") })]);
}

export function footer(): WNode {
  return section("Footer", [inner([text("© 2026 Brand. All rights reserved."), row([makeNode("link", "Footer link", { text: "Privacy", href: "#" }), makeNode("link", "Footer link", { text: "Terms", href: "#" })])], { display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: S("4"), "align-items": "center" })], {
    "padding-block": S("8"), "background-color": C("surface-container-high"),
  }, "footer");
}

export function modal(): WNode {
  return makeNode("modal", "Modal", { trigger: "Open dialog" }, [heading("Dialog title", 2), text("Dialogs hold short, focused tasks.")]);
}

export function tabs(): WNode {
  const panel = (t: string) => makeNode("container", "Panel", {}, [text(t)]);
  return makeNode("tabs", "Tabs", { tabs: ["Overview", "Details", "Reviews"] }, [panel("Overview content."), panel("Detailed information."), panel("What people say.")]);
}

export function accordion(): WNode {
  return makeNode("container", "Accordion", {}, [
    makeNode("accordion", "Accordion item", { summary: "What is included?", open: true }, [text("Everything in the plan you choose.")]),
    makeNode("accordion", "Accordion item", { summary: "Can I cancel anytime?" }, [text("Yes, with one click.")]),
  ], { display: "flex", "flex-direction": "column", gap: S("2") });
}

/* ---------- Material 3 parts ---------- */

export const chips = () =>
  row([
    makeNode("chip", "Assist chip", { text: "Add to calendar", icon: "event" }),
    makeNode("chip", "Filter chip", { text: "Vegan", toggle: true, pressed: true }),
    makeNode("chip", "Filter chip", { text: "Gluten free", toggle: true }),
  ], { gap: S("2") });

export const toggleButtons = () =>
  row([
    makeNode("button", "Toggle button", { text: "Save", toggledText: "Saved", icon: "favorite", toggle: true }),
    makeNode("button", "Icon toggle", { icon: "bookmark", toggle: true, ariaLabel: "Bookmark" }),
  ]);

export const switchPart = () => makeNode("switch", "Switch", { label: "Email updates", name: "updates", checked: true });
export const checkboxPart = () => makeNode("checkbox", "Checkbox", { label: "Remember me", name: "remember" });
export const sliderPart = () => makeNode("slider", "Slider", { label: "Volume", name: "volume", min: 0, max: 100, step: 1, value: 40 }, [], { "max-width": "360px" });

export const listItem = (t = "List item", supporting?: string, icon?: string, trailing?: string) =>
  makeNode("listitem", "List item", { text: t, ...(supporting ? { supporting } : {}), ...(icon ? { icon } : {}), ...(trailing ? { trailing } : {}) });

export const list = () =>
  makeNode("list", "List", {}, [
    listItem("Inbox", "3 unread messages", "inbox", "3"),
    listItem("Starred", "Things to come back to", "star"),
    listItem("Archive", "Older conversations", "archive"),
  ], { "max-width": "480px", "border-radius": radiusVar("lg"), "background-color": C("surface-container-low") });

export const searchBar = () => makeNode("search", "Search bar", { label: "Search the site", placeholder: "Search" }, [], { "max-width": "560px" });

export const fab = (extended = false) =>
  makeNode("fab", extended ? "Extended FAB" : "FAB", { icon: extended ? "edit" : "add", text: extended ? "Compose" : "Create", ...(extended ? { extended: true } : {}) });

export const snackbar = () => makeNode("snackbar", "Snackbar", { trigger: "Save changes", text: "Changes saved", action: "Undo", duration: 4000 });

export const badged = () =>
  makeNode("container", "Icon with badge", {}, [
    makeNode("icon", "Icon", { icon: "notifications" }, [], { color: C("on-surface-variant") }),
    makeNode("badge", "Badge", { text: "3", ariaLabel: "3 new notifications" }, [], { position: "absolute", top: "-4px", right: "-8px" }),
  ], { position: "relative", display: "inline-flex", "align-self": "flex-start" });

export const radioGroup = () => makeNode("radio", "Radio group", { label: "Delivery", name: "delivery", options: ["Standard", "Express", "Pick up in store"], selected: 0 });
export const dropdown = () => makeNode("select", "Dropdown", { label: "Country", name: "country", options: ["Australia", "Canada", "India", "Japan", "United Kingdom"], selected: 2 }, [], { "max-width": "360px" });
export const segmented = () => makeNode("segmented", "Segmented button", { label: "View", options: ["Day", "Week", "Month"], selected: 1 });
export const progress = (variant: "linear" | "circular" | "loading" = "linear", value?: number) =>
  makeNode("progress", variant === "loading" ? "Loading indicator" : variant === "circular" ? "Circular progress" : "Progress bar", { variant, label: variant === "loading" ? "Loading" : "Upload progress", ...(value === undefined ? {} : { value }) }, [], variant === "linear" ? { "max-width": "480px" } : {});
export const dateField = (type: "date" | "time" = "date") =>
  makeNode("input", type === "date" ? "Date field" : "Time field", { label: type === "date" ? "Date" : "Time", name: type, inputType: type }, [], { "max-width": "280px" });

const iconButton = (name: string, icon: string, label: string) => makeNode("button", name, { icon, ariaLabel: label }, [], { "background-color": "transparent", color: C("on-surface-variant") });

export const topAppBar = () =>
  makeNode("container", "Top app bar", { part:"bar", composite: true,  tag: "header" }, [
    iconButton("Menu button", "menu", "Open menu"),
    makeNode("text", "Title", { text: "Title" }, [], { flex: "1", "min-width": "0", color: C("on-surface"), "font-size": textVar("title"), "font-weight": "500", overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }),
    iconButton("Search button", "search", "Search"),
    iconButton("More button", "more_vert", "More options"),
  ], { display: "flex", "align-items": "center", gap: S("1"), "min-height": "64px", "padding-inline": S("1"), "background-color": C("surface") });

/** the destinations' icons sit in a pill; the destination for the page being shown fills it */
const NAV_BAR_CSS = `& .wb-button { flex: 1; flex-direction: column; gap: var(--space-1); min-width: 0; padding: var(--space-3) 0 var(--space-4); border-radius: 0; background-color: transparent; color: var(--color-on-surface-variant); font-size: 0.75rem; }
& .wb-button .wb-icon { box-sizing: content-box; padding: 4px 20px; border-radius: var(--radius-full); font-size: 24px; }
& [aria-current="page"] { color: var(--color-on-surface); }
& [aria-current="page"] .wb-icon { background-color: var(--color-secondary-container); color: var(--color-on-secondary-container); font-variation-settings: "FILL" 1, "wght" 400, "GRAD" 0, "opsz" 24; }`;

export const navigationBar = () => {
  const dest = (label: string, icon: string) => makeNode("button", `${label} destination`, { text: label, icon, href: "#" });
  const bar = makeNode("container", "Navigation bar", { part:"nav", composite: true,  tag: "nav", ariaLabel: "Primary" }, [dest("Home", "home"), dest("Search", "search"), dest("Saved", "favorite"), dest("Settings", "settings")], {
    display: "flex", "align-items": "stretch", "background-color": C("surface-container"),
  });
  bar.customCss = NAV_BAR_CSS;
  return bar;
};

function navigationRail(){
  const n=navigationBar();
  n.name="Navigation rail";
  n.props.part="rail";
  Object.assign(n.styles.base!,{width:"88px","flex-direction":"column","min-height":"400px"});
  return n;
}

function bottomSheet(){
  const n=modal();
  n.name="Bottom sheet";
  n.props.part="sheet";
  n.props.trigger="Open sheet";
  n.customCss="& .wb-dialog { margin:auto auto 0; border-radius:var(--radius-xl) var(--radius-xl) 0 0; width:min(100%,640px); }";
  return n;
}

function fabMenu(){
  const n=makeNode("accordion","FAB menu",{summary:"Create",part:"menu"},[
    makeNode("button","Photo",{text:"Photo",icon:"photo_camera"}),
    makeNode("button","Note",{text:"Note",icon:"edit"}),
  ],{width:"fit-content","border-radius":radiusVar("xl"),"background-color":C("primary-container")});
  n.customCss="& summary { min-height:56px; color:var(--color-on-primary-container); } & .wb-accordion-body { display:grid; gap:8px; }";
  return n;
}

function mediaPlaceholder(map:boolean){
  const name=map?"Map":"Camera";
  return makeNode("container",name,{composite:true,ariaLabel:name+" placeholder"},[
    makeNode("icon",name+" icon",{icon:map?"location_on":"photo_camera"},[],{"font-size":"48px"}),
    text(name),
  ],{width:"320px","aspect-ratio":"4 / 3",display:"flex","flex-direction":"column","align-items":"center","justify-content":"center","border-radius":radiusVar("lg"),color:C("on-surface-variant"),"background-color":C("surface-container-high"),
    ...(map?{"background-image":"repeating-linear-gradient(35deg, transparent 0 44px, var(--color-surface) 44px 50px), repeating-linear-gradient(125deg, transparent 0 70px, var(--color-surface) 70px 78px)"}:{})});
}

function wavy(){
  const n=progress("linear",60);
  n.name="Wavy progress";
  n.styles.base={width:"256px",height:"12px"};
  n.customCss="& { mask: radial-gradient(10px 7px at 50% 100%, transparent 54%,black 58% 94%,transparent 100%) 0 0/32px 50% repeat-x,radial-gradient(10px 7px at 50% 0%,transparent 54%,black 58% 94%,transparent 100%) 16px 100%/32px 50% repeat-x; }";
  return n;
}

export const carousel = () =>
  makeNode(
    "container",
    "Carousel",
    { composite: true, focusable: true, ariaLabel: "Featured photos" },
    [1, 2, 3, 4, 5].map((i) =>
      makeNode("image", `Slide ${i}`, { src: placeholderSrc(`Slide ${i}`), alt: `Featured photo ${i}` }, [], {
        flex: "0 0 auto", width: "clamp(160px, 40%, 320px)", "aspect-ratio": "4 / 5", "object-fit": "cover", "border-radius": radiusVar("xl"), "scroll-snap-align": "start",
      }),
    ),
    { display: "flex", gap: S("2"), "overflow-x": "auto", "scroll-snap-type": "x mandatory", "padding-block": S("1"), "scrollbar-width": "thin" },
  );

export const splitButton = () =>
  makeNode("container", "Split button", { composite: true, }, [
    makeNode("button", "Primary action", { text: "Save", icon: "save" }, [], { "border-radius": `${radiusVar("full")} ${radiusVar("sm")} ${radiusVar("sm")} ${radiusVar("full")}`, "padding-inline": `${S("4")} ${S("3")}` }),
    makeNode("button", "Menu toggle", { icon: "arrow_drop_down", ariaLabel: "More save options" }, [], { "border-radius": `${radiusVar("sm")} ${radiusVar("full")} ${radiusVar("full")} ${radiusVar("sm")}`, width: "48px" }),
  ], { display: "inline-flex", gap: "2px", "align-self": "flex-start" });

export type LibraryItem = { key: string; label: string; icon: string; group: "Blocks" | "Components" | "Material" | "Basics"; make: () => WNode };

/** each node type's icon, for Layers and the drag preview */
export const TYPE_ICON: Record<NodeType, string> = {
  page: "web", section: "view_agenda", container: "crop_square", heading: "title", text: "notes", button: "smart_button", link: "link",
  image: "image", input: "input", textarea: "edit_note", form: "contact_mail", divider: "horizontal_rule", accordion: "expand_circle_down", modal: "open_in_new", tabs: "tab",
  icon: "star", chip: "label", switch: "toggle_on", checkbox: "check_box", slider: "tune", list: "list", listitem: "subject", search: "search", fab: "add_circle",
  snackbar: "chat_info", badge: "notifications", radio: "radio_button_checked", select: "arrow_drop_down_circle", segmented: "view_column", progress: "progress_activity",
};

const m3 = (key: string, label: string, icon: string, make: () => WNode): LibraryItem => ({ key, label, icon, group: "Material", make });

const basic = (type: NodeType, label: string, make: () => WNode, icon: string): LibraryItem => ({ key: type, label, icon, group: "Basics", make });

export const LIBRARY: LibraryItem[] = [
  { key: "navbar", label: "Navbar", icon: "menu", group: "Blocks", make: navbar },
  { key: "hero", label: "Hero", icon: "star", group: "Blocks", make: hero },
  { key: "features", label: "Features", icon: "grid_view", group: "Blocks", make: features },
  { key: "pricing", label: "Pricing", icon: "sell", group: "Blocks", make: pricing },
  { key: "testimonials", label: "Testimonials", icon: "format_quote", group: "Blocks", make: testimonials },
  { key: "gallery", label: "Gallery", icon: "photo_library", group: "Blocks", make: gallery },
  { key: "form", label: "Form", icon: "contact_mail", group: "Blocks", make: contactForm },
  { key: "footer", label: "Footer", icon: "bottom_navigation", group: "Blocks", make: footer },
  { key: "card", label: "Card", icon: "crop_portrait", group: "Components", make: () => card() },
  { ...basic("button", "Button", () => makeNode("button", "Button", { text: "Button", icon: "add" }, [], {
    width: "128px", height: "56px", "min-height": "40px", "font-size": "16px", "padding-inline": "16px", "--wb-button-icon-size": "24px",
  }), "radio_button_unchecked"), group: "Components" },
  { key: "buttons", label: "Button row", icon: "smart_button", group: "Components", make: () => row([button("Primary"), button("Tonal", "tonal"), button("Outlined", "outlined")]) },
  { key: "modal", label: "Modal", icon: "open_in_new", group: "Components", make: modal },
  { key: "tabs", label: "Tabs", icon: "tab", group: "Components", make: tabs },
  { key: "accordion", label: "Accordion", icon: "expand_all", group: "Components", make: accordion },
  m3("iconbutton", "Icon Button", "radio_button_checked", () => makeNode("button", "Icon Button", { icon: "favorite", ariaLabel: "Favorite" }, [], { width: "56px", height: "56px" })),
  m3("chip", "Chip", "label", () => makeNode("chip","Chip",{text:"Chip"})),
  m3("chips", "Chips", "label", chips),
  m3("toggles", "Toggle buttons", "touch_app", toggleButtons),
  m3("switch", "Switch", "toggle_on", switchPart),
  m3("checkbox", "Checkbox", "check_box", checkboxPart),
  m3("slider", "Slider", "tune", sliderPart),
  m3("list", "List", "list", list),
  m3("listitem", "List item", "subject", () => listItem("List item", "Supporting text", "circle")),
  m3("search", "Search bar", "search", searchBar),
  m3("fab", "FAB", "add_circle", () => fab()),
  m3("fab-extended", "Extended FAB", "edit", () => fab(true)),
  m3("snackbar", "Snackbar", "chat_info", snackbar),
  m3("badge", "Badge", "notifications", badged),
  m3("icon", "Icon", "star", () => makeNode("icon", "Icon", { icon: "star" })),
  m3("radio", "Radio group", "radio_button_checked", radioGroup),
  m3("select", "Dropdown", "arrow_drop_down_circle", dropdown),
  m3("segmented", "Segmented", "view_column", segmented),
  m3("split-button", "Split button", "splitscreen_right", splitButton),
  m3("progress", "Progress bar", "linear_scale", () => progress("linear", 60)),
  m3("progress-circular", "Circular progress", "progress_activity", () => progress("circular")),
  m3("loading", "Loading indicator", "motion_blur", () => progress("loading")),
  m3("date", "Date field", "calendar_month", () => dateField("date")),
  m3("time", "Time field", "schedule", () => dateField("time")),
  m3("top-app-bar", "Top app bar", "web_asset", topAppBar),
  m3("navigation-bar", "Navigation bar", "bottom_app_bar", navigationBar),
  m3("box","Box","check_box_outline_blank",()=>makeNode("container","Box",{},[],{width:"180px","min-height":"120px","background-color":C("surface-container-high"),"border-radius":radiusVar("lg")})),
  m3("navigation-rail","Navigation rail","view_sidebar",navigationRail),
  m3("toolbar","Floating toolbar","construction",()=>makeNode("container","Floating toolbar",{composite:true,part:"toolbar"},[
    iconButton("Edit","edit","Edit"),iconButton("Favorite","favorite","Favorite"),iconButton("Share","share","Share")
  ],{display:"inline-flex",gap:"4px",padding:"8px","border-radius":radiusVar("full"),"background-color":C("surface-container-high"),"box-shadow":shadowVar("2")})),
  m3("fab-menu","FAB menu","add_circle",fabMenu),
  m3("bottom-sheet","Bottom sheet","bottom_app_bar",bottomSheet),
  m3("map","Map","location_on",()=>mediaPlaceholder(true)),
  m3("camera","Camera","photo_camera",()=>mediaPlaceholder(false)),
  m3("progress-wavy","Wavy progress","waves",wavy),
  m3("carousel", "Carousel", "view_carousel", carousel),
  basic("section", "Section", () => section("Section", [inner([heading("Section title"), text("Section text.")], { display: "flex", "flex-direction": "column", gap: S("4") })]), "check_box_outline_blank"),
  basic("container", "Container", () => makeNode("container", "Container", {}, [], { display: "flex", "flex-direction": "column", gap: S("4"), padding: S("4") }), "select_all"),
  basic("heading", "Heading", () => heading("Heading"), "title"),
  basic("text", "Text", () => text("Write something here."), "notes"),
  basic("link", "Link", () => makeNode("link", "Link", { text: "Link text", href: "#" }), "link"),
  basic("image", "Image", () => makeNode("image", "Image", { src: placeholderSrc(), alt: "Describe the image" }, [], { width: "100%", "aspect-ratio": "16 / 9", "object-fit": "cover", "border-radius": radiusVar("lg") }), "image"),
  basic("input", "Input", () => makeNode("input", "Input", { label: "Label", name: "field", placeholder: "Placeholder" }), "input"),
  basic("textarea", "Textarea", () => makeNode("textarea", "Textarea", { label: "Message", name: "message" }), "notes"),
  basic("divider", "Divider", () => makeNode("divider", "Divider"), "horizontal_rule"),
];
