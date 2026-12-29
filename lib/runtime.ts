/* The script every exported page ships and the canvas runs, as plain ES2017 so it can be
 * written out verbatim. Listeners are delegated and installed once per document; calling
 * initSite again (after the editor swaps the body) only re-arms the scroll reveals. */
export const RUNTIME_JS = `function initSite(doc) {
  var win = doc.defaultView || window;
  function selectTab(tab, focus) {
    var list = tab.parentNode.querySelectorAll('[role="tab"]');
    for (var k = 0; k < list.length; k++) {
      var on = list[k] === tab;
      list[k].setAttribute("aria-selected", on ? "true" : "false");
      list[k].tabIndex = on ? 0 : -1;
      var panel = doc.getElementById(list[k].getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
  }
  function toggle(b) {
    var on = !b.hasAttribute("data-wb-on");
    if (on) b.setAttribute("data-wb-on", "");
    else b.removeAttribute("data-wb-on");
    if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", on ? "true" : "false");
    var text = b.getAttribute(on ? "data-wb-text-on" : "data-wb-text-off");
    var label = b.querySelector(".wb-label");
    if (label && text !== null) label.textContent = text;
    var name = b.getAttribute(on ? "data-wb-icon-on" : "data-wb-icon-off");
    var icon = b.querySelector(".wb-icon:not(.wb-chip-check)");
    if (icon && name) icon.textContent = name;
  }
  function showSnack(bar) {
    win.clearTimeout(bar.__wbTimer);
    bar.hidden = false;
    var ms = parseInt(bar.getAttribute("data-wb-duration"), 10);
    if (!(ms >= 0)) ms = 4000;
    if (ms > 0) bar.__wbTimer = win.setTimeout(function () { bar.hidden = true; }, ms);
  }
  if (!doc.__wb) {
    doc.__wb = { io: null, selectTab: selectTab, toggle: toggle, showSnack: showSnack };
    doc.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      var opener = t.closest("[data-wb-open]");
      if (opener) {
        var dialog = doc.getElementById(opener.getAttribute("data-wb-open"));
        if (dialog && dialog.showModal && !dialog.open) dialog.showModal();
        return;
      }
      var tog = t.closest("[data-wb-toggle]");
      if (tog) {
        toggle(tog);
        return;
      }
      var seg = t.closest("[data-wb-segment]");
      if (seg) {
        var segs = seg.parentNode.querySelectorAll("[data-wb-segment]");
        for (var s = 0; s < segs.length; s++) segs[s].setAttribute("aria-pressed", segs[s] === seg ? "true" : "false");
        return;
      }
      var snack = t.closest("[data-wb-snack]");
      if (snack) {
        var bar = doc.getElementById(snack.getAttribute("data-wb-snack"));
        if (bar) showSnack(bar);
        return;
      }
      var close = t.closest("[data-wb-snack-close]");
      if (close) {
        var toast = close.closest(".wb-snackbar-toast");
        if (toast) {
          win.clearTimeout(toast.__wbTimer);
          toast.hidden = true;
          var back = toast.id ? doc.querySelector('[data-wb-snack="' + toast.id + '"]') : null;
          if (back) back.focus();
        }
        return;
      }
      var tab = t.closest('[role="tab"]');
      if (tab) selectTab(tab, false);
    });
    doc.addEventListener("keydown", function (e) {
      var tab = e.target && e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (!tab) return;
      var list = Array.prototype.slice.call(tab.parentNode.querySelectorAll('[role="tab"]'));
      var i = list.indexOf(tab);
      var next = null;
      if (e.key === "ArrowRight") next = list[(i + 1) % list.length];
      else if (e.key === "ArrowLeft") next = list[(i - 1 + list.length) % list.length];
      else if (e.key === "Home") next = list[0];
      else if (e.key === "End") next = list[list.length - 1];
      if (next) {
        e.preventDefault();
        selectTab(next, true);
      }
    });
    doc.addEventListener("input", function (e) {
      var t = e.target;
      if (!t || !t.hasAttribute || !t.hasAttribute("data-wb-slider")) return;
      var out = t.parentNode.querySelector("[data-wb-output]");
      if (out) out.textContent = t.value;
    });
    doc.addEventListener("submit", function (e) {
      var form = e.target;
      if (form && form.hasAttribute && form.hasAttribute("data-wb-search")) {
        e.preventDefault();
        return;
      }
      if (!form || !form.hasAttribute || !form.hasAttribute("data-wb-form")) return;
      e.preventDefault();
      var status = form.querySelector("[data-wb-status]");
      if (status) status.textContent = form.getAttribute("data-wb-success") || "";
      form.reset();
    });
  }
  var els = doc.querySelectorAll("[data-wb-reveal]");
  if (doc.__wb.io) doc.__wb.io.disconnect();
  if (!("IntersectionObserver" in win)) {
    for (var a = 0; a < els.length; a++) els[a].classList.add("is-inview");
    return;
  }
  var io = new win.IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add("is-inview");
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.15 });
  for (var b = 0; b < els.length; b++) io.observe(els[b]);
  doc.__wb.io = io;
}
`;

/** as an ES module, for the React export */
export const RUNTIME_MODULE = `${RUNTIME_JS}\nexport { initSite };\n`;

/** as a classic script, for the HTML export */
export const RUNTIME_SCRIPT = `${RUNTIME_JS}\nif (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { initSite(document); });\nelse initSite(document);\n`;
