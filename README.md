# Pagecraft

Pagecraft is a visual website builder in the Material 3 Expressive design language. It is a single responsive web app: on phones it switches to a bottom navigation bar and sheet at `(max-width: 840px), (pointer: coarse) and (max-width: 1024px)`. There are no native apps.

You build pages on a canvas. The canvas is an iframe rendered by the same code that writes the export, so what you see is what you ship. Exports are plain HTML and CSS, React components, or a ZIP.

## Run

Requires Node `^22.12 || ^24 || >=26`.

```bash
npm install
npm run dev          # http://localhost:3000
```

Build and serve the static site:

```bash
npm run build        # writes out/
npm start            # serves out/ at http://localhost:4173
```

To deploy under a sub-path (for example a GitHub Pages project site), set `NEXT_PUBLIC_BASE_PATH=/<repo>` before `npm run build`.

## Check

```bash
npm run typecheck    # tsc --noEmit (TypeScript 7)
npm run lint         # oxlint --deny-warnings
npm test             # Vitest unit tests
npm run test:e2e     # Playwright: flow, parity at 375/768/1440, keyboard, axe
npm run check        # all of the above, then build
```

The first `npm run test:e2e` needs a browser: `npx playwright install chromium`. The e2e config always builds and starts its own server on port 4173, so stop anything else on that port first.

## Use

- **Add**: drag a block (navbar, hero, features, pricing, testimonials, gallery, form, footer), component (card, buttons, modal, tabs, accordion), Material part or basic element onto the canvas, or tap it to insert after the selection. The search box at the top of **Add** filters the parts.
- **Free placement** (on by default; the move-arrows button in the top bar or G turns it off): a part lands exactly where you let go, like in a design tool.
  - It is placed with `position: absolute` inside the section or container under the pointer. `left` is a percentage of that container's width, so it follows the page's width. `top` is in px, and the container grows (`min-height`) to keep the part inside.
  - The placement applies from the breakpoint you are editing up. Placed at Desktop, a part sits in the normal layout on Tablet and Mobile, which keeps small screens readable.
  - While dragging, the part snaps to the container's edges and middle and to the other parts' edges and middles, with guide lines. Hold Ctrl/⌘ for no snapping, or Shift to drop a single component into the layout. Alt-drag duplicates existing components.
  - Move any element by pressing it and dragging (it keeps the point you held), or move a placed part with the arrow keys (Shift for 10 px). **Put back in the layout** in Style undoes the placement.
  - Whole sections and list items always go into the layout.
- **Drag and drop** works like [m3e-canvas](https://github.com/lnkiai/m3e-canvas): pressing an element selects it, and dragging lifts it out of the page. The real component, not a placeholder, follows the pointer on a light spring, above the canvas and every panel. Nothing is left behind where it was. A library part is the real part from the moment it leaves its tile. On the canvas, a line marks the spot when a part goes into the layout. Near the top or bottom edge of the canvas the page scrolls. Only the explicit Drop to delete zone deletes an element. Undo restores it. Letting go anywhere else that takes nothing, or pressing Esc, sends it gliding back to its place; a new part shrinks away. On touch, press and hold a tile for a moment to pick it up, so a swipe still scrolls the panel. After a drop, the element briefly flashes where it landed.
- **Zoom and pan**: the zoom controls at the bottom right, + / − / 0 (fit the width), or Ctrl/⌘ + wheel to zoom at the pointer (10–200%). Hold Space and drag, or drag with the middle mouse button, to pan.
- **Page flow** (F, or the tree button in the top bar): every page as a live thumbnail, with an arrow for each link from one page to another, labelled with the parts that link. Click a page to open it.
- **Material parts**:
  - assist and filter chips, toggle buttons, a switch, a checkbox, radio buttons (a `fieldset` with a legend), a dropdown (a native `select`), segmented buttons, a slider, date and time fields, lists and list items, a search bar, FABs (small, medium, large, extended, optionally pinned), a split button, a snackbar, a badge, and standalone icons;
  - progress: a linear bar (`<progress>`), a circular indicator and the M3 Expressive loading indicator (a shape that morphs), each determinate or indeterminate. Their motion stops under `prefers-reduced-motion`;
  - app blocks: a top app bar, a navigation bar (the current page's destination gets `aria-current="page"` automatically) and a scroll-snap carousel, which is a keyboard-focusable named region;
  - options for radios, dropdowns and segmented buttons are edited one per line in Content, along with which one starts selected;
  - icons are Material Symbols names such as `star`, `favorite` or `search`;
  - list items only go inside lists, and a list item dropped anywhere else arrives inside a new list.
- **Toggle buttons**: turn on "Toggle button" (or "Filter chip") in Content. You can set its starting state, a different label or icon for when it is on, and a style for when it is on (background, text and border colour). When only the style changes, the button announces its state with `aria-pressed`. When the label changes, the label is the state.
- **Links between pages**: buttons, links, chips, list items, FABs and search bars have a "Link to" select listing the project's pages. The export writes `<slug>.html`, and in Preview the link switches the canvas to that page. A link to a deleted page shows up in **Access**.
- **Select**: click on the canvas. Shift or Ctrl + click adds to the selection. Double-click edits text in place.
- **Move and resize**: drag the element itself, or use the handles (4 px snap). While resizing, an edge snaps within 6 px to the parent's content edge, other elements' edges and sibling sizes. A guide line and the W × H size show while you drag, and holding Alt turns snapping off. Reorder and nest in **Layers** by dragging, or with Alt + ↑ / ↓.
- **Breakpoints**: Mobile 375, Tablet 768, Desktop 1280, or type any width from 320 to 2560. Styles are mobile-first: an edit applies from the current breakpoint up, and the inspector shows inherited values.
- **Inspector**:
  - Style: layout (flex, grid, container queries), spacing, size (`clamp()`, `aspect-ratio`), typography, background, border, shadow, and per-breakpoint visibility.
  - Effects: gradients, shadow, glass, neumorphism, filters, blend, mask, clip-path, transform, transition and scroll-snap.
  - Motion: hover, entrance, scroll and loop animations.
  - CSS: custom CSS for the element.
- **Gradients**: linear, radial, conic, all three repeating kinds, and mesh (layered radials). Each can apply to the background, the text (`background-clip: text`) or the border, and can be animated. Stops are multi-stop with opacity, with angle and position controls and presets, and you can copy the result as CSS or as Tailwind.
- **Custom CSS** (per element and global in **Site**): plain declarations apply to the element, and `&` stands for the element's selector inside rules. `@media`, `@container`, `@supports`, `:has()` and `prefers-color-scheme` all work. Everything lands in `@layer user`, the last in `@layer reset, tokens, base, components, user`, so it wins over the generated styles without `!important`.
- **Tokens**: colours (light and dark), fonts, type scale, spacing, radius and shadows, emitted as CSS variables. The canvas can preview light, dark or "as exported" (follows the OS).
- **Theme from a seed colour** (in Tokens): pick one colour, a style (tonal spot, vibrant, expressive, fidelity, content, neutral or monochrome) and a contrast level. Apply generates every Material 3 colour role for both light and dark with Google's `material-color-utilities` (2025 spec). Your own custom colour tokens are kept, and Undo restores the previous scheme.
- **Access**: live checks for WCAG AA contrast in both themes, alt text, heading order, names, labels, placeholder links, removed focus outlines and modal triggers, plus a one-click axe-core run inside the canvas.
- **Keyboard**: Ctrl+Z / Ctrl+Shift+Z undo and redo, Ctrl+D duplicate, Ctrl+C / Ctrl+V copy and paste, Ctrl+G group, Delete, Esc (select the parent, or cancel a drag), P (preview), F (page flow), + / − / 0 (zoom), and 1 / 2 / 3 for the breakpoints. The full list is under **Site**.

## Save and load

- **Autosave**: the project is saved to this browser's `localStorage` (`wb:project`) 400 ms after each change and on page hide. Reloading restores it.
- **Save** downloads `<name>.json`. **Open** loads a JSON file; it is validated with Zod, and opening it can be undone.
- **Templates** (Landing, Portfolio, Product with two pages, App kit with every Material part on two linked pages, and Blank) replace the current project. This can be undone too.
- Projects saved before a colour role existed get that role's default when they are opened.

## Export

Open **Export** in the top bar.

| Option | What you get |
| --- | --- |
| ZIP | `site/<page>.html` + `site/<page>.css` for each page and a shared `site/script.js`; `react/<Name>Page.jsx` + CSS + `runtime.js`; and `project.json` to reopen in the builder |
| Single HTML | One standalone `.html` for the current page, with CSS and the runtime inlined. Open it straight from disk |
| PNG | A snapshot of the canvas at the current width |
| Code | View or copy the HTML, CSS or React for the current page |

The exported pages need no build step and no framework. `script.js` is a small runtime for tabs (arrow keys), accordions, `<dialog>` modals, toggle buttons, segmented buttons, snackbars, slider value read-outs, and the scroll and entrance animations. Search bars without a results page stay on the page. The runtime respects `prefers-reduced-motion`. The React files import their CSS and call `initSite()` in an effect; see `react/README.md` in the ZIP.

**Parity** is by construction: `lib/render.ts` produces both the canvas document and the exports. `e2e/parity.spec.ts` checks it in a real browser. For each template at 375, 768 and 1440 px it compares every element's box (within 0.5 px) and its computed styles between the canvas and the exported file, and it runs the same comparison under the dark scheme.

## Notes and caveats

- Empty containers get a `min-height` in the editor only (`[data-wb-empty]`), so you can drop into them. The export does not have it.
- In the React export, text that starts or ends with a space (or contains `{ } < > &`) is written as a JSX string expression such as `{" and "}`. Otherwise JSX would trim the space that the HTML export keeps.
- Gradient borders paint the element's fill from `--wb-fill`, which defaults to the surface token. Set it when the element sits on a different background.
- "Copy as Tailwind" emits arbitrary-value classes that reference the design tokens as CSS variables, so the target project needs the token variables, for example from this export's CSS.
- Pages that use icons link the Material Symbols Rounded font from Google Fonts. Icons are laid out as 1em squares, so the layout is the same before the font arrives.
- A pinned FAB is fixed to the viewport. On the canvas that means the bottom of the canvas frame.
- In the React export, links between pages point at `<slug>.html`, as in the HTML export. Map them to your router's paths if you use one.
- The canvas iframe is not sandboxed: the builder needs same-origin script access to it for selection, inline editing and drag-and-drop. It only ever renders your own project.
## Layout

```
app/            Next app (layout, page, globals.css with the M3 UI tokens)
components/     Builder UI: Builder, TopBar, Canvas, ExportDialog, GradientEditor, ui
  inspector/    Style, Effects, Motion, CSS and Content panels
  panels/       Library, Layers, Tokens, Templates, A11y, Site
lib/            Model and engine: types, schema, tree, store, tokens, seed, css, gradient,
                effects, render, runtime, exporter, a11y, library, templates
e2e/            Playwright specs
scripts/        serve.mjs (static server), vendor.mjs (copies axe.min.js)
```
