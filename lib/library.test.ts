import { expect, it } from "vitest";
import { LIBRARY } from "./library";

it("exposes one individual button and preserves the button row preset", () => {
    const singles = LIBRARY.filter((item) => item.key === "button");
    expect(singles).toHaveLength(1);
    expect(singles[0]).toMatchObject({ label: "Button", group: "Components" });
    expect(singles[0].make().type).toBe("button");
    const row = LIBRARY.find((item) => item.key === "buttons");
    expect(row).toMatchObject({ label: "Button row", group: "Components" });
    expect(row?.make().children).toHaveLength(3);
})