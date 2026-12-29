import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { canvas, exportSingleHtml, fresh } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function axe(page: Page, opts: { exclude?: string } = {}) {
  let b = new AxeBuilder({ page }).withTags(TAGS);
  if (opts.exclude) b = b.exclude(opts.exclude);
  const res = await b.analyze();
  const summary = res.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

for (const scheme of ["light", "dark"] as const) {
  test(`builder UI has no axe violations (${scheme}, desktop)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await fresh(page);
    await canvas(page).locator("h1").click();
    for (const tab of ["style", "effects", "motion", "css"]) {
      await page.getByTestId(`insp-${tab}`).click();
      await axe(page, { exclude: '[data-testid="canvas-frame"]' });
    }
    for (const nav of ["add", "layers", "tokens", "templates", "a11y", "site"]) {
      await page.getByTestId(`nav-${nav}`).click();
      await axe(page, { exclude: '[data-testid="canvas-frame"]' });
    }
  });
}

test("builder UI has no axe violations on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await fresh(page);
  await expect(page.locator('[data-layout="compact"]')).toBeVisible();
  await axe(page, { exclude: '[data-testid="canvas-frame"]' });
  await page.getByTestId("nav-inspect").click();
  await axe(page, { exclude: '[data-testid="canvas-frame"]' });
  await page.getByTestId("nav-add").click();
  await axe(page, { exclude: '[data-testid="canvas-frame"]' });
});

test("the export dialog has no axe violations", async ({ page }) => {
  await fresh(page);
  await page.getByTestId("export").click();
  await expect(page.getByTestId("export-dialog")).toBeVisible();
  await axe(page, { exclude: '[data-testid="canvas-frame"]' });
});

for (const template of ["landing", "product", "portfolio", "blank", "app-kit"]) {
  for (const scheme of ["light", "dark"] as const) {
    test(`exported ${template} page has no axe violations (${scheme})`, async ({ page, context }) => {
      await fresh(page, template);
      const url = await exportSingleHtml(page);
      const out = await context.newPage();
      await out.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await out.goto(url);
      await axe(out);
      await out.close();
    });
  }
}

test("the in-builder axe run reports on the canvas", async ({ page }) => {
  await fresh(page);
  await page.getByTestId("nav-a11y").click();
  await page.getByTestId("run-axe").click();
  await expect(page.getByTestId("axe-results")).toContainText("axe-core found no violations.");
});
