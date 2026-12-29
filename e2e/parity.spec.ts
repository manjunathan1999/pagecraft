import { expect, test } from "@playwright/test";
import { canvasFrame, exportSingleHtml, fresh, settleFonts, snapshot, type Snap } from "./helpers";

/* "Exported pages render identically to the canvas": the exported file, opened on its own at
 * the same viewport, must lay out every element in the same box with the same computed styles. */

function compare(a: Snap, b: Snap) {
  const keys = Object.keys(a);
  expect(keys.length).toBeGreaterThan(20);
  expect(Object.keys(b).sort()).toEqual(keys.sort());
  const diffs: string[] = [];
  for (const k of keys) {
    const x = a[k];
    const y = b[k];
    for (const d of ["x", "y", "w", "h"] as const) if (Math.abs(x[d] - y[d]) > 0.5) diffs.push(`${k}.${d}: canvas ${x[d]} vs export ${y[d]}`);
    for (const p of Object.keys(x.s)) if (x.s[p] !== y.s[p]) diffs.push(`${k} ${p}: canvas "${x.s[p]}" vs export "${y.s[p]}"`);
  }
  expect(diffs, diffs.slice(0, 10).join("\n")).toEqual([]);
}

for (const template of ["landing", "product", "portfolio", "app-kit"]) {
  for (const width of [375, 768, 1440]) {
    test(`${template} at ${width}px renders the same exported as on the canvas`, async ({ page, context }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
      await fresh(page, template);
      await page.getByTestId("bp-custom").fill(String(width));
      const frame = await canvasFrame(page);
      await frame.waitForFunction((w) => window.innerWidth === w, width);
      await page.mouse.move(0, 0);
      await settleFonts(frame);
      const viewH = await frame.evaluate(() => innerHeight);
      const canvasSnap = await snapshot(frame);

      const url = await exportSingleHtml(page);
      const out = await context.newPage();
      await out.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
      await out.setViewportSize({ width, height: viewH });
      await out.goto(url);
      await settleFonts(out);
      compare(canvasSnap, await snapshot(out));
      await out.close();
    });
  }
}

test("dark scheme matches too", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await fresh(page);
  await page.getByTestId("bp-mobile").click();
  const frame = await canvasFrame(page);
  await frame.waitForFunction(() => window.innerWidth === 375);
  await page.mouse.move(0, 0);
  await settleFonts(frame);
  const viewH = await frame.evaluate(() => innerHeight);
  const a = await snapshot(frame);
  const url = await exportSingleHtml(page);
  const out = await context.newPage();
  await out.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await out.setViewportSize({ width: 375, height: viewH });
  await out.goto(url);
  await settleFonts(out);
  const b = await snapshot(out);
  compare(a, b);
  const bodyBg = await out.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg).toBe("rgb(20, 18, 24)");
});
