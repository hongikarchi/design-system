/* This project's page in the office's page system (components/deck.css): the work map, the phases, the decision,
   the routes and the figures. Everything shown comes from content/content.js. What is this page's own is here:
   the lane colours, the few words that name things, the names in the step bar, and the fit of a few pictures. */
(function () {
  "use strict";
  var D = window.PROCESS, Schedule = window.Schedule, WG = window.WorkGraph;
  var model = WG.prepare(D, {}), P = D.phases;

  /* lanes as decided (people ink, code grey, AI the accent, the partner blue), on the office's ink, grey and accent */
  var LANES = { hum: { color: "#16181d" }, auto: { color: "#8c929b" }, ai: { color: "#ff4d1a" }, opt: { color: "#3d6889" } };
  var LANES_DARK = { hum: { color: "#f3efe8" }, auto: { color: "#8c929b" }, ai: { color: "#ff4d1a" }, opt: { color: "#7fa6c4" } };
  var WORDS = { month: "월", dropped: "접음", forked: "접은 갈래", made: "AI가 만든 것", problem: "문제", result: "결과", back: "← 이전", more: "이 화면 보기" };
  var HEADS = { routes: "AI와 코드가 끝까지 쓰인 자리", figures: "숫자" };
  var LEGEND = [["large", "큰 일"], ["step", "일"], ["helper", "도움"], ["handover", "넘겨받음"], ["drop", "접음"], ["fork", "접은 갈래"]];
  /* pictures that must keep their edges: drawings and sheets */
  var FIT = { ai_design_1125_1: "contain", ai_design_1125_2: "contain", ai_design_1127_3: "contain", site_data_1: "contain", site_data_2: "contain", site_data_3: "contain", research_1: "contain", drawing_1: "contain", proposal_1: "contain", panel_1: "contain" };

  var decision = model.events.filter(function (e) { return e.largest && e.src.kind === "tag"; })[0];
  var STEPS = [
    { name: "전체", items: [{ id: "map", kind: "map", name: "그래프" }] },
    { name: "시기", items: [
      { id: "p12", kind: "phase", phases: [0, 1] }, { id: "p3", kind: "phase", phases: [2] }, { id: "p4", kind: "phase", phases: [3] },
      { id: "dc", kind: "decision", phases: [3, 4], name: decision.tag },
      { id: "p5", kind: "phase", phases: [4] }, { id: "p6", kind: "phase", phases: [5] }] },
    { name: "정리", items: [{ id: "rt", kind: "routes", name: "자리" }, { id: "fg", kind: "figures", name: "숫자" }] }
  ];
  var FLAT = [];
  STEPS.forEach(function (g) {
    g.items.forEach(function (it) {
      it.group = g; it.no = FLAT.length;
      if (!it.name) it.name = it.phases.map(function (i) { return P[i].short; }).join("·");
      FLAT.push(it);
    });
  });

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function laneColor(key) { return LANES[key].color; }
  function actor(key) { return D.actors.filter(function (a) { return a.key === key; })[0]; }
  function span(is) { return P[is[0]].from + " – " + P[is[is.length - 1]].to; }

  /* ---------- furniture ---------- */
  function steps(cur) {
    return '<nav class="steps"><div class="trk"><b></b></div>' + STEPS.map(function (g) {
      return '<div class="grp' + (cur.group === g ? " cur" : "") + '"><span class="gname">' + esc(g.name) + '</span><div class="items">' + g.items.map(function (it) {
        return '<button type="button" class="it' + (it === cur ? " cur" : it.no < cur.no ? " done" : "") + '" data-go="' + it.id + '"><i></i><span>' + esc(it.name) + "</span></button>";
      }).join("") + "</div></div>";
    }).join("") + "</nav>";
  }
  function page(it, title, lead, body, o) {
    o = o || {};
    var prev = FLAT[it.no - 1], next = FLAT[it.no + 1];
    return '<div class="cell" id="' + it.id + '"><section class="sl' + (o.dark ? " dark" : "") + '">' + steps(it) +
      '<div class="main"><div class="hd"><h1>' + esc(title) + '</h1><p class="lead">' + esc(lead) + '</p></div><div class="bd' + (o.foot ? " is-foot" : "") + '">' + body + "</div></div>" +
      '<div class="pno">' + (it.no + 1) + "/" + FLAT.length + "</div>" +
      (prev ? '<button type="button" class="pback" data-go="' + prev.id + '">' + WORDS.back + "</button>" : "") +
      (next ? '<button type="button" class="pnext" data-go="' + next.id + '">' + esc(next.name) + " →</button>" : "") + "</section></div>";
  }

  /* ---------- the pages ---------- */
  /* a phase, or two that follow each other: the pictures of its events in a row, each with its event under it;
     then the days of the phase as a schedule */
  function phasePage(it) {
    var is = it.phases, evs = model.events.filter(function (e) { return is.indexOf(e.phase) >= 0; });
    var pictured = evs.filter(function (e) { return e.src.pictures && e.src.pictures.length; });
    var all = pictured.reduce(function (s, e) { return s + e.src.pictures.length; }, 0) <= 5;   // a row holds five
    var col = 1, figs = "", groups = "";
    pictured.forEach(function (e) {
      var s = e.src, fork = e.kind === "fork", keys = all ? s.pictures : s.pictures.slice(0, 1);
      keys.forEach(function (k, j) {
        var p = D.pictures[k];
        figs += '<figure><button type="button" class="im' + (FIT[k] === "contain" ? " contain" : "") + '" data-n="' + e.n + '" data-i="' + j + '"><img src="assets/' + esc(p.file) + '" alt="' + esc(p.caption) + '"></button><figcaption>' + esc(p.caption) +
          (!all && s.pictures.length > 1 ? '<span class="cnt">1/' + s.pictures.length + "</span>" : "") + "</figcaption></figure>";
      });
      var title = fork ? s.message : s.short_label || e.tag || s.message;
      groups += '<div class="pgrp" style="grid-column:' + col + " / span " + keys.length + '"><h3><i class="pm" style="--c:' + laneColor(s.led_by) + '">' + e.n + "</i>" + esc(title) +
        "<small>" + esc(s.dates_shown || s.date) + "</small>" + (fork ? '<small class="is-acc">' + esc(WORDS.forked) + "</small>" : "") + "</h3>" +
        (fork && s.quote ? '<p class="say">' + esc(s.quote) + "</p>" : "") + (!fork && title !== s.message ? '<p class="what">' + esc(s.message) + "</p>" : "") +
        (fork ? "<dl>" + (s.ai_made ? "<div><dt>" + WORDS.made + "</dt><dd>" + esc(s.ai_made) + "</dd></div>" : "") + (s.problem ? "<div><dt>" + WORDS.problem + "</dt><dd>" + esc(s.problem) + "</dd></div>" : "") + "</dl>" :
          s.result ? "<dl><div><dt>" + WORDS.result + "</dt><dd>" + esc(s.result) + "</dd></div></dl>" : "") + "</div>";
      col += keys.length;
    });
    return page(it, is.map(function (i) { return P[i].title; }).join(", "), is.map(function (i) { return P[i].lead; }).join(" "),
      '<div class="prow" style="--n:' + (col - 1) + ';--ph:200px">' + figs + groups + "</div>" +
      '<h2 class="bhead" style="margin-top:22px">' + esc(span(is)) + '</h2><div class="strip" data-phases="' + is.join(",") + '"></div>');
  }
  /* the decision the page turns on: a dark page, the sentence, what was said, and the days before and after it */
  function decisionPage(it) {
    var s = decision.src;
    return page(it, s.message, s.quote ? "“" + s.quote + "”" : "",
      '<h2 class="bhead">' + esc(span(it.phases)) + '</h2><div class="strip" data-phases="' + it.phases.join(",") + '" data-mode="dark"></div>', { dark: true, foot: true });
  }
  function routesPage(it) {
    return page(it, HEADS.routes, "", '<div class="cols" style="--n:' + D.routes.length + '">' + D.routes.map(function (r) {
      return '<div class="col"><h3>' + esc(r.title) + "<small>" + esc(r.sub) + "</small></h3><ol>" + r.steps.map(function (st, i) {
        return '<li><b><i class="pm is-seq" style="--c:' + laneColor(st.by) + '">' + (i + 1) + "</i>" + esc(actor(st.by).name) + "</b><span>" + esc(st.what) + "</span></li>";
      }).join("") + "</ol></div>";
    }).join("") + "</div>");
  }
  function figuresPage(it) {
    var half = Math.ceil(D.figures.length / 2);
    function col(list) {
      return "<div><dl>" + list.map(function (f) { return "<div><dt>" + esc(f.what) + "</dt><dd>" + esc(f.value) + '</dd><dd class="note">' + esc(f.note) + "</dd></div>"; }).join("") + "</dl></div>";
    }
    return page(it, HEADS.figures, "", '<div class="facts">' + col(D.figures.slice(0, half)) + col(D.figures.slice(half)) + "</div>");
  }

  var year = D.changes_per_day.first_day.slice(0, 4);
  document.getElementById("deck").innerHTML = FLAT.map(function (it) {
    return it.kind === "map" ? page(it, D.title, year + "." + span([0, P.length - 1]), '<div id="mapHost"></div>') :
      it.kind === "phase" ? phasePage(it) : it.kind === "decision" ? decisionPage(it) : it.kind === "routes" ? routesPage(it) : figuresPage(it);
  }).join("");

  /* ---------- a pressed mark ---------- */
  var pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } document.querySelectorAll(".mk.is-on").forEach(function (m) { m.classList.remove("is-on"); }); }
  function pageOf(e, here) {
    if (e.n === decision.n && here !== "dc") return FLAT.filter(function (it) { return it.kind === "decision"; })[0];
    return FLAT.filter(function (it) { return it.kind === "phase" && it.phases.indexOf(e.phase) >= 0; })[0];
  }
  function openPop(n, mark) {
    var was = pop && pop.dataset.n === String(n);
    closePop();
    if (was) return;
    var e = model.events[n - 1], s = e.src, sl = mark.closest(".sl"), a = sl.getBoundingClientRect(), k = a.width / 1920;
    var b = mark.getBoundingClientRect(), x = (b.left + b.width / 2 - a.left) / k, y = (b.top + b.height / 2 - a.top) / k;
    var colors = sl.classList.contains("dark") ? LANES_DARK : LANES;
    var who = '<span><i style="--c:' + colors[s.led_by].color + '"></i>' + esc(actor(s.led_by).name) + "</span>" +
      (s.helped_by || []).map(function (h) { return '<span class="is-help"><i style="--c:' + colors[h].color + '"></i>' + esc(actor(h).name) + "</span>"; }).join("");
    var here = mark.closest(".cell").id, target = pageOf(e, here);
    var parts = s.parts ? D.actors.filter(function (ac) { return s.parts[ac.key]; }).map(function (ac) { return '<div><dt><i style="--c:' + colors[ac.key].color + '"></i>' + esc(ac.name) + "</dt><dd>" + esc(s.parts[ac.key]) + "</dd></div>"; }).join("") : "";
    if (s.result) parts += '<div class="is-res"><dt>' + WORDS.result + "</dt><dd>" + esc(s.result) + "</dd></div>";
    if (s.ai_made) parts += "<div><dt>" + WORDS.made + "</dt><dd>" + esc(s.ai_made) + "</dd></div>";
    if (s.problem) parts += "<div><dt>" + WORDS.problem + "</dt><dd>" + esc(s.problem) + "</dd></div>";
    pop = document.createElement("div");
    pop.className = "pop"; pop.dataset.n = n;
    pop.innerHTML = '<div class="pk"><span>' + pad2(n) + "</span><span>" + esc(s.dates_shown || s.date) + "</span>" + who + "</div><b>" + esc(s.message) + "</b>" +
      (s.quote ? '<p class="is-say">' + esc(s.quote) + "</p>" : "") + (s.body ? "<p>" + esc(s.body) + "</p>" : "") + (parts ? "<dl>" + parts + "</dl>" : "") +
      (target && target.id !== here ? '<button type="button" class="pgo" data-go="' + target.id + '">' + WORDS.more + "</button>" : "");
    sl.appendChild(pop);
    pop.style.left = (x + 18 + 420 > 1920 - 96 ? x - 18 - 420 : x + 18) + "px";
    pop.style.top = Math.max(110, Math.min(1080 - 100 - pop.offsetHeight, y - 30)) + "px";
    mark.classList.add("is-on");
  }

  /* ---------- draw ---------- */
  function drawAll() {
    closePop();
    Schedule.draw(document.getElementById("mapHost"), D, {
      lanes: LANES, words: WORDS, legend: LEGEND, onMark: openPop,
      changes: { title: "저장소에 남은 변경", ours: "삶것 쪽", partner: "opticon", colors: [LANES.hum.color, LANES.opt.color], values: [D.changes_per_day.ours, D.changes_per_day.partner] }
    });
    document.querySelectorAll(".strip").forEach(function (host) {
      var is = host.dataset.phases.split(",").map(Number), range = [P[is[0]].from, P[is[is.length - 1]].to];
      if (host.dataset.mode === "dark") return Schedule.draw(host, D, { lanes: LANES_DARK, words: WORDS, range: range, onMark: openPop });
      var fork = model.events.some(function (e) { return is.indexOf(e.phase) >= 0 && e.kind === "fork"; });
      Schedule.draw(host, D, {
        lanes: LANES, words: WORDS, range: range, head: is.length > 1 ? ["phase", "day"] : ["day"], small: true, names: "all", onMark: openPop,
        rows: [{ h: 58, y: 32 }, { h: 58, y: 32 }, { h: fork ? 94 : 58, y: 32, fork: 40 }, { h: 58, y: 32 }]
      });
    });
    // the pictures take the height that is left, so the lowest thing on a page ends on the bottom line
    document.querySelectorAll(".prow").forEach(function (row) {
      var bd = row.closest(".bd"), last = bd.lastElementChild;
      row.style.setProperty("--ph", "200px");
      var left = bd.clientHeight - (last.offsetTop + last.offsetHeight);
      row.style.setProperty("--ph", Math.max(150, Math.min(340, 200 + left)) + "px");
    });
  }

  /* ---------- turn the pages ---------- */
  var cells = Array.prototype.slice.call(document.querySelectorAll(".cell")), at = 0;
  function fit() { var k = Math.min(innerWidth / 1920, innerHeight / 1080); document.querySelectorAll(".sl").forEach(function (s) { s.style.setProperty("--k", k); }); }
  function track(cell) {
    // [K] the track runs from the first dot to the last; its ink part ends at the current dot
    var nav = cell.querySelector(".steps"), dots = nav.querySelectorAll(".it i"), trk = nav.querySelector(".trk"), k = cell.querySelector(".sl").getBoundingClientRect().width / 1920;
    var n0 = nav.getBoundingClientRect(), a = dots[0].getBoundingClientRect(), z = dots[dots.length - 1].getBoundingClientRect(), c = nav.querySelector(".it.cur i").getBoundingClientRect();
    trk.style.left = (a.left + a.width / 2 - n0.left) / k + "px";
    trk.style.top = (a.top + a.height / 2 - n0.top) / k - 1 + "px";
    trk.style.width = (z.left - a.left) / k + "px";
    trk.firstChild.style.width = (c.left - a.left) / k + "px";
  }
  function show(i) {
    at = Math.max(0, Math.min(cells.length - 1, i));
    closePop();
    cells.forEach(function (c, k) { c.classList.toggle("on", k === at); c.inert = k !== at; c.style.setProperty("--d", k - at); });
    fit(); cells.forEach(track);
    if (history.replaceState) history.replaceState(null, "", "#" + cells[at].id);
  }
  function indexOfId(id) { return cells.map(function (c) { return c.id; }).indexOf(id); }
  fit(); drawAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawAll(); show(at); });
  show(Math.max(0, indexOfId(location.hash.slice(1))));
  requestAnimationFrame(function () { requestAnimationFrame(function () { document.getElementById("deck").classList.add("is-ready"); }); });

  /* ---------- pictures ---------- */
  var lbx = document.getElementById("lbx"), lb = { keys: [], i: 0 };
  function showPic() {
    var p = D.pictures[lb.keys[lb.i]];
    lbx.querySelector("img").src = "assets/" + p.file;
    lbx.querySelector("figcaption").textContent = p.caption + (lb.keys.length > 1 ? "   " + (lb.i + 1) + "/" + lb.keys.length : "");
  }

  document.addEventListener("click", function (ev) {
    var go = ev.target.closest("[data-go]"), pic = ev.target.closest(".im[data-n]");
    if (go) { var i = indexOfId(go.dataset.go); if (i >= 0) show(i); return; }
    if (pic) { lb.keys = model.events[+pic.dataset.n - 1].src.pictures; lb.i = +pic.dataset.i; showPic(); lbx.classList.add("on"); return; }
    if (lbx.classList.contains("on")) { lbx.classList.remove("on"); return; }
    if (!ev.target.closest(".pop")) closePop();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var fwd = ev.key === "ArrowRight" || ev.key === "ArrowDown" || ev.key === "PageDown", back = ev.key === "ArrowLeft" || ev.key === "ArrowUp" || ev.key === "PageUp";
    if (ev.key === "Escape") { lbx.classList.remove("on"); closePop(); return; }
    if (lbx.classList.contains("on")) {
      // in the viewer the arrows turn the pictures of the event
      if (fwd || back) { ev.preventDefault(); lb.i = (lb.i + (fwd ? 1 : lb.keys.length - 1)) % lb.keys.length; showPic(); }
      return;
    }
    if (fwd) { ev.preventDefault(); show(at + 1); }
    else if (back) { ev.preventDefault(); show(at - 1); }
    else if (ev.key === "Home") { ev.preventDefault(); show(0); }
    else if (ev.key === "End") { ev.preventDefault(); show(cells.length - 1); }
  });
  /* the wheel turns one page per gesture */
  var wSum = 0, wAt = 0, wLock = 0;
  window.addEventListener("wheel", function (ev) {
    if (ev.ctrlKey || lbx.classList.contains("on")) return;
    ev.preventDefault();
    var now = Date.now(), d = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
    if (now < wLock) { wLock = Math.max(wLock, now + 140); return; }
    if (now - wAt > 200) wSum = 0;
    wAt = now; wSum += ev.deltaMode === 1 ? d * 40 : d;
    if (Math.abs(wSum) < 40) return;
    show(at + (wSum > 0 ? 1 : -1)); wSum = 0; wLock = now + 620;
  }, { passive: false });
  window.addEventListener("resize", function () { fit(); cells.forEach(track); });
})();
