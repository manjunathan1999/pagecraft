import { beforeEach, describe, expect, it } from "vitest";
import { bpOfWidth, currentPage, HISTORY_MAX, useStore } from "./store";
import { TEMPLATES } from "./templates";
import { findNode, makeNode } from "./tree";

const s = () => useStore.getState();
const root = () => currentPage(s()).root;

beforeEach(() => {
  s().setProject(TEMPLATES.find((t) => t.key === "blank")!.make());
});

describe("store", () => {
  it("adds into <main> by default and selects the new element", () => {
    const n = makeNode("heading", "Hello", { text: "Hi", level: 1 });
    s().addNode(n);
    const main = root().children[0];
    expect(main.props.tag).toBe("main");
    expect(main.children[0].id).toBe(n.id);
    expect(s().selection).toEqual([n.id]);
  });

  it("undoes and redoes, and a new edit clears redo", () => {
    s().addNode(makeNode("text", "A"));
    s().addNode(makeNode("text", "B"));
    expect(root().children[0].children).toHaveLength(2);
    s().undo();
    expect(root().children[0].children).toHaveLength(1);
    s().redo();
    expect(root().children[0].children).toHaveLength(2);
    s().undo();
    s().addNode(makeNode("text", "C"));
    expect(s().future).toHaveLength(0);
  });

  it("coalesces edits with the same key into one undo step", () => {
    const n = makeNode("text", "T");
    s().addNode(n);
    const before = s().past.length;
    for (let i = 0; i < 10; i++) s().updateNodes([n.id], (d) => void (d.styles.base = { padding: `${i}px` }), "pad");
    expect(s().past.length).toBe(before + 1);
    s().undo();
    expect(findNode(root(), n.id)!.styles.base).toBeUndefined();
  });

  it("caps history at HISTORY_MAX", () => {
    for (let i = 0; i < HISTORY_MAX + 20; i++) s().addNode(makeNode("text", `T${i}`));
    expect(s().past.length).toBe(HISTORY_MAX);
  });

  it("copies, pastes, duplicates, groups and deletes", () => {
    const a = makeNode("text", "A");
    const b = makeNode("text", "B");
    s().addNode(a);
    s().addNode(b);
    s().select([a.id]);
    s().copySelection();
    s().paste();
    const main = () => root().children[0];
    expect(main().children.map((n) => n.name)).toEqual(["A", "A", "B"]);
    s().duplicateSelection();
    expect(main().children).toHaveLength(4);
    s().select([main().children[2].id, main().children[3].id]);
    s().groupSelection();
    expect(main().children).toHaveLength(3);
    expect(findNode(root(), s().selection[0])!.children).toHaveLength(2);
    s().removeSelection();
    expect(main().children).toHaveLength(2);
  });

  it("manages pages with unique slugs", () => {
    s().addPage("About");
    s().addPage("About");
    const slugs = s().project.pages.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    s().removePage(s().pageId);
    expect(s().project.pages).toHaveLength(2);
  });

  it("maps widths to breakpoints and clamps custom widths", () => {
    expect(bpOfWidth(375)).toBe("base");
    expect(bpOfWidth(768)).toBe("md");
    expect(bpOfWidth(1440)).toBe("lg");
    s().setWidth(100);
    expect(s().width).toBe(320);
    s().setWidth(1000.4);
    expect(s().width).toBe(1000);
  });
});
