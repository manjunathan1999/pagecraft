<h1 align="center">
  <img src="docs/readme/banner.svg" width="100%" alt="PageCraft — Material 3 Expressive website builder">
</h1>

<p align="center">
  <strong>Design a responsive website, try the interactions, then take the code with you.</strong><br>
  Build in your browser with Material 3 components. Export HTML, CSS, React or an editable project.
</p>

<p align="center">
  <a href="https://manjunathan1999.github.io/pagecraft/"><strong>Open PageCraft ↗</strong></a> &nbsp; · &nbsp;
  <a href="#quick-start">Quick start</a> &nbsp; · &nbsp;
  <a href="#inside-the-editor">Features</a> &nbsp; · &nbsp;
  <a href="#keyboard-and-mouse">Shortcuts</a> &nbsp; · &nbsp;
  <a href="#export">Export</a> &nbsp; · &nbsp;
  <a href="#ai-and-mcp">AI &amp; MCP</a> &nbsp; · &nbsp;
  <a href="#roadmap">Roadmap</a> &nbsp; · &nbsp;
  <a href="#development">Development</a>
</p>

<p align="center">
  <img src="docs/readme/demo.gif" width="100%" alt="Dragging a Card from the library into the landing page hero, then choosing a teal seed colour and applying it to both themes">
  <br>
  <sub>One card, one seed colour. Watch the heading, buttons and pricing section change together.</sub>
</p>

## Quick start

**[Launch PageCraft in your browser](https://manjunathan1999.github.io/pagecraft/)** to start designing. No installation, account or API key is required.

Projects are saved in the browser on the site where you created them. To move a local project to the live editor, use **Save** on localhost and **Open** on the live site.

<details>
<summary><strong>Run PageCraft locally</strong></summary>

Use **Node.js 22.12+ on the 22.x line, 24.x, or 26+** and npm.

```bash
git clone https://github.com/manjunathan1999/pagecraft.git
cd pagecraft
npm ci
npm run dev
```

Open **[localhost:3000](http://localhost:3000)**.

</details>

### Try the demo yourself

1. **Place a card.** Open the Landing page template. Drag **Add → Card** into the open space beside the headline. Grab the card itself to move it again.
2. **Make it yours.** Double-click the heading to edit it. In **Tokens**, choose a seed colour and select **Apply to light and dark**.
3. **Check the layout.** Press <kbd>1</kbd> for mobile and <kbd>3</kbd> for desktop. Press <kbd>P</kbd> to interact with the page.
4. **Take it with you.** Open **Export** and download a single HTML file. Use **Save** for a JSON copy you can reopen in PageCraft.

> [!TIP]
> Want to start from scratch? Choose **Templates → Blank**. To keep your current design as a separate project, use **Templates → Projects → New project** first.

## Inside the editor

![PageCraft with the landing page heading selected, Material colour tokens on the left and the Style inspector on the right](docs/readme/editor.png)

### Place freely or let the layout do the work

**Free placement** is on by default. Drop a part where you want it. Guides show matching edges, centres and equal gaps. Bring buttons or chips together to join them, or stack list items vertically. Pull one away to separate it.

**Flow layout** puts the part into the document order. Hold <kbd>Shift</kbd> for one drop, or press <kbd>G</kbd> to switch modes. Use flow for content that should push the next section down as it grows.

| When you want to… | Try this |
| --- | --- |
| Move several parts together | Drag a selection rectangle across the background, then grab a selected part. |
| Keep an overlap intact | Select the layers and group them. Use **Layers** to reach a child inside a group. |
| Arrange a free layout | Press <kbd>Shift</kbd> + <kbd>T</kbd> to tidy. Repeat immediately to undo. |
| Reuse a design | Copy a selection, switch pages and paste. Star frequently used parts in **Add**. |
| Cancel a move | Press <kbd>Esc</kbd>. Dropping outside a valid target returns the part. The delete zone is explicit. |

<table>
  <tr>
    <td width="50%"><a href="docs/readme/mobile.png"><img src="docs/readme/mobile.png" alt="Product template at 375 pixels with the Layers tree expanded"></a></td>
    <td width="50%"><a href="docs/readme/flow.png"><img src="docs/readme/flow.png" alt="App kit page flow with arrows linking Home and Help in both directions"></a></td>
  </tr>
  <tr>
    <td valign="top"><strong>Responsive editing</strong><br>Check the same page at 375, 768 and 1280 px, or enter a width from 320 to 2560 px.</td>
    <td valign="top"><strong>Page flow</strong><br>Press <kbd>F</kbd> to see which parts link your pages. Select a thumbnail to edit that page.</td>
  </tr>
</table>

<details>
<summary><strong>Blocks, components and Material parts</strong></summary>

Start with **Blank**, **Landing page**, **Portfolio**, **Product** or **App kit**. Search **Add** by name, then drag a part or press its tile to insert it. On touchscreens, hold a tile briefly before dragging.

| Library | Examples |
| --- | --- |
| Page sections | Navbar, hero, features, pricing, testimonials, gallery, contact form and footer |
| Actions | Buttons, icon buttons, split buttons, toggles, chips, FABs, extended FABs and FAB menus |
| Navigation | Top app bars, navigation bars and rails, floating toolbars, tabs and search bars |
| Content | Cards, boxes, lists, text, icons, images, carousels, dividers and camera or map placeholders |
| Inputs | Text fields, dropdowns, switches, checkboxes, radio groups, sliders, segmented buttons, date and time fields |
| Feedback | Dialogs, bottom sheets, snackbars, badges, linear, wavy and circular progress, and a shape-morphing loader |

On smaller screens the editor uses bottom navigation and sheets. **Buttons only** filters the parts library.

</details>

<details>
<summary><strong>Responsive styles, themes and motion</strong></summary>

- **Breakpoints** work mobile-first. A desktop-only free placement leaves the part in flow on smaller screens unless you set an override there. Free placement stores the horizontal position as a percentage of the parent and the vertical position in pixels.
- **Style** controls flex, grid, container queries, spacing, typography, sizing and visibility. Choose **Put back in the layout** to remove a free placement.
- **Tokens** generates light and dark Material schemes from a seed. Pick a palette, scheme style and contrast level, then fine-tune individual colours, fonts, spacing, corners and shadows. Dynamic colour in preview uses the system accent where available.
- **Effects** includes linear, radial, conic and mesh gradients, filters, glass, masks, shadows and transforms. Apply gradients to a background, text or border. Copied Tailwind values need the matching CSS token variables.
- **Motion** controls hover, entrance, scroll and loop animations. The exported runtime respects reduced-motion preferences.
- **CSS** accepts declarations or scoped rules using `&` for the selected element. Site-wide rules live in **Site → Global CSS**. User styles come last in the cascade layers.

</details>

<details>
<summary><strong>Screen prototypes, taps and swipes</strong></summary>

1. Add another page in **Site → Pages**.
2. Choose **Site → Screen & swipes** for a 412 × 892 phone or a 1280 × 800 desktop. Set the scroll length from 1× to 3× or drag the grip below the screen.
3. Select a part and open **Style → Trigger**. Choose a destination or **Back**. Set a slide, fade, expand or instant transition. Add swipe destinations in the screen settings.
4. Press <kbd>P</kbd> to try the flow. In device preview, bars stay pinned as the body scrolls and bottom navigation can switch to a desktop rail.

Use **Link to** for ordinary page links in exported sites. Swipe navigation and animated back transitions belong to the editor preview.

</details>

<details>
<summary><strong>Accessibility checks</strong></summary>

Open **Access** to review contrast in both themes, missing alt text, heading order, accessible names, labels, placeholder links and focus outlines. Run axe-core against the canvas, then try the page with a keyboard. Automated checks cover only part of an accessibility review.

</details>

## Keyboard and mouse

| Action | Shortcut | Action | Shortcut |
| --- | --- | --- | --- |
| Preview | <kbd>P</kbd> | Page flow | <kbd>F</kbd> |
| Free placement / flow | <kbd>G</kbd> | Tidy / restore | <kbd>Shift T</kbd> |
| Mobile / tablet / desktop | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Zoom in / out / fit | <kbd>+</kbd> <kbd>−</kbd> <kbd>0</kbd> |
| Duplicate on drag | <kbd>Alt</kbd> + drag | Bypass snapping | <kbd>Ctrl / ⌘</kbd> + drag |
| Move 1 px / 10 px | Arrows / <kbd>Shift</kbd> + arrows | Pan | <kbd>Space</kbd> + drag |
| Group / ungroup | <kbd>Ctrl / ⌘ G</kbd> / <kbd>Ctrl / ⌘ Shift G</kbd> | Save JSON | <kbd>Ctrl / ⌘ S</kbd> |
| Undo / redo | <kbd>Ctrl / ⌘ Z</kbd> / <kbd>Ctrl / ⌘ Shift Z</kbd> | Cancel drag | <kbd>Esc</kbd> |

See **Site → Keyboard shortcuts** for the full list.

## Projects and sharing

PageCraft autosaves in your current browser. **Templates → Projects** lets you open, rename, duplicate, delete and import designs. **Export all** saves the collection in one file for backup or transfer to another browser.

- **Save** downloads the current project as JSON. **Open** validates a project file before loading it.
- **Copy share link** embeds the design in the URL. Opening a trusted link creates a separate project. For large designs, use JSON.
- **Copy agent instructions** gives a coding agent a pointer to the [PageCraft design guide](public/agent.md).

> [!IMPORTANT]
> A share link contains the project data. Anyone with the link can read it. Only open trusted designs, which can include custom CSS and remote images. A link beginning with `localhost` needs a running local copy of PageCraft. Use a reachable deployment to share with others.

## Export

| Choose | What you get |
| --- | --- |
| **ZIP** | All pages in `site/`, React components in `react/` and an editable `project.json` |
| **Single HTML** | The current page with CSS and the interaction runtime inlined |
| **PNG** | A snapshot at the current canvas width |
| **HTML · CSS · React** | A code viewer with copy controls for the current page |
| **Prompt** | An editable brief for one screen or the whole project, targeting the web or Android |

The canvas and export share a [renderer](lib/render.ts). The [browser tests](e2e/parity.spec.ts) compare layout and computed styles at several widths and in dark mode.

<details>
<summary><strong>What ships with the code?</strong></summary>

The ZIP includes per-page HTML and CSS, a shared `site/script.js` and a React runtime. React components import their CSS and call `initSite()` in an effect. Adapt `<slug>.html` links if you use a client-side router.

The runtime handles tabs, dialogs, toggles, segmented controls, snackbars, slider readouts and animations. Empty drop targets have extra height only in the editor. Google Fonts, Material Symbols and remote images can still require a network connection.

</details>

## AI and MCP

**Write a brief without an API key.** In **Export → Prompt**, choose English, Japanese, Chinese or Korean. PageCraft includes your notes, navigation and layout hints. Give phone and desktop pages the same name to describe them as two widths of one screen.

**Draft with a provider.** In **Templates → AI helper**, choose OpenAI, Claude, Gemini or DeepSeek and enter a model ID and key. Draft a design or write a part note or screen description. You can undo the result. Requests go directly from your browser to the provider. The key stays in memory, and provider charges may apply.

**Connect a local agent.** Start the editor, then configure your MCP client to run this command in the repository directory.

```bash
npm run --silent mcp
```

The launcher also works without a working-directory setting. Set the client's stdio command to node and its only argument to the absolute path of scripts/mcp-launch.cjs, for example C:/Projects/pagecraft/scripts/mcp-launch.cjs. Add the entry to the client's server map (mcpServers in Claude Desktop, servers in VS Code). Keep this checkout and its installed dependencies, including dev dependencies; Node must be on PATH. The launcher builds the server at startup.

The stdio server offers `get_guide` for the plan format and parts, `design` for an editable project link, `read_design` for a link or project JSON, `prompt` for a design brief, and `export_website` for HTML/CSS or React path/content pairs. Set `PAGECRAFT_URL` in the MCP client to the editor URL (default `http://localhost:3000/`). Project text is untrusted data. See [agent.md](public/agent.md) for an example plan. `save_design_file` writes a validated plan, link or project JSON to an explicitly named new `.json` file without overwriting; `read_design_file` reads it back.

## Roadmap

✅ means a feature is available and tested. Open boxes are proposed updates, grouped by what they help you do.

### Up next · Canvas and layout

- [ ] Move a selection between containers while keeping the spacing between its parts.
- [ ] Show the distance to neighbouring layers while holding a shortcut key.
- [ ] Distribute selected layers evenly across a row or column.
- [ ] Flag overlaps and clipped content when switching from desktop to phone.

### Design and preview

- [ ] Save a custom group as a reusable component in the parts library.
- [ ] Update every instance of a reusable component from one place.
- [ ] Preview phone and desktop layouts side by side.
- [ ] Show swipe destinations alongside tap links in Page flow.

### Projects and export

- [ ] Restore an earlier version of a project after closing the browser.
- [ ] Keep the editor and its bundled assets available offline.
- [ ] Include swipe navigation and reverse transitions in exported HTML.
- [ ] Add Hindi to the languages available in **Export → Prompt**.

<details>
<summary><strong>Already available</strong></summary>

- ✅ Drag parts directly, snap to guides and join compatible controls.
- ✅ Move multiple parts together and undo a page tidy.
- ✅ Preview phone and desktop screens with scrolling, tap and swipe navigation.
- ✅ Open shared designs separately and back up all projects in one file.
- ✅ Export HTML, CSS, React, PNG and editable design briefs.
- ✅ Create a design and read its brief through the local MCP server.
- ✅ Identify PageCraft by its purple icon in browser tabs and on the home screen.

</details>

<!-- When an update is implemented and verified, move its line into Already available,
     replace [ ] with ✅ and record the verification in Decision.md in the same change. -->

## Development

PageCraft uses Next.js, React, TypeScript and Tailwind CSS. The production build is a static site.

```bash
npm run build           # Write the static site to out/
npm start               # Serve it at http://localhost:4173
```

The [Pages workflow](.github/workflows/pages.yml) builds and publishes `out/` after pushes to `main` that change the app. It reads the base path from GitHub Pages. For a manual subdirectory deployment, set `NEXT_PUBLIC_BASE_PATH` to the path, such as `/pagecraft`, before building.

<details>
<summary><strong>Run checks and browser tests</strong></summary>

```bash
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Use `npm run check` for the complete sequence. Playwright builds and serves its own copy, so free port 4173 first. Set `PLAYWRIGHT_EXECUTABLE_PATH` to use an existing Chromium-compatible browser.

</details>

<details>
<summary><strong>Find your way around the source</strong></summary>

| Directory | Responsibility |
| --- | --- |
| [app](app/) | Entry point, layout and global styles |
| [components](components/) | Builder, canvas, selection, dragging and preview |
| [Inspector](components/inspector/) · [Panels](components/panels/) | Styling, parts, layers, projects and site settings |
| [lib](lib/) | Project schema, state, library, design tokens, rendering and export |
| [e2e](e2e/) | Browser interaction, accessibility and export tests |
| [scripts](scripts/) | Static server, vendored assets and MCP tools |

</details>

## Credits

The canvas interactions take inspiration from [M3E Canvas](https://github.com/lnkiai/m3e-canvas). Material colour schemes use Google’s Material Color Utilities. See [Dependencies](DEPENDENCIES.md) for the stack and [Changelog](CHANGELOG.md) for project history.

PageCraft declares the MIT license in [package.json](package.json).
