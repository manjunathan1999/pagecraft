import { expect, test, type Page } from "@playwright/test";
import { canvas, canvasFrame, dragPart, fresh } from "./helpers";

const rectIn = async (page: Page, selector: string) =>
  (await canvasFrame(page)).evaluate((sel) => {
    const el = document.querySelector(sel)!;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { x: r.left, y: r.top, w: r.width, h: r.height, position: cs.position, visible: cs.visibility === "visible" };
  }, selector);

/** the copy that rides above the panels while something is dragged: its box in the builder window, or null when none is up */
const copyBox = (page: Page) =>
  page.evaluate(() => {
    const f = document.querySelector<HTMLIFrameElement>('[data-testid="drag-layer"]');
    const el = f?.contentDocument?.querySelector("#wb-copy > *");
    if (!f || f.style.visibility !== "visible" || !el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, html: el.outerHTML };
  });

/** a point in the canvas frame as a point in the builder window */
async function onPage(page: Page, p: { x: number; y: number }) {
  const box = (await page.getByTestId("canvas-frame").boundingBox())!;
  const k = box.width / (await (await canvasFrame(page)).evaluate(() => innerWidth));
  return { x: box.x + p.x * k, y: box.y + p.y * k, k };
}

const centre = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

test("free placement: parts land where they are let go, move by dragging the element itself, and Alt slots into the layout", async ({ page }) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  const main = await rectIn(page, "main");
  await dragPart(page, "lib-button", { x: main.x + 150, y: main.y + 60 });
  const sel = "main > .wb-button";
  await expect(canvas(page).locator(sel)).toHaveCount(1);
  const b = await rectIn(page, sel);
  expect(b.position).toBe("absolute");
  // a new part is held by its middle
  expect(Math.abs(centre(b).x - (main.x + 150))).toBeLessThan(2);
  expect(Math.abs(centre(b).y - (main.y + 60))).toBeLessThanOrEqual(2);
  expect((b.y-main.y)%4).toBe(0);
  expect((await rectIn(page, "main")).h).toBeGreaterThanOrEqual(b.y + b.h - main.y);

  // press the element itself and drag: it steps out of the page, leaving nothing behind, and its real copy follows the pointer
  const from = await onPage(page, centre(b));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 60 * from.k, from.y + 80 * from.k, { steps: 8 });
  expect((await rectIn(page, sel)).visible).toBe(false);
  expect(await (await canvasFrame(page)).evaluate(() => document.querySelectorAll(".wb-button").length)).toBe(1);
  const want = await onPage(page, { x: b.x + 60, y: b.y + 80 });
  await expect.poll(async () => {
    const c = await copyBox(page);
    return c ? Math.hypot(c.x - want.x, c.y - want.y) : Infinity;
  }).toBeLessThan(8 * want.k);
  expect((await copyBox(page))!.html).toContain("wb-button");
  await page.keyboard.down("Control");
  await page.mouse.move(from.x + 60 * from.k, from.y + 81 * from.k);
  await page.mouse.up();
  await page.keyboard.up("Control");
  const moved = await rectIn(page, sel);
  expect(Math.abs(moved.x - b.x - 60)).toBeLessThan(2);
  expect(Math.abs(moved.y - b.y - 81)).toBeLessThan(2);
  expect(moved.visible).toBe(true);
  await expect.poll(() => copyBox(page)).toBeNull();

  // arrow keys nudge it
  await canvas(page).locator(sel).click();
  await canvas(page).locator("body").press("Shift+ArrowRight");
  await canvas(page).locator("body").press("ArrowDown");
  const nudged = await rectIn(page, sel);
  expect(Math.abs(nudged.x - moved.x - 10)).toBeLessThan(1.5);
  expect(Math.abs(nudged.y - moved.y - 1)).toBeLessThan(1);

  // back in the layout from the Style panel
  await expect(page.getByTestId("free-note")).toBeVisible();
  await page.getByTestId("unfree").click();
  await expect.poll(async () => (await rectIn(page, sel)).position).toBe("static");
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await rectIn(page, sel)).position).toBe("absolute");

  // Alt while dropping puts the part into the layout
  await page.keyboard.down("Alt");
  await dragPart(page, "lib-heading", { x: main.x + 200, y: main.y + 40 });
  await page.keyboard.up("Alt");
  await expect(canvas(page).locator("main > h2, main > h1, main > h3")).toHaveCount(1);
  expect((await rectIn(page, "main > :is(h1, h2, h3)")).position).toBe("static");

  // a drop is one undo step, the container's growth included
  for (let i = 0; i < 4; i++) await page.getByTestId("undo").click();
  await expect(canvas(page).locator(sel)).toHaveCount(0);
});

const order = async (page: Page) => (await canvasFrame(page)).evaluate(() => [...document.querySelectorAll("[data-wb-id]")].map((e) => e.getAttribute("data-wb-id")).join(","));

async function center(page: Page, testId: string) {
  const b = (await page.getByTestId(testId).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test("clicking an element on the canvas selects it; a press that moves drags it instead", async ({ page }) => {
  await fresh(page);
  await canvas(page).locator("h1").click();
  await expect(page.getByTestId("prop-name")).toHaveValue("Heading 1");
  await canvas(page).locator("h2").first().click();
  await expect(page.getByTestId("prop-name")).toHaveValue(/Heading/);
  await canvas(page).getByRole("button").first().click();
  await expect(page.getByTestId("selection-label")).toBeVisible();
});

test("an element let go where nothing takes it, or on Esc, goes back to its place", async ({ page }) => {
  await fresh(page);
  const h2 = await rectIn(page, "h2");
  const before = await order(page);
  const from = await onPage(page, centre(h2));
  const outside = (await page.getByRole("complementary", { name: "Inspector" }).boundingBox())!;

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 120, { steps: 5 });
  expect((await rectIn(page, "h2")).visible).toBe(false);
  // the copy rides over the panels too
  await page.mouse.move(outside.x + outside.width / 2, outside.y + 200, { steps: 5 });
  await expect.poll(async () => {
    const c = await copyBox(page);
    return c ? c.x + c.w : 0;
  }).toBeGreaterThan(outside.x + 40);
  await page.mouse.up();
  await expect.poll(() => copyBox(page)).toBeNull();
  expect(await order(page)).toBe(before);
  const back = await rectIn(page, "h2");
  expect(back.y).toBeCloseTo(h2.y, 0);
  expect(back.visible).toBe(true);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 200, { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => copyBox(page)).toBeNull();
  expect(await order(page)).toBe(before);
  expect((await rectIn(page, "h2")).y).toBeCloseTo(h2.y, 0);
  expect(await (await canvasFrame(page)).evaluate(() => document.querySelector("[data-wb-moving]"))).toBeNull();
  await expect(page.getByTestId("undo")).toBeDisabled();
});

test("an element dropped in the explicit delete zone is deleted, and undo brings it back", async ({ page }) => {
  await fresh(page);
  const before = await order(page);
  const h2 = await rectIn(page, "h2");
  const from = await onPage(page, centre(h2));

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 16, from.y + 16, { steps: 3 });
  await expect(page.getByTestId("delete-zone")).toBeVisible();
  const bin = await center(page, "delete-zone");
  await page.mouse.move(bin.x, bin.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await order(page)).split(",").length).toBe(before.split(",").length - 1);
  await expect.poll(() => copyBox(page)).toBeNull();
  await page.getByTestId("undo").click();
  await expect.poll(() => order(page)).toBe(before);
});

test("a part dragged from the library is the real part from the moment it leaves the panel, and Esc drops nothing", async ({ page }) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  const before = await order(page);
  const tile = await center(page, "lib-card");
  const frame = (await page.getByTestId("canvas-frame").boundingBox())!;
  await page.mouse.move(tile.x, tile.y);
  await page.mouse.down();
  await page.mouse.move(tile.x + 30, tile.y, { steps: 3 });
  await expect.poll(async () => (await copyBox(page))?.html ?? "").toContain("<h3");
  await page.mouse.move(frame.x + 160, frame.y + 60, { steps: 8 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => copyBox(page)).toBeNull();
  expect(await order(page)).toBe(before);
});

test("zoom controls and keys", async ({ page }) => {
  await fresh(page);
  const level = page.getByTestId("zoom-level");
  const fit = await level.textContent();
  await page.getByTestId("zoom-level").click();
  await expect(level).toHaveText("100%");
  await expect(page.getByTestId("zoom-fit")).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("zoom-in").click();
  await expect(level).toHaveText("125%");
  await page.getByTestId("zoom-out").click();
  await page.getByTestId("zoom-out").click();
  await expect(level).toHaveText("90%");
  await page.locator("body").press("0");
  await expect(level).toHaveText(fit!);
  await expect(page.getByTestId("zoom-fit")).toHaveAttribute("aria-pressed", "true");
});

test("the page flow shows link arrows and opens a page", async ({ page }) => {
  await fresh(page, "app-kit");
  await page.getByTestId("flow-view").click();
  const flow = page.getByTestId("flow");
  await expect(flow).toBeVisible();
  await expect(flow.getByTestId("flow-arrow")).toHaveCount(2);
  await flow.getByTestId("flow-page-help").click();
  await expect(page.getByTestId("canvas-frame")).toBeVisible();
  await expect(page.getByTestId("flow-view")).toHaveAttribute("aria-pressed", "false");
  await page.locator("body").press("f");
  await expect(flow).toBeVisible();
});

async function moveBy(page: Page, sel: string, x: number, y: number) {
  const a = await onPage(page, centre(await rectIn(page, sel)));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + x*a.k, a.y + y*a.k, {steps:12});
  await page.mouse.up();
}

test("fit zoom keeps the centre draggable and split controls together", async ({ page }) => {
  await page.setViewportSize({width:1366,height:768});
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page,"lib-button",{x:200,y:120});
  const b = ".wb-button";
  const old = await rectIn(page,b);
  await moveBy(page,b,120,80);
  expect((await rectIn(page,b)).h).toBe(old.h);
  expect((await rectIn(page,b)).x).toBeCloseTo(old.x+120,-1);
  await dragPart(page,"lib-split-button",{x:550,y:220});
  await canvas(page).locator(b).first().click();
  const arrow = '[aria-label="More save options"]';
  const initial = await rectIn(page,arrow);
  const split = await canvasFrame(page);
  const action = await split.getByText("Save",{exact:true}).boundingBox();
  if (!action) throw Error("Missing split button");
  await page.mouse.move(action.x+action.width/2,action.y+action.height/2);
  await page.mouse.down();
  await page.mouse.move(action.x+85,action.y+67,{steps:10});
  await page.mouse.up();
  expect((await rectIn(page,arrow)).x).toBeGreaterThan(initial.x+60);
  await expect(page.getByTestId("prop-name")).toHaveValue("Split button");
});

test("magnetic controls connect and separate with original corners",async({page})=>{
  await fresh(page,"blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page,"lib-button",{x:230,y:120});
  const a=await rectIn(page,".wb-button");
  await dragPart(page,"lib-button",{x:a.x+a.w*1.5+4,y:a.y+a.h/2});
  const pair=".wb-button + .wb-button";
  await expect(canvas(page).locator(pair)).toHaveCount(1);
  const right=await rectIn(page,pair);
  expect(right.x-a.x-a.w).toBeCloseTo(2,0);
  await expect(canvas(page).locator(pair)).toHaveCSS("border-top-left-radius","5px");
  await moveBy(page,pair,180,110);
  await expect(canvas(page).locator(pair)).not.toHaveCSS("border-top-left-radius","5px");
  await expect(canvas(page).locator(".wb-button")).toHaveCount(2);
});

test("marquee, batch move, group, ungroup and tidy keep free siblings together",async({page})=>{
  await fresh(page,"blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page,"lib-button",{x:220,y:250});
  await dragPart(page,"lib-button",{x:500,y:260});
  const frame=await canvasFrame(page);
  const boxes=()=>frame.locator(".wb-button").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top}}));
  const start=await boxes();
  const a=await onPage(page,{x:90,y:140}), b=await onPage(page,{x:650,y:340});
  await page.mouse.move(a.x,a.y);
  await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:12});
  await page.mouse.up();
  await expect(page.getByTestId("group")).toBeVisible();
  await moveBy(page,".wb-button",92,60);
  const moved=await boxes();
  for(let i=0;i<2;i++){
    expect(moved[i].x-start[i].x).toBeCloseTo(92,-1);
    expect(moved[i].y-start[i].y).toBeCloseTo(60,-1);
  }
  await page.getByTestId("group").click();
  await expect(page.getByTestId("ungroup")).toBeVisible();
  expect((await boxes())[0].x).toBeCloseTo(moved[0].x,0);
  await page.getByTestId("ungroup").click();
  await page.getByTestId("tidy").click();
  const tidy=await boxes();
  expect(tidy[0].y).toBeCloseTo(tidy[1].y,0);
  expect(tidy[1].x-tidy[0].x).toBeCloseTo((await rectIn(page,".wb-button")).w+16,0);
});

test("position, height, layer lock, stacking and Alt drag duplication",async({page})=>{
  await fresh(page,"blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page,"lib-button",{x:250,y:220});
  const sel=".wb-button";
  const px=page.getByTestId("pos-X");
  await px.fill("330");
  await px.press("Enter");
  expect((await rectIn(page,sel)).x).toBeCloseTo(330,0);
  await page.getByTestId("inspector").getByRole("button",{name:"56",exact:true}).click();
  expect((await rectIn(page,sel)).h).toBeCloseTo(56,0);
  await page.getByTestId("lock-selection").click();
  await moveBy(page,sel,100,100);
  expect((await rectIn(page,sel)).x).toBeCloseTo(330,0);
  await page.getByTestId("lock-selection").click();
  await page.keyboard.down("Alt");
  await moveBy(page,sel,150,120);
  await page.keyboard.up("Alt");
  await expect(canvas(page).locator(sel)).toHaveCount(2);
  await page.getByTestId("front").click();
  await expect(canvas(page).locator(sel).last()).toHaveCSS("z-index",/^[1-9]/);
  await page.getByTestId("back").click();
  await expect(canvas(page).locator(sel).last()).toHaveCSS("z-index","0");
});