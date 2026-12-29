import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildEl, documentHtml, hrefOf, toHtml, toJsx, usesIcons } from "./render";
import { pageCss } from "./css";
import { RUNTIME_JS } from "./runtime";
import { canContain, NODE_TYPES } from "./types";
import { makeNode } from "./tree";
import { badged, chips, fab, list, listItem, searchBar, sliderPart, snackbar, switchPart, toggleButtons } from "./library";
import { TEMPLATES } from "./templates";
import { auditPage } from "./a11y";
import { parseProject } from "./schema";
import { DEFAULT_TOKENS, withDefaultColors } from "./tokens";
import { applyScheme, schemeFromSeed } from "./seed";
import { defaultTarget } from "./store";
import { nearest } from "@/components/guides";

type Init = (d: Document) => void;
const initSite = new Function(`${RUNTIME_JS}; return initSite;`)() as Init;
const html = (n: Parameters<typeof buildEl>[0], o?: Parameters<typeof buildEl>[1]) => toHtml(buildEl(n, o));

describe("Material parts render", () => {
  it("renders every node type", () => {
    for (const type of NODE_TYPES) expect(() => html(makeNode(type, type))).not.toThrow();
  });

  it("chips: assist chips are buttons, filter chips carry a pressed state", () => {
    const out = html(chips());
    expect(out).toContain('<button class="wb-chip');
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain("wb-chip-check");
  });

  it("switches and checkboxes are labelled native checkboxes", () => {
    const sw = html(switchPart());
    expect(sw).toMatch(/^<label class="wb-switch/);
    expect(sw).toContain('role="switch"');
    expect(sw).toContain(" checked");
    expect(html(makeNode("checkbox", "C", { label: "OK" }))).toContain('type="checkbox"');
  });

  it("sliders tie the label and output to the range input", () => {
    const n = sliderPart();
    const out = html(n);
    expect(out).toContain(`<label for="s-${n.id}">Volume</label>`);
    expect(out).toContain(`<output for="s-${n.id}" data-wb-output>40</output>`);
    expect(out).toContain('type="range"');
    expect(html(makeNode("slider", "S", { min: 0, max: 10, value: 50 }))).toContain('value="10"');
  });

  it("lists hold list items only", () => {
    expect(html(list())).toMatch(/^<ul class="wb-list[^"]*" role="list">/);
    expect(canContain("list", "listitem")).toBe(true);
    expect(canContain("list", "text")).toBe(false);
    expect(canContain("container", "listitem")).toBe(false);
    expect(canContain("section", "list")).toBe(true);
  });

  it("a list item dropped outside a list gets a list around it", () => {
    const root = makeNode("page", "Page", {}, [makeNode("section", "Main", { tag: "main" })]);
    expect(defaultTarget(root, [], "listitem")).toBeNull();
    expect(defaultTarget(root, [], "chip")).not.toBeNull();
  });

  it("search bars are search landmarks with a named input", () => {
    const out = html(searchBar());
    expect(out).toContain('role="search"');
    expect(out).toContain('aria-label="Search the site"');
    expect(out).toContain("data-wb-search");
  });

  it("an icon-only FAB takes its label as its accessible name", () => {
    expect(html(fab())).toContain('aria-label="Create"');
    const ext = html(fab(true));
    expect(ext).not.toContain("aria-label");
    expect(ext).toContain('<span class="wb-label">Compose</span>');
  });

  it("snackbars wait hidden in a live region", () => {
    const out = html(snackbar());
    expect(out).toContain('role="status"');
    expect(out).toMatch(/class="wb-snackbar-toast" id="sb-[^"]+" hidden/);
  });

  it("badges read their label, not the bare count", () => {
    const out = html(badged());
    expect(out).toContain('<span class="wb-sr">3 new notifications</span>');
    expect(out).not.toMatch(/wb-badge[^>]*aria-label/);
  });

  it("the React export uses defaultChecked / defaultValue for form state", () => {
    expect(toJsx(buildEl(switchPart()))).toContain("defaultChecked");
    expect(toJsx(buildEl(sliderPart()))).toContain('defaultValue="40"');
  });

  it("links the icon font only when a page draws icons", () => {
    const [kit, blank] = [TEMPLATES.find((t) => t.key === "app-kit")!.make(), TEMPLATES.find((t) => t.key === "blank")!.make()];
    expect(usesIcons(kit.pages[0])).toBe(true);
    expect(documentHtml(kit, kit.pages[0])).toContain('id="wb-icons"');
    expect(documentHtml(blank, blank.pages[0])).not.toContain("wb-icons");
  });
});

describe("toggle buttons", () => {
  it("use aria-pressed when the label stays, and the label when it changes", () => {
    const [save, bookmark] = toggleButtons().children;
    const a = html(save);
    expect(a).toContain("data-wb-toggle");
    expect(a).not.toContain("aria-pressed");
    expect(a).toContain('data-wb-text-on="Saved"');
    expect(html(bookmark)).toContain('aria-pressed="false"');
  });

  it("emit the pressed style as a [data-wb-on] rule", () => {
    const b = makeNode("button", "T", { text: "Go", toggle: true });
    b.pressedStyles = { "background-color": "var(--color-tertiary)" };
    const project = TEMPLATES[0].make();
    project.pages[0].root.children.push(b);
    expect(pageCss(project, project.pages[0])).toContain(`.n-${b.id}[data-wb-on] {\n    background-color: var(--color-tertiary);`);
  });
});

describe("page links", () => {
  const pages = [{ id: "p1", slug: "index" }, { id: "p2", slug: "about" }];
  it("resolve to the target page's file", () => {
    expect(hrefOf({ pageId: "p2", href: "https://x" }, { pages })).toBe("about.html");
    expect(hrefOf({ pageId: "gone" }, { pages })).toBe("#");
    expect(hrefOf({ href: "https://x" }, { pages })).toBe("https://x");
    expect(html(makeNode("link", "L", { text: "About", pageId: "p2" }), { pages })).toContain('href="about.html"');
    expect(html(makeNode("link", "L", { text: "About", pageId: "p2" }), { pages, editor: true })).toContain('data-wb-page="p2"');
  });

  it("export between pages of a project", () => {
    const kit = TEMPLATES.find((t) => t.key === "app-kit")!.make();
    expect(documentHtml(kit, kit.pages[0])).toContain(`href="${kit.pages[1].slug}.html"`);
    expect(documentHtml(kit, kit.pages[1])).toContain('href="index.html"');
  });

  it("the audit flags links to deleted pages", () => {
    const kit = TEMPLATES.find((t) => t.key === "app-kit")!.make();
    expect(auditPage(kit, kit.pages[0]).filter((i) => i.severity === "error")).toEqual([]);
    kit.pages[0].root.children[0].children.push(makeNode("link", "Dead", { text: "Old", pageId: "nope" }));
    expect(auditPage(kit, kit.pages[0]).some((i) => i.message.includes("no longer exists"))).toBe(true);
  });
});

describe("parts runtime", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("toggles state, label and icon", () => {
    const [save, bookmark] = toggleButtons().children;
    document.body.innerHTML = html(save) + html(bookmark);
    initSite(document);
    const [a, b] = [...document.querySelectorAll<HTMLButtonElement>("[data-wb-toggle]")];
    a.click();
    expect(a.hasAttribute("data-wb-on")).toBe(true);
    expect(a.querySelector(".wb-label")!.textContent).toBe("Saved");
    a.click();
    expect(a.querySelector(".wb-label")!.textContent).toBe("Save");
    b.click();
    expect(b.getAttribute("aria-pressed")).toBe("true");
  });

  it("shows a snackbar and hides it after its duration", () => {
    document.body.innerHTML = html(snackbar());
    initSite(document);
    const toast = document.querySelector<HTMLElement>(".wb-snackbar-toast")!;
    document.querySelector<HTMLButtonElement>("[data-wb-snack]")!.click();
    expect(toast.hidden).toBe(false);
    vi.advanceTimersByTime(4000);
    expect(toast.hidden).toBe(true);
    document.querySelector<HTMLButtonElement>("[data-wb-snack]")!.click();
    document.querySelector<HTMLButtonElement>(".wb-snackbar-close")!.click();
    expect(toast.hidden).toBe(true);
  });

  it("mirrors a slider's value in its output and keeps search forms on the page", () => {
    document.body.innerHTML = html(sliderPart()) + html(searchBar());
    initSite(document);
    const range = document.querySelector<HTMLInputElement>('input[type="range"]')!;
    range.value = "72";
    range.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelector("output")!.textContent).toBe("72");
    const ev = new Event("submit", { bubbles: true, cancelable: true });
    document.querySelector("form")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});

describe("seed colours", () => {
  it("generate every M3 role for light and dark", () => {
    const s = schemeFromSeed("#006A6A");
    for (const role of ["primary", "on-primary", "secondary-container", "surface-container-highest", "inverse-surface", "error"]) {
      const c = s.find((x) => x.name === role)!;
      expect(c.light).toMatch(/^#[0-9A-F]{6}$/);
      expect(c.dark).toMatch(/^#[0-9A-F]{6}$/);
      expect(c.light).not.toBe(c.dark);
    }
    expect(schemeFromSeed("#006A6A", "vibrant")).not.toEqual(s);
    expect(schemeFromSeed("#006A6A", "tonal-spot", "high")).not.toEqual(s);
  });

  it("apply over the roles and keep custom colours", () => {
    const colors = [...DEFAULT_TOKENS.colors, { name: "brand", light: "#123456", dark: "#654321" }];
    const out = applyScheme(colors, schemeFromSeed("#B3261E"));
    expect(out.find((c) => c.name === "brand")!.light).toBe("#123456");
    expect(out.find((c) => c.name === "shade")).toBeTruthy();
    expect(out.find((c) => c.name === "primary")!.light).not.toBe("#6750A4");
    expect(out.length).toBe(colors.length);
  });

  it("the generated scheme passes the contrast audit on the app kit", () => {
    const kit = TEMPLATES.find((t) => t.key === "app-kit")!.make();
    kit.tokens.colors = applyScheme(kit.tokens.colors, schemeFromSeed("#006A6A"));
    expect(auditPage(kit, kit.pages[0]).filter((i) => i.rule === "contrast" && i.severity === "error")).toEqual([]);
  });
});

describe("migration", () => {
  it("older projects gain the new colour roles", () => {
    const old = TEMPLATES[0].make();
    old.tokens.colors = old.tokens.colors.filter((c) => !["secondary", "inverse-surface", "on-error"].includes(c.name));
    const res = parseProject(JSON.parse(JSON.stringify(old)));
    expect(res.ok).toBe(true);
    if (res.ok) for (const r of ["secondary", "inverse-surface", "on-error"]) expect(res.project.tokens.colors.some((c) => c.name === r)).toBe(true);
    expect(withDefaultColors(DEFAULT_TOKENS)).toBe(DEFAULT_TOKENS);
  });

  it("new parts and pressed styles survive a save and load", () => {
    const kit = TEMPLATES.find((t) => t.key === "app-kit")!.make();
    kit.pages[0].root.children[0].children.push({ ...makeNode("button", "T", { text: "x", toggle: true }), pressedStyles: { color: "red" } });
    const res = parseProject(JSON.parse(JSON.stringify(kit)));
    expect(res.ok && res.project).toEqual(kit);
  });
});

describe("resize guides", () => {
  it("snap to the nearest edge within the threshold", () => {
    expect(nearest(103, [100, 110, 200], 6)).toBe(100);
    expect(nearest(107, [100, 110], 6)).toBe(110);
    expect(nearest(150, [100, 200], 6)).toBeNull();
  });
});

describe("list items", () => {
  it("render a link row when they point somewhere", () => {
    const li = listItem("Docs");
    li.props.href = "https://example.com";
    expect(html(li)).toContain('<a class="wb-list-row" href="https://example.com">');
  });
});
