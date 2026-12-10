/* work-graph.js
   Draws a project's work as a commit graph, from data, as inline SVG. No dependencies.

   The drawings share one vocabulary of nodes and lines:
     WorkGraph.map(host, data, options)    the whole period on one sheet, time running left to right
     WorkGraph.rail(host, data, options)   the same lanes running down beside a long page, one node per row
     WorkGraph.route(host, data, steps, options)  one chain of steps hopping between the lanes
     WorkGraph.vocab(host, name, options)  one sample of a node or line kind, for legends
     WorkGraph.mark(host, options)         a lane's own mark, alone

   Data (see examples/<project>/content/process.json):
     actors[]  { key, name }                      one lane each, in drawing order
     phases[]  { from, to, title }                dates as "MM.DD"
     events[]  { date, led_by, helped_by[], took_over_from, kind, tag, large, largest, short_label }
               kind: commit | tag | fork | drop | head
               fork = an attempt that branched off its lane and was dropped

   Lane looks come in through options.lanes: { <actor key>: { color, shape, width, dash } }.
   Units: sizes are in 1/16 rem, so 1 unit is 1px on a 1600px-wide sheet; options.scale enlarges marks and type. */
(function (root) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var R = { s: 3.75, l: 8.5, xl: 11.5 }; // node radius: plain, large, largest

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function text(parent, x, y, str, cls, attrs) {
    var t = el("text", Object.assign({ x: x, y: y, class: cls || "" }, attrs || {}), parent);
    t.textContent = str;
    // CSS sets a default fill on text, so a fill given here has to be a style, not an attribute
    if (attrs && attrs.fill) t.style.fill = attrs.fill;
    return t;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------- model ---------- */

  function prepare(data, o) {
    o = o || {};
    var year = o.year;
    if (!year && data.changes_per_day && data.changes_per_day.first_day) year = +data.changes_per_day.first_day.slice(0, 4);
    if (!year) year = new Date().getFullYear();
    function toDay(s) { var p = s.split(".").map(Number); return Math.round(Date.UTC(year, p[0] - 1, p[1]) / 864e5); }

    var lanes = data.actors.map(function (a, i) { return { key: a.key, name: a.name, i: i }; });
    var laneOf = {};
    lanes.forEach(function (l) { laneOf[l.key] = l.i; });

    var days = data.events.map(function (e) { return toDay(e.date); });
    data.phases.forEach(function (p) { days.push(toDay(p.from), toDay(p.to)); });
    var d0 = Math.min.apply(null, days), d1 = Math.max.apply(null, days);

    var events = data.events.map(function (e, i) {
      return {
        src: e, n: i + 1, date: e.date, day: toDay(e.date) - d0,
        lane: laneOf[e.led_by],
        helpers: (e.helped_by || []).map(function (k) { return laneOf[k]; }),
        from: e.took_over_from ? laneOf[e.took_over_from] : null,
        kind: e.kind, large: !!e.large, largest: !!e.largest,
        tag: e.kind === "tag" || e.kind === "head" ? e.tag : null,
        short: e.short_label || null
      };
    });
    // the event a hand-over comes from: the latest earlier event on the lane it took over from
    events.forEach(function (e, i) {
      if (e.from == null) return;
      for (var j = i - 1; j >= 0; j--) if (events[j].lane === e.from) { e.source = events[j]; break; }
    });

    // Slots: events of one day sit side by side when their lines would otherwise cross.
    // Each event covers the lanes between its node, its helpers and the lane it took over from.
    var nDays = d1 - d0 + 1, daySlots = [];
    for (var d = 0; d < nDays; d++) daySlots.push(1);
    var byDay = {};
    events.forEach(function (e) { (byDay[e.day] = byDay[e.day] || []).push(e); });
    Object.keys(byDay).forEach(function (d) {
      var placed = [], cur = 0;
      byDay[d].forEach(function (e) {
        var span = [e.lane].concat(e.helpers);
        if (e.from != null) span.push(e.from);
        var lo = Math.min.apply(null, span), hi = Math.max.apply(null, span);
        if (e.kind === "fork") hi = Math.max(hi, e.lane + 0.5); // its side track
        var s = cur;
        if (e.source && e.source.day === e.day) s = Math.max(s, e.source.slot + 1);
        if (e.kind === "head" && placed.length) s = Math.max(s, cur + 1);
        while (placed.some(function (p) { return p.slot === s && p.lo <= hi && lo <= p.hi; })) s++;
        e.slot = s; cur = s;
        placed.push({ slot: s, lo: lo, hi: hi });
      });
      daySlots[d] = cur + 1;
    });

    var phases = data.phases.map(function (p, i) {
      return { n: i + 1, title: p.title, short: p.short, from: p.from, to: p.to, d0: toDay(p.from) - d0, d1: toDay(p.to) - d0 };
    });
    events.forEach(function (e) {
      for (var i = 0; i < phases.length; i++) if (e.day >= phases[i].d0 && e.day <= phases[i].d1) { e.phase = i; break; }
    });
    return { lanes: lanes, events: events, phases: phases, nDays: nDays, daySlots: daySlots, d0: d0, toDay: toDay, year: year };
  }

  /* ---------- styles ---------- */

  var LANE_DEFAULT = { color: "var(--ink)", shape: "circle", width: 1.25, dash: null };

  function laneStyle(o, lane) {
    return Object.assign({}, LANE_DEFAULT, (o.lanes && o.lanes[lane.key]) || {});
  }
  function eventColor(o, m, e) {
    var c = o.emphasis && o.emphasis(e.src);
    if (c) return c;
    if ((e.kind === "fork" || e.kind === "drop") && o.dropColor) return o.dropColor;
    return laneStyle(o, m.lanes[e.lane]).color;
  }
  function radius(e, k) { return (e.largest ? R.xl : e.large ? R.l : R.s) * (k || 1); }

  /* ---------- vocabulary: nodes ---------- */

  function shapePath(shape, x, y, r) {
    if (shape === "square") { var a = r * 0.9; return "M" + (x - a) + "," + (y - a) + "h" + 2 * a + "v" + 2 * a + "h" + -2 * a + "z"; }
    if (shape === "diamond") { var b = r * 1.22; return "M" + x + "," + (y - b) + "L" + (x + b) + "," + y + "L" + x + "," + (y + b) + "L" + (x - b) + "," + y + "z"; }
    if (shape === "triangle") { var c = r * 1.3; return "M" + x + "," + (y - c) + "L" + (x + c * 0.92) + "," + (y + c * 0.62) + "L" + (x - c * 0.92) + "," + (y + c * 0.62) + "z"; }
    return "M" + (x - r) + "," + y + "a" + r + "," + r + " 0 1,0 " + 2 * r + ",0a" + r + "," + r + " 0 1,0 " + -2 * r + ",0z";
  }

  /* One node. kind decides fill and marks, size comes from large / largest, shape and colour from the lane.
     st: { color, shape, r, k (scale), number: true | false | "large", label (text in the node instead of the number) } */
  function node(g, x, y, e, st) {
    var k = st.k || 1, r = st.r != null ? st.r : radius(e, k), color = st.color, hollow = e.kind === "fork" || e.kind === "drop";
    var big = r >= R.l * k - 0.01, sw = 1.25 * Math.sqrt(k);
    var grp = el("g", { class: "wg-node wg-node--" + e.kind, "data-n": e.n }, g);
    if (e.kind === "head") el("path", { d: shapePath(st.shape, x, y, r + 3.5 * k), fill: "var(--paper)", stroke: color, "stroke-width": sw * 0.8 }, grp);
    el("path", { d: shapePath(st.shape, x, y, r), fill: hollow ? "var(--paper)" : color, stroke: color, "stroke-width": hollow ? sw : 0 }, grp);
    if (e.kind === "drop") { var d = r + 2.5 * k; el("path", { d: "M" + (x - d) + "," + (y + d) + "L" + (x + d) + "," + (y - d), stroke: color, "stroke-width": sw, fill: "none" }, grp); }
    var label = st.label != null ? String(st.label) : pad2(e.n);
    if (st.number !== false) {
      if (big) {
        text(grp, x, st.shape === "triangle" ? y + r * 0.3 : y, label, "wg-mono wg-num-in", { fill: hollow ? color : "var(--paper)", "font-size": r * (e.largest ? 0.92 : 1), "text-anchor": "middle", "dominant-baseline": "central" });
      } else if (st.number !== "large") {
        text(grp, x + r + 2.5 * k, y - r - 2.5 * k, label, "wg-mono wg-num wg-halo", { "font-size": 8.5 * k });
      }
    }
    return grp;
  }

  function cross(g, x, y, color, k) {
    var d = 3.25 * (k || 1);
    return el("path", { d: "M" + (x - d) + "," + (y - d) + "L" + (x + d) + "," + (y + d) + "M" + (x - d) + "," + (y + d) + "L" + (x + d) + "," + (y - d), stroke: color, "stroke-width": 1.25 * Math.sqrt(k || 1), fill: "none" }, g);
  }

  /* A boxed name on a leader line: tags. Returns the box so callers can test for overlaps. */
  function flag(g, x, y, str, o) {
    var k = o.k || 1, size = 11 * k;
    var grp = el("g", { class: "wg-flag" }, g);
    var t = text(grp, x, y, str, "wg-flag-t", { "font-size": size, "text-anchor": "middle", "dominant-baseline": "central", fill: o.solid ? "var(--paper)" : "var(--ink)" });
    var w = measure(t, str, size) + 14 * k, h = 18 * k;
    var box = el("rect", { x: x - w / 2, y: y - h / 2, width: w, height: h, fill: o.solid ? o.color : "var(--paper)", stroke: o.solid ? o.color : "var(--ink)", "stroke-width": 1 });
    grp.insertBefore(box, t);
    return { x0: x - w / 2, x1: x + w / 2, w: w, h: h, g: grp };
  }

  function measure(t, str, size) {
    var w = 0;
    try { w = t.getComputedTextLength(); } catch (err) { w = 0; }
    if (!w) { for (var i = 0; i < str.length; i++) w += str.charCodeAt(i) > 0x2e80 ? size * 0.96 : size * 0.56; }
    return w;
  }

  /* A line from one lane to another through two rounded bends, travelling along the x axis. */
  function hop(x0, y0, x1, y1, xm, rr) {
    if (y0 === y1) return "M" + x0 + "," + y0 + "H" + x1;
    var dir = y1 > y0 ? 1 : -1;
    rr = Math.min(rr, Math.abs(y1 - y0) / 2);
    return "M" + x0 + "," + y0 + "H" + (xm - rr) + "Q" + xm + "," + y0 + " " + xm + "," + (y0 + dir * rr) + "V" + (y1 - dir * rr) + "Q" + xm + "," + y1 + " " + (xm + rr) + "," + y1 + "H" + x1;
  }

  /* ---------- the map: the whole period, or a stretch of it, time running left to right ---------- */

  var MAP_DEFAULTS = {
    width: 1472,        // 92rem
    labelWidth: 124.67, // one grid column and its gutter: lane names sit here
    laneGap: 56,
    scale: 1,           // enlarges nodes, labels and the rows that hold them
    numbers: "large",   // which nodes carry their number: "large" | "all" | "none"
    labels: true,       // write short_label beside the large events that have one
    range: null,        // ["MM.DD", "MM.DD"]: draw only these days, wider
    rows: null,         // [{ above, below }] units of room above and below each lane's line; replaces laneGap
    axisTop: false,     // with rows: put the day axis above the lanes instead of below
    flags: true,        // draw the boxed names of tags; false leaves tags to the caller
    quietDay: 1,        // width of a day with no event, as a share of a day with one
    dayAlign: null,     // "start": write each day's number at the left edge of its cell, with the month on the first
    phaseHead: true,
    series: null,       // [{ values:[], startDate:"MM.DD", color, name }] bars under the axis, one value per day
    seriesTitle: null,
    seriesHeight: 56,
    onNode: null,       // function (event number, node element) called when a node is pressed
    laneFilter: false,  // true: pressing a lane's name dims the other lanes
    onLane: null        // function (lane index or null) called when a lane is brought forward or let go
  };

  /* Brings one lane forward (lane index) or lets go (null). The dimming itself is the page's style (it reads data-focus on the drawing). */
  function focusLane(svg, i) {
    if (i == null) svg.removeAttribute("data-focus"); else svg.setAttribute("data-focus", i);
    svg.querySelectorAll(".wg-lane-name").forEach(function (g) { g.setAttribute("aria-pressed", String(g.getAttribute("data-lane") === String(i))); });
  }

  function hit(a, b) { return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1; }

  function map(host, data, options) {
    var o = Object.assign({}, MAP_DEFAULTS, options || {});
    var m = prepare(data, o), K = o.scale;
    host.textContent = "";

    // the days drawn
    var dA = 0, dB = m.nDays - 1;
    if (o.range) { dA = Math.max(0, m.toDay(o.range[0]) - m.d0); dB = Math.min(m.nDays - 1, m.toDay(o.range[1]) - m.d0); }
    var evs = m.events.filter(function (e) { return e.day >= dA && e.day <= dB; });

    // a day is as wide as the events it holds; a day with none may be drawn narrower (quietDay)
    var x0 = o.labelWidth, x1 = o.width, totalSlots = 0, d, busy = {};
    evs.forEach(function (e) { busy[e.day] = true; });
    function dayW(day) { return busy[day] ? m.daySlots[day] : o.quietDay; }
    for (d = dA; d <= dB; d++) totalSlots += dayW(d);
    var slotW = (x1 - x0) / totalSlots, dayX = {}, acc = x0;
    for (d = dA; d <= dB; d++) { dayX[d] = acc; acc += dayW(d) * slotW; }
    dayX[dB + 1] = acc;
    function ex(e) { return dayX[e.day] + (e.slot + 0.5) * slotW; }

    // rows, top to bottom
    var forkDrop = 28 * K;
    var yHead = 0, hHead = 36 * K, yFlag = o.phaseHead ? hHead + 34 * K : 12 * K, yLane0 = yFlag + 50 * K;
    var laneY = [], y = yLane0, rowTop = [];
    var lanesWithFork = {};
    m.events.forEach(function (e) { if (e.kind === "fork") lanesWithFork[e.lane] = true; });
    if (o.rows) {
      // rows: [{ above, below }] in units, one per lane
      y = o.phaseHead ? hHead + 6 : o.axisTop ? 42 * K : 0;
      m.lanes.forEach(function (l, i) { rowTop.push(y); y += o.rows[i].above; laneY.push(y); y += o.rows[i].below; });
    } else {
      m.lanes.forEach(function (l, i) {
        laneY.push(y);
        y += o.laneGap + (lanesWithFork[i] ? forkDrop * 0.6 : 0);
      });
    }
    var yLast = laneY[laneY.length - 1];
    var yFlagLow = yLast + 32 * K;
    var yAxis = o.rows ? y + 2 : yFlagLow + 30 * K;
    var yBars = o.series ? yAxis + 46 * K + o.seriesHeight : o.axisTop ? yAxis + 4 : o.dayAlign === "start" ? yAxis + 22 * K : yAxis + 34 * K;
    var H = yBars + (o.series ? 6 : 0);

    var svg = el("svg", { class: "wg wg-map", viewBox: "0 0 " + o.width + " " + H, width: "100%", role: "img" }, host);
    if (o.title) { el("title", {}, svg).textContent = o.title; }
    var gGuide = el("g", { class: "wg-guides" }, svg), gLane = el("g", {}, svg), gHelp = el("g", {}, svg),
      gLink = el("g", {}, svg), gNode = el("g", {}, svg), gText = el("g", {}, svg);
    var taken = [];   // boxes that labels must keep clear of

    // phases: a short heavy tick, a number and the title; a hairline down to the axis
    var topGuide = o.phaseHead ? yHead : o.rows ? 0 : yFlag - 16 * K;
    rowTop.forEach(function (ry, i) { if (i) el("line", { x1: 0, y1: ry, x2: x1, y2: ry, stroke: "var(--line-2)", "stroke-width": 1 }, gGuide); });
    m.phases.forEach(function (p) {
      if (p.d0 < dA || p.d0 > dB) return;
      var px = dayX[p.d0], pe = dayX[Math.min(p.d1, dB) + 1];
      el("line", { x1: px, y1: o.phaseHead ? hHead : topGuide, x2: px, y2: yAxis, stroke: "var(--line)", "stroke-width": 1 }, gGuide);
      if (!o.phaseHead) return;
      el("line", { x1: px, y1: yHead, x2: px, y2: hHead, stroke: "var(--ink)", "stroke-width": 2 }, gGuide);
      text(gText, px + 9 * K, yHead + 10 * K, String(p.n), "wg-mono wg-phase-n", { "font-size": 10 * K });
      text(gText, px + 9 * K, yHead + 30 * K, p.title, "wg-phase-t", { "font-size": 12.5 * K });
      var t = text(gText, pe - 9 * K, yHead + 10 * K, p.from + " – " + p.to, "wg-mono wg-dim", { "font-size": 9.5 * K, "text-anchor": "end" });
      if (pe - px < 150 * K) t.setAttribute("visibility", "hidden");
    });
    el("line", { x1: x0, y1: topGuide, x2: x0, y2: yAxis, stroke: "var(--line)", "stroke-width": 1 }, gGuide);
    el("line", { x1: x1, y1: topGuide, x2: x1, y2: yAxis, stroke: "var(--line)", "stroke-width": 1 }, gGuide);

    // lanes: a name at the left, a line from the lane's first to its last appearance.
    // In a stretch the line runs to the edge when the lane goes on outside it.
    m.lanes.forEach(function (l) {
      var st = laneStyle(o, l), ly = laneY[l.i], xs = [], first = Infinity, last = -Infinity;
      m.events.forEach(function (e) {
        if (!(e.lane === l.i || e.helpers.indexOf(l.i) >= 0 || e.from === l.i)) return;
        first = Math.min(first, e.day); last = Math.max(last, e.day);
        if (e.day >= dA && e.day <= dB) xs.push(ex(e));
      });
      var a = first < dA ? x0 : xs.length ? Math.min.apply(null, xs) : null, b = last > dB ? x1 : xs.length ? Math.max.apply(null, xs) : null;
      if (a != null && b != null && first <= dB && last >= dA) el("line", { x1: a, y1: ly, x2: b, y2: ly, stroke: st.color, "stroke-width": st.width * Math.sqrt(K), "stroke-dasharray": st.dash, "data-lane": l.i }, gLane);
      var name = el("g", { class: "wg-lane-name", "data-lane": l.i }, gText);
      el("path", { d: shapePath(st.shape, 5 * K, ly, 4.25 * K), fill: st.color }, name);
      var nt = text(name, 18 * K, ly, l.name, "wg-lane-t", { "font-size": 13 * K, "dominant-baseline": "central" });
      if (o.laneFilter) {
        // pressing a lane's name brings that lane forward and dims the others; pressing again lets go
        var nw = measure(nt, l.name, 13 * K);
        el("line", { x1: 18 * K, y1: ly + 11 * K, x2: 18 * K + nw, y2: ly + 11 * K, class: "wg-lane-cue" }, name);
        el("rect", { x: 0, y: ly - 14 * K, width: 26 * K + nw, height: 28 * K, fill: "transparent" }, name);
        name.setAttribute("tabindex", "0"); name.setAttribute("role", "button"); name.setAttribute("aria-pressed", "false");
        var pick = function () {
          var next = svg.getAttribute("data-focus") === String(l.i) ? null : l.i;
          focusLane(svg, next);
          if (o.onLane) o.onLane(next);
        };
        name.addEventListener("click", function (ev) { ev.stopPropagation(); pick(); });
        name.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); pick(); } });
      }
    });

    // events
    var flagsTop = [], flagsLow = [], named = [], pos = {};
    evs.forEach(function (e) {
      var x = ex(e), ly = laneY[e.lane], color = eventColor(o, m, e), st = laneStyle(o, m.lanes[e.lane]), r = radius(e, K);

      // helpers: a light tick to each helping lane, an open dot where it lands
      if (e.helpers.length) {
        var ys = e.helpers.map(function (h) { return laneY[h]; });
        el("line", { x1: x, y1: Math.min(ly, Math.min.apply(null, ys)), x2: x, y2: Math.max(ly, Math.max.apply(null, ys)), stroke: "var(--mid)", "stroke-width": 0.75, "stroke-dasharray": "1 2.5", "data-lane": e.lane }, gHelp);
        e.helpers.forEach(function (h) {
          el("circle", { cx: x, cy: laneY[h], r: 2.25 * K, fill: "var(--paper)", stroke: laneStyle(o, m.lanes[h]).color, "stroke-width": 1, "data-lane": h }, gNode);
        });
      }

      // hand-over: a line that leaves the other lane and arrives at this node through two rounded bends
      if (e.from != null) {
        var xm = x - slotW / 2, rr = Math.min(8 * K, slotW / 2 - R.s);
        if (xm - rr < x0) xm = x0 + rr;
        taken.push({ x0: xm - 4, x1: xm + 4, y0: Math.min(laneY[e.from], ly), y1: Math.max(laneY[e.from], ly) });
        el("path", { d: hop(xm - rr, laneY[e.from], x, ly, xm, rr), fill: "none", stroke: color, "stroke-width": Math.max(1.25, st.width) * Math.sqrt(K), class: "wg-link", "data-lane": e.lane }, gLink);
      }

      // fork: leaves the lane, runs on a side track, ends in a cross
      var ny = ly;
      if (e.kind === "fork") {
        var fr = 7 * K, sub = ly + forkDrop, xa = x - r - 4 * K;
        ny = sub;
        el("path", {
          d: "M" + (xa - 2 * fr) + "," + ly + "Q" + (xa - fr) + "," + ly + " " + (xa - fr) + "," + (ly + fr) + "V" + (sub - fr) + "Q" + (xa - fr) + "," + sub + " " + xa + "," + sub + "H" + (x + r + 8 * K),
          fill: "none", stroke: color, "stroke-width": 1.25 * Math.sqrt(K), class: "wg-link", "data-lane": e.lane
        }, gLink);
        cross(gNode, x + r + 8 * K, sub, color, K).setAttribute("data-lane", e.lane);
        taken.push({ x0: xa - 2 * fr, x1: x + r + 12 * K, y0: ly, y1: sub + 4 });
        if (e.short && o.labels !== false) {
          var ft = text(gText, x, sub + r + 13 * K, e.short, "wg-short wg-halo", { "font-size": 11 * K, "text-anchor": "middle", fill: color, "data-lane": e.lane });
          var fw = measure(ft, e.short, 11 * K);
          taken.push({ x0: x - fw / 2, x1: x + fw / 2, y0: sub + r + 3 * K, y1: sub + r + 17 * K });
        }
      }

      var showAll = o.numbers === "all";
      var g = node(gNode, x, ny, e, { color: color, shape: st.shape, k: K, number: o.numbers === "none" ? false : showAll ? true : "large" });
      taken.push({ x0: x - r - 2, x1: x + r + 2, y0: ny - r - 2, y1: ny + r + 2 });
      pos[e.n] = { x: x, y: ny, r: r, lane: e.lane, line: ly };
      if (showAll && r < R.l * K) taken.push({ x0: x + r, x1: x + r + 16 * K, y0: ny - r - 13 * K, y1: ny - r });
      g.setAttribute("data-lane", e.lane);
      el("title", {}, g).textContent = pad2(e.n) + "  " + e.date + "  " + e.src.message;
      if (o.onNode) {
        // a wider, unseen target so small nodes are easy to hit; Tab and Enter reach it too
        el("circle", { cx: x, cy: ny, r: Math.max(r, 9 * K), fill: "transparent" }, g);
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
        g.addEventListener("click", function (ev) { ev.stopPropagation(); o.onNode(e.n, g); });
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); o.onNode(e.n, g); } });
      }

      if (e.tag && o.flags !== false) {
        var low = e.lane >= m.lanes.length / 2;
        (low ? flagsLow : flagsTop).push({ e: e, x: x, y: ny, r: r + (e.kind === "head" ? 3.5 * K : 0), color: color });
      } else if (o.labels && e.short && e.kind !== "fork") {
        named.push({ e: e, x: x, y: ny, r: r });
      }
    });

    // tags: boxed names above the upper lanes and below the lower ones, stepped where they would touch
    [[flagsTop, -1, yFlag], [flagsLow, 1, yFlagLow]].forEach(function (set) {
      var levels = [];
      set[0].sort(function (a, b) { return a.x - b.x; }).forEach(function (f) {
        // with rows a tag stands by its own lane; otherwise above the first lane or below the last
        var base = o.rows ? laneY[f.e.lane] + (set[1] < 0 ? -40 * K : 32 * K) : set[2];
        var fy = base, lv = 0, tmp = flag(gText, f.x, fy, f.e.tag, { solid: f.e.largest, color: f.color, k: K });
        while (levels[lv] != null && levels[lv] > tmp.x0 - 6) lv++;
        if (lv) { gText.removeChild(tmp.g); fy = base + set[1] * lv * 23 * K; tmp = flag(gText, f.x, fy, f.e.tag, { solid: f.e.largest, color: f.color, k: K }); }
        levels[lv] = tmp.x1;
        tmp.g.setAttribute("data-lane", f.e.lane);
        el("line", { x1: f.x, y1: fy - set[1] * 9 * K, x2: f.x, y2: f.y + set[1] * (f.r + 2), stroke: "var(--ink)", "stroke-width": 1, "data-lane": f.e.lane }, gLink);
        taken.push({ x0: tmp.x0, x1: tmp.x1, y0: fy - tmp.h / 2, y1: fy + tmp.h / 2 });
        taken.push({ x0: f.x - 2, x1: f.x + 2, y0: Math.min(fy, f.y), y1: Math.max(fy, f.y) });
      });
    });

    // short names of the large events: above the node, or below, or one step further out, wherever is clear
    named.forEach(function (nm) {
      var size = 11 * K, hgt = size * 1.25, t = text(gText, 0, 0, nm.e.short, "wg-short wg-halo", { "font-size": size, "text-anchor": "middle", "dominant-baseline": "central", "data-lane": nm.e.lane });
      var w = measure(t, nm.e.short, size), cx = Math.max(x0 + w / 2 + 3, Math.min(x1 - w / 2 - 3, nm.x));
      var up = nm.y - nm.r - 5 * K - hgt / 2, down = nm.y + nm.r + 5 * K + hgt / 2, step = hgt + 2 * K;
      var tries = [up, down, up - step, down + step, up - 2 * step], cy = up;
      for (var i = 0; i < tries.length; i++) {
        var box = { x0: cx - w / 2 - 3, x1: cx + w / 2 + 3, y0: tries[i] - hgt / 2, y1: tries[i] + hgt / 2 };
        if (!taken.some(function (b) { return hit(b, box); })) { cy = tries[i]; break; }
      }
      t.setAttribute("x", cx); t.setAttribute("y", cy);
      taken.push({ x0: cx - w / 2 - 3, x1: cx + w / 2 + 3, y0: cy - hgt / 2, y1: cy + hgt / 2 });
    });

    // axis: one cell per day, wider where a day holds more than one slot
    var ay = o.axisTop ? 30 * K : yAxis, tick = o.axisTop ? -5 : 5;
    el("line", { x1: x0, y1: ay, x2: x1, y2: ay, stroke: "var(--ink)", "stroke-width": 1 }, gGuide);
    var prevMonth = null;
    for (d = dA; d <= dB; d++) {
      var date = new Date((m.d0 + d) * 864e5), mo = date.getUTCMonth() + 1, dd = date.getUTCDate(), cx = (dayX[d] + dayX[d + 1]) / 2;
      el("line", { x1: dayX[d], y1: ay, x2: dayX[d], y2: ay + tick, stroke: "var(--ink)", "stroke-width": 1 }, gGuide);
      var first = mo !== prevMonth; prevMonth = mo;
      if (o.axisTop) text(gText, cx, ay - 9 * K, (first ? mo + "." : "") + pad2(dd), "wg-mono wg-day", { "font-size": 9.5 * Math.sqrt(K), "text-anchor": "middle" });
      else if (o.dayAlign === "start") text(gText, dayX[d] + 5, ay + 14 * K, (first ? mo + "." : "") + pad2(dd), "wg-mono wg-day", { "font-size": 9.5 * Math.sqrt(K) });
      else {
        text(gText, cx, ay + 15 * K, pad2(dd), "wg-mono wg-day", { "font-size": 9 * Math.sqrt(K), "text-anchor": "middle" });
        if (first) text(gText, dayX[d], ay + 31 * K, mo + (o.monthWord || ""), "wg-month", { "font-size": 11 * K });
      }
    }
    el("line", { x1: x1, y1: ay, x2: x1, y2: ay + tick, stroke: "var(--ink)", "stroke-width": 1 }, gGuide);

    // bars under the axis: one value per day and series
    if (o.series) {
      var max = 0, maxAt = null;
      o.series.forEach(function (s, si) {
        s.offset = m.toDay(s.startDate) - m.d0;
        s.values.forEach(function (v, i) { if (v > max) { max = v; maxAt = { si: si, d: i + s.offset }; } });
      });
      var bw = Math.min(8, slotW * 0.28), n = o.series.length;
      el("line", { x1: x0, y1: yBars, x2: x1, y2: yBars, stroke: "var(--line)", "stroke-width": 1 }, gGuide);
      o.series.forEach(function (s, si) {
        s.values.forEach(function (v, i) {
          var dIdx = i + s.offset;
          if (!v || dIdx < dA || dIdx > dB) return;
          var c = (dayX[dIdx] + dayX[dIdx + 1]) / 2, h = Math.max(1, v / max * o.seriesHeight);
          var bx = c - (n * bw + (n - 1)) / 2 + si * (bw + 1);
          el("rect", { x: bx, y: yBars - h, width: bw, height: h, fill: s.color }, gNode);
          if (maxAt.si === si && maxAt.d === dIdx) text(gText, bx + bw / 2, yBars - h - 5, String(v), "wg-mono wg-peak", { "font-size": 9 * K, "text-anchor": "middle" });
        });
      });
      if (o.seriesTitle) text(gText, 0, yBars - o.seriesHeight + 9, o.seriesTitle, "wg-series-t", { "font-size": 11 * Math.sqrt(K) });
      o.series.forEach(function (s, si) {
        var sy = yBars - o.seriesHeight + 30 + si * 17;
        el("rect", { x: 0, y: sy - 4, width: 7, height: 7, fill: s.color }, gText);
        text(gText, 13, sy, s.name, "wg-series-n", { "font-size": 10.5 * Math.sqrt(K), "dominant-baseline": "central" });
      });
    }
    return { model: m, svg: svg, height: H, nodes: pos, x0: x0, x1: x1, slotW: slotW, laneY: laneY, yAxis: yAxis, dayX: dayX, days: [dA, dB] };
  }

  /* ---------- the rail: the lanes running down beside a long page ---------- */

  var RAIL_DEFAULTS = {
    laneX: null,        // x of each lane, in units; default spreads them over the width
    reach: 249.33,      // where a row's leader ends: the start of the third grid column
    forkAside: 30,
    scale: 1,
    names: false,       // write the lane names at the top of the rail
    whole: false        // true: every lane runs the whole height; false: from its first to its last row
  };

  /* Where each lane stands, in units. The caller can place lane names over the rail with this. */
  function railLanes(data, options) {
    var o = Object.assign({}, RAIL_DEFAULTS, options || {});
    if (o.laneX) return o.laneX;
    var forked = {}, xs = [], x = 20, gap = 48;
    data.events.forEach(function (e) { if (e.kind === "fork") forked[e.led_by] = true; });
    data.actors.forEach(function (a) { xs.push(x); x += gap + (forked[a.key] ? o.forkAside * 0.8 : 0); });
    return xs;
  }

  /* rows: [{ n: event number, anchor: element whose middle the node sits at, row: the row element }] */
  function rail(host, data, options) {
    var o = Object.assign({}, RAIL_DEFAULTS, options || {});
    var m = prepare(data, o), K = o.scale;
    host.textContent = "";
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize), u = rem / 16;
    var box = host.getBoundingClientRect(), Hpx = box.height, H = Hpx / u, W = o.reach;
    var laneX = railLanes(data, o);

    var svg = el("svg", { class: "wg wg-rail", viewBox: "0 0 " + W + " " + H, width: W * u, height: Hpx }, host);
    var gGuide = el("g", {}, svg), gLane = el("g", {}, svg), gLink = el("g", {}, svg), gNode = el("g", {}, svg), gText = el("g", {}, svg);

    // where each row's node sits
    var top = box.top, rows = (o.rows || []).map(function (row) {
      var e = m.events[row.n - 1], a = row.anchor.getBoundingClientRect(), rb = row.row.getBoundingClientRect();
      return { e: e, y: ((a.top + a.bottom) / 2 - top) / u, yEnd: (rb.bottom - top) / u, mark: row.mark !== false };
    });

    // lanes: from the first row a lane takes part in to the last, or the whole height
    m.lanes.forEach(function (l) {
      var st = laneStyle(o, l), lx = laneX[l.i], ys = [];
      rows.forEach(function (r) { if (r.e.lane === l.i || r.e.helpers.indexOf(l.i) >= 0 || r.e.from === l.i) ys.push(r.y); });
      var y0 = o.whole || !ys.length ? (o.names ? 44 : 0) : Math.min.apply(null, ys), y1 = o.whole || !ys.length ? H : Math.max.apply(null, ys);
      if (o.names) {
        text(gText, lx, 10, l.name, "wg-lane-t", { "font-size": 11.5, "text-anchor": lx < 30 ? "start" : "middle", dx: lx < 30 ? -5 : 0 });
        el("line", { x1: lx, y1: 20, x2: lx, y2: 44, stroke: st.color, "stroke-width": st.width, "stroke-dasharray": "2 4" }, gLane);
      }
      el("line", { x1: lx, y1: y0, x2: lx, y2: y1, stroke: st.color, "stroke-width": st.width * Math.sqrt(K), "stroke-dasharray": st.dash }, gLane);
    });

    rows.forEach(function (row) {
      if (!row.mark) return;
      var e = row.e, y = row.y;
      var lx = laneX[e.lane], color = eventColor(o, m, e), st = laneStyle(o, m.lanes[e.lane]), r = radius(e, K), nx = lx, sw = 1.25 * Math.sqrt(K);

      if (e.kind === "fork") {
        // leaves the lane above the row, runs beside the row's content, ends in a cross where the row ends
        var fr = 9, sx = lx + o.forkAside, ym = y - r - 12, end = Math.max(y + r + 22, row.yEnd - (o.forkEnd != null ? o.forkEnd : 34));
        nx = sx;
        el("path", { d: "M" + lx + "," + (ym - fr) + "Q" + lx + "," + ym + " " + (lx + fr) + "," + ym + "H" + (sx - fr) + "Q" + sx + "," + ym + " " + sx + "," + (ym + fr) + "V" + end, fill: "none", stroke: color, "stroke-width": sw }, gLink);
        cross(gNode, sx, end, color, K);
      }
      if (e.from != null) {
        var fx = laneX[e.from], dir = lx > fx ? 1 : -1, rr = 9, yb = y - r - 12;
        el("path", { d: "M" + fx + "," + (yb - rr) + "Q" + fx + "," + yb + " " + (fx + dir * rr) + "," + yb + "H" + (lx - dir * rr) + "Q" + lx + "," + yb + " " + lx + "," + (yb + rr) + "V" + y, fill: "none", stroke: color, "stroke-width": Math.max(1.25, st.width) * Math.sqrt(K) }, gLink);
      }

      // leader from the node to the row's number
      el("line", { x1: nx + r + 5, y1: y, x2: W - 8, y2: y, stroke: "var(--ink-3)", "stroke-width": 0.75, "stroke-dasharray": "1 3.5" }, gGuide);

      e.helpers.forEach(function (h) {
        el("circle", { cx: laneX[h], cy: y, r: 2.75 * K, fill: "var(--paper)", stroke: laneStyle(o, m.lanes[h]).color, "stroke-width": 1 }, gNode);
      });
      node(gNode, nx, y, e, { color: color, shape: st.shape, k: K, number: "large" });
    });
    return { model: m, svg: svg, laneX: laneX };
  }

  /* ---------- a route: one chain of steps hopping between the lanes ---------- */

  /* steps: [{ by: <actor key> }]. Step i stands at xs[i] (units) or is spread over the width.
     Lanes are drawn as faint tracks; the chain is drawn in the colour of the lane it arrives on. */
  function route(host, data, steps, options) {
    var o = Object.assign({ width: 1472, labelWidth: 249.33, laneGap: 56, scale: 1.35, xs: null, names: true }, options || {});
    var K = o.scale, lanes = data.actors.map(function (a, i) { return { key: a.key, name: a.name, i: i }; });
    var laneOf = {}; lanes.forEach(function (l) { laneOf[l.key] = l.i; });
    host.textContent = "";
    var padY = 16 * K, H = padY * 2 + o.laneGap * (lanes.length - 1), r = R.l * K;
    var svg = el("svg", { class: "wg wg-route", viewBox: "0 0 " + o.width + " " + H, width: "100%", role: "img" }, host);
    var stepW = (o.width - o.labelWidth) / steps.length;
    function sx(i) { return o.xs ? o.xs[i] : o.labelWidth + i * stepW + r; }
    function ly(i) { return padY + i * o.laneGap; }

    lanes.forEach(function (l) {
      var st = laneStyle(o, l);
      el("line", { x1: o.labelWidth, y1: ly(l.i), x2: o.width, y2: ly(l.i), stroke: "var(--line)", "stroke-width": 1 }, svg);
      if (!o.names) return;
      el("path", { d: shapePath(st.shape, 5 * K, ly(l.i), 4.25 * K), fill: st.color }, svg);
      text(svg, 18 * K, ly(l.i), l.name, "wg-lane-t", { "font-size": 13 * K, "dominant-baseline": "central" });
    });
    var gLink = el("g", {}, svg), gNode = el("g", {}, svg);
    steps.forEach(function (s, i) {
      var l = lanes[laneOf[s.by]], st = laneStyle(o, l), x = sx(i), y = ly(l.i);
      if (i > 0) {
        var p = steps[i - 1], px = sx(i - 1), py = ly(laneOf[p.by]);
        el("path", { d: hop(px, py, x, y, x - Math.max(r + 14 * K, (x - px) * 0.22), 10 * K), fill: "none", stroke: st.color, "stroke-width": 1.5 * Math.sqrt(K) }, gLink);
      }
      node(gNode, x, y, { n: i + 1, kind: "commit" }, { color: st.color, shape: st.shape, r: r, k: K, label: i + 1 });
    });
    return svg;
  }

  /* ---------- legend samples ---------- */

  /* Draws one sample: a stretch of lane with the named mark on it.
     name: commit | large | largest | tag | head | drop | fork | handover | helper
     options.compact draws a small one for a single-line legend. */
  function vocab(host, name, options) {
    var o = Object.assign({ color: "var(--ink)", color2: "var(--ink)", dropColor: null, shape: "circle", tag: "", n: 1, compact: false }, options || {});
    host.textContent = "";
    var two = name === "handover" || name === "helper" || name === "fork";
    var W = o.compact ? 56 : 100, H = o.compact ? 30 : 64, gap = o.compact ? 16 : 30;
    var y = name === "tag" ? H - 20 : two ? (H - gap) / 2 : H / 2, mid = W / 2;
    var svg = el("svg", { class: "wg wg-vocab", viewBox: "0 0 " + W + " " + H, width: (W / 16) + "rem", height: (H / 16) + "rem" }, host);
    var c = o.color, dc = o.dropColor || c, e = { n: o.n, kind: "commit" }, big = o.compact ? 6 : R.l;
    el("line", { x1: 0, y1: y, x2: W, y2: y, stroke: name === "drop" || name === "fork" ? dc : c, "stroke-width": 1.25 }, svg);
    if (name === "commit") node(svg, mid, y, e, { color: c, shape: o.shape, r: R.s, number: false });
    if (name === "large") node(svg, mid, y, e, { color: c, shape: o.shape, r: big, number: o.compact ? false : true });
    if (name === "largest") node(svg, mid, y, Object.assign({ largest: true }, e), { color: c, shape: o.shape, r: R.xl });
    if (name === "head") node(svg, mid, y, { n: o.n, kind: "head" }, { color: c, shape: o.shape, r: o.compact ? 6 : R.xl, number: o.compact ? false : true });
    if (name === "drop") node(svg, mid, y, { n: o.n, kind: "drop" }, { color: dc, shape: o.shape, r: R.s, number: false });
    if (name === "tag") {
      el("line", { x1: mid, y1: 23, x2: mid, y2: y - R.s - 2, stroke: "var(--ink)", "stroke-width": 1 }, svg);
      flag(svg, mid, 14, o.tag, { solid: false });
      node(svg, mid, y, e, { color: c, shape: o.shape, r: R.s, number: false });
    }
    if (name === "fork") {
      var sub = y + gap, r = o.compact ? 4.5 : R.l, x = mid + 4, xa = x - r - 4, fr = Math.min(7, gap / 2);
      el("path", { d: "M" + (xa - 2 * fr) + "," + y + "Q" + (xa - fr) + "," + y + " " + (xa - fr) + "," + (y + fr) + "V" + (sub - fr) + "Q" + (xa - fr) + "," + sub + " " + xa + "," + sub + "H" + (x + r + 8), fill: "none", stroke: dc, "stroke-width": 1.25 }, svg);
      cross(svg, x + r + 8, sub, dc);
      node(svg, x, sub, { n: o.n, kind: "fork" }, { color: dc, shape: o.shape, r: r, number: o.compact ? false : true });
    }
    if (name === "handover") {
      var y2 = y + gap, xm = W * 0.44, x2 = W * 0.62;
      el("line", { x1: x2, y1: y2, x2: W, y2: y2, stroke: o.color2, "stroke-width": 1.25 }, svg);
      el("path", { d: hop(xm - 8, y, x2, y2, xm, 8), fill: "none", stroke: o.color2, "stroke-width": 1.25 }, svg);
      node(svg, W * 0.2, y, e, { color: c, shape: o.shape, r: R.s, number: false });
      node(svg, x2, y2, e, { color: o.color2, shape: o.shape2 || o.shape, r: R.s, number: false });
    }
    if (name === "helper") {
      var y3 = y + gap;
      el("line", { x1: 0, y1: y3, x2: W, y2: y3, stroke: o.color2, "stroke-width": 1.25 }, svg);
      el("line", { x1: mid, y1: y, x2: mid, y2: y3, stroke: "var(--mid)", "stroke-width": 0.75, "stroke-dasharray": "1 2.5" }, svg);
      el("circle", { cx: mid, cy: y3, r: 2.5, fill: "var(--paper)", stroke: o.color2, "stroke-width": 1 }, svg);
      node(svg, mid, y, e, { color: c, shape: o.shape, r: R.s, number: false });
    }
    return svg;
  }

  /* A lane's own mark, alone: for legends and tables. size in units. */
  function mark(host, options) {
    var o = Object.assign({ color: "var(--ink)", shape: "circle", size: 4.25 }, options || {});
    var s = o.size * 2 + 3.5, svg = el("svg", { class: "wg wg-mark", viewBox: "0 0 " + s + " " + s, width: (s / 16) + "rem", height: (s / 16) + "rem" }, host);
    el("path", { d: shapePath(o.shape, s / 2, s / 2, o.size), fill: o.hollow ? "var(--paper)" : o.color, stroke: o.color, "stroke-width": o.hollow ? 1.25 : 0 }, svg);
    return svg;
  }

  root.WorkGraph = { map: map, rail: rail, railLanes: railLanes, route: route, vocab: vocab, mark: mark, prepare: prepare, focusLane: focusLane };
})(window);
