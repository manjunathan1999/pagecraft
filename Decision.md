# Decisions

A running log of the design decisions and changes made to Pagecraft, and why. Newest work is at the top of each section. Read this before changing drag and drop, free placement or the canvas.

## Reference

- **Model for the editor's feel: [m3e-canvas](https://github.com/lnkiai/m3e-canvas)** ([live](https://lnkiai.github.io/m3e-canvas/)). Its drag lives in `app/Editor.tsx` (`onItemPointerDown`, `onPartPointerDown`, the `isDragging` effect, `DragState`, `CARRY`, `VANISH_MS`). When in doubt about how something should behave, check how m3e-canvas does it and match that.
- The user picked these improvements from the review: **A** (drag-and-drop fixes), **B** (pointer drag with preview), **D** (more Material 3 parts) and **E** (zoom/pan and the page flow). All four are done.

## Drag and drop (current behaviour, matches m3e-canvas)

- **The real component is what moves.** You press the element itself and drag; there is no grip (the six-dot handle was removed at the user's request) and no label pill (`DragGhost.tsx` was deleted).
- **Nothing is left behind.** While dragging, the original gets `data-wb-moving`, which sets `visibility: hidden`. The selection and hover outlines are hidden during a drag too, because a leftover outline looked like a "shadow". Never show a faded copy or outline at the old spot.
- **One copy above everything.** `components/dragLayer.ts` keeps a transparent, full-window iframe (`data-testid="drag-layer"`, `pointer-events: none`, z-index 60). It holds one real copy of what is dragged, styled with the page's own CSS, theme and font links. That lets the copy ride over the panels and not get clipped by the canvas.
  - The iframe's `color-scheme` is copied from the inner document, or Chrome paints it opaque.
  - Copy rules that must beat the page's layered CSS are unlayered. The `fit-content` rule sits in `@layer base`, so a part's own width wins.
- **Spring follow:** the copy uses m3e's `CARRY` spring (stiffness 620, damping 38, mass 0.7). Its scale and fade use stiffness 520, damping 34, mass 0.6.
- **Size of the copy:**
  - An element already on the page is copied from its live `outerHTML`, at its exact measured size (`data-fixed`). It also takes the text styles it inherits from its parent.
  - A new part is shaped as it will land: `fit-content` when placed freely (absolute positioning shrinks to fit), or the container's content width when it goes into the layout. It is reshaped only when the target container or the mode changes.
- **Grab point:**
  - An element keeps the point you pressed.
  - A new part is held at `min(w/2, 90), min(h/2, 40)`, as in m3e.
- **Press selects at once** (on pointerdown, unless Shift, Ctrl or ⌘ is held), as in m3e. This also fixed the bug where clicking the canvas did not select anything.
- **Outcomes when you let go:**
  - Over a valid spot: it lands exactly where the copy showed it. The copy stays up until the page re-renders (`kept`/`stale` refs), so nothing flickers.
  - The dedicated delete zone removes existing elements. Dropping onto the library cancels.
  - Nowhere that takes it, or Esc:
    - An element's copy glides back home (`RETURN_MS` = 220 ms), then the element shows again.
    - A new part shrinks and fades away (`VANISH_MS` = 180 ms).
  - A press that never moves (5 px) stays a click. On touch you hold for 350 ms first, so a swipe still scrolls.
- **Modifiers:**
  - Ctrl/⌘: no snapping.
  - Shift forces flow for single items. Alt-drag duplicates existing elements.
  - Esc: cancel. It works even when focus is inside the canvas frame.
- **Pointer capture for presses inside the frame happens only when the drag begins.** Capturing at the press would aim the click at the capturing element and break selection. Don't move it back.
- `DropHost.clear(landed)` gets whether the drop was taken, so the canvas can choose between landing, going home and vanishing.

## Free placement

- **Default mode is free** (`place: "free" | "flow"` in the store). G or the top-bar button (`place-free`) switches modes.
- **How a placed part is stored:**
  - `position: absolute`.
  - `left` as a % of the container, so it follows the width; `top` in px.
  - `max-width: calc(100% - L%)`, so it doesn't run past the right edge.
- The container gets `position: relative` if it was static (`anchorFor`). It grows its `min-height` after rendering to hold the part.
- **Undo:** a drop and the container's growth are one undo step, sharing the history key `free-<id>-<time>`.
- **Where free placement applies:** inside page, section and container. Sections and list items always go into the layout (`FREE_PARENTS`/`FLOW_ONLY` in `components/freePlace.ts`).
- **Snapping:** to the container's padding edges and middle, and to other children's edges and middles, within 6 px on screen. Guides are drawn (`guide-x`/`guide-y`).
- **Moving placed parts:**
  - Arrow keys nudge a placed part 1 px, or 10 px with Shift. Widgets that use the arrows themselves are skipped (`OWN_ARROWS`).
  - **Put back in the layout** in the Style panel (`unfree`) undoes the placement.
  - Dragging a free element into a layout spot (flow mode or Shift) also un-frees it.

## Canvas

- **The canvas is a same-origin `srcdoc` iframe**, rendered by `lib/render.ts`, so the editor matches the export exactly. Styles that exist only in the editor go in the `EDITOR` block of `lib/css.ts`.
- Elements from the iframe fail `instanceof HTMLElement` checks from the host, so use the `isHtml` helper (it uses the frame's own `HTMLElement`).
- **Resize handles** are sized `max(12, min(24, min(w, h) / 2))`, so small elements keep most of their area for pressing. Resizing snaps to 4 px, and edges snap within 6 px; Alt turns snapping off.
- **Zoom:** 10–200%, with the controls, + / − / 0, or Ctrl/⌘ + wheel at the pointer. **Pan:** Space + drag, or the middle mouse button.
- **Page flow view (F):** page thumbnails with arrows for links between pages.

## Material 3 parts added

- Radio group (drawn as an M3 radio: a 2 px ring with a dot), dropdown, segmented buttons, and linear and circular progress.
- The Expressive loading indicator, date and time fields, and the split button.
- Top app bar, navigation bar (with automatic `aria-current="page"`) and carousel.
- Search in the Add panel, and Layers icons for every part type.

## Testing notes

- **Commands:** `npx tsc --noEmit -p .`, `npx oxlint --deny-warnings`, `npx vitest run` (125 unit tests) and `npx playwright test` (47 e2e tests). All passed at the last change.
- **Chromium path:** Playwright needs `PLAYWRIGHT_BROWSERS_PATH="$env:TEMP\cursor-sandbox-cache\5f3f1b060a3df7f124c06a973d3adbdb\playwright"` in this environment.
- **Simulating drags:** Playwright's `locator.dragTo` doesn't work, because the canvas ignores the pointer while a press is held. Use `dragPart` in `e2e/helpers.ts`, or `page.mouse` steps.
- **Checking the dragged copy:** read it from the drag-layer iframe (`copyBox` in `e2e/canvas.spec.ts`). Poll for it, because it moves on a spring.

## Feedback from the user so far

- They want the canvas to behave like m3e-canvas, faithfully. Approximations ("a preview of it", "a grip to move it") were rejected.
- No extra handles on components. Drag the component itself.
- No shadow, ghost or outline left behind while dragging.
- Clicking anywhere on the canvas must select the element under the pointer.

## Phase 1 · Direct manipulation (supersedes earlier panel deletion and handle sizes)

- Compact resize targets sit outside the element with only 2 px inside. The centre stays draggable at fit zoom.
- Split buttons, app bars, navigation bars and carousels select as units. Double-click to edit a child, Escape to move up.
- Only the explicit red delete target removes an element. The library cancels a drag. Undo restores deletions.

## Phase 2 · Magnetic controls

- Free buttons and chips of the same kind can join a horizontal flex row, including insertion between neighbours. Inner corners come from parent CSS so separating restores the original style.
- Preview the insertion with a spring-like shift and a Connect hint. Grid is 4 px with sibling, margin and equal-gap snapping. Ctrl/⌘ bypasses all magnets.

## Phase 3 · Selection and layout

- Drag a rectangle on the page or main background. Shift-drag a section background for the same gesture. Move unlocked siblings together in Free mode. Alt-drag duplicates canvas items. Shift forces flow for a single item. Library Alt-drop remains compatible.
- Inspector tools include group, ungroup, tidy (16 px row spacing), lock, layer order, size presets and X/Y in parent pixels. Ctrl/⌘ G groups, Shift adds ungroup, brackets change stacking.
- Explicit groups keep their geometry at the edited breakpoint. Magnetic rows remain separable. Lock state and group flags persist in project JSON.
