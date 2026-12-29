import { findNode, pathTo } from "./tree";
import type { WNode } from "./types";

export function composite(n: WNode) {
  return n.props.composite ?? (n.type === "container" && ["Split button", "Navigation bar", "Top app bar", "Carousel"].includes(n.name));
}
export function pickNode(root: WNode, id: string, selection: string[] = []) {
  const path = pathTo(root,id).slice(1);
  return path.find(i => selection.includes(i)) ?? path.find(i => composite(findNode(root,i)!)) ?? id;
}

export function locked(root:WNode,id:string) {
  return pathTo(root,id).some(i=>findNode(root,i)?.props.locked);
}
