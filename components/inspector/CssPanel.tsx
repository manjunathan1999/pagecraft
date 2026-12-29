"use client";

import { useMemo } from "react";
import { nodeSelector, pageCss } from "@/lib/css";
import { currentPage, useStore } from "@/lib/store";
import { Code, CopyButton, Field } from "../ui";
import { useSelected } from "./shared";

const EXAMPLES = `/* plain declarations apply to this element */
color: var(--color-primary);

/* or full rules — & is this element */
&:hover { text-decoration: underline; }
@container (min-width: 480px) { & { font-size: var(--text-title); } }
@media (prefers-color-scheme: dark) { & { opacity: 0.9; } }
&:has(img) { display: grid; }`;

export default function CssPanel() {
  const { first, ids } = useSelected();
  const updateNodes = useStore((s) => s.updateNodes);
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const css = useMemo(() => pageCss(project, currentPage({ project, pageId })), [project, pageId]);
  if (!first) return null;
  const sel = nodeSelector(first);
  const own = css
    .split("\n")
    .reduce<{ out: string[]; depth: number; take: boolean }>(
      (acc, line) => {
        const opens = (line.match(/{/g) ?? []).length;
        const closes = (line.match(/}/g) ?? []).length;
        if (!acc.take && (line.includes(`${sel} `) || line.includes(`${sel}:`))) {
          acc.take = true;
          acc.depth = 0;
        }
        if (acc.take) {
          acc.out.push(line.trim());
          acc.depth += opens - closes;
          if (acc.depth <= 0) acc.take = false;
        }
        return acc;
      },
      { out: [], depth: 0, take: false },
    )
    .out.join("\n");

  return (
    <div className="grid gap-3 p-4" data-testid="css-panel">
      <Field label={`Custom CSS for ${first.name} (${sel})`} hint="Lands in @layer user, above the builder's own styles. Selector & = this element.">
        <textarea
          className="ui-textarea min-h-[180px]"
          value={first.customCss ?? ""}
          placeholder={EXAMPLES}
          spellCheck={false}
          data-testid="custom-css"
          onChange={(e) => updateNodes(ids, (n) => void (e.target.value ? (n.customCss = e.target.value) : delete n.customCss), `css:${ids.join(",")}`)}
        />
      </Field>
      <div className="grid gap-2">
        <span className="text-[12px] font-medium text-ui-on-surface-variant">Generated rules for this element</span>
        <Code>{own || "/* no rules yet */"}</Code>
        <CopyButton text={own} label="Copy CSS" />
      </div>
    </div>
  );
}
