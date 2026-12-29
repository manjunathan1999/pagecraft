import { expect, test } from "@playwright/test";
import { fresh } from "./helpers";

test("axe-core loads into the canvas frame from vendor/ without page errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await fresh(page);
  await page.getByTestId("nav-a11y").click();
  await page.getByTestId("run-axe").click();
  await expect(page.getByTestId("axe-results")).toBeVisible();
  const loaded = await page.evaluate(() => "axe" in document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]')!.contentWindow!);
  expect(loaded).toBe(true);
  expect(errors).toEqual([]);
});
