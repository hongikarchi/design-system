/* overlay.js: draws over a built page what a person checks it against: the frame's grid, and the template's slots
   with their names. Shared by every screen that shows pages large (the template viewer, the catalogue).
   Needs layout.js and layout.css; it has no stylesheet of its own, so the slot boxes carry inline styles that read
   roles (the page's accent), and a page under any theme draws them in its own colours.

     Layout.overlay(page, { grid: true, slots: true })   page: a .layout-page in the document
       grid    the 12 columns over the content area (layout.css, data-show~="grid" on the page)
       slots   an outline and the name of every [data-slot] in the page

   Slot boxes are measured in page px (screen size divided by the page's scale), so a page refitted later keeps them;
   call it again when the page's content changes. A page with no size yet (hidden) gets no slot boxes. */
(function (root) {
  "use strict";
  var L = root.Layout = root.Layout || {};
  var BOX = "position:absolute;outline:1.5px solid var(--color-accent);outline-offset:-1px;";
  var NAME = "position:absolute;left:0;top:0;padding:1px 6px;background:var(--color-accent);color:var(--color-on-cta);font:600 12px/1.5 var(--font-mono);font-style:normal;white-space:nowrap;";

  L.overlay = function (page, o) {
    o = o || {};
    if (!page) return;
    var show = (page.dataset.show || "").split(/\s+/).filter(function (x) { return x && x !== "grid"; });
    if (o.grid) show.push("grid");
    if (show.length) page.dataset.show = show.join(" "); else delete page.dataset.show;

    var old = page.querySelector(":scope > .layout-overlay");
    if (old) old.remove();
    if (!o.slots) return;
    var P = page.getBoundingClientRect(), k = P.width / page.offsetWidth;
    if (!k || !isFinite(k)) return;
    var html = "";
    page.querySelectorAll("[data-slot]").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      html += '<i class="layout-overlay__slot" style="' + BOX + "left:" + (r.left - P.left) / k + "px;top:" + (r.top - P.top) / k + "px;width:" + r.width / k + "px;height:" + r.height / k + 'px"><b class="layout-overlay__name" style="' + NAME + '">' + L.h.esc(el.dataset.slot) + "</b></i>";
    });
    var box = document.createElement("div");
    box.className = "layout-overlay";
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:absolute;inset:0;z-index:30;pointer-events:none;";
    box.innerHTML = html;
    page.appendChild(box);
  };
})(window);
