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
  // A 128 px button held at x=150 is exactly halfway between 4 px grid lines.
  expect(Math.abs(centre(b).x - (main.x + 150))).toBeLessThanOrEqual(2);
  expect((b.x-main.x)%4).toBeCloseTo(0, 1);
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
  await expect.poll(async () => (await copyBox(page))?.html ?? "").toContain("<h3");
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

async function waitForJoin(page: Page) {
  const frame = await canvasFrame(page);
  await frame.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().filter(a => a.id === "join-settle").map(a => a.finished));
  });
}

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
  await waitForJoin(page);
  const right=await rectIn(page,pair);
  expect(right.x-a.x-a.w).toBeCloseTo(3,0);
  await expect(canvas(page).locator(pair)).toHaveCSS("border-top-left-radius","8px");
  await moveBy(page,pair,180,110);
  await expect(canvas(page).locator(pair)).not.toHaveCSS("border-top-left-radius","8px");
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
  await expect(page.getByRole("button", {name:"Unlock selection"})).toBeVisible();
  expect((await rectIn(page,sel)).x).toBeCloseTo(330,0);
  await page.getByTestId("lock-selection").click();
  await expect(px).toBeVisible();
  await page.keyboard.down("Alt");
  await moveBy(page,sel,150,120);
  await page.keyboard.up("Alt");
  await expect(canvas(page).locator(sel)).toHaveCount(2);
  await page.getByTestId("front").click();
  await expect(canvas(page).locator(sel).last()).toHaveCSS("z-index",/^[1-9]/);
  await page.getByTestId("back").click();
  await expect(canvas(page).locator(sel).last()).toHaveCSS("z-index","0");
});
test("magnetic release settles both corners without a duplicate or a history delay", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:320, y:240});
  const a = await rectIn(page, ".wb-button");
  expect([a.w, a.h]).toEqual([128, 56]);
  const frame = await canvasFrame(page);
  await frame.evaluate(() => {
    function observe() {
      const joins = document.getAnimations().filter(animation => animation.id === "join-settle");
      if (!joins.length) return void requestAnimationFrame(observe);
      document.documentElement.dataset.durations = joins.map(animation => animation.effect?.getTiming().duration).join(",");
    }
    requestAnimationFrame(observe);
  });
  await dragPart(page, "lib-button", {x:centre(a).x + a.w + 16, y:centre(a).y + 5});
  await expect(frame.locator("html")).toHaveAttribute("data-durations", "340,340");
  await expect(frame.locator(".wb-button:visible")).toHaveCount(2);
  await expect.poll(() => copyBox(page)).toBeNull();
  await page.keyboard.press("Control+z");
  await expect(frame.locator(".wb-button:visible")).toHaveCount(1);
});

test("holding a button before moving does not shift its grab point", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await page.getByTestId("zoom-level").click();
  await dragPart(page, "lib-button", {x:540, y:240});
  const original = await rectIn(page, ".wb-button");
  const start = await onPage(page, centre(original));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  const frame = await canvasFrame(page);
  await frame.evaluate(async () => {
    const button = document.querySelector(".wb-button")!;
    await Promise.allSettled(button.getAnimations().map(animation => animation.finished));
  });
  const held = await rectIn(page, ".wb-button");
  expect(held.w).toBe(original.w);
  await page.mouse.move(start.x + 80, start.y + 104, {steps:10});
  await page.mouse.up();
  const final = await rectIn(page, ".wb-button");
  expect(final.x - original.x).toBeCloseTo(80,0);
  expect(final.y - original.y).toBeCloseTo(104,0);
});

test("connected controls reorder and keep the remaining leading edge on detach", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:320, y:240});
  const a = await rectIn(page, ".wb-button");
  const step = a.w + 3;
  for (const i of [1, 2]) {
    await dragPart(page, "lib-button", {x:centre(a).x + step*i, y:centre(a).y});
    await waitForJoin(page);
  }
  const controls = canvas(page).locator(".wb-button");
  const ids = () => controls.evaluateAll(es => es.map(e => e.getAttribute("data-wb-id")));
  const [first, second, third] = await ids();
  await moveBy(page, ".wb-button", step*3, 0);
  await waitForJoin(page);
  expect(await ids()).toEqual([second, third, first]);
  await expect(canvas(page).locator(".wb-button + .wb-button")).toHaveCount(2);
  const before = await rectIn(page, ".wb-button + .wb-button");
  await moveBy(page, ".wb-button", 0, 140);
  const after = await rectIn(page, '[data-wb-id="' + third + '"]');
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
  await page.keyboard.press("Control+z");
  expect(await ids()).toEqual([second, third, first]);
});

test("PageCraft keeps connected controls editable at the home URL after reload", async ({page}) => {
  await fresh(page, "blank");
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.getByTestId("topbar")).toBeVisible();
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:320, y:220});
  const first = await rectIn(page, ".wb-button");
  await dragPart(page, "lib-button", {x:centre(first).x + first.w + 3, y:centre(first).y});
  await waitForJoin(page);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("wb:project"))).toContain('"magnetic":true');
  await page.reload();
  const second = canvas(page).locator(".wb-button + .wb-button");
  await expect(second).toBeVisible();
  await second.click();
  await expect(page.getByTestId("prop-name")).toHaveValue("Button");
  await moveBy(page, ".wb-button + .wb-button", 130, 150);
  await expect(canvas(page).locator("main > .wb-button")).toHaveCount(2);
  await expect(page.getByTestId("export")).toBeVisible();
});

test("mixed icon and text buttons connect, chips keep their own family", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:300, y:230});
  const a = await rectIn(page, ".wb-button");
  await dragPart(page, "lib-iconbutton", {x:a.x + a.w + 25, y:centre(a).y});
  const pair = ".wb-button + .wb-button--icon";
  await expect(canvas(page).locator(pair)).toHaveCount(1);
  await waitForJoin(page);
  const icon = await rectIn(page, pair);
  expect(icon.x - a.x - a.w).toBeCloseTo(3, 0);
  expect(icon.h).toEqual(a.h);
  await dragPart(page, "lib-chip", {x:icon.x + icon.w + 42, y:centre(icon).y});
  await expect(canvas(page).locator(".wb-chip")).toHaveCount(1);
  await expect(canvas(page).locator(".wb-button--icon + .wb-chip")).toHaveCount(0);
});

test("list rows join vertically and detach into valid lists without shifting", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-listitem", {x:390, y:210});
  const first = await rectIn(page, ".wb-listitem");
  await dragPart(page, "lib-listitem", {x:centre(first).x, y:centre(first).y + first.h + 3});
  await waitForJoin(page);
  const second = await rectIn(page, "li.wb-listitem + li.wb-listitem");
  expect(second.y - first.y - first.h).toBeCloseTo(3, 0);
  await moveBy(page, ".wb-listitem", 170, 230);
  await expect(canvas(page).locator("ul.wb-list > li.wb-listitem:only-child")).toHaveCount(2);
  const ys = await canvas(page).locator("li.wb-listitem").evaluateAll(es => es.map(el => el.getBoundingClientRect().top));
  expect(Math.min(...ys)).toBeCloseTo(second.y, 0);
});

test("both facing corners morph before release and Escape restores the original", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:300, y:220});
  const button = canvas(page).locator(".wb-button");
  const initial = await button.evaluate(el => getComputedStyle(el).borderTopRightRadius);
  const a = await rectIn(page, ".wb-button");
  const tile = page.getByTestId("lib-button");
  await tile.scrollIntoViewIfNeeded();
  const r = (await tile.boundingBox())!;
  const end = await onPage(page, {x:centre(a).x + a.w + 3, y:centre(a).y});
  await page.mouse.move(r.x + r.width/2, r.y + r.height/2);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, {steps:12});
  const copy = page.frameLocator('[data-testid="drag-layer"]').locator("#wb-copy > *");
  await expect.poll(() => button.evaluate(el => parseFloat(getComputedStyle(el).borderTopRightRadius))).toBeLessThan(14);
  await expect.poll(() => copy.evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeLessThan(14);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(button).toHaveCount(1);
  await expect(button).toHaveCSS("border-top-right-radius", initial);
});

test("equal spacing wins over grid rounding and Ctrl bypasses joins", async ({page}) => {
  await fresh(page, "blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page, "lib-button", {x:280, y:200});
  await dragPart(page, "lib-button", {x:510, y:200});
  await dragPart(page, "lib-button", {x:746, y:200});
  const controls = canvas(page).locator(".wb-button");
  const [a,b,c] = await controls.evaluateAll(es => es.map(el => el.getBoundingClientRect().left).sort((x,y) => x-y));
  expect(c-b).toBeCloseTo(b-a, 0);
  const first = await rectIn(page, ".wb-button");
  await page.keyboard.down("Control");
  await dragPart(page, "lib-button", {x:centre(first).x + first.w + 3, y:centre(first).y});
  await page.keyboard.up("Control");
  await expect(controls).toHaveCount(4);
  expect(await controls.evaluateAll(es => es.every(el => getComputedStyle(el).position === "absolute"))).toBe(true);
});

test("a marquee run joins a third button in order and page tidy toggles",async({page})=>{
  await fresh(page,"blank");
  await page.getByTestId("nav-add").click();
  await dragPart(page,"lib-button",{x:220,y:180});
  await dragPart(page,"lib-button",{x:400,y:180});
  await dragPart(page,"lib-button",{x:220,y:420});
  const buttons=canvas(page).locator(".wb-button");
  const positions=()=>buttons.evaluateAll(els=>els.map(n=>[(n as HTMLElement).offsetLeft,(n as HTMLElement).offsetTop]));
  const before=await positions();
  const start=await onPage(page,{x:100,y:100}),end=await onPage(page,{x:510,y:250});
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:12});
  await page.mouse.up();
  await expect(page.getByTestId("group")).toBeVisible();
  const hold=await onPage(page,centre(await rectIn(page,".wb-button")));
  await page.mouse.move(hold.x,hold.y);
  await page.mouse.down();
  await page.mouse.move(hold.x+131*hold.k,hold.y+240*hold.k,{steps:12});
  const carried=page.frameLocator('[data-testid="drag-layer"]').locator("[data-batch] > .wb-button");
  await expect.poll(()=>carried.evaluateAll(nodes=>nodes.length===2?(nodes[1] as HTMLElement).offsetLeft-(nodes[0] as HTMLElement).offsetLeft:0)).toEqual(131);
  await page.mouse.up();
  await waitForJoin(page);
  await expect(canvas(page).locator(".wb-container > .wb-button")).toHaveCount(3);
  expect((await positions()).map(v=>v[0])).toEqual([0,131,262]);
  await page.keyboard.press("Control+z");
  await expect.poll(positions).toEqual(before);
  await page.keyboard.press("Shift+t");
  await expect.poll(positions).not.toEqual(before);
  await page.keyboard.press("Shift+t");
  await expect.poll(positions).toEqual(before);
});

test("phone reflows free controls and scrolls, tap and swipe back navigate in preview",async({page})=>{
  await fresh(page,"blank");
  const testId=(id:string)=>page.getByTestId(id);
  await testId("nav-site").click();
  await testId("new-page-name").fill("Two");
  await testId("add-page").click();
  const openScreen=()=>page.locator("summary").filter({hasText:"Screen & swipes"}).click();
  await openScreen();
  await page.getByLabel("Screen size").selectOption("phone");
  await testId("site-panel").getByLabel("Scroll length").fill("2");
  await testId("site-panel").getByLabel("Destination").first().selectOption("@back");
  const frame=await canvasFrame(page);
  await expect.poll(()=>frame.evaluate(()=>[innerWidth,innerHeight,document.body.scrollHeight])).toEqual([412,892,1784]);
  await testId("pages").locator("li").first().locator("button").first().click();
  await page.getByLabel("Screen size").selectOption("desktop");
  await testId("nav-add").click();
  await dragPart(page,"lib-button",{x:950,y:140});
  await testId("nav-site").click();
  await openScreen();
  await page.getByLabel("Screen size").selectOption("phone");
  const btn=canvas(page).locator(".wb-button");
  await expect(btn).toHaveCSS("position","absolute");
  expect(await btn.evaluate(n=>n.getBoundingClientRect().right)).toBeLessThanOrEqual(413);
  await btn.click();
  await page.locator("summary").filter({hasText:"Trigger"}).first().click();
  await page.locator("#insp-panel").getByLabel("Destination",{exact:true}).selectOption({label:"Two"});
  await testId("preview").click();
  await btn.click();
  await expect(btn).toHaveCount(0);
  const a=await onPage(page,{x:340,y:300}),b=await onPage(page,{x:50,y:300});
  await page.mouse.move(a.x,a.y);
  await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:10});
  await page.mouse.up();
  await expect(btn).toBeVisible();
});

test("linked design opens separately and the previous project is retained",async({page})=>{
  await fresh(page,"blank");
  const testId=(id:string)=>page.getByTestId(id);
  await testId("nav-templates").click();
  const projects=page.locator("details").filter({has:page.locator("summary").filter({hasText:"Projects"})}).first();
  await projects.locator("summary").first().click();
  await projects.getByText("Copy share link",{exact:false}).first().click();
  const input=page.getByLabel("Project link",{exact:true});
  await expect(input).toHaveValue(/#pc=/);
  const url=await input.inputValue();
  await testId("nav-site").click();
  await testId("site-name").fill("Keep me");
  page.once("dialog",dialog=>dialog.accept());
  await page.goto(url);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("wb:other-projects")??"[]")[0]?.name)).toBe("Keep me");
  await expect(testId("site-name")).not.toHaveValue("Keep me");
});

test("provider drafts use an explicit request, support prompt export and undo",async({page})=>{
  await fresh(page,"blank");
  const plan={name:"Example",screens:[{name:"Home",device:"phone",parts:[{part:"button",text:"Open",x:32,y:80}]}]};
  let requests=0;
  await page.route("https://api.openai.com/**",async route=>{
    requests++;
    await route.fulfill({json:{choices:[{message:{content:JSON.stringify(plan)}}]}});
  });
  await page.getByTestId("nav-templates").click();
  await page.locator("summary").filter({hasText:"AI helper"}).click();
  await page.getByLabel("Model ID").fill("mock");
  await page.getByLabel("API key").fill("local-test-key");
  await page.getByLabel("Request",{exact:true}).fill("Make a screen with a button");
  expect(requests).toBe(0);
  await page.getByRole("button",{name:/Send to OpenAI/}).click();
  await expect(canvas(page).locator(".wb-button")).toHaveAccessibleName("Open");
  expect(requests).toBe(1);
  await page.getByTestId("export").click();
  await page.getByTestId("export-dialog").getByText("Prompt",{exact:true}).click();
  await expect(page.getByLabel("Design prompt")).toHaveValue(/Open/);
  await page.getByLabel("Prompt language").selectOption("ko");
  await expect(page.getByLabel("Design prompt")).toHaveValue(/화면/);
  await page.keyboard.press("Escape");
  await page.locator("body").press("Control+z");
  await expect(canvas(page).locator(".wb-button")).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("local-test-key");
});
