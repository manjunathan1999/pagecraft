import { expect, test, type Frame, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

export async function fresh(page: Page, template = "landing") {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId("canvas-frame")).toBeVisible();
  if (template !== "landing") {
    await page.getByTestId("nav-templates").click();
    await page.getByTestId(`template-${template}`).click();
  }
  await canvasReady(page);
}

export async function canvasFrame(page: Page): Promise<Frame> {
  const handle = await page.getByTestId("canvas-frame").elementHandle();
  const frame = await handle!.contentFrame();
  return frame!;
}

export async function canvasReady(page: Page) {
  const f = await canvasFrame(page);
  await f.waitForFunction(() => !!(document as Document & { __wb?: unknown }).__wb && document.querySelectorAll("[data-wb-id]").length > 0);
  return f;
}

export const canvas = (page: Page) => page.frameLocator('[data-testid="canvas-frame"]');

/** presses a library tile and drags it to a point given in the canvas frame's own coordinates.
 *  (locator.dragTo cannot: the frame ignores the pointer while a press is held.) */
export async function dragPart(page: Page, tileTestId: string, at: { x: number; y: number }) {
  await page.getByTestId(tileTestId).scrollIntoViewIfNeeded();
  const tile = (await page.getByTestId(tileTestId).boundingBox())!;
  const frame = page.getByTestId("canvas-frame");
  const box = (await frame.boundingBox())!;
  const width = await (await canvasFrame(page)).evaluate(() => innerWidth);
  const s = box.width / width;
  await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + at.x * s, box.y + at.y * s, { steps: 10 });
  await page.mouse.up();
}

/** downloads the current page as one standalone HTML file and returns its file URL */
export async function exportSingleHtml(page: Page): Promise<string> {
  await page.getByTestId("export").click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-html").click()]);
  await page.getByTestId("export-dialog").getByRole("button", { name: "Close" }).first().click();
  const file = test.info().outputPath(dl.suggestedFilename());
  await dl.saveAs(file);
  return pathToFileURL(file).href;
}

/** waits until every stylesheet has arrived and every declared font face has loaded, so text is
 *  measured in its real font and not the fallback (document.fonts.ready alone can resolve before a
 *  dynamically added font stylesheet exists) */
export async function settleFonts(target: Frame | Page) {
  await target.waitForFunction(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every((l) => l.sheet));
  await target.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
    await document.fonts.ready;
  });
}

export const PROPS = ["color", "background-color", "background-image", "font-size", "font-family", "font-weight", "line-height", "letter-spacing", "border-radius", "box-shadow", "padding-top", "padding-left", "display", "opacity"] as const;

export type Snap = Record<string, { x: number; y: number; w: number; h: number; s: Record<string, string> }>;

/** every element's box and key computed styles, keyed by its node class */
export async function snapshot(target: Frame | Page): Promise<Snap> {
  return target.evaluate((props) => {
    const out: Record<string, { x: number; y: number; w: number; h: number; s: Record<string, string> }> = {};
    for (const el of document.querySelectorAll<HTMLElement>("[class*=' n-'], [class^='n-']")) {
      const key = [...el.classList].find((c) => /^n-\w+$/.test(c));
      if (!key) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const s: Record<string, string> = {};
      for (const p of props) s[p] = cs.getPropertyValue(p);
      out[key] = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, s };
    }
    return out;
  }, PROPS as unknown as string[]);
}
