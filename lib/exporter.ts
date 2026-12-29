import JSZip from "jszip";
import type { Page, Project } from "./types";
import { pageCss } from "./css";
import { buildEl, documentHtml, toJsx, usesIcons } from "./render";
import { RUNTIME_MODULE, RUNTIME_SCRIPT } from "./runtime";
import { googleFontsHref, ICON_FONT_HREF } from "./tokens";

export type ExportFile = { path: string; content: string };

const componentName = (p: Page) => {
  const base = p.name.replace(/[^a-zA-Z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return `${/^[A-Z]/.test(base) ? base : `P${base}`}Page`;
};

/** static site: one HTML and one stylesheet per page, and the shared runtime */
export function htmlFiles(project: Project): ExportFile[] {
  return [
    ...project.pages.flatMap((p) => [
      { path: `${p.slug}.html`, content: documentHtml(project, p, { cssHref: `${p.slug}.css`, scriptHref: "script.js" }) },
      { path: `${p.slug}.css`, content: pageCss(project, p) },
    ]),
    { path: "script.js", content: RUNTIME_SCRIPT },
  ];
}

/** one self-contained file: styles and script inline */
export const singleHtml = (project: Project, page: Page) => documentHtml(project, page, { inline: true });

export function reactFiles(project: Project): ExportFile[] {
  const fonts = googleFontsHref(project.tokens);
  const pages = project.pages.flatMap((p) => {
    const name = componentName(p);
    const jsx = toJsx(buildEl(p.root, { pages: project.pages, current: p.id }), 2);
    return [
      {
        path: `react/${name}.jsx`,
        content: `import { useEffect } from "react";\nimport { initSite } from "./runtime.js";\nimport "./${p.slug}.css";\n\nexport default function ${name}() {\n  useEffect(() => {\n    initSite(document);\n  }, []);\n  return (\n${jsx}\n  );\n}\n`,
      },
      { path: `react/${p.slug}.css`, content: pageCss(project, p) },
    ];
  });
  const readme = [
    `# ${project.name} — React components`,
    "",
    "Each page is a component with its own stylesheet. Copy this folder into a React app (Vite, Next.js, …) and render a page component.",
    "",
    fonts ? `Add the fonts to your document head:\n\n\`\`\`html\n<link rel="stylesheet" href="${fonts}">\n\`\`\`` : "No web fonts are used.",
    "",
    ...(project.pages.some(usesIcons) ? [`Icons use Material Symbols Rounded; add it to the head too:\n\n\`\`\`html\n<link rel="stylesheet" href="${ICON_FONT_HREF}">\n\`\`\``, ""] : []),
    ...(project.pages.length > 1 ? ["Links between pages point at `<slug>.html`, as in the HTML export. Map them to your router's paths if you use one.", ""] : []),
    `Set \`<html lang="${project.lang}"${project.themeMode === "system" ? "" : ` data-theme="${project.themeMode}"`}>\` to match the HTML export.`,
    "",
  ].join("\n");
  return [...pages, { path: "react/runtime.js", content: RUNTIME_MODULE }, { path: "react/README.md", content: readme }];
}

export async function zipProject(project: Project): Promise<Blob> {
  const zip = new JSZip();
  for (const f of htmlFiles(project)) zip.file(`site/${f.path}`, f.content);
  for (const f of reactFiles(project)) zip.file(f.path, f.content);
  zip.file("project.json", JSON.stringify(project, null, 2));
  return zip.generateAsync({ type: "blob" });
}

export function download(name: string, data: Blob | string, type = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const fileSlug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
