import { beforeEach, describe, expect, it } from "vitest";
import { RUNTIME_JS } from "./runtime";
import { buildEl, toHtml } from "./render";
import { contactForm, modal, tabs } from "./library";

type Init = (d: Document) => void;
const initSite = new Function(`${RUNTIME_JS}; return initSite;`)() as Init;

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("runtime", () => {
  it("switches tabs by click and arrow keys", () => {
    document.body.innerHTML = toHtml(buildEl(tabs()));
    initSite(document);
    const [t1, t2, t3] = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    t2.click();
    expect(t2.getAttribute("aria-selected")).toBe("true");
    expect(t1.getAttribute("aria-selected")).toBe("false");
    expect(document.getElementById(t2.getAttribute("aria-controls")!)!.hidden).toBe(false);
    expect(document.getElementById(t1.getAttribute("aria-controls")!)!.hidden).toBe(true);
    t2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(t3.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(t3);
    t3.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(t1.getAttribute("aria-selected")).toBe("true");
  });

  it("opens dialogs from their trigger", () => {
    document.body.innerHTML = toHtml(buildEl(modal()));
    initSite(document);
    const dialog = document.querySelector("dialog")!;
    let opened = false;
    dialog.showModal = () => {
      opened = true;
    };
    document.querySelector<HTMLButtonElement>("[data-wb-open]")!.click();
    expect(opened).toBe(true);
  });

  it("answers form submits with the success message", () => {
    document.body.innerHTML = toHtml(buildEl(contactForm()));
    initSite(document);
    const form = document.querySelector("form")!;
    const ev = new Event("submit", { bubbles: true, cancelable: true });
    form.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(document.querySelector("[data-wb-status]")!.textContent).toBe("Thanks — we'll be in touch.");
  });

  it("installs its listeners once even when called again", () => {
    document.body.innerHTML = toHtml(buildEl(tabs()));
    initSite(document);
    initSite(document);
    const tabsEls = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    tabsEls[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(tabsEls[1].getAttribute("aria-selected")).toBe("true");
  });

  it("shows scroll reveals at once without IntersectionObserver", () => {
    document.body.innerHTML = '<div data-wb-reveal="fade"></div>';
    const io = (window as unknown as Record<string, unknown>).IntersectionObserver;
    delete (window as unknown as Record<string, unknown>).IntersectionObserver;
    const fresh = document.implementation.createHTMLDocument("x");
    fresh.body.innerHTML = '<div data-wb-reveal="fade"></div>';
    initSite(fresh);
    expect(fresh.querySelector("[data-wb-reveal]")!.classList.contains("is-inview")).toBe(true);
    if (io) (window as unknown as Record<string, unknown>).IntersectionObserver = io;
  });
});
