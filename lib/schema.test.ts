import { describe, expect, it } from "vitest";
import { parseProject } from "./schema";
import { TEMPLATES } from "./templates";

describe("parseProject", () => {
  it("accepts every template after a JSON round trip", () => {
    for (const t of TEMPLATES) {
      const p = t.make();
      const res = parseProject(JSON.parse(JSON.stringify(p)));
      expect(res.ok, t.key).toBe(true);
      if (res.ok) expect(res.project).toEqual(p);
    }
  });

  it("rejects wrong versions and malformed trees with a path", () => {
    const p = TEMPLATES[0].make();
    expect(parseProject({ ...p, version: 2 }).ok).toBe(false);
    const bad = JSON.parse(JSON.stringify(p));
    bad.pages[0].root.children[0].type = "script";
    const res = parseProject(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/pages\.0\.root\.children\.0\.type/);
    expect(parseProject("nope").ok).toBe(false);
  });
});
