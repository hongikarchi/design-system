/* layout.js: puts a page together from a template and its slots, and keeps the registry of templates.
   Names no project. Needs layout.css and parts.css.

   A template (components/templates/<id>.js) registers itself:
     Layout.template({
       id        "building"                      file name; the page gets class template-<id>
       name      "건물 쪽"                         shown to people, short
       documents "both" | "a3" | "wide"          which of the two source documents have this page type
       frames    ["a3", "wide"]                  the frames it is built for; the first is the default
       mode      "light" | "dark" | f(frame)     the page's ground
       inset     "document"                      16:9 only: the deeper side margin of the deck's document section (schedule, tables)
       furniture false                           for a page without logo, step bar and page number (cover, closing)
       header    false | f(frame)                false for a page that places its own title (the frame draws slots.title and slots.lead otherwise)
       slots     { title: "the page's title", pictures: "2 to 5 of { src, caption }", ... }   what the page takes; English
       sample    f(frame, h) -> slots            neutral content: generic words, pictures left empty (grey boxes)
       body      f(slots, frame, h) -> html      the content area; slots are placed with h.slot(name, columns, rows, html)
       bleed     f(slots, frame, h) -> html      optional: what lies behind the whole page
       mount     f(pageElement, frame)           optional: what needs the built page (measuring, drawing)
     })

   Layout.page(id, { frame, slots, mode, furniture }) -> html of one .layout-page
   Layout.ready(root)   after pages are in the document: step-bar tracks, template mounts
   Layout.fit(stage)    scales the page inside a .layout-stage to the stage's box
   Layout.h             the helpers a template's body is written with (below) */
(function (root) {
  "use strict";
  var L = root.Layout = root.Layout || {};
  L.templates = L.templates || {};
  L.order = L.order || [];
  L.template = function (def) { L.templates[def.id] = def; if (L.order.indexOf(def.id) < 0) L.order.push(def.id); };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function attrs(o) { var s = ""; for (var k in o) if (o[k] != null && o[k] !== false) s += " " + k + '="' + esc(o[k]) + '"'; return s; }

  /* ---------- helpers for templates ---------- */
  var h = L.h = {
    esc: esc,
    /* a place on the grid: cols and rows as grid lines, "1 / 5" = columns 1 to 4. Both are always written, so that a
       slot inside a slot never takes its parent's place by inheritance */
    slot: function (name, cols, rows, html, o) {
      o = o || {};
      return '<div class="layout-slot' + (o.cls ? " " + o.cls : "") + '" data-slot="' + name + '" style="--_col:' + (cols || "1 / -1") + ";--_row:" + (rows || "1 / -1") + ";" + (o.style || "") + '">' + html + "</div>";
    },
    /* a picture { src, alt, fit }; without src a grey box */
    picture: function (p, o) {
      p = p || {}; o = o || {};
      return '<div class="layout-picture' + (o.cls ? " " + o.cls : "") + '"' + attrs({ "data-fit": p.fit, "data-slot": o.slot, style: o.style }) + ">" + (p.src ? '<img src="' + esc(p.src) + '" alt="' + esc(p.alt || p.caption || "") + '">' : "") + "</div>";
    },
    /* a picture with its caption under it */
    figure: function (p, o) {
      p = p || {}; o = o || {};
      return '<figure class="layout-figure"' + attrs({ "data-slot": o.slot, style: o.style }) + ">" + h.picture(p) + (p.caption != null ? '<figcaption class="layout-caption">' + (o.mark != null ? h.mark(o.mark, o.kind) + " " : "") + esc(p.caption) + "</figcaption>" : "") + "</figure>";
    },
    /* the summary table: rows of [key, value]; o.head, o.align "start", o.rules "none", o.key (width of the key column) */
    facts: function (rows, o) {
      o = o || {};
      return '<dl class="layout-facts"' + attrs({ "data-align": o.align, "data-rules": o.rules, "data-slot": o.slot, style: o.key ? "--_key:" + o.key : null }) + ">" +
        (o.head ? '<div class="layout-facts__head">' + esc(o.head) + "</div>" : "") +
        rows.map(function (r) { return '<div class="layout-facts__row"><dt class="layout-facts__key">' + esc(r[0]) + '</dt><dd class="layout-facts__value">' + esc(r[1]) + "</dd></div>"; }).join("") + "</dl>";
    },
    mark: function (n, kind, color) { return '<i class="layout-mark"' + attrs({ "data-kind": kind, "data-draw": "numbered-mark", style: color ? "--_c:" + color : null }) + ">" + esc(n) + "</i>"; },
    /* a slot for a mark of the drawing system */
    draw: function (kind, style) { return '<span class="layout-draw" data-draw="' + kind + '"' + attrs({ style: style }) + "></span>"; },
    /* the place of a drawing, with the north arrow and the scale bar at its lower left */
    drawing: function (o) {
      o = o || {};
      return '<div class="layout-drawing"' + attrs({ "data-slot": o.slot, style: o.style }) + ">" + (o.north === false ? "" : h.draw("north-arrow")) + (o.scale === false ? "" : h.draw("scale-bar", o.north === false ? "left:16px" : null)) + (o.inner || "") + "</div>";
    },
    /* items of [name, { kind: "line" | "dot", color, width, style }] */
    legend: function (items, dir) {
      return '<div class="layout-legend"' + attrs({ "data-dir": dir }) + ">" + items.map(function (it) {
        var s = it[1] || {};
        return '<span class="layout-legend__item"><i class="layout-legend__swatch"' + attrs({ "data-kind": s.kind, style: (s.color ? "--_c:" + s.color + ";" : "") + (s.width ? "--_w:" + s.width + ";" : "") + (s.style ? "--_s:" + s.style + ";" : "") || null }) + "></i>" + esc(it[0]) + "</span>";
      }).join("") + "</div>";
    },
    /* neutral words for samples */
    words: {
      title: "쪽 제목", lead: "제목 아래 한 줄: 이 쪽이 말하는 것", head: "묶음 이름", name: "이름", line: "한 줄 설명", caption: "사진 설명", key: "항목", value: "값",
      body: function (n) { var s = []; for (var i = 0; i < (n || 2); i++) s.push("본문이 놓이는 자리입니다."); return s.join(" "); }
    },
    times: function (n, f) { var out = []; for (var i = 0; i < n; i++) out.push(f(i)); return out; }
  };

  /* ---------- furniture ---------- */
  /* f: { brand: { ink, white, label, inset }, steps: [{ name, pages: [name | { id, name }] }], at: [group, page],
          names: "current" (a long document names only the current page), number: "3/12", back: "이전", next: "다음 쪽 이름" } */
  function steps(f) {
    if (!f.steps) return "";
    var cur = f.at || [0, 0];
    return '<nav class="layout-steps"' + attrs({ "data-names": f.names }) + '><div class="layout-steps__track"><b></b></div>' + f.steps.map(function (g, gi) {
      return '<div class="layout-steps__group"' + (gi === cur[0] ? ' data-state="current"' : "") + '><span class="layout-steps__name">' + esc(g.name) + '</span><div class="layout-steps__items">' + g.pages.map(function (p, pi) {
        var st = gi === cur[0] && pi === cur[1] ? "current" : gi < cur[0] || (gi === cur[0] && pi < cur[1]) ? "done" : null;
        return '<button type="button" class="layout-steps__item"' + attrs({ "data-state": st, "data-go": p.id }) + "><i></i><span>" + esc(p.name || p) + "</span></button>";
      }).join("") + "</div></div>";
    }).join("") + "</nav>";
  }
  function brand(f) {
    var b = f.brand;
    if (!b) return "";
    return '<button type="button" class="layout-brand" data-slot="logo"' + attrs({ "aria-label": b.label, "data-go": b.go, style: b.inset ? "--_inset:" + b.inset : null }) + '><img class="layout-brand__ink" src="' + esc(b.ink) + '" alt=""><img class="layout-brand__white" src="' + esc(b.white || b.ink) + '" alt=""></button>';
  }

  L.furniture = L.furniture || {};
  L.page = function (id, o) {
    o = o || {};
    var t = L.templates[id], frame = o.frame && t.frames.indexOf(o.frame) >= 0 ? o.frame : t.frames[0];
    var s = o.slots || t.sample(frame, h), f = Object.assign({}, L.furniture, o.furniture || {});
    var mode = o.mode || (typeof t.mode === "function" ? t.mode(frame) : t.mode) || "light", bare = t.furniture === false;
    return '<section class="layout-page template-' + id + '" data-template="' + id + '" data-frame="' + frame + '" data-mode="' + mode + '"' + (bare ? ' data-furniture="none"' : "") + (t.inset ? ' data-inset="' + t.inset + '"' : "") + ">" +
      (t.bleed ? '<div class="layout-bleed">' + t.bleed(s, frame, h) + "</div>" : "") +
      (bare ? "" : brand(f) + steps(f)) +
      '<div class="layout-main">' +
      ((typeof t.header === "function" ? t.header(frame) : t.header) === false ? "" : '<header class="layout-header"><h1 class="layout-title" data-slot="title">' + esc(s.title) + "</h1>" + (s.lead ? '<p class="layout-lead" data-slot="lead">' + esc(s.lead) + "</p>" : "") + "</header>") +
      '<div class="layout-body">' + t.body(s, frame, h) + "</div></div>" +
      (bare || !f.number ? "" : '<div class="layout-page-number" data-slot="page-number">' + esc(f.number) + "</div>") +
      (f.back ? '<button type="button" class="layout-nav" data-dir="back"' + attrs({ "data-go": f.backId }) + ">" + esc(f.back) + "</button>" : "") +
      (f.next ? '<button type="button" class="layout-nav" data-dir="next"' + attrs({ "data-go": f.nextId }) + ">" + esc(f.next) + "</button>" : "") + "</section>";
  };

  /* the track of the step bar runs from the first dot to the last; its ink part ends at the current dot */
  L.track = function (page) {
    var nav = page.querySelector(".layout-steps");
    if (!nav) return;
    var dots = nav.querySelectorAll(".layout-steps__item i"), trk = nav.querySelector(".layout-steps__track"), cur = nav.querySelector('.layout-steps__item[data-state="current"] i');
    if (!dots.length) return;
    var k = page.getBoundingClientRect().width / page.offsetWidth || 1, n = nav.getBoundingClientRect(), a = dots[0].getBoundingClientRect(), z = dots[dots.length - 1].getBoundingClientRect(), c = (cur || dots[0]).getBoundingClientRect();
    trk.style.left = (a.left + a.width / 2 - n.left) / k + "px";
    trk.style.top = (a.top + a.height / 2 - n.top) / k - 1 + "px";
    trk.style.width = (z.left - a.left) / k + "px";
    trk.firstChild.style.width = (c.left - a.left) / k + "px";
  };
  L.fit = function (stage) {
    var page = stage.querySelector(".layout-page");
    if (!page) return;
    page.style.setProperty("--_k", Math.min(stage.clientWidth / page.offsetWidth, stage.clientHeight / page.offsetHeight));
  };
  L.ready = function (rootEl) {
    (rootEl || document).querySelectorAll(".layout-page").forEach(function (page) {
      L.track(page);
      var t = L.templates[page.dataset.template];
      if (t && t.mount && !page.dataset.mounted) { page.dataset.mounted = "1"; try { t.mount(page, page.dataset.frame); } catch (err) { console.error("mount of " + t.id + ": " + err.message); } }   /* one template's fault must not stop the others */
    });
  };
})(window);
