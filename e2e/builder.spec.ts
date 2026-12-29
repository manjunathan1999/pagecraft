import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { canvas, canvasFrame, canvasReady, dragPart, fresh } from "./helpers";

test("create a page, edit a gradient and custom CSS, switch breakpoints, save, reload and export", async ({ page, context }) => {
  await fresh(page);

  // create a page and put a hero on it
  await page.getByTestId("nav-site").click();
  await page.getByTestId("new-page-name").fill("Promo");
  await page.getByTestId("add-page").click();
  await page.getByTestId("nav-add").click();
  await page.getByTestId("lib-hero").click();
  const frame = await canvasFrame(page);
  await expect(canvas(page).locator("h1")).toHaveText("Build something people remember");

  // gradient: switch the heading's text gradient to the conic preset and make it animate
  await canvas(page).locator("h1").click();
  await expect(page.getByTestId("prop-name")).toHaveValue("Heading 1");
  await page.getByTestId("insp-effects").click();
  await page.getByRole("button", { name: "Preset: Color wheel" }).click();
  await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector("h1")!).backgroundImage)).toContain("conic-gradient");
  await expect(page.getByTestId("gradient-css")).toContainText("conic-gradient(from 0deg at 50% 50%");

  // custom CSS on the element
  await page.getByTestId("insp-css").click();
  await page.getByTestId("custom-css").fill("letter-spacing: 4px;\n&:hover { opacity: 0.9; }");
  await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector("h1")!).letterSpacing)).toBe("4px");

  // breakpoints: a tablet-and-up padding that mobile does not get
  await page.getByTestId("bp-tablet").click();
  await frame.waitForFunction(() => innerWidth === 768);
  await page.getByTestId("insp-style").click();
  await page.getByTestId("style-padding").fill("var(--space-8)");
  await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector("h1")!).paddingTop)).toBe("32px");
  await page.getByTestId("bp-mobile").click();
  await frame.waitForFunction(() => innerWidth === 375);
  await expect.poll(() => frame.evaluate(() => getComputedStyle(document.querySelector("h1")!).paddingTop)).toBe("0px");
  await expect(page.getByTestId("style-padding")).toHaveValue("");

  // global CSS
  await page.getByTestId("nav-site").click();
  await page.locator("summary", { hasText: "Global CSS" }).click();
  await page.getByTestId("global-css").fill(".wb-page { outline-color: currentColor; }");

  // save as JSON
  const [saved] = await Promise.all([page.waitForEvent("download"), page.getByTestId("save-json").click()]);
  const json = JSON.parse(await readFile((await saved.path())!, "utf8"));
  expect(json.pages.map((p: { name: string }) => p.name)).toEqual(["Home", "Promo"]);

  // reload: autosave brings everything back
  await expect(page.getByText("Saved in this browser")).toBeVisible();
  await page.reload();
  const again = await canvasReady(page);
  await expect(canvas(page).locator("h1")).toHaveText("Build something people remember");
  expect(await again.evaluate(() => getComputedStyle(document.querySelector("h1")!).letterSpacing)).toBe("4px");
  expect(await again.evaluate(() => getComputedStyle(document.querySelector("h1")!).backgroundImage)).toContain("conic-gradient");

  // open JSON after switching to another template restores the saved project
  await page.getByTestId("nav-templates").click();
  await page.getByTestId("template-blank").click();
  await expect(canvas(page).locator("h1")).toHaveCount(0);
  await page.getByTestId("open-file").setInputFiles((await saved.path())!);
  await expect(page.getByTestId("toast")).toContainText("Opened");
  await page.getByTestId("nav-site").click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(canvas(page).locator("h1")).toHaveText("Build something people remember");

  // export: ZIP with the site, React components and project.json
  await page.getByTestId("export").click();
  const [zipDl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-zip").click()]);
  const zip = await JSZip.loadAsync(await readFile((await zipDl.path())!));
  const names = Object.keys(zip.files);
  expect(names).toEqual(expect.arrayContaining(["site/index.html", "site/promo.html", "site/promo.css", "site/script.js", "react/PromoPage.jsx", "project.json"]));
  const promoCss = await zip.file("site/promo.css")!.async("string");
  expect(promoCss).toContain("conic-gradient");
  expect(promoCss).toContain("letter-spacing: 4px;");
  expect(promoCss).toContain("@media (min-width: 768px)");
  expect(promoCss).toContain(".wb-page { outline-color: currentColor; }");

  // the exported page opens standalone and shows the same heading
  const html = await zip.file("site/promo.html")!.async("string");
  const out = await context.newPage();
  await out.route("http://export.local/**", async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const f = zip.file(`site/${name}`);
    if (!f) return route.fulfill({ status: 404 });
    await route.fulfill({ body: await f.async("string"), contentType: name.endsWith(".css") ? "text/css" : name.endsWith(".js") ? "text/javascript" : "text/html" });
  });
  await out.goto("http://export.local/promo.html");
  await expect(out.locator("h1")).toHaveText("Build something people remember");
  expect(await out.evaluate(() => getComputedStyle(document.querySelector("h1")!).backgroundImage)).toContain("conic-gradient");
  expect(html).not.toContain("data-wb-id");
});

test("drag a part from the library into the canvas, then undo and redo", async ({ page }) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  const frame = await canvasFrame(page);
  const main = (await frame.locator("main").boundingBox())!;
  await dragPart(page, "lib-card", { x: main.x + 40, y: main.y + 30 });
  await expect(canvas(page).locator(".wb-container h3")).toHaveText("Card title");
  await page.getByTestId("undo").click();
  await expect(canvas(page).locator(".wb-container h3")).toHaveCount(0);
  await page.getByTestId("redo").click();
  await expect(canvas(page).locator(".wb-container h3")).toHaveCount(1);
});

test("keyboard: shortcuts, multi-select, delete, duplicate, layers tree", async ({ page }) => {
  await fresh(page);
  await canvas(page).locator("h2").first().click();
  await canvas(page).locator("h2").nth(1).click({ modifiers: ["Shift"] });
  await expect(page.getByText("2 elements")).toBeVisible();
  const before = await canvas(page).locator("h2").count();
  await page.keyboard.press("Control+d");
  await expect(canvas(page).locator("h2")).toHaveCount(before + 2);
  await page.keyboard.press("Delete");
  await expect(canvas(page).locator("h2")).toHaveCount(before);
  await page.keyboard.press("Control+z");
  await expect(canvas(page).locator("h2")).toHaveCount(before + 2);
  await page.keyboard.press("Control+Shift+z");
  await expect(canvas(page).locator("h2")).toHaveCount(before);

  await page.getByTestId("nav-layers").click();
  const tree = page.getByRole("tree", { name: "Layers" });
  await tree.getByRole("treeitem").first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("prop-name")).toHaveValue("Navbar");
  await page.keyboard.press("1");
  await expect(page.getByTestId("bp-mobile")).toHaveAttribute("aria-pressed", "true");
});

test("tabs, accordion and modal work on the canvas preview and keep keyboard access", async ({ page }) => {
  await fresh(page, "product");
  await page.getByTestId("preview").click();
  const tabs = canvas(page).getByRole("tab");
  await tabs.nth(0).click();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await canvas(page).getByRole("button", { name: "Open dialog" }).click();
  await expect(canvas(page).locator("dialog")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(canvas(page).locator("dialog")).not.toHaveAttribute("open", "");
  await page.getByTestId("preview").click();
});
