/* The viewer of the templates: every template as a small page, by which of the two source documents has it;
   a press opens one at full size, where the frame can be switched and the grid and the slots shown.
   Words on screen are few on purpose. Not part of the system. */
(function () {
  "use strict";
  var L = window.Layout, esc = L.h.esc;
  var GROUPS = [["both", "두 문서 모두"], ["a3", "A3 문서"], ["wide", "16:9 발표"]];
  var FRAME = { a3: "A3", wide: "16:9" };

  /* the furniture every sample page carries: the office's mark, a step bar of three groups, a page number, two buttons */
  L.furniture = {
    brand: { ink: "../layout/brand/mark-ink.png", white: "../layout/brand/mark-white.png", label: "사무소 마크", inset: 0.117 },
    steps: [{ name: "첫째 묶음", pages: ["쪽 1", "쪽 2", "쪽 3"] }, { name: "둘째 묶음", pages: ["쪽 4", "쪽 5", "쪽 6", "쪽 7"] }, { name: "셋째 묶음", pages: ["쪽 8", "쪽 9"] }],
    at: [1, 1], number: "5/9", back: "← 이전", next: "다음 쪽 →"
  };

  var list = L.order.map(function (id) { return L.templates[id]; }).filter(function (t) { return t && t.body; });
  var tv = document.getElementById("tv"), open = document.getElementById("open");

  function stage(t, frame) { return '<div class="layout-stage tv-stage" data-frame="' + frame + '">' + L.page(t.id, { frame: frame }) + "</div>"; }
  tv.innerHTML = '<header class="tv-top"><h1>템플릿</h1><span>' + list.length + "</span></header>" + GROUPS.map(function (g) {
    var ts = list.filter(function (t) { return t.documents === g[0]; });
    if (!ts.length) return "";
    return '<section class="tv-group"><h2>' + g[1] + "<small>" + ts.length + '</small></h2><div class="tv-grid">' + ts.map(function (t) {
      return '<div class="tv-item" role="button" tabindex="0" data-id="' + t.id + '">' + stage(t, t.frames[0]) + '<span class="tv-name">' + esc(t.name) + "<small>" + t.frames.map(function (f) { return FRAME[f]; }).join(" · ") + "</small></span></div>";
    }).join("") + "</div></section>";
  }).join("");

  function fitAll() { document.querySelectorAll(".layout-stage").forEach(L.fit); L.ready(document); if (cur) slots(); }
  var cur = null, frame = null, show = { grid: false, slots: false };

  /* the slots of the open page, drawn over it with their names */
  function slots() {
    var page = open.querySelector(".layout-page"), old = page.querySelector(".tv-slots");
    if (old) old.remove();
    page.dataset.show = show.grid ? "grid" : "";
    if (!show.slots) return;
    var k = page.getBoundingClientRect().width / page.offsetWidth, p = page.getBoundingClientRect(), html = "";
    page.querySelectorAll("[data-slot]").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      html += '<i style="left:' + (r.left - p.left) / k + "px;top:" + (r.top - p.top) / k + "px;width:" + r.width / k + "px;height:" + r.height / k + 'px"><b>' + esc(el.dataset.slot) + "</b></i>";
    });
    var box = document.createElement("div");
    box.className = "tv-slots"; box.innerHTML = html;
    page.appendChild(box);
  }
  function render() {
    var t = L.templates[cur];
    open.innerHTML = '<div class="tv-bar"><b>' + esc(t.name) + "</b>" +
      (t.frames.length > 1 ? '<span class="tv-seg">' + t.frames.map(function (f) { return '<button type="button" data-frame="' + f + '" aria-pressed="' + (f === frame) + '">' + FRAME[f] + "</button>"; }).join("") + "</span>" : '<span class="tv-only">' + FRAME[t.frames[0]] + "</span>") +
      '<span class="tv-seg"><button type="button" data-show="grid" aria-pressed="' + show.grid + '">그리드</button><button type="button" data-show="slots" aria-pressed="' + show.slots + '">슬롯</button></span>' +
      '<button type="button" class="tv-close" data-close aria-label="닫기">닫기</button></div>' + stage(t, frame);
    open.hidden = false;
    fitAll();
    if (history.replaceState) history.replaceState(null, "", "#" + cur + (frame !== t.frames[0] ? "/" + frame : ""));
  }
  function openAt(id, f) { var t = L.templates[id]; if (!t) return; cur = id; frame = f && t.frames.indexOf(f) >= 0 ? f : t.frames[0]; render(); }
  function close() { cur = null; open.hidden = true; open.innerHTML = ""; if (history.replaceState) history.replaceState(null, "", location.pathname); }
  function step(d) { var ids = [].map.call(tv.querySelectorAll(".tv-item"), function (el) { return el.dataset.id; }), i = ids.indexOf(cur) + d;   /* the order on screen */ if (i >= 0 && i < ids.length) openAt(ids[i]); }

  document.addEventListener("click", function (ev) {
    var item = ev.target.closest(".tv-item"), fr = ev.target.closest(".tv-bar [data-frame]"), sh = ev.target.closest(".tv-bar [data-show]");
    if (item) return openAt(item.dataset.id);
    if (fr) { frame = fr.dataset.frame; return render(); }
    if (sh) { show[sh.dataset.show] = !show[sh.dataset.show]; return render(); }
    if (ev.target.closest("[data-close]")) close();
  });
  document.addEventListener("keydown", function (ev) {
    if (!cur) { var it = (ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest(".tv-item"); if (it) { ev.preventDefault(); openAt(it.dataset.id); } return; }
    if (ev.key === "Escape") close();
    else if (ev.key === "ArrowRight") step(1);
    else if (ev.key === "ArrowLeft") step(-1);
    else if (ev.key === "g") { show.grid = !show.grid; render(); }
    else if (ev.key === "s") { show.slots = !show.slots; render(); }
    else if (ev.key === "f") { var t = L.templates[cur]; frame = t.frames[(t.frames.indexOf(frame) + 1) % t.frames.length]; render(); }
  });
  window.addEventListener("resize", fitAll);
  fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  var hash = location.hash.slice(1).split("/");
  if (hash[0]) openAt(hash[0], hash[1]);
})();
