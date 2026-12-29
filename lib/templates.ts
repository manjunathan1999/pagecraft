import type { Page, Project, WNode } from "./types";
import { DEFAULT_TOKENS } from "./tokens";
import { makeNode, uid } from "./tree";
import {
  accordion, badged, carousel, checkboxPart, chips, contactForm, dateField, dropdown, fab, features, footer, gallery, hero, list, listItem, modal, navbar, navigationBar, pricing, progress,
  radioGroup, searchBar, segmented, sliderPart, snackbar, splitButton, switchPart, tabs, testimonials, toggleButtons, topAppBar,
} from "./library";
import { spaceVar } from "./tokens";

export const makeRoot = (children: WNode[] = []): WNode => makeNode("page", "Page", {}, children);

const main = (children: WNode[]) => makeNode("section", "Main", { tag: "main" }, children, { display: "flex", "flex-direction": "column", flex: "1" });

export const makePage = (name: string, children: WNode[] = []): Page => ({
  id: uid(),
  name,
  slug: name === "Home" ? "index" : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page",
  root: makeRoot(children),
});

export function newProject(name: string, pages: Page[]): Project {
  return { version: 1, name, lang: "en", description: "", tokens: structuredClone(DEFAULT_TOKENS), themeMode: "system", globalCss: "", keyframes: [], pages };
}

const faq = () => {
  const s = makeNode("section", "FAQ", {}, [
    makeNode("container", "Inner", {}, [makeNode("heading", "Heading 2", { text: "Questions", level: 2 }), accordion(), modal()], {
      width: "100%", "max-width": "760px", "margin-inline": "auto", "padding-inline": spaceVar("4"), display: "flex", "flex-direction": "column", gap: spaceVar("6"),
    }),
  ], { "padding-block": spaceVar("16") });
  return s;
};

const productTabs = () =>
  makeNode("section", "Product tabs", {}, [
    makeNode("container", "Inner", {}, [makeNode("heading", "Heading 2", { text: "Explore", level: 2 }), tabs()], {
      width: "100%", "max-width": "1200px", "margin-inline": "auto", "padding-inline": spaceVar("4"), display: "flex", "flex-direction": "column", gap: spaceVar("6"),
    }),
  ], { "padding-block": spaceVar("16") });

const kitSection = (title: string, children: WNode[]) =>
  makeNode("section", title, {}, [
    makeNode("container", "Inner", {}, [makeNode("heading", "Heading 2", { text: title, level: 2 }), ...children], {
      width: "100%", "max-width": "760px", "margin-inline": "auto", "padding-inline": spaceVar("4"), display: "flex", "flex-direction": "column", gap: spaceVar("4"),
    }),
  ], { "padding-block": spaceVar("8") });

/** every Material part, with links between two pages */
function appKit(): Project {
  const home = makePage("Home");
  const help = makePage("Help");
  const toHelp = makeNode("button", "Help button", { text: "Get help", icon: "help", pageId: help.id });
  const inbox = list();
  inbox.children[0].props.pageId = help.id;
  const nav = navigationBar();
  nav.children[0].props = { ...nav.children[0].props, href: undefined, pageId: home.id };
  nav.children[3].props = { ...nav.children[3].props, text: "Help", icon: "help", href: undefined, pageId: help.id };
  nav.children[3].name = "Help destination";
  const row = (children: WNode[]) => makeNode("container", "Row", {}, children, { display: "flex", "flex-wrap": "wrap", gap: spaceVar("6"), "align-items": "center" });
  home.root.children = [
    main([
      topAppBar(),
      makeNode("heading", "Heading 1", { text: "App kit", level: 1 }, [], { width: "100%", "max-width": "760px", "margin-inline": "auto", "padding-inline": spaceVar("4"), "padding-top": spaceVar("12") }),
      kitSection("Search and filter", [searchBar(), chips()]),
      kitSection("Controls", [toggleButtons(), switchPart(), checkboxPart(), sliderPart()]),
      kitSection("Choices", [segmented(), radioGroup(), dropdown(), row([dateField("date"), dateField("time")])]),
      kitSection("Progress", [progress("linear", 60), row([progress("circular", 75), progress("circular"), progress("loading")])]),
      kitSection("Lists", [inbox]),
      kitSection("Carousel", [carousel()]),
      kitSection("Actions", [makeNode("container", "Row", {}, [fab(), fab(true), badged(), toHelp, splitButton()], { display: "flex", "flex-wrap": "wrap", gap: spaceVar("4"), "align-items": "center" }), snackbar()]),
      nav,
    ]),
  ];
  const back = makeNode("list", "List", {}, [listItem("Back to the app", "Return to the home page", "arrow_back")]);
  back.children[0].props.pageId = home.id;
  help.root.children = [main([makeNode("heading", "Heading 1", { text: "Help", level: 1 }, [], { width: "100%", "max-width": "760px", "margin-inline": "auto", "padding-inline": spaceVar("4"), "padding-top": spaceVar("12") }), kitSection("Questions", [makeNode("text", "Text", { text: "Answers to common questions." }), back])])];
  return newProject("App kit", [home, help]);
}

export type Template = { key: string; name: string; description: string; make: () => Project };

export const TEMPLATES: Template[] = [
  { key: "blank", name: "Blank", description: "An empty page with a main landmark.", make: () => newProject("Untitled site", [makePage("Home", [main([])])]) },
  {
    key: "landing",
    name: "Landing page",
    description: "Navbar, gradient hero, features, pricing, testimonials and footer.",
    make: () => newProject("Landing", [makePage("Home", [navbar(), main([hero(), features(), pricing(), testimonials()]), footer()])]),
  },
  {
    key: "portfolio",
    name: "Portfolio",
    description: "Hero, gallery and a contact form.",
    make: () => newProject("Portfolio", [makePage("Home", [navbar(), main([hero(), gallery(), contactForm()]), footer()])]),
  },
  {
    key: "product",
    name: "Product",
    description: "Hero, tabs, FAQ accordion with a modal, and a second page.",
    make: () => newProject("Product", [makePage("Home", [navbar(), main([hero(), productTabs(), faq()]), footer()]), makePage("About", [navbar(), main([features()]), footer()])]),
  },
  {
    key: "app-kit",
    name: "App kit",
    description: "Every Material part: app bar, search, chips, toggles, choices, progress, lists, carousel, FABs, split button, snackbar and a navigation bar, on two linked pages.",
    make: appKit,
  },
];
