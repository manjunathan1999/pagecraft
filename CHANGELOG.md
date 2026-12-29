# Changelog

## Unreleased

### Fixed

- Letting go of a drag outside the canvas used to move the element to the end of the page. It now cancels.
- Unselected radio buttons could be nearly invisible on a scaled canvas. They are now drawn as M3 radios (a 2 px ring with a dot).
- The selection label of a small element near the top of the page sat under its resize handles. It now sits below the element.
- Clicking an element on the canvas did not select it. A press now selects it straight away.

### Changed

- **Drag and drop** works like m3e-canvas and uses pointer events instead of the browser's HTML drag.
  - Press an element and drag: it lifts out of the page, and its real copy follows the pointer on a spring, above every panel. There is no grip, no label pill, and no faded copy or outline left behind.
  - A library part is the real part from the moment it leaves its tile.
  - Drop on the dedicated delete zone to remove an element. A cancelled element glides back, and a cancelled new part shrinks away.
  - A line marks the spot for drops into the layout, and the element flashes where it lands. Esc cancels, even while focus is in the canvas. The canvas scrolls near its edges, and on touch a press and hold picks a tile up. A press that never moves is still a tap that inserts.

### Added

- **Free placement**: parts land where they are let go (`position: absolute`, `left` in % of the container, `top` in px), with snapping and guides. The container grows to hold them. Ctrl/⌘ turns snapping off, Shift slots into the layout, and G or the top-bar button turns free placement off. Dragging and the arrow keys move placed parts, and **Put back in the layout** returns them to the layout.
- **Zoom** (10–200%): controls on the canvas, + / − / 0, and Ctrl/⌘ + wheel at the pointer. **Pan** with Space + drag or the middle mouse button.
- **Page flow** view (F): page thumbnails with arrows for the links between pages, labelled with the linking parts.
- **More Material 3 parts**: radio group, dropdown, segmented buttons, linear and circular progress, the Expressive loading indicator, date and time fields, split button, top app bar, navigation bar (with automatic `aria-current="page"`) and carousel (a focusable named region). The App kit template shows them all.
- **Add** panel search, and Layers icons for every part type.
- **Tests**: 16 unit tests, and 4 Playwright tests for cancelling a drag, the drag preview, zoom and the page flow.

- **Material 3 parts**:
  - assist and filter chips, a switch (`role="switch"`), a checkbox, a slider with a live value, lists and list items, a search bar (`role="search"`), FABs (small, medium, large, extended, pinned), a snackbar in a live region, a badge with screen-reader text, and icons (Material Symbols Rounded);
  - buttons can carry an icon too;
  - lists only accept list items, and a list item dropped elsewhere is wrapped in a new list.
- **Toggle buttons and filter chips**: a starting state, a label and icon for "on", and a style for "on" (emitted as `[data-wb-on]` rules). `aria-pressed` is used unless the label itself changes.
- **Links between pages**: a "Link to" page picker. It exports as `<slug>.html`, switches pages in Preview, and **Access** flags links to deleted pages.
- **Seed-colour themes**: generate every M3 colour role, light and dark, from one colour, with seven styles and three contrast levels (`@material/material-color-utilities` 0.4.0). Custom tokens are kept, and the change can be undone.
- **Alignment guides**: resizing snaps to parent content edges, other elements' edges and sibling sizes. It shows a guide line and the W × H size, and Alt turns snapping off.
- **New colour roles**: `secondary`, `tertiary`, `on-*`, `error-container`, `inverse-*` and `surface-container-highest`, with M3 baseline values. Older projects gain them when opened.
- **App kit template**: every new part on two linked pages. It is included in the parity and axe runs.
- **Tests**: 27 unit tests and 6 Playwright tests for the new parts, toggles, snackbar, page links, seed themes and guides.

## 0.1.0 (2026-09-29)

First release of Pagecraft, a responsive visual website builder in the Material 3 Expressive design language.

### Added

- **Canvas**:
  - an iframe rendered by the export renderer;
  - selection overlay with hover, multi-select (Shift / Ctrl), and 44 px resize handles with 4 px snap;
  - grip to move; drag-and-drop from the library; inline text editing;
  - undo and redo (100 steps; rapid edits are merged).
- **Layers**: a tree with keyboard navigation, drag to reorder and nest, and visibility toggles.
- **Library**: navbar, hero, features, pricing, testimonials, gallery, contact form, footer, card, buttons, modal (`<dialog>`), tabs, accordion (`<details>`), plus basic elements.
- **Inspector**:
  - layout (flex, grid, container queries), spacing, size (`clamp()`, `aspect-ratio`), typography, background, border, shadow, visibility per breakpoint;
  - effects: glass, neumorphism, filters, blend, mask, clip-path, transform, transition, scroll-snap;
  - motion: hover, entrance, scroll, loop;
  - custom CSS and content.
- **Breakpoints**: 375 / 768 / 1280 plus a custom width from 320 to 2560, with mobile-first cascading styles.
- **Design tokens**: colours (light and dark), fonts, type scale, spacing, radius and shadows, emitted as CSS variables, with a canvas theme preview.
- **Gradient editor**:
  - linear, radial, conic, the repeating kinds, and mesh;
  - text, border and animated uses;
  - multi-stop with opacity, presets, and copy as CSS or Tailwind.
- **CSS**: per-element and global custom CSS in `@layer user`, where `&` is the element, and keyframes editing.
- **Templates**: Landing, Portfolio, Product (two pages), Blank. Also multiple pages, JSON save and open (validated with Zod), autosave to `localStorage`, and a live preview in place or in a new tab.
- **Export**: a ZIP (`site/` HTML + CSS + `script.js`, `react/` components, `project.json`), a single standalone HTML file, a PNG snapshot, and a code view with copy.
- **Accessibility**:
  - live checks for WCAG AA contrast in both themes, alt text, heading order, names, labels, focus outlines, placeholder links and modal triggers;
  - an in-builder axe-core run.
- **Phone layout** below 840 px: bottom navigation and a sheet.
- **Tests**:
  - 78 Vitest unit tests;
  - Playwright tests for the full flow, keyboard, drag and preview;
  - canvas-to-export parity at 375, 768 and 1440 in light and dark;
  - axe on the builder UI, the export dialog and every exported template in both schemes.

### Fixed during development

- Custom CSS that mixes plain declarations with `&` rules is now scoped correctly.
- Duplicating a selection no longer fails on immer drafts (`structuredClone` is replaced with a JSON deep copy).
- The in-builder axe run loads the vendored `axe.min.js`. The bundled `axe.source` string broke under minification.
- Scrollable code blocks can be reached by keyboard.
- In Layers, arrow keys move focus immediately, so Enter right after an arrow selects the row you moved to.
- The phone sheet only becomes scrollable once it has finished opening.
- Contact-form buttons are `type="submit"`, and forms keep native validation.

### Changed

- Playwright always builds and starts a fresh server, so tests never run against a stale build.
- `clsx` was removed (unused).
