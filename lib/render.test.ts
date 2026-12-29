import { describe, expect, it } from "vitest";
import { buildEl, documentHtml, toHtml, toJsx } from "./render";
import { accordion, contactForm, modal, tabs } from "./library";
import { makePage, newProject, TEMPLATES } from "./templates";
import { makeNode } from "./tree";

describe("render", () => {
  it("escapes text and attributes", () => {
    const n = makeNode("link", "L", { text: "<b>&</b>", href: 'x" onclick="y' });
    const html = toHtml(buildEl(n));
    expect(html).toContain("&lt;b&gt;&amp;&lt;/b&gt;");
    expect(html).toContain('href="x&quot; onclick=&quot;y"');
  });

  it("renders images with alt, decorative images with an empty alt", () => {
    expect(toHtml(buildEl(makeNode("image", "I", { src: "a.png", alt: "A cat" })))).toContain('alt="A cat"');
    expect(toHtml(buildEl(makeNode("image", "I", { src: "a.png", alt: "x", decorative: true })))).toContain('alt=""');
  });

  it("renders a button with an href as a link and a submit button as type=submit", () => {
    expect(toHtml(buildEl(makeNode("button", "B", { text: "Go", href: "/x" })))).toMatch(/^<a class="wb-button/);
    expect(toHtml(buildEl(makeNode("button", "B", { text: "Go", submit: true })))).toContain('type="submit"');
  });

  it("labels form fields and adds a live status to forms", () => {
    const html = toHtml(buildEl(contactForm()));
    expect(html).toMatch(/<label class="wb-input wb-field[^"]*">\s*<span>Name<\/span>\s*<input type="text" name="name" placeholder="Your name" required>/);
    expect(html).toContain('role="status"');
    expect(html).toContain('type="submit"');
    expect(html).not.toContain("novalidate");
  });

  it("wires tabs, accordions and modals with ARIA", () => {
    const t = toHtml(buildEl(tabs()));
    expect(t).toContain('role="tablist"');
    expect(t).toMatch(/role="tab"[^>]+aria-selected="true"/);
    expect(t.match(/role="tabpanel"/g)?.length).toBe(3);
    expect(t.match(/ hidden/g)?.length).toBe(2);
    expect(toHtml(buildEl(accordion()))).toContain("<summary>");
    const m = toHtml(buildEl(modal()));
    expect(m).toMatch(/data-wb-open="d-\w+"/);
    expect(m).toContain('<form method="dialog"');
  });

  it("marks editor-only attributes only in the editor", () => {
    const n = makeNode("container", "C");
    expect(toHtml(buildEl(n))).not.toContain("data-wb-id");
    expect(toHtml(buildEl(n, { editor: true }))).toContain(`data-wb-id="${n.id}"`);
    expect(toHtml(buildEl(n, { editor: true }))).toContain("data-wb-empty");
  });

  it("writes JSX with React attribute names", () => {
    const jsx = toJsx(buildEl(contactForm()));
    expect(jsx).toContain("className=");
    expect(jsx).not.toMatch(/\sclass=/);
    expect(jsx).toContain('data-wb-form=""');
    expect(toJsx(buildEl(tabs()))).toContain("tabIndex=");
    expect(toJsx(buildEl(makeNode("text", "T", { text: "a {b}" })))).toContain('{"a {b}"}');
  });

  it("builds standalone documents with lang, theme, meta and linked or inline assets", () => {
    const p = TEMPLATES.find((t) => t.key === "landing")!.make();
    p.themeMode = "dark";
    p.description = "Desc";
    const linked = documentHtml(p, p.pages[0], { cssHref: "index.css" });
    expect(linked).toMatch(/^<!doctype html>\n<html lang="en" data-theme="dark">/);
    expect(linked).toContain('<meta name="description" content="Desc">');
    expect(linked).toContain('<link rel="stylesheet" href="index.css">');
    expect(linked).toContain('<script src="script.js" defer></script>');
    const inline = documentHtml(p, p.pages[0], { inline: true });
    expect(inline).toContain('<style id="wb-style">');
    expect(inline).toContain("function initSite(doc)");
    expect(documentHtml(p, p.pages[0], { editor: true, inline: true })).not.toContain("<script>");
  });

  it("renders every template without throwing", () => {
    for (const t of TEMPLATES) {
      const p = t.make();
      for (const page of p.pages) expect(documentHtml(p, page).length).toBeGreaterThan(200);
    }
    expect(documentHtml(newProject("x", [makePage("Home")]), makePage("Home"))).toContain('<div class="wb-page');
  });
});
