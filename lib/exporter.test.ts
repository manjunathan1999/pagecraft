import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { htmlFiles, reactFiles, singleHtml, zipProject } from "./exporter";
import { pageCss } from "./css";
import { TEMPLATES } from "./templates";

const product = () => TEMPLATES.find((t) => t.key === "product")!.make();

describe("exporter", () => {
  it("writes one HTML and one stylesheet per page and a shared script", () => {
    const p = product();
    const files = htmlFiles(p).map((f) => f.path);
    expect(files).toEqual(["index.html", "index.css", "about.html", "about.css", "script.js"]);
    const index = htmlFiles(p).find((f) => f.path === "index.html")!.content;
    expect(index).toContain('<link rel="stylesheet" href="index.css">');
    expect(index).not.toContain("data-wb-id");
  });

  it("exports the same stylesheet the page is drawn with (minus editor rules)", () => {
    const p = product();
    const css = htmlFiles(p).find((f) => f.path === "index.css")!.content;
    expect(css).toBe(pageCss(p, p.pages[0]));
    expect(pageCss(p, p.pages[0], { editor: true }).startsWith(css.trimEnd())).toBe(true);
  });

  it("writes React components that import their CSS and run the runtime", () => {
    const files = reactFiles(product());
    const home = files.find((f) => f.path === "react/HomePage.jsx")!.content;
    expect(home).toContain('import "./index.css";');
    expect(home).toContain('import { initSite } from "./runtime.js";');
    expect(home).toContain("export default function HomePage()");
    expect(files.find((f) => f.path === "react/runtime.js")!.content).toContain("export { initSite };");
  });

  it("inlines everything in the single-file export", () => {
    const p = product();
    const html = singleHtml(p, p.pages[0]);
    expect(html).toContain("<style");
    expect(html).toContain("function initSite");
    expect(html).not.toContain('href="index.css"');
  });

  it("zips site, react and project.json", async () => {
    const p = product();
    const blob = await zipProject(p);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    expect(names).toEqual(expect.arrayContaining(["site/index.html", "site/script.js", "react/HomePage.jsx", "react/README.md", "project.json"]));
    expect(JSON.parse(await zip.file("project.json")!.async("string")).name).toBe("Product");
  });
});
