"use client";

import Assistant from "./Assistant";
import Projects from "./Projects";
import { TEMPLATES } from "@/lib/templates";
import { useStore } from "@/lib/store";
import { Button } from "../ui";

export default function TemplatesPanel() {
  const replaceProject = useStore((s) => s.replaceProject);
  const toast = useStore((s) => s.showToast);
  return (
    <div className="grid gap-3 p-4" data-testid="templates-panel">
      <Projects/>
      <Assistant/>
      <p className="text-[12px] text-ui-on-surface-variant">Starting from a template replaces the current project. Undo brings it back.</p>
      {TEMPLATES.map((t) => (
        <article key={t.key} className="grid gap-2 rounded-[16px] bg-ui-surface-container-low p-4">
          <h3 className="text-[16px] font-medium">{t.name}</h3>
          <p className="text-[13px] text-ui-on-surface-variant">{t.description}</p>
          <div>
            <Button
              icon="add"
              variant="tonal"
              testId={`template-${t.key}`}
              onClick={() => {
                replaceProject(t.make());
                toast(`Started from “${t.name}”`);
              }}
            >
              Use template
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}
