import { describe, expect, it } from "vitest";
import { cloneFresh, duplicateNodes, findNode, findParent, insertNode, makeNode, moveNode, nudgeOrder, pathTo, removeNodes, wrapNodes } from "./tree";

const tree = () => {
  const a = makeNode("text", "A");
  const b = makeNode("text", "B");
  const box = makeNode("container", "Box", {}, [a, b]);
  const c = makeNode("text", "C");
  const root = makeNode("page", "Page", {}, [box, c]);
  return { root, box, a, b, c };
};

describe("tree", () => {
  it("finds nodes, parents and paths", () => {
    const { root, box, a } = tree();
    expect(findNode(root, a.id)?.name).toBe("A");
    expect(findParent(root, a.id)?.id).toBe(box.id);
    expect(pathTo(root, a.id)).toEqual([root.id, box.id, a.id]);
  });

  it("inserts and removes", () => {
    const { root, box, a } = tree();
    const x = makeNode("text", "X");
    expect(insertNode(root, box.id, 1, x)).toBe(true);
    expect(box.children.map((n) => n.name)).toEqual(["A", "X", "B"]);
    removeNodes(root, [a.id, x.id]);
    expect(box.children.map((n) => n.name)).toEqual(["B"]);
  });

  it("moves within and across parents, and never into itself", () => {
    const { root, box, a, c } = tree();
    expect(moveNode(root, a.id, box.id, 2)).toBe(true);
    expect(box.children.map((n) => n.name)).toEqual(["B", "A"]);
    expect(moveNode(root, c.id, box.id, 0)).toBe(true);
    expect(box.children.map((n) => n.name)).toEqual(["C", "B", "A"]);
    expect(moveNode(root, box.id, box.id, 0)).toBe(false);
    expect(moveNode(root, box.id, a.id, 0)).toBe(false);
  });

  it("duplicates with fresh ids, groups siblings and nudges order", () => {
    const { root, box, a, b } = tree();
    const [copy] = duplicateNodes(root, [a.id]);
    expect(copy).not.toBe(a.id);
    expect(box.children.map((n) => n.name)).toEqual(["A", "A", "B"]);
    const g = wrapNodes(root, [a.id, b.id]);
    expect(g).toBeTruthy();
    expect(findNode(root, g!)?.children.map((n) => n.name)).toEqual(["A", "B"]);
    expect(box.children[0].id).toBe(g);
    expect(nudgeOrder(root, g!, -1)).toBe(false);
    expect(nudgeOrder(root, g!, 1)).toBe(true);
    expect(box.children[1].id).toBe(g);
  });

  it("clones a subtree with all-new ids", () => {
    const { box } = tree();
    const c = cloneFresh(box);
    expect(c.id).not.toBe(box.id);
    expect(c.children[0].id).not.toBe(box.children[0].id);
    expect(c.children.map((n) => n.name)).toEqual(["A", "B"]);
  });
});
