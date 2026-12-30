"use client";

import { useMemo, useState } from "react";
import { currentPage, useStore } from "@/lib/store";
import { download, fileSlug, reactFiles, singleHtml, zipProject } from "@/lib/exporter";
import { pageCss } from "@/lib/css";
import { documentHtml } from "@/lib/render";
import { Button, Code, CopyButton, IconButton, Seg } from "./ui";

import { Brief } from "./Brief";
type View = "prompt" | "html" | "css" | "react";

export default function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const toast = useStore((s) => s.showToast);
  const [view, setView] = useState<View>("html");
  const [busy, setBusy] = useState(false);
  const page = currentPage({ project, pageId });
  const code = useMemo(() => {
    if (!open || view==="prompt") return "";
    if (view === "html") return documentHtml(project, page, { cssHref: `${page.slug}.css` });
    if (view === "css") return pageCss(project, page);
    return reactFiles(project).find((f) => f.path.endsWith(".jsx") && f.content.includes(`./${page.slug}.css`))?.content ?? "";
  }, [open, view, project, page]);
  const base = fileSlug(project.name);

  return (
    <dialog
      ref={(el) => {
        if (!el) return;
        if (open && !el.open) el.showModal();
        if (!open && el.open) el.close();
      }}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby="export-title"
      className="m-auto w-[min(720px,calc(100vw-16px))] rounded-[28px] border-0 bg-ui-surface-container-high p-0 text-ui-on-surface backdrop:bg-ui-shade/40"
      data-testid="export-dialog"
    >
      <div className="flex max-h-[calc(100dvh-32px)] flex-col gap-4 p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 id="export-title" className="text-[24px] leading-[32px]">
            Export
          </h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        <p className="text-[14px] text-ui-on-surface-variant">
          Exports use the same renderer as the canvas, so they look the same. The ZIP holds <code>site/</code> (one HTML and CSS file per page plus <code>script.js</code>), <code>react/</code> components, and <code>project.json</code>.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            icon="folder_zip"
            variant="filled"
            disabled={busy}
            testId="export-zip"
            onClick={async () => {
              setBusy(true);
              try {
                download(`${base}.zip`, await zipProject(project));
              } catch (e) {
                toast(`ZIP failed: ${e instanceof Error ? e.message : e}`, "error");
              } finally {
                setBusy(false);
              }
            }}
          >
            Download ZIP
          </Button>
          <Button icon="html" variant="tonal" testId="export-html" onClick={() => download(`${page.slug}.html`, singleHtml(project, page), "text/html")}>
            Single HTML file
          </Button>
          <Button
            icon="image"
            variant="outlined"
            onClick={async () => {
              const frame = document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]');
              const el = frame?.contentDocument?.querySelector<HTMLElement>(".wb-page");
              if (!el) return;
              try {
                const { toPng } = await import("html-to-image");
                const url = await toPng(el, { cacheBust: true });
                const a = document.createElement("a");
                a.href = url;
                a.download = `${page.slug}.png`;
                a.click();
              } catch {
                toast("Snapshot failed (images from other sites can block it)", "error");
              }
            }}
          >
            PNG snapshot
          </Button>
        </div>
        <Seg<View>
          label="Code view"
          value={view}
          options={[
            { value: "html", label: "HTML" },
            { value: "css", label: "CSS" },
            { value: "react", label: "React" },
            { value: "prompt", label: "Prompt" },
          ]}
          onChange={setView}
        />
        {view==="prompt"?<Brief/>:<>
        <div className="min-h-0 flex-1 overflow-auto">
          <Code testId="export-code">{code}</Code>
        </div>
        <div>
          <CopyButton text={code} label={`Copy ${view === "react" ? "React" : view.toUpperCase()}`} />
        </div>
        </>}
      </div>
    </dialog>
  );
}
