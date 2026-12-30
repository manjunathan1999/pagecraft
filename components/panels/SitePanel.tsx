"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { ScreenOptions } from "../Triggers";
import { tidyPage } from "../arrange";
import { SHORTCUTS } from "../shortcuts";
import { Button, Field, IconButton, Section } from "../ui";

const GLOBAL_EXAMPLE = `/* global rules, in @layer user */
.wb-section:has(> .wb-heading) { scroll-margin-top: var(--space-16); }
@supports (animation-timeline: view()) { … }`;

export default function SitePanel() {
  const project = useStore((s) => s.project);
  const pageId = useStore((s) => s.pageId);
  const update = useStore((s) => s.update);
  const setPage = useStore((s) => s.setPage);
  const addPage = useStore((s) => s.addPage);
  const removePage = useStore((s) => s.removePage);
  const [newPage, setNewPage] = useState("");

  return (
    <div data-testid="site-panel">
      <Section title="Site" open>
        <Button icon="auto_awesome" variant="tonal" onClick={tidyPage}>Tidy free layers · ⇧T</Button>
        <Field label="Site name">
          <input className="ui-input" value={project.name} onChange={(e) => update((d) => void (d.name = e.target.value), "site:name")} data-testid="site-name" />
        </Field>
        <Field label="Language (lang)" hint="BCP 47, e.g. en, ja, pt-BR">
          <input className="ui-input" value={project.lang} onChange={(e) => update((d) => void (d.lang = e.target.value), "site:lang")} />
        </Field>
        <Field label="Description (meta)">
          <textarea className="ui-textarea font-[inherit] text-[14px]" value={project.description} onChange={(e) => update((d) => void (d.description = e.target.value), "site:desc")} />
        </Field>
      </Section>

      <Section title="Pages" open>
        <ul className="grid gap-2" data-testid="pages">
          {project.pages.map((p, i) => (
            <li key={p.id} className={`grid gap-2 rounded-[12px] p-2 ${p.id === pageId ? "bg-ui-secondary-container" : "bg-ui-surface-container-low"}`}>
              <div className="flex items-end gap-2">
                <Field label="Name">
                  <input className="ui-input" value={p.name} onChange={(e) => update((d) => void (d.pages[i].name = e.target.value), `page:${p.id}:name`)} />
                </Field>
                <Field label="File">
                  <input
                    className="ui-input"
                    value={p.slug}
                    onChange={(e) => {
                      const slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                      if (slug && !project.pages.some((q) => q.id !== p.id && q.slug === slug)) update((d) => void (d.pages[i].slug = slug), `page:${p.id}:slug`);
                    }}
                  />
                </Field>
              </div>
              <div className="flex gap-2">
                <Button icon="edit" variant={p.id === pageId ? "filled" : "outlined"} onClick={() => setPage(p.id)} disabled={p.id === pageId}>
                  {p.id === pageId ? "Editing" : "Edit"}
                </Button>
                {project.pages.length > 1 && <IconButton icon="delete" label={`Delete page ${p.name}`} onClick={() => removePage(p.id)} />}
              </div>
            </li>
          ))}
        </ul>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newPage.trim()) addPage(newPage.trim());
            setNewPage("");
          }}
        >
          <Field label="New page">
            <input className="ui-input" value={newPage} onChange={(e) => setNewPage(e.target.value)} placeholder="About" data-testid="new-page-name" />
          </Field>
          <Button icon="add" variant="tonal" type="submit" testId="add-page">
            Add
          </Button>
        </form>
        <p className="text-[12px] text-ui-on-surface-variant">Link pages with an href of their file name, e.g. about.html.</p>
      </Section>

      <ScreenOptions/>
      <Section title="Global CSS">
        <Field label="Applies to every page" hint="Lands in @layer user. Use tokens: var(--color-primary), var(--space-4)…">
          <textarea className="ui-textarea min-h-[180px]" value={project.globalCss} placeholder={GLOBAL_EXAMPLE} spellCheck={false} onChange={(e) => update((d) => void (d.globalCss = e.target.value), "site:css")} data-testid="global-css" />
        </Field>
      </Section>

      <Section title="Keyframes">
        {project.keyframes.map((k, i) => (
          <fieldset key={i} className="grid gap-2 rounded-[12px] border border-ui-outline-variant p-2">
            <legend className="px-1 text-[12px] font-medium">@keyframes {k.name || "…"}</legend>
            <div className="flex items-end gap-2">
              <Field label="Name">
                <input className="ui-input" value={k.name} onChange={(e) => update((d) => void (d.keyframes[i].name = e.target.value.replace(/[^\w-]/g, "")), `kf:${i}:n`)} />
              </Field>
              <IconButton icon="delete" label={`Delete keyframes ${k.name}`} onClick={() => update((d) => void d.keyframes.splice(i, 1))} />
            </div>
            <Field label="Frames">
              <textarea className="ui-textarea" value={k.css} spellCheck={false} onChange={(e) => update((d) => void (d.keyframes[i].css = e.target.value), `kf:${i}:c`)} />
            </Field>
          </fieldset>
        ))}
        <Button
          icon="add"
          variant="outlined"
          onClick={() => update((d) => void d.keyframes.push({ name: `wiggle${d.keyframes.length || ""}`, css: "0%, 100% { transform: rotate(-3deg); }\n50% { transform: rotate(3deg); }" }))}
        >
          Add keyframes
        </Button>
        <p className="text-[12px] text-ui-on-surface-variant">Pick them in Motion → Entrance or Looping, or use them in custom CSS. Reduced motion stops them too.</p>
      </Section>

      <Section title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="contents">
              <dt className="font-mono text-[12px] text-ui-on-surface-variant">{s.keys}</dt>
              <dd className="m-0">{s.action}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
