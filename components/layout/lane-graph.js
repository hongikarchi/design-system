/* lane-graph.js: who did what, when, as lanes on a date axis. Adds Layout.h.laneGraph. Names no project.
   Needs layout.js and lane-graph.css. Drawn as inline SVG once the page is in the document (Layout.ready), because
   labels are measured so that they never run into each other; drawn again when the fonts have loaded.

   Restored from the example's earlier work graph (git history: components/work-graph.js before commit f34e318,
   WorkGraph.map), made generic: its data is the part's own, its colours are the category roles, its type the layout
   type roles. Kept from it: a day as wide as the events it holds, hand-over lines through two rounded bends, a forked
   attempt on a side track ending in a cross, helpers as a light dotted tick and open dots, node weight, boxed names
   for key events stepped where they would touch, short names placed wherever they are clear. New: phases as bands.

   Layout.h.laneGraph(data, { slot }) -> html
   data {
     first   "2026-11-03"                         the first day; dates below are "MM.DD" counted in its year
     lanes   [{ key, name, category }]            one row each, top down; category 1 to 12 (default: the row's number)
     phases  [{ from, to, name, go }]             bands across the lanes; go: a page id (data-go, deck.js)
     events  [{ date, lane, kind, weight, label, from, helpers, go, title }]
               lane     the key of the lane that did it
               kind     "event" (default) | "key": a boxed name over the node | "fork": an attempt that left the lane and
                        was dropped (side track, cross) | "drop": something dropped on the lane (open node, struck) |
                        "head": the last event, ringed
               weight   0 | 1 | 2: plain, large, largest (a largest key event has a filled box)
               label    a short name (about twelve letters): written by large events, under forks, in the box of keys
               from     the key of the lane it was handed over from: a line from that lane's previous event
               helpers  keys of lanes that helped: an open dot on each
               go       a page id; the node and its label lead there
               title    the longer line shown on hover
     legend  [{ kind: "handover" | "fork" | "helper" | "key", name }]   optional: a key to the marks, under the axis
     month   "월"                                 optional: the word after a month's number on the axis
   }
   Size: as wide as its box; as tall as its box when the box is taller than the graph needs (the lanes spread). */
(function (root) {
  "use strict";
  var L = root.Layout, h = L.h, NS = "http://www.w3.org/2000/svg";
  L.parts = L.parts || {};

  h.laneGraph = function (data, o) {
    o = o || {};
    return '<div class="layout-lane-graph" data-part="lane-graph"' + (o.slot ? ' data-slot="' + h.esc(o.slot) + '"' : "") + ' data-graph="' + h.esc(JSON.stringify(data)) + '"></div>';
  };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function text(parent, x, y, str, cls, attrs) {
    var t = el("text", Object.assign({ x: x, y: y, class: cls }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }
  function measure(t, str, size) {
    var w = 0;
    try { w = t.getComputedTextLength(); } catch (err) { w = 0; }
    if (!w) for (var i = 0; i < str.length; i++) w += str.charCodeAt(i) > 0x2e80 ? size * 0.96 : size * 0.56;
    return w;
  }
  function hit(a, b) { return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function px(host, role, d) { var v = parseFloat(getComputedStyle(host).getPropertyValue(role)); return isNaN(v) ? d : v; }
  function go(g, id) { if (!id) return; g.setAttribute("data-go", id); g.setAttribute("role", "button"); g.setAttribute("tabindex", "0"); }

  /* a line from one lane to another through two rounded bends */
  function hop(x0, y0, x1, y1, xm, rr) {
    if (y0 === y1) return "M" + x0 + "," + y0 + "H" + x1;
    var dir = y1 > y0 ? 1 : -1;
    rr = Math.min(rr, Math.abs(y1 - y0) / 2);
    return "M" + x0 + "," + y0 + "H" + (xm - rr) + "Q" + xm + "," + y0 + " " + xm + "," + (y0 + dir * rr) + "V" + (y1 - dir * rr) + "Q" + xm + "," + y1 + " " + (xm + rr) + "," + y1 + "H" + x1;
  }
  function circle(x, y, r) { return "M" + (x - r) + "," + y + "a" + r + "," + r + " 0 1,0 " + 2 * r + ",0a" + r + "," + r + " 0 1,0 " + -2 * r + ",0z"; }
  function cross(g, x, y, d, cat) {
    return el("path", { class: "layout-lane-graph__cross", "data-cat": cat, d: "M" + (x - d) + "," + (y - d) + "L" + (x + d) + "," + (y + d) + "M" + (x - d) + "," + (y + d) + "L" + (x + d) + "," + (y - d) }, g);
  }

  /* ---------- the model: days, slots of a day, phases ---------- */
  function prepare(data) {
    var year = +String(data.first).slice(0, 4), f = String(data.first).split("-").map(Number);
    var d0 = Math.round(Date.UTC(f[0], f[1] - 1, f[2]) / 864e5);
    function toDay(s) { var p = String(s).split(".").map(Number); return Math.round(Date.UTC(year, p[0] - 1, p[1]) / 864e5) - d0; }
    var lanes = data.lanes.map(function (l, i) { return { key: l.key, name: l.name, i: i, cat: l.category || i + 1 }; });
    var laneOf = {};
    lanes.forEach(function (l) { laneOf[l.key] = l.i; });
    var events = data.events.map(function (e, i) {
      return { src: e, n: i, day: toDay(e.date), lane: laneOf[e.lane], kind: e.kind || "event", weight: e.weight || 0,
        helpers: (e.helpers || []).map(function (k) { return laneOf[k]; }).filter(function (v) { return v != null; }),
        from: e.from != null && laneOf[e.from] != null ? laneOf[e.from] : null, label: e.label || null };
    });
    events.forEach(function (e, i) {   /* a hand-over leaves from the latest earlier event on the lane it came from */
      if (e.from == null) return;
      for (var j = i - 1; j >= 0; j--) if (events[j].lane === e.from) { e.source = events[j]; break; }
    });
    var days = events.map(function (e) { return e.day; });
    (data.phases || []).forEach(function (p) { days.push(toDay(p.from), toDay(p.to)); });
    var nDays = Math.max.apply(null, days) + 1, daySlots = [], byDay = {}, d;
    for (d = 0; d < nDays; d++) daySlots.push(1);
    /* events of one day sit side by side when their lines would cross */
    events.forEach(function (e) { (byDay[e.day] = byDay[e.day] || []).push(e); });
    Object.keys(byDay).forEach(function (k) {
      var placed = [], cur = 0;
      byDay[k].forEach(function (e) {
        var span = [e.lane].concat(e.helpers);
        if (e.from != null) span.push(e.from);
        var lo = Math.min.apply(null, span), hi = Math.max.apply(null, span);
        if (e.kind === "fork") hi = Math.max(hi, e.lane + 0.5);
        var s = cur;
        if (e.source && e.source.day === e.day) s = Math.max(s, e.source.slot + 1);
        if (e.kind === "head" && placed.length) s = Math.max(s, cur + 1);
        while (placed.some(function (p) { return p.slot === s && p.lo <= hi && lo <= p.hi; })) s++;
        e.slot = s; cur = s;
        placed.push({ slot: s, lo: lo, hi: hi });
      });
      daySlots[k] = cur + 1;
    });
    var phases = (data.phases || []).map(function (p) { return { name: p.name, go: p.go, d0: toDay(p.from), d1: toDay(p.to) }; });
    return { lanes: lanes, events: events, phases: phases, nDays: nDays, daySlots: daySlots, d0: d0 };
  }

  /* ---------- drawing ---------- */
  function draw(host) {
    var data = JSON.parse(host.getAttribute("data-graph")), m = prepare(data);
    host.textContent = "";
    var W = host.clientWidth, Hbox = host.clientHeight;
    if (!W) return;
    /* sizes from the type roles: a node and its gaps follow the size of the small type */
    var fs = px(host, "--layout-type-label", 16), fsName = px(host, "--layout-type-subhead", 20), fsNote = px(host, "--layout-type-note", 14);
    var K = fs / 11, R = { 0: 3.75 * K, 1: 7 * K, 2: 9.5 * K };
    var nameW = 0, probe = el("svg", { class: "layout-lane-graph__svg" }, host);
    m.lanes.forEach(function (l) { nameW = Math.max(nameW, measure(text(probe, 0, 0, l.name, "layout-lane-graph__lane-name"), l.name, fsName)); });
    host.removeChild(probe);
    var x0 = Math.ceil(nameW + 14 * K + fsName * 0.9), x1 = W - Math.ceil(R[2] + 4 * K);   /* room for the ring of a last node at the end */

    /* a day is as wide as the slots it holds */
    var total = 0, d, dayX = [], acc = x0;
    for (d = 0; d < m.nDays; d++) total += m.daySlots[d];
    var slotW = (x1 - x0) / total;
    for (d = 0; d < m.nDays; d++) { dayX[d] = acc; acc += m.daySlots[d] * slotW; }
    dayX[m.nDays] = acc;
    function ex(e) { return dayX[e.day] + (e.slot + 0.5) * slotW; }

    /* rows: the phase names, room for boxed names over the first lane, the lanes, room under the last, the axis */
    var forkDrop = 26 * K, hasFork = {};
    m.events.forEach(function (e) { if (e.kind === "fork") hasFork[e.lane] = true; });
    var hPhase = m.phases.length ? fsNote * 2.2 : 0, flagRoom = 3 * 23 * K, axisH = fsNote * 3.2, legendH = data.legend ? fs * 2.6 : 0;
    var gapMin = 64 * K, need = [];
    m.lanes.forEach(function (l, i) { need.push(gapMin + (hasFork[i] ? forkDrop : 0)); });
    var laneY, yFlagTop, yFlagLow, yAxis, H;
    function rows(spread) {   /* spread: room added to every lane so that the graph fills a taller box */
      var y = hPhase + flagRoom + gapMin * 0.35;
      laneY = [];
      m.lanes.forEach(function (l, i) { laneY.push(y + spread / 2); y += need[i] + spread; });
      var yLast = laneY[laneY.length - 1];
      yFlagTop = laneY[0] - 34 * K; yFlagLow = yLast + (hasFork[m.lanes.length - 1] ? forkDrop + 30 * K : 34 * K);
      yAxis = Math.max(y - spread / 2 - gapMin * 0.65 + flagRoom, yFlagLow + flagRoom - 23 * K); H = yAxis + axisH + legendH;
    }
    rows(0);
    if (Hbox > H + 1) rows((Hbox - H - 1) / m.lanes.length);

    var svg = el("svg", { class: "layout-lane-graph__svg", viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img" }, host);
    var gBand = el("g", {}, svg), gGuide = el("g", {}, svg), gLane = el("g", {}, svg), gHelp = el("g", {}, svg),
      gLink = el("g", {}, svg), gNode = el("g", {}, svg), gText = el("g", {}, svg);
    var taken = [];

    /* phases: bands, every other one on the quiet fill, the name at the head */
    m.phases.forEach(function (p, i) {
      var a = dayX[p.d0], b = dayX[Math.min(p.d1, m.nDays - 1) + 1], g = el("g", { class: "layout-lane-graph__phase" }, gBand);
      go(g, p.go);
      el("rect", { class: "layout-lane-graph__band", "data-odd": i % 2 ? "1" : null, x: a, y: 0, width: b - a, height: yAxis }, g);
      el("line", { class: "layout-lane-graph__phase-edge", x1: a, y1: 0, x2: a, y2: yAxis }, g);
      var t = text(g, a + 8 * K, fsNote * 1.25, p.name, "layout-lane-graph__phase-name");
      if (measure(t, p.name, fsNote) > b - a - 12 * K) t.setAttribute("class", "layout-lane-graph__phase-name layout-lane-graph__phase-name--tight");
      taken.push({ x0: a, x1: a + measure(t, p.name, fsNote) + 10 * K, y0: 0, y1: hPhase });
    });

    /* lanes: a name at the left, a line from the lane's first appearance to its last */
    m.lanes.forEach(function (l) {
      var ly = laneY[l.i], xs = [];
      m.events.forEach(function (e) { if (e.lane === l.i || e.helpers.indexOf(l.i) >= 0 || e.from === l.i) xs.push(ex(e)); });
      if (xs.length) el("line", { class: "layout-lane-graph__lane", "data-cat": l.cat, x1: Math.min.apply(null, xs), y1: ly, x2: Math.max.apply(null, xs), y2: ly }, gLane);
      el("path", { class: "layout-lane-graph__dot", "data-cat": l.cat, d: circle(fsName * 0.35, ly, fsName * 0.3) }, gText);
      text(gText, fsName * 0.9, ly, l.name, "layout-lane-graph__lane-name", { "dominant-baseline": "central" });
    });

    var flagsTop = [], flagsLow = [], named = [];
    m.events.forEach(function (e) {
      var x = ex(e), ly = laneY[e.lane], cat = m.lanes[e.lane].cat, r = R[e.weight] || R[0];
      if (e.helpers.length) {   /* helpers: a light dotted tick, an open dot on each helping lane */
        var ys = e.helpers.map(function (k) { return laneY[k]; });
        el("line", { class: "layout-lane-graph__help", x1: x, y1: Math.min(ly, Math.min.apply(null, ys)), x2: x, y2: Math.max(ly, Math.max.apply(null, ys)) }, gHelp);
        e.helpers.forEach(function (k) { el("circle", { class: "layout-lane-graph__helper", "data-cat": m.lanes[k].cat, cx: x, cy: laneY[k], r: 2.4 * K }, gNode); });
      }
      if (e.from != null) {   /* hand-over: from the other lane through two rounded bends */
        var xm = x - slotW / 2, rr = Math.min(8 * K, slotW / 2 - R[0]);
        if (xm - rr < x0) xm = x0 + rr;
        taken.push({ x0: xm - 4, x1: xm + 4, y0: Math.min(laneY[e.from], ly), y1: Math.max(laneY[e.from], ly) });
        el("path", { class: "layout-lane-graph__handover", "data-cat": cat, d: hop(xm - rr, laneY[e.from], x, ly, xm, Math.max(2, rr)) }, gLink);
      }
      var ny = ly;
      if (e.kind === "fork") {   /* leaves the lane, runs on a side track, ends in a cross */
        var fr = 7 * K, sub = ly + forkDrop, xa = x - r - 4 * K;
        ny = sub;
        el("path", { class: "layout-lane-graph__fork", "data-cat": cat, d: "M" + (xa - 2 * fr) + "," + ly + "Q" + (xa - fr) + "," + ly + " " + (xa - fr) + "," + (ly + fr) + "V" + (sub - fr) + "Q" + (xa - fr) + "," + sub + " " + xa + "," + sub + "H" + (x + r + 8 * K) }, gLink);
        cross(gNode, x + r + 8 * K, sub, 3.4 * K, cat);
        taken.push({ x0: xa - 2 * fr, x1: x + r + 12 * K, y0: ly, y1: sub + 4 });
        if (e.label) {
          var ft = text(gText, x, sub + r + fs * 1.15, e.label, "layout-lane-graph__fork-name", { "data-cat": cat, "text-anchor": "middle" });
          var fw = measure(ft, e.label, fs);
          taken.push({ x0: x - fw / 2, x1: x + fw / 2, y0: sub + r + 2, y1: sub + r + fs * 1.4 });
        }
      }
      var g = el("g", { class: "layout-lane-graph__node", "data-kind": e.kind, "data-weight": e.weight }, gNode);
      go(g, e.src.go);
      if (e.kind === "head") el("path", { class: "layout-lane-graph__ring", "data-cat": cat, d: circle(x, ny, r + 3.5 * K) }, g);
      el("path", { class: "layout-lane-graph__mark", "data-cat": cat, "data-open": e.kind === "fork" || e.kind === "drop" ? "1" : null, d: circle(x, ny, r) }, g);
      if (e.kind === "drop") { var dd = r + 2.5 * K; el("path", { class: "layout-lane-graph__strike", "data-cat": cat, d: "M" + (x - dd) + "," + (ny + dd) + "L" + (x + dd) + "," + (ny - dd) }, g); }
      if (e.src.title) el("title", {}, g).textContent = e.src.date + "  " + e.src.title;
      taken.push({ x0: x - r - 2, x1: x + r + 2, y0: ny - r - 2, y1: ny + r + 2 });
      if (e.kind === "key" || e.kind === "head") (e.lane >= m.lanes.length / 2 ? flagsLow : flagsTop).push({ e: e, x: x, y: ny, r: r + (e.kind === "head" ? 3.5 * K : 0), cat: cat });
      else if (e.label && e.kind !== "fork" && e.weight > 0) named.push({ e: e, x: x, y: ny, r: r });
    });

    /* boxed names: above the upper lanes and under the lower ones, stepped where they would touch */
    function flag(x, y, str, solid, cat) {
      var g = el("g", { class: "layout-lane-graph__flag", "data-solid": solid ? "1" : null, "data-cat": cat }, gText);
      var t = text(g, x, y, str, "layout-lane-graph__flag-name", { "text-anchor": "middle", "dominant-baseline": "central" });
      var w = measure(t, str, fs) + 14 * K, hh = fs * 1.6;
      g.insertBefore(el("rect", { class: "layout-lane-graph__flag-box", x: x - w / 2, y: y - hh / 2, width: w, height: hh }), t);
      return { x0: x - w / 2, x1: x + w / 2, h: hh, g: g };
    }
    [[flagsTop, -1, yFlagTop], [flagsLow, 1, yFlagLow]].forEach(function (set) {
      var levels = [];
      set[0].sort(function (a, b) { return a.x - b.x; }).forEach(function (f) {
        var fy = set[2], lv = 0, b = flag(f.x, fy, f.e.label || "", f.e.weight >= 2, f.cat);
        while (levels[lv] != null && levels[lv] > b.x0 - 6) lv++;
        if (lv) { gText.removeChild(b.g); fy = set[2] + set[1] * lv * (fs * 1.6 + 5 * K); b = flag(f.x, fy, f.e.label || "", f.e.weight >= 2, f.cat); }
        levels[lv] = b.x1;
        go(b.g, f.e.src.go);
        el("line", { class: "layout-lane-graph__leader", x1: f.x, y1: fy - set[1] * b.h / 2, x2: f.x, y2: f.y + set[1] * (f.r + 2) }, gLink);
        taken.push({ x0: b.x0, x1: b.x1, y0: fy - b.h / 2, y1: fy + b.h / 2 });
        taken.push({ x0: f.x - 2, x1: f.x + 2, y0: Math.min(fy, f.y), y1: Math.max(fy, f.y) });
      });
    });

    /* short names of large events: above the node, below, or a step further out, wherever is clear */
    named.forEach(function (nm) {
      var hgt = fs * 1.25, t = text(gText, 0, 0, nm.e.label, "layout-lane-graph__name", { "text-anchor": "middle", "dominant-baseline": "central" });
      go(t, nm.e.src.go);
      var w = measure(t, nm.e.label, fs), cx = Math.max(x0 + w / 2 + 3, Math.min(x1 - w / 2 - 3, nm.x));
      var up = nm.y - nm.r - 5 * K - hgt / 2, down = nm.y + nm.r + 5 * K + hgt / 2, step = hgt + 2 * K;
      var tries = [up, down, up - step, down + step, up - 2 * step, down + 2 * step], cy = null, i, box;
      for (i = 0; i < tries.length && cy == null; i++) {
        box = { x0: cx - w / 2 - 3, x1: cx + w / 2 + 3, y0: tries[i] - hgt / 2, y1: tries[i] + hgt / 2 };
        if (!taken.some(function (b) { return hit(b, box); })) cy = tries[i];
      }
      if (cy == null) { gText.removeChild(t); return; }   /* no clear place: the name is left out, the node and its title stay */
      t.setAttribute("x", cx); t.setAttribute("y", cy);
      taken.push({ x0: cx - w / 2 - 3, x1: cx + w / 2 + 3, y0: cy - hgt / 2, y1: cy + hgt / 2 });
    });

    /* the axis: one cell a day; the month's number on its first day */
    el("line", { class: "layout-lane-graph__axis", x1: x0, y1: yAxis, x2: x1, y2: yAxis }, gGuide);
    var prev = null, step = slotW < fsNote * 1.6 ? 2 : 1;
    for (d = 0; d < m.nDays; d++) {
      var date = new Date((m.d0 + d) * 864e5), mo = date.getUTCMonth() + 1, dd2 = date.getUTCDate(), cx2 = (dayX[d] + dayX[d + 1]) / 2;
      el("line", { class: "layout-lane-graph__tick", x1: dayX[d], y1: yAxis, x2: dayX[d], y2: yAxis + 5 }, gGuide);
      var firstOfMonth = mo !== prev; prev = mo;
      if (firstOfMonth || d % step === 0) text(gText, cx2, yAxis + fsNote * 1.3, pad2(dd2), "layout-lane-graph__day", { "text-anchor": "middle" });
      if (firstOfMonth) text(gText, dayX[d], yAxis + fsNote * 2.7, mo + (data.month || ""), "layout-lane-graph__month");
    }
    el("line", { class: "layout-lane-graph__tick", x1: x1, y1: yAxis, x2: x1, y2: yAxis + 5 }, gGuide);

    /* the key to the marks */
    if (data.legend) {
      var lx = x0, ly2 = yAxis + axisH + legendH * 0.5, cat0 = m.lanes[0].cat;
      data.legend.forEach(function (it) {
        var g = el("g", { class: "layout-lane-graph__key" }, gText), s = 9 * K;
        if (it.kind === "handover") el("path", { class: "layout-lane-graph__handover", "data-cat": cat0, d: hop(lx, ly2 - s, lx + 3 * s, ly2 + s * 0.6, lx + 1.5 * s, 5 * K) }, g);
        else if (it.kind === "fork") { el("path", { class: "layout-lane-graph__fork", "data-cat": cat0, d: "M" + lx + "," + ly2 + "H" + (lx + 2.4 * s) }, g); cross(g, lx + 2.6 * s, ly2, 3.4 * K, cat0); }
        else if (it.kind === "helper") { el("line", { class: "layout-lane-graph__help", x1: lx + 1.5 * s, y1: ly2 - s, x2: lx + 1.5 * s, y2: ly2 + s }, g); el("circle", { class: "layout-lane-graph__helper", "data-cat": cat0, cx: lx + 1.5 * s, cy: ly2 + s, r: 2.4 * K }, g); }
        else { el("rect", { class: "layout-lane-graph__flag-box", x: lx, y: ly2 - fs * 0.6, width: 3 * s, height: fs * 1.2 }, g); }
        var t = text(g, lx + 3 * s + 10 * K, ly2, it.name, "layout-lane-graph__key-name", { "dominant-baseline": "central" });
        lx += 3 * s + 10 * K + measure(t, it.name, fs) + 34 * K;
      });
    }
  }

  L.parts["lane-graph"] = function (host) {
    draw(host);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(host); });
  };
  L.laneGraph = { draw: draw };
})(window);
