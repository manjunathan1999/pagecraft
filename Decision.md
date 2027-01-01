# Decisions

A running log of the design decisions and changes made to Pagecraft, and why. Newest work is at the top of each section. Read this before changing drag and drop, free placement or the canvas.

## Correction · Keep PageCraft as the only editor

- The user wants M3E interaction behaviour inside the existing PageCraft website builder. Use the sibling clone as a reference only. Preserve the PageCraft interface, document model, project storage and native exports.
- Reversed the accidental replacement of the home route. The original Builder opens at `/`. Removed the copied app, duplicate routes, transfer screen, image conversion, imported assets, MCP build and extra test configuration. Restored the original dependency versions and lockfile. No browser storage was cleared or migrated.
- Retained PageCraft’s own direct dragging, selection, magnetic controls, settling animation, multi-selection, undo and export. The source of these interactions is `components/Canvas.tsx` and its local helpers. Keep added functionality in the native editor.
- Added a regression test for dropping and joining controls in PageCraft, reloading at the same home URL, selecting in the inspector, separating the controls and keeping export available.

- After rollback, 59 browser tests and 125 unit tests passed, including the new home-route test. TypeScript, lint and the production build passed. Verified the PageCraft toolbar, canvas selection and export control on localhost:3000.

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

- Text and icon buttons can share a horizontal flex row. Chips join other chips, including insertion between neighbours. Inner corners come from parent CSS so separating restores the original style.
- Preview the insertion with a spring-like shift and a Connect hint. Grid is 4 px with sibling, margin and equal-gap snapping. Ctrl/⌘ bypasses all magnets.

## Phase 3 · Selection and layout

- Drag a rectangle on the page or main background. Shift-drag a section background for the same gesture. Move unlocked siblings together in Free mode. Alt-drag duplicates canvas items. Shift forces flow for a single item. Library Alt-drop remains compatible.
- Inspector tools include group, ungroup, tidy (16 px row spacing), lock, layer order, size presets and X/Y in parent pixels. Ctrl/⌘ G groups, Shift adds ungroup, brackets change stacking.
- Explicit groups keep their geometry at the edited breakpoint. Magnetic rows remain separable. Lock state and group flags persist in project JSON.

## Browser checks and follow-up fixes

- Inspector measurements run after the iframe renders a dropped node. Observe its offset parent so X/Y stay available and X tracks the parent width.
- Capture a locked press on the hit element. Releasing over Main previously selected the parent and the next lock click applied to Main.
- The canvas tests cover dragging at 47% zoom, split control selection, magnetic join and separation, marquee movement, grouping, tidy, numeric X, height presets, locking, Alt duplication and stacking. A grid drop must align to 4 px and stay within half a grid step of the requested location.
- Brave (Chromium) ran through Playwright using PLAYWRIGHT_EXECUTABLE_PATH. Without this override Playwright uses its usual browser.
- Final verification passed all 51 browser tests and 125 unit tests. TypeScript and lint passed. Firefox and Safari were not tested.

## M3E comparison · 1. Reorder and separation

- Measure peers before pickup and calculate slots without the moving item. Crossing another control changes the order. Clamp the row to the parent at the edges.
- On leading detach keep the next control anchored. On interior detach close the gap. Preserve the source row on cancel. The delete target uses the same departure geometry.
- Verified in Brave on the live reference and PageCraft. Dragged the first of three controls to the end, verified B-C-A by ID locally, then detached the new first control. The next control stayed within one screen pixel in both editors.

## M3E comparison · 2. Live feedback

- Animate both edges of a connection, including existing neighbours. Use measured radii for pills, spring-like translation for displaced peers, and a reverse transition on departure. Respect reduced motion for these effects.
- Checked both editors with the pointer held down. Both facing edges narrowed before release and the remaining button rounded before detach. PageCraft retained the original corner style on release. The timing is an approximation, not frame-identical.

## M3E comparison · 3. Connection rules, spacing and snapping

- Matched the connection families in the reference tokens. The library now exposes Icon Button as a button with an icon and accessible label. Text and icon buttons share a row, chips connect with chips, and list items stack vertically in a semantic list.
- Use 3 px spacing, 8 px inner corners for buttons/lists and 4 px for chips. A connecting button or chip adopts the target height. List rows share their list width. Ctrl/⌘ bypasses connections.
- Match the reference magnet in canvas coordinates. A 44 × 24 px elliptical threshold and exponent 2.2 give progressively stronger attraction. Use the 700/42/0.55 gap spring with a CSS fallback. Equal spacing now recognises shared centres and trailing edges and outranks unrelated alignment lines.
- Compared text + icon joining in both editors in Brave. Also verified list stacking and separation locally, including the original position of the second row. These comparisons cover the stated gestures, not every theme, browser or input device.
- Final build passed 56/56 Playwright tests in Brave and 125/125 unit tests. TypeScript and lint passed. Rechecked live join and separation against M3E with the new spring and progressive attraction. Both facing corners matched one another during hover and the neighbour remained within one screen pixel on release.

## Recorded drag comparison · supersedes the earlier crossing rule

- Recorded the live M3E editor and the production build of PageCraft in isolated Brave profiles at 1500 × 940 and displayed 100% zoom. Captured compositor frames, pointer events and animation-frame geometry. Replayed palette pickup, free move, return, placement, magnetic join, detach, reconnect and reorder with the default button.
- Palette pickup now starts on mouse or pen press. A stationary click still adds once. Touch keeps its hold threshold. The new library button uses the 128 × 56 medium size and a 24 px add icon. Existing page buttons keep their authored styles. Editor press no longer scales the element before measuring its grab point.
- Use the analytic carry spring, sample the pointer one 60 Hz interval behind, apply 7 px alignment tolerance before grid rounding, and apply the 4 px grid on release. Remove routine distance and Connect badges over the moving control. The free control selection follows its corner shape, with four edge handles. Connected children have an outline without individual resize handles.
- Capture the last visible pose before committing a join. The new nodes settle in place over 340 ms with synchronised corners. History commits immediately, interrupting the animation is safe, and reduced motion skips settling. The first implementation snapped to the final pose in a single frame.
- The recording showed that crossing a neighbour’s centre could fling the carried button a full width ahead. Use the actual insertion slot beyond that neighbour for reorder. This replaces the earlier centre-crossing shortcut. Escape still cancels in PageCraft. The live reference kept moving during an exploratory Escape press.
- The final comparison contains 672 paired frames from 1,043 M3E and 650 PageCraft compositor captures. Align by press, first and last pointer movement, release and the following 530 ms. The clips use slow motion with matching gesture phases. The third gesture is a normal return drag. Raw capture timing varies with browser load.
- In these runs the first visible palette copy appeared after 154 ms before and 15 ms after the change. Both joins ended with 8 px facing corners and 3 px logical spacing. Final centre positions differed by up to 2.66 screen pixels on either axis. M3E rendered a nominal 128 px button at 128.58 px. PageCraft rendered it at 128 px. Do not hardcode offsets for this viewport. The comparison covers these desktop button gestures, not universal pixel parity.
- Verified 58/58 Playwright tests, 125/125 unit tests, production build, type checking and lint. Added checks for immediate pickup, press geometry, two-sided settling, no duplicate, undo and end-slot reorder. Grid tests include the exact half-step case on both axes.

## Native PageCraft work after the M3E comparison

The reference is C:\Projects\m3e-canvas and its README section “Everything it can do”. The app still starts in PageCraft’s Builder. No second editor, replacement route or M3E project files. Existing web templates, responsive breakpoints, layer tree, HTML/CSS/React outputs and the wb:project autosave remain in use. New settings are optional in the version 1 schema.

### Interaction decisions

- In Brave, dragging two palette buttons into a row gave the same 131px logical step in PageCraft and the published M3E editor. This means 128px controls with a 3px gap. Screen pixels differ with zoom. Also checked the local reference sequenceOf and joinRun logic.
- PageCraft previously skipped magnetic hit testing for multi-drag. Compatible selections now insert together in spatial order. Moving connected children uses the outer coordinate space. Source elements stay hidden while moving. Select by clicking the component, use Layers for individual children, Ctrl to bypass snapping, Shift for flow and Alt to duplicate. Keep PageCraft’s independent responsive sizing.
- Shift+T or Site → Tidy free layers arranges unlocked free elements, pins bars and FABs and combines nearby compatible controls. Repeat immediately to undo. The original selection tidy stays independent. Avoid reordering website flow content.
- The browser check moved two selected buttons into a third at offsets 0, 131 and 262. Undo and two successive tidy commands restored the original coordinates.

### README checklist

| Area | PageCraft implementation and scope |
| --- | --- |
| Parts | Existing buttons, inputs, menus, media, card, tabs, dialog, loading morph and progress controls. Added a rail, floating toolbar, FAB menu, sheet, box, camera/map placeholders and linear wavy progress. Reuse native compositions and the inspector. FAB menu uses disclosure behaviour, sheet uses a dialog. |
| Magnetism | Buttons, icon buttons, chips and vertical list rows, preview, separation and multi-item insertion. Magnetic controls remain ordinary PageCraft layers. |
| Screens | Site → Screen & swipes adds 412×892 and 1280×800 per-page presets, basic free-position reflow and preview bar/rail switching. Keep existing overrides. Named widths are grouped in briefs. Arbitrary web layouts can still need manual responsive adjustment. |
| Scroll | 1–3× length and bottom grip for device presets. The canvas iframe scrolls, bars pin during preview. |
| Navigation | Inspector → Style → Trigger for tap, transition, back and notes. Site configures swipes and descriptions. Preview maintains its own history. Swipe and animation playback are editor preview behaviours. Static exports keep ordinary links. |
| Layers | Existing ordering, locks, groups and clipboard retained. Free multi-select and native undo are reused. |
| Theme | Seed presets, custom seed, light/dark, three contrast levels, existing font options, global token corners, motion curves and optional system accent in preview with fallback. Browser support for AccentColor varies. |
| Prompt | Export → Prompt supports single/all pages, Web or Android, English, Japanese, Chinese and Korean labels, editable text, layout hints and notes. User text is preserved. Active screen uses measured bounds, inactive screens use saved styles where available. PNG already exists. |
| Tidy | Page-wide action and reversible selection layout as described above. |
| AI | Templates → AI helper sends requests directly to the chosen provider only after pressing Send. User supplies a model ID and key. The key stays in component memory. Parse design responses as restricted part plans. Apply designs and notes through undo history. No real provider credentials used for tests. |
| Sharing | Compressed URL fragment with a decompression limit. Confirm a trusted external link before opening it as a separate project. The link contains design data. For another machine use a reachable deployment, not localhost. |
| Projects | Templates → Projects manages the current autosaved project and an archive of other projects. Rename, open, duplicate, delete, import/export JSON and export all. Backup import preserves the active project. Browser storage quota still applies. |
| MCP | npm run --silent mcp starts PageCraft’s local stdio server. public/agent.md documents design and prompt tools, PAGECRAFT_URL and JSON fallback. Tested a round trip from a plan to a link and back to a prompt. This is a PageCraft format and local command. |
| Other | Existing guides, 4px grid, history, shortcuts, keyboard library and autosave. Added favorites, manifest and app icons. No offline service worker or install guarantee. |
| Mobile | Retain PageCraft’s compact bottom sheets. Buttons-only is a library filter. Existing mobile projects remain editable instead of forcing a single-screen restriction. |

The comparison covers tested workflows. It does not establish identical animation timing, every platform, or full M3E feature parity.

### Final verification for this change

- The carried batch now compacts at a valid insertion slot while the pointer is still down. Clearing the slot restores the original relative positions. On release the individual poses feed the existing spring animation. The new test measures the 131px step before and after release.
- Removed accidental repeated project controls from template cards. Validated shared design isolation, phone reflow, two-screen scroll height, tap navigation, reverse swipe, prompt editing and mock provider draft undo. The mock test checks the accessible button label because its icon glyph is separate from the label.
- Production build, lint, TypeScript and git diff whitespace checks passed. All 63 Playwright tests passed in Chromium using Brave. All 129 Vitest tests passed. Live provider access, physical phones and installation were not tested.

## README and visual walkthrough

- Reworked the English README around PageCraft’s existing editing and export workflow. Used the local M3E README as a structural reference. The banner uses PageCraft’s own icon and an original vector illustration.
- Captured the landing editor, mobile breakpoint and linked App kit flow from the local production build in an isolated Brave session. Recorded a real card drag and seed-colour change with a visible pointer overlay. The 7.6-second GIF and screenshots live in docs/readme.
- Kept setup, shortcuts, export caveats, safe sharing, accessibility checks and local MCP instructions. The quick start points to localhost because a public PageCraft deployment was not verified.
- Checked the rendered heading IDs, local links, SVG, expandable sections and GIF metadata. No application code or dependencies changed for this documentation update.

## Roadmap maintenance

The README roadmap tracks proposed updates individually. When implementing an item, verify its user-facing behaviour, move the line to “Already available” with a green ✅ and record the check here in the same change. Leave partial or unverified work unchecked. This is a manual documentation step. The roadmap sets no release dates.

## PageCraft favicon

Reused the purple PageCraft mark for a scalable SVG favicon and an ICO fallback with 16, 32 and 48 px sizes. The Apple touch icon uses the existing 192 px PNG. All icon paths use the deployment base path. The production build passed and Brave decoded all three linked icons. A physical home-screen install was not tested.
## Recent PageCraft decisions and MCP report

### Project direction

PageCraft remains a website builder: its editable projects can be used to build and export websites, not just generate prompts. Functionality was compared with a separate canvas, but PageCraft keeps its own appearance and website-building purpose. The final MCP setup was implemented independently; copied setup material was removed from the project.

### Canvas and drag decisions

In `components/pointerDrag.ts`, pointer moves mark the drag as dirty and hover/preview work is coalesced into the existing animation-frame loop. Edge scrolling continues to update, and pointer-up flushes the latest coordinates before the drop. This bounded change aims to reduce redundant work without changing the website model.

TypeScript, lint and 120 Vitest tests passed after the change. A selected Playwright canvas suite passed three tests. Manual checks in Brave covered adding and moving a card on desktop and adding one at a 375px preview; test edits were undone. These are limited checks: intermittent drag lag was not conclusively reproduced or resolved, and further investigation remains open.

### Branch and Pages decisions

The MCP and drag changes were committed as `3801fd7` on `pagecraft/mcp-drag-improvements`, pushed, and merged into `main` via PR #1. The feature branch was not deleted. The user chose to deploy from `main` only, rather than add the feature branch to the `github-pages` environment rule or rerun the previously cancelled run.

The user made the repository public and selected GitHub Actions as the Pages source. A new feature-branch build succeeded but its deployment was rejected by the environment's branch rule. The merge triggered a fresh main-branch Pages run; build and deployment succeeded. The site at https://manjunathan1999.github.io/pagecraft/ loaded the builder and a heading opened in the inspector. This was a smoke test, not full validation. The repository About section links to the Pages site.

The build's `npm ci` reported nine dependency vulnerabilities (three moderate, four high and two critical). Their details were not reviewed, and the count alone does not establish exploitability in the static site.

### MCP architecture and decisions

PageCraft's MCP server is a local stdio process in `scripts/mcp.ts`, not a service hosted by GitHub Pages. It reads newline-delimited JSON-RPC requests from standard input and writes responses to standard output. It handles `initialize`, `ping`, `tools/list` and `tools/call`; invalid requests, unknown methods and tool failures return errors rather than silently creating a fallback project.

`scripts/mcp-launch.cjs` resolves the repository from its own location, invokes the locally installed TypeScript compiler with `scripts/tsconfig.mcp.json`, and loads the compiled server. Compilation errors go to standard error so standard output remains available for the protocol. `npm run --silent mcp` uses this launcher. An MCP client can instead run Node with the absolute path to the launcher, even when its working directory is elsewhere. The checkout and its installed dependencies must remain available.

This is a local checkout-based setup. No published PageCraft MCP package or automatic client registration was added, and no real MCP client integration was verified. Configure a client's server entry with `node` as the command and the absolute path to `scripts/mcp-launch.cjs` as its argument. The generated link uses `PAGECRAFT_URL` when set, otherwise `http://localhost:3000`; set it to the editor URL that should open the shared design. Static Pages does not run the stdio server.

### MCP tools and data flow

`get_guide` returns the design format, allowed part keys and placement guidance. `design` accepts a structured plan and returns an editable PageCraft share link. Its advertised schema describes nested screens and parts, rather than leaving their contents as unspecified objects. The plan requires a project name and 1–32 screens; each screen has a name, phone or desktop device and up to 150 parts. Parts identify a library key and coordinates, with optional text, width, note, destination and transition.

`lib/design.ts` validates the plan, creates pages and library nodes, applies positions and properties, and resolves destinations by screen name. The guide describes phone and desktop coordinate spaces. The resulting project is encoded into a share link; a client still needs an editor at the link's base URL to open it.

`read_design` accepts a PageCraft link or project JSON and returns project JSON. `prompt` reads the same input and produces the design brief. `export_website` reads it and returns path/content pairs for HTML/CSS or React output. These tools use PageCraft's own project parsing and export functions; they do not deploy the returned files.

`save_design_file` accepts either a plan or a link/project JSON and an explicit `.json` destination. It validates the input and creates a new file without overwriting an existing one. `read_design_file` accepts a `.json` path, reads it and validates the project. File operations are local to the machine running the MCP server. Invalid paths, plans, projects or formats are reported as errors.

### MCP verification and limits

The MCP tests covered initialization, nested schema, guide, design, JSON/link reading, HTML and React export, invalid input, file save/read and existing-file rejection. The launcher was also tested from a different working directory. The updated MCP test file passed three tests; typecheck and lint passed. Manual stdio smoke checks covered initialization, tool listing and a design-to-link-to-HTML export flow.

These checks establish the tested local flows only. They do not establish compatibility with every MCP client, a published package, hosted MCP access, or a full end-to-end user workflow. Client registration and a real-client integration test remain to be done if needed.
