import { describe, expect, it } from "vitest";
import { buildEl, documentHtml, toHtml, toJsx } from "./render";
import { RUNTIME_JS } from "./runtime";
import { makeNode } from "./tree";
import { carousel, dropdown, navigationBar, progress, radioGroup, segmented } from "./library";
import { TEMPLATES } from "./templates";
import { auditPage } from "./a11y";
import { parseProject } from "./schema";
import { useStore, zoomStep, ZOOM_MAX, ZOOM_MIN } from "./store";
import { arrowPath, pageLinks } from "./flow";
import { pageCss } from "./css";
import { anchorFor, canPlaceFreely, isFree, placeFree, styleAt, unfree } from "@/components/freePlace";

type Init = (d: Document) => void;
const initSite = new Function(`${RUNTIME_JS}; return initSite;`)() as Init;
const html = (n: Parameters<typeof buildEl>[0], o?: Parameters<typeof buildEl>[1]) => toHtml(buildEl(n, o));
const kit = () => TEMPLATES.find((t) => t.key === "app-kit")!.make();

describe("choice parts", () => {
  it("radio groups are a fieldset with a legend and one checked radio", () => {
    const out = html(radioGroup());
    expect(out).toMatch(/^<fieldset class="[^"]*">/);
    expect(out).toContain('<legend class="wb-radio-legend">Delivery</legend>');
    expect(out.match(/type="radio" name="delivery"/g)).toHaveLength(3);
    expect(out.match(/ checked/g)).toHaveLength(1);
  });

  it("dropdowns are a labelled native select with the chosen option selected", () => {
    const out = html(dropdown());
    expect(out).toMatch(/^<label class="[^"]*wb-field[^"]*">\s*<span>Country<\/span>\s*<select name="country">/);
    expect(out).toContain("<option selected>India</option>");
  });

  it("blank option lines are dropped", () => {
    const n = makeNode("select", "S", { label: "L", options: ["A", " ", "", "B"] });
    expect(html(n).match(/<option/g)).toHaveLength(2);
  });

  it("the React export keeps the select's choice and the radios' values", () => {
    const sel = toJsx(buildEl(dropdown()));
    expect(sel).toContain('defaultValue="India"');
    expect(sel).not.toContain("selected");
    const radio = toJsx(buildEl(radioGroup()));
    expect(radio).toContain('value="Standard"');
    expect(radio).toContain("defaultChecked");
  });

  it("the audit wants options", () => {
    const p = kit();
    p.pages[0].root.children[0].children.push(makeNode("select", "Empty", { label: "Pick" }));
    expect(auditPage(p, p.pages[0]).some((i) => i.severity === "error" && i.nodeId === p.pages[0].root.children[0].children.at(-1)!.id)).toBe(true);
  });
});

describe("segmented buttons", () => {
  it("are a named group of pressed buttons", () => {
    const out = html(segmented());
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="View"');
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out.match(/aria-pressed="false"/g)).toHaveLength(2);
  });

  it("select one segment at a time", () => {
    document.body.innerHTML = html(segmented());
    initSite(document);
    const [day, week] = [...document.querySelectorAll<HTMLButtonElement>("[data-wb-segment]")];
    day.click();
    expect(day.getAttribute("aria-pressed")).toBe("true");
    expect(week.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("progress", () => {
  it("linear is a native progress, indeterminate without a value", () => {
    expect(html(progress("linear", 60))).toMatch(/^<progress [^>]*max="100" aria-label="Upload progress" value="60"><\/progress>$/);
    expect(html(progress("linear"))).not.toContain("value=");
  });

  it("circular and loading are named progressbars", () => {
    const ring = html(progress("circular", 140));
    expect(ring).toContain('role="progressbar"');
    expect(ring).toContain('aria-valuenow="100"');
    expect(ring).toContain('stroke-dasharray="100 100"');
    expect(toJsx(buildEl(progress("circular", 40)))).toContain('strokeDasharray="40 100"');
    const load = html(progress("loading", 50));
    expect(load).toContain("data-wb-indeterminate");
    expect(load).not.toContain("aria-valuenow");
    expect(load).toContain("wb-loading-shape");
  });
});

describe("app blocks", () => {
  it("a focusable carousel is a named, keyboard-reachable region", () => {
    const out = html(carousel());
    expect(out).toContain('tabindex="0"');
    expect(out).toContain('role="region"');
    expect(out).toContain('aria-label="Featured photos"');
  });

  it("navigation bar destinations mark the current page", () => {
    const p = kit();
    const out = documentHtml(p, p.pages[0]);
    expect(out).toMatch(/<a [^>]*href="index\.html" aria-current="page"/);
    expect(documentHtml(p, p.pages[1])).not.toMatch(/href="index\.html" aria-current/);
    expect(html(navigationBar())).toContain('aria-label="Primary"');
  });

  it("the app kit audits clean and survives a save and load", () => {
    const p = kit();
    for (const page of p.pages) expect(auditPage(p, page).filter((i) => i.severity === "error")).toEqual([]);
    const res = parseProject(JSON.parse(JSON.stringify(p)));
    expect(res.ok && res.project).toEqual(p);
  });
});

describe("page flow", () => {
  it("collects one link per page pair with every label", () => {
    const p = kit();
    const links = pageLinks(p);
    const [home, help] = p.pages;
    const out = links.find((l) => l.from === home.id && l.to === help.id)!;
    expect(out.labels.length).toBeGreaterThanOrEqual(2);
    expect(links.some((l) => l.from === help.id && l.to === home.id)).toBe(true);
    expect(links.every((l) => l.from !== l.to)).toBe(true);
  });

  it("joins neighbours edge to edge and arcs over distant cards", () => {
    const a = { x: 0, y: 0, w: 100, h: 100 };
    expect(arrowPath(a, { x: 140, y: 0, w: 100, h: 100 }, 40)).toMatch(/^M100,50 .* 140,50$/);
    expect(arrowPath(a, { x: 560, y: 0, w: 100, h: 100 }, 40)).toMatch(/^M50,0 .* 610,0$/);
    expect(arrowPath({ x: 560, y: 0, w: 100, h: 100 }, a, 40)).toMatch(/^M610,100 .* 50,100$/);
    expect(arrowPath(a, { x: 0, y: 300, w: 100, h: 100 }, 40)).toMatch(/^M50,100 .* 50,300$/);
  });
});

describe("free placement", () => {
  it("places a node absolutely, kept inside its container, and puts it back", () => {
    const n = makeNode("button", "B", { text: "Go" });
    placeFree(n, "md", 37.5, 120);
    expect(n.styles.md).toMatchObject({ position: "absolute", left: "37.5%", top: "120px", "max-width": "calc(100% - 37.5%)" });
    expect(isFree(n, "lg")).toBe(true);
    expect(isFree(n, "base")).toBe(false);
    placeFree(n, "md", 10, 4);
    expect(n.styles.md!["max-width"]).toBe("calc(100% - 10%)");
    unfree(n);
    expect(n.styles.md).toEqual({});
  });

  it("keeps a max-width of the part's own and anchors only static containers", () => {
    const n = makeNode("select", "S", {}, [], { "max-width": "360px" });
    placeFree(n, "base", 50, 0);
    expect(n.styles.base!["max-width"]).toBe("360px");
    expect(styleAt(n, "lg", "left")).toBe("50%");
    const box = makeNode("container", "Box");
    anchorFor(box, "base", "sticky");
    expect(box.styles.base?.position).toBeUndefined();
    anchorFor(box, "base", "static");
    expect(box.styles.base!.position).toBe("relative");
  });

  it("whole sections and list items always go into the layout", () => {
    expect(canPlaceFreely("button", "section")).toBe(true);
    expect(canPlaceFreely("button", "list")).toBe(false);
    expect(canPlaceFreely("section", "page")).toBe(false);
    expect(canPlaceFreely("listitem", "container")).toBe(false);
  });

  it("the export carries the placement", () => {
    const p = kit();
    const n = makeNode("button", "Free", { text: "Free" });
    placeFree(n, "base", 25, 40);
    p.pages[0].root.children[0].children.push(n);
    expect(pageCss(p, p.pages[0])).toMatch(new RegExp(`\\.n-${n.id} \\{[^}]*position: absolute;[^}]*left: 25%;[^}]*top: 40px;`));
  });
});

describe("zoom", () => {
  it("steps between stops and clamps", () => {
    expect(zoomStep(1, 1)).toBe(1.25);
    expect(zoomStep(1, -1)).toBe(0.9);
    expect(zoomStep(0.8, 1)).toBe(0.9);
    expect(zoomStep(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(zoomStep(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
    useStore.getState().setZoom(9);
    expect(useStore.getState().zoom).toBe(ZOOM_MAX);
    useStore.getState().setZoom(null);
    expect(useStore.getState().zoom).toBeNull();
  });

  it("opening the page flow leaves preview", () => {
    useStore.getState().setPlay(true);
    useStore.getState().setView("flow");
    expect(useStore.getState().play).toBe(false);
    useStore.getState().setPlay(true);
    expect(useStore.getState().view).toBe("canvas");
    useStore.getState().setPlay(false);
  });
});
