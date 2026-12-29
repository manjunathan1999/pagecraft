import { expect, test } from "@playwright/test";
import { canvas, fresh } from "./helpers";

test("editing session raises no page errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await fresh(page);
  await canvas(page).locator("h2").first().click();
  await canvas(page).locator("h2").nth(1).click({ modifiers: ["Shift"] });
  await page.keyboard.press("Control+d");
  await expect(canvas(page).locator("h2")).toHaveCount(5);
  await page.keyboard.press("Control+z");
  await expect(canvas(page).locator("h2")).toHaveCount(3);
  expect(errors).toEqual([]);
});
