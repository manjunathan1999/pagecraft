"use client";

import { useMemo, useState } from "react";
import type { AxeResults } from "axe-core";
import { auditPage, type Issue } from "@/lib/a11y";
import { bpOfWidth, currentPage, useStore } from "@/lib/store";
import { Button, Icon } from "../ui";

type AxeWin = Window & { axe?: { run: (ctx: Document, opts: object) => Promise<AxeResults> } };
type AxeRow = { id: string; impact: string; help: string; url: string; nodeIds: (string | null)[] };

/** runs axe-core inside the canvas frame; the page there is the page that is exported */
export async function runAxeInCanvas(): Promise<AxeRow[]> {
  const frame = document.querySelector<HTMLIFrameElement>('[data-testid="canvas-frame"]');
  const win = frame?.contentWindow as AxeWin | null;
  const doc = frame?.contentDocument;
  if (!win || !doc) throw new Error("The canvas is not ready yet");
  if (!win.axe) {
    await new Promise<void>((resolve, reject) => {
      const sc = doc.createElement("script");
      sc.src = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/vendor/axe.min.js`;
      sc.onload = () => resolve();
      sc.onerror = () => reject(new Error("Could not load axe-core (vendor/axe.min.js)"));
      doc.head.appendChild(sc);
    });
  }
  if (!win.axe) throw new Error("axe-core did not start in the canvas");
  const res = await win.axe.run(doc, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } });
  return res.violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? "minor",
    help: v.help,
    url: v.helpUrl,
    nodeIds: v.nodes.map((n) => {
      const sel = n.target[0];
      const el = typeof sel === "string" ? doc.querySelector(sel) : null;
      return el?.closest("[data-wb-id]")?.getAttribute("data-wb-id") ?? null;
    }),
  }));
}

const RULE_LABEL: Record<Issue["rule"], string> = { contrast: "Contrast", alt: "Alt text", "heading-order": "Headings", focus: "Focus", keyboard: "Keyboard", label: "Labels" };

export default function A11yPanel() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const width = useStore((s) => s.width);
  const select = useStore((s) => s.select);
  const page = currentPage({ project, pageId });
  const issues = useMemo(() => auditPage(project, page, bpOfWidth(width), width), [project, page, width]);
  const [axe, setAxe] = useState<AxeRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const errors = issues.filter((i) => i.severity === "error").length;

  return (
    <div className="grid gap-4 p-4" data-testid="a11y-panel">
      <output className={`flex items-center gap-3 rounded-[16px] p-4 ${errors ? "bg-ui-error-container text-ui-on-error-container" : "bg-ui-secondary-container text-ui-on-secondary-container"}`}>
        <Icon name={errors ? "error" : "verified"} fill />
        <span className="text-[14px] font-medium">{errors ? `${errors} problem${errors > 1 ? "s" : ""} to fix` : "No blocking problems found"}{issues.length - errors ? ` · ${issues.length - errors} to review` : ""}</span>
      </output>
      <p className="text-[12px] text-ui-on-surface-variant">
        Checks WCAG AA contrast (both themes, at this width), alt text, heading order, focus outlines, labels and accessible names. The keyboard runtime (tabs, dialogs, forms) ships with every export.
      </p>
      <ul className="grid gap-2" data-testid="a11y-issues">
        {issues.map((i, k) => (
          <li key={k}>
            <button
              type="button"
              disabled={!i.nodeId}
              onClick={() => i.nodeId && select([i.nodeId])}
              className="flex min-h-[44px] w-full items-start gap-2 rounded-[12px] bg-ui-surface-container-low p-3 text-left text-[13px] disabled:cursor-default"
            >
              <Icon name={i.severity === "error" ? "error" : "info"} />
              <span>
                <strong className="block text-[12px] text-ui-on-surface-variant">{RULE_LABEL[i.rule]}</strong>
                {i.message}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="grid gap-2">
        <Button
          icon="accessibility_new"
          variant="tonal"
          disabled={busy}
          testId="run-axe"
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              setAxe(await runAxeInCanvas());
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Running axe…" : "Run axe-core on the canvas"}
        </Button>
        {err && <p className="text-[12px] text-ui-error">{err}</p>}
        {axe && (
          <ul className="grid gap-2" data-testid="axe-results" aria-label="axe-core results">
            {axe.length === 0 && <li className="text-[13px]">axe-core found no violations.</li>}
            {axe.map((v) => (
              <li key={v.id} className="rounded-[12px] bg-ui-surface-container-low p-3 text-[13px]">
                <strong>{v.id}</strong> ({v.impact}) — {v.help}{" "}
                <a className="text-ui-primary underline" href={v.url} target="_blank" rel="noreferrer">
                  Learn more
                </a>
                <div className="mt-2 flex flex-wrap gap-1">
                  {v.nodeIds.map((id, j) =>
                    id ? (
                      <button key={j} type="button" className="ui-chip min-h-[44px]" onClick={() => select([id])}>
                        Select #{j + 1}
                      </button>
                    ) : null,
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
