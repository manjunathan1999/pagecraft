import { expect, test } from "@playwright/test";
import { canvas, canvasFrame, dragPart, exportSingleHtml, fresh } from "./helpers";

test("toggle buttons and filter chips flip in preview, not while editing", async ({ page }) => {
  await fresh(page, "app-kit");
  const save = canvas(page).locator(".wb-button[data-wb-toggle]").first();
  await save.click();
  await expect(save).toHaveText(/Save\s*$/);
  await expect(page.getByTestId("prop-name")).toHaveValue("Toggle button");

  await page.getByTestId("preview").click();
  await save.click();
  await expect(save).toHaveText(/Saved\s*$/);
  await expect(save).toHaveAttribute("data-wb-on", "");
  const chip = canvas(page).getByRole("button", { name: "Gluten free" });
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  const bookmark = canvas(page).getByRole("button", { name: "Bookmark" });
  await bookmark.focus();
  await page.keyboard.press("Space");
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("preview").click();
});

test("a snackbar appears from its trigger and can be dismissed", async ({ page }) => {
  await fresh(page, "app-kit");
  await page.getByTestId("preview").click();
  await canvas(page).getByRole("button", { name: "Save changes" }).click();
  const toast = canvas(page).getByRole("status").getByText("Changes saved");
  await expect(toast).toBeVisible();
  await canvas(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(toast).toBeHidden();
  await page.getByTestId("preview").click();
});

test("links between pages switch pages in preview and point at the page file when exported", async ({ page }) => {
  await fresh(page, "app-kit");
  await page.getByTestId("preview").click();
  await canvas(page).getByRole("link", { name: /Inbox/ }).click();
  await expect(canvas(page).locator("h1")).toHaveText("Help");
  await canvas(page).getByRole("link", { name: /Back to the app/ }).click();
  await expect(canvas(page).locator("h1")).toHaveText("App kit");
  await page.getByTestId("preview").click();

  const help = canvas(page).getByRole("link", { name: "Get help" });
  await help.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await help.click();
  await expect(page.getByTestId("prop-link-page")).toHaveValue(/.+/);
  const url = await exportSingleHtml(page);
  const out = await page.context().newPage();
  await out.goto(url);
  await expect(out.getByRole("link", { name: "Get help" })).toHaveAttribute("href", "help.html");
  await out.close();
});

test("a seed colour regenerates the scheme, and undo brings the old one back", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await fresh(page, "app-kit");
  const frame = await canvasFrame(page);
  const primary = () => frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim());
  const before = await primary();
  await page.getByTestId("nav-tokens").click();
  await page.getByTestId("seed-hex").fill("#006A6A");
  await expect(page.getByTestId("seed-preview")).toBeVisible();
  await page.getByTestId("seed-apply").click();
  await expect.poll(primary).not.toBe(before);
  const after = await primary();
  expect(after).toMatch(/^#[0-9A-F]{6}$/);
  await page.getByTestId("undo").click();
  await expect.poll(primary).toBe(before);
});

test("resizing snaps to the parent's edge with a guide and shows the size", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fresh(page, "app-kit");
  const frame = await canvasFrame(page);
  await canvas(page).locator(".wb-search").click();
  const handle = page.getByTitle("Drag to resize").first();
  const hb = (await handle.boundingBox())!;
  const iframe = (await page.getByTestId("canvas-frame").boundingBox())!;
  const m = await frame.evaluate(() => {
    const el = document.querySelector(".wb-search")!;
    const parent = el.parentElement!;
    const cs = getComputedStyle(parent);
    return { right: el.getBoundingClientRect().right, contentRight: parent.getBoundingClientRect().right - parseFloat(cs.paddingRight), vw: innerWidth };
  });
  const k = iframe.width / m.vw;
  const sx = hb.x + hb.width / 2;
  const sy = hb.y + hb.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + (m.contentRight - m.right) * k - 3, sy, { steps: 8 });
  await expect(page.getByTestId("guide-x")).toBeVisible();
  await expect(page.getByTestId("size-label")).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId("guide-x")).toHaveCount(0);
  const right = await frame.evaluate(() => document.querySelector(".wb-search")!.getBoundingClientRect().right);
  expect(Math.abs(right - m.contentRight)).toBeLessThanOrEqual(1);
});

test("list items dropped outside a list arrive wrapped in one", async ({ page }) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  const frame = await canvasFrame(page);
  const main = (await frame.locator("main").boundingBox())!;
  await dragPart(page, "lib-listitem", { x: main.x + 40, y: main.y + 30 });
  await expect(canvas(page).locator("ul.wb-list > li.wb-listitem")).toHaveCount(1);
});
