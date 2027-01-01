import { afterEach, expect, it, vi } from "vitest";
import { carry, liftCopy } from "../components/dragLayer";

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
});

it("moves toward a queued pointer target on the next frame", () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
        callbacks.push(cb);
        return 1;
    });
    vi.spyOn(performance, "now").mockReturnValue(100);
    liftCopy({ css: "", html: "<div>Card</div>", theme: null, lang: "en", links: [], scale: 1, at: { x: 0, y: 0 } });
    carry(100, 0);
    expect(callbacks).toHaveLength(1);
    callbacks[0]!(108);
    const frame = document.querySelector<HTMLIFrameElement>('[data-testid="drag-layer"]')!;
    const copy = frame.contentDocument!.getElementById("wb-copy")!;
    const x = Number(copy.style.transform.match(/translate\(([-\d.]+)px,/)?.[1]);
    expect(x).toBeGreaterThan(0);
});