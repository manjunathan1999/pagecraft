# Dependencies

Every version is pinned exactly in `package.json` and `package-lock.json`, and was confirmed with `npm view` before it was installed. The stack is Next 16 (static export), React 19, TypeScript 7, Tailwind 4, `motion` 13.1.1 and `html-to-image` 1.11.13.

## Installed

### Runtime (`dependencies`)

| Package | Version | Purpose |
| --- | --- | --- |
| next | 16.3.4 | App framework, built as a static export (`output: "export"`) |
| react / react-dom | 19.2.8 | UI |
| zustand | 5.0.15 | Editor store (project, selection, UI state) |
| immer | 11.1.18 | `produce` for immutable edits; each patch is one undo/redo history entry |
| zod | 4.6.5 | Validates project JSON on open, load and autosave restore |
| colord | 2.10.0 | Colour parsing, plus the `a11y` plugin for WCAG contrast (`contrast()`, `isReadable()`) |
| motion | 13.1.1 | UI presence animations for the toast and phone sheet; `MotionConfig reducedMotion="user"` |
| html-to-image | 1.11.13 | PNG snapshot of the canvas (`toPng`) in the Export dialog |
| jszip | 3.10.2 | ZIP export (`site/`, `react/`, `project.json`) |
| @material/material-color-utilities | 0.4.0 | Seed-colour themes (Apache-2.0): `Hct.fromInt`, the `Scheme*` variants with the 2025 spec, and `MaterialDynamicColors` roles for light and dark (`lib/seed.ts`) |

### Development (`devDependencies`)

| Package | Version | Purpose |
| --- | --- | --- |
| typescript | 7.0.2 | `npm run typecheck` (`tsc --noEmit`) |
| tailwindcss / @tailwindcss/postcss | 4.3.3 | Builder UI styling via `@theme` tokens; also used to verify the Tailwind classes that "Copy as Tailwind" emits (`compile().build()` in tests) |
| @types/node, @types/react, @types/react-dom | 26.4.0, 19.2.18, 19.2.5 | Types |
| oxlint | 1.86.0 | Linter; see substitutions |
| vitest | 5.0.0 | Unit tests (`lib/*.test.ts`) |
| jsdom | 30.1.1 | DOM environment for the renderer and runtime tests |
| @testing-library/dom, @testing-library/react | 10.4.2, 16.3.3 | DOM queries in unit tests |
| @playwright/test | 1.63.0 | End-to-end flow, 375/768/1440 parity and keyboard tests |
| axe-core | 4.13.0 | Accessibility engine. `scripts/vendor.mjs` copies its prebuilt `axe.min.js` to `public/vendor/` before `dev` and `build`, so the in-builder "Run axe-core" button can load it into the canvas frame |
| @axe-core/playwright | 4.13.0 | Runs axe in e2e on the builder UI and on every exported template, in light and dark |

## Substitutions and decisions

- **ESLint and typescript-eslint were replaced by oxlint.** `typescript-eslint@8.71.0` declares `typescript: ">=4.8.4 <6.1.0"`, and `eslint-config-next@16.3.4` depends on it, so neither supports TypeScript 7. oxlint runs its typescript, react (including rules-of-hooks), jsx-a11y and import plugins, with the correctness category as errors and suspicious as warnings, all denied by `--deny-warnings` (see `.oxlintrc.json`) with no TypeScript peer. Two rule disables are documented inline: the unsandboxed canvas iframe, and `tabIndex` on scrollable code blocks, which WCAG requires.
- **The `axe.source` string was replaced by the vendored `axe.min.js`.** Next's minifier rewrites the function that `axe.source` serialises, so the string failed in the frame ("t is not defined"). The untouched file from the package is used instead.
- **No editor engine.** GrapesJS, Craft.js and Puck each bring their own document model and renderer. Here the canvas and the export must come from one renderer (`lib/render.ts`) for pixel parity, so the model, canvas and drag-and-drop are built in (`lib/tree.ts`, `components/dnd.ts`).
- **material-color-utilities is inlined in Vitest.** 0.4.0, the latest release, is ESM with some extensionless relative imports (`from './dynamic_color'`). Node's loader rejects those, while the Next bundler and Vite resolve them, so `vitest.config.mts` sets `test.server.deps.inline` for the package. Nothing changes in the app build.
- **Icons use Material Symbols Rounded from Google Fonts.** It is the builder UI's icon font too. An exported page links it only when the page draws an icon, and icons are sized `1em` square with overflow hidden, so layout does not depend on the font having loaded.
- **clsx was removed.** It was installed at scaffold time but never imported, and was uninstalled rather than kept as a dead dependency.

## Package catalog: every category

| Category | Used | Skipped, and why |
| --- | --- | --- |
| Styling | Tailwind CSS 4.3.3, PostCSS via `@tailwindcss/postcss` | Autoprefixer (Tailwind 4 prefixes through Lightning CSS; exported CSS writes the `-webkit-` prefixes that are still needed itself: `background-clip: text`, `text-fill-color` and `backdrop-filter`). Sass (plain CSS with `@layer`, nesting and variables covers it). clsx (removed, unused). tailwind-merge and class-variance-authority (no variant-merging component library). Stylelint (generated CSS is covered by unit tests and real-browser parity tests) |
| Components | none | shadcn/ui, Radix UI, Headless UI, React Aria. The UI uses its own M3 Expressive tokens with native elements (`<dialog>`, `<details>`, `<fieldset>`, `role=tablist/tree`), which axe verifies |
| Icons | Material Symbols Rounded (Google Fonts) | lucide-react, Heroicons, Phosphor, react-icons (Material Symbols is the M3 icon set) |
| Animation | motion 13.1.1 (builder UI) | GSAP, lottie-react, AutoAnimate, react-spring. Site animations (hover, scroll, entrance, loop) are exported as plain CSS keyframes plus an `IntersectionObserver` runtime, so exports need no library |
| Editor engines and drag-drop | none | GrapesJS, Craft.js, Puck (see substitutions). dnd-kit (library drags cross into the canvas iframe, so native HTML5 drag-and-drop plus pointer capture is used). react-grid-layout (not a grid editor). react-resizable-panels (panel widths are fixed: 80 + 300 left rail and panel, 320 inspector) |
| State and history | Zustand 5.0.15, Immer 11.1.18 | Jotai (one store is enough; undo/redo lives in it) |
| Forms and validation | Zod 4.6.5 | React Hook Form (the inspector's inputs write straight to the store; there are no submit-style forms) |
| Color and gradient | colord 2.10.0 | react-colorful and react-best-gradient-color-picker (the native colour input plus the token picker keep colours on tokens; the gradient editor is built in). chroma-js and tinycolor2 (colord covers parsing and contrast) |
| Fonts | Google Fonts (Roboto and Material Symbols for the UI; the site's fonts are chosen per project and linked in the export) | Fontsource (would bundle fonts that the export links anyway) |
| Code and rich text | none | Monaco, CodeMirror, Shiki (a plain `<textarea>` for custom CSS keeps the bundle small and works well on phones). Tiptap, Lexical (text is edited inline on the canvas with `contentEditable`, as plain text) |
| Export | JSZip 3.10.2, html-to-image 1.11.13 | file-saver (a Blob, `URL.createObjectURL` and `<a download>` are enough). Prettier (the renderer emits formatted HTML and CSS directly) |
| Media and charts | none | browser-image-compression (images are URLs, not uploads). Recharts (no charts) |
| Quality | Vitest, Testing Library, Playwright, axe-core, @axe-core/playwright, oxlint | Storybook (components are covered by e2e and axe). ESLint (see substitutions). Prettier (the renderer's output is already formatted, and oxlint covers the source) |

## Services

None. There is no hosted or paid service, no API key and no telemetry. Projects are stored in the browser's `localStorage` (`wb:project`, `wb:ui`). The only network requests are the Google Fonts stylesheets and the `vendor/axe.min.js` file served with the app.
