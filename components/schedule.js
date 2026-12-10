/* schedule.js
   A project's work drawn as the office draws a schedule: a head of months, phases and days, one row per lane,
   and in the rows the events as numbered marks on the lane's line. Needs work-graph.js (for its model) and deck.css.
   Names no project.

   Schedule.draw(host, data, options) -> { el, svg, nodes }
     data     as WorkGraph.prepare reads it (actors, phases, events), plus changes_per_day for the last row
     options  lanes     { key: { color } }
              range     [from, to] as "MM.DD", or null for all days
              head      which head rows to draw, of "month", "phase", "day"
              rows      per lane { h, y, labels: "below" | "above" | "side", fork } in px: row height, the line's height in it,
                        where names go, and how far under the line a dropped attempt runs
              small     lane names on the small step (a strip under other content)
              names     "short": only large events are named, by their short name. "all": every event, beside its mark
              changes   { title, ours, partner, colors: [c1, c2], values: [[...], [...]] } or null
              legend    [[kind, word]] of large, step, helper, handover, drop, fork; or null
              words     { month, dropped, forked }
              onMark(n, markElement), onLane(i or null) */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var R = 8, RS = 3.25, EDGE = 1.3, LEAD = 0.8, LINE = 1.5;   // mark 16, stage point, mark edge 0.8 pt, leader 0.5 pt, lane line

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function px(v) { return Math.round(v) + 0.5; }
  function cross(g, x, y, color, lane) {
    var a = 3.5;
    el("path", { d: "M" + (x - a) + "," + (y - a) + "L" + (x + a) + "," + (y + a) + "M" + (x - a) + "," + (y + a) + "L" + (x + a) + "," + (y - a), stroke: color, "stroke-width": EDGE, fill: "none", "data-lane": lane }, g);
  }

  /* a white ground behind a word, so the lines that pass there do not cut it */
  function ground(t, lane) {
    var b = t.getBBox(), r = el("rect", { class: "lb-bg", x: b.x - 4, y: b.y, width: b.width + 8, height: b.height, "data-lane": lane }, null);
    t.parentNode.insertBefore(r, t);
  }

  var MAP_ROWS = [{ h: 128, y: 70, labels: "below", tags: [20, 40] }, { h: 92, y: 32, labels: "below" }, { h: 142, y: 58, labels: "above", fork: 36 }, { h: 92, y: 58, labels: "below", tags: [20] }];

  function draw(host, data, options) {
    var o = Object.assign({ lanes: {}, range: null, head: ["month", "phase", "day"], rows: MAP_ROWS, small: false, names: "short", changes: null, legend: null, words: {} }, options || {});
    var W = Object.assign({ month: "월", dropped: "접음", forked: "접은 갈래" }, o.words);
    var m = root.WorkGraph.prepare(data, {});
    function color(i) { var l = o.lanes[m.lanes[i].key]; return (l && l.color) || "var(--ink)"; }

    var dA = 0, dB = m.nDays - 1;
    if (o.range) { dA = Math.max(0, m.toDay(o.range[0]) - m.d0); dB = Math.min(m.nDays - 1, m.toDay(o.range[1]) - m.d0); }
    var evs = m.events.filter(function (e) { return e.day >= dA && e.day <= dB; });
    var d, total = 0, cols = [];
    for (d = dA; d <= dB; d++) { total += m.daySlots[d]; cols.push(m.daySlots[d] + "fr"); }
    function date(day) { var t = new Date((m.d0 + day) * 864e5); return { mo: t.getUTCMonth() + 1, dd: t.getUTCDate() }; }

    // ----- the head: months, phases, days -----
    var hq = "", hm = "", months = [], wide = o.head.indexOf("phase") < 0;
    for (d = dA; d <= dB; d++) {
      var dt = date(d), first = d === dA || dt.dd === 1;
      if (first) months.push({ mo: dt.mo, n: 0 });
      months[months.length - 1].n++;
      hm += '<span' + (first ? ' class="y0"' : "") + ">" + (wide && first ? dt.mo + "." : "") + pad2(dt.dd) + "</span>";
    }
    var hy = months.map(function (mo) { return '<span style="grid-column:span ' + mo.n + '">' + mo.mo + esc(W.month) + "</span>"; }).join("");
    m.phases.forEach(function (p) {
      var a = Math.max(p.d0, dA), b = Math.min(p.d1, dB);
      if (a > b) return;
      hq += '<span style="grid-column:' + (a - dA + 1) + " / " + (b - dA + 2) + '"><b>' + p.n + "</b>" + esc(p.title) + "</span>";
    });
    var head = "";
    if (o.head.indexOf("month") >= 0) head += '<div class="sgy">' + hy + "</div>";
    if (o.head.indexOf("phase") >= 0) head += '<div class="sgq">' + hq + "</div>";
    if (o.head.indexOf("day") >= 0) head += '<div class="sgm' + (o.head.indexOf("phase") < 0 ? " wide" : "") + '">' + hm + "</div>";

    // ----- the rows -----
    var rows = m.lanes.map(function (l, i) {
      var r = o.rows[i];
      return '<div class="sgr' + (o.small ? " sm" : "") + '" data-lane="' + i + '" style="--h:' + r.h + "px;--y:" + r.y + 'px"><button type="button" class="sgn" data-lane="' + i + '" aria-pressed="false" style="--c:' + color(i) + '"><i></i>' + esc(l.name) + '</button><div class="sgt"></div></div>';
    }).join("");
    var ch = o.changes, chH = 72;
    if (ch) {
      rows += '<div class="sgs"><span>' + esc(ch.title) + "</span></div>" +
        '<div class="sgr" style="--h:' + chH + 'px"><div class="sgk"><span><i style="--c:' + ch.colors[0] + '"></i>' + esc(ch.ours) + '</span><span><i style="--c:' + ch.colors[1] + '"></i>' + esc(ch.partner) + '</span></div><div class="sgt"></div></div>';
    }
    host.innerHTML = '<div class="sg" style="--cols:' + cols.join(" ") + '"><div class="sgh"><div></div><div>' + head + '</div></div><div class="sgw">' + rows + "</div>" +
      (o.legend ? '<div class="sglg"></div>' : "") + "</div>";
    var sg = host.firstChild, sgw = sg.querySelector(".sgw"), tracks = sgw.querySelectorAll(".sgt");
    var PW = tracks[0].clientWidth, PH = sgw.clientHeight, slotW = PW / total;
    var svg = el("svg", { class: "sgx", width: PW, height: PH, viewBox: "0 0 " + PW + " " + PH }, null);
    sgw.appendChild(svg);

    var dayX = {}, acc = 0;
    for (d = dA; d <= dB; d++) { dayX[d] = acc; acc += m.daySlots[d] * slotW; }
    dayX[dB + 1] = acc;
    function ex(e) { return dayX[e.day] + (e.slot + 0.5) * slotW; }
    var rowTop = [], lineY = [], t = 0;
    m.lanes.forEach(function (l, i) { rowTop.push(t); lineY.push(t + o.rows[i].y); t += o.rows[i].h; });
    var lanesH = t;

    var gGrid = el("g", {}, svg), gLane = el("g", {}, svg), gLink = el("g", {}, svg), gLead = el("g", {}, svg), gMark = el("g", {}, svg), gText = el("g", {}, svg);

    // grid: a hairline at every day, a darker one where a phase or a month begins [S] .sgt, i.y
    for (d = dA + 1; d <= dB; d++) {
      var strong = date(d).dd === 1 || m.phases.some(function (p) { return p.d0 === d; });
      el("line", { x1: px(dayX[d]), y1: 0, x2: px(dayX[d]), y2: PH, stroke: strong ? "var(--tl)" : "var(--line)", "stroke-width": 1 }, gGrid);
    }

    // lanes: a line from a lane's first to its last appearance
    m.lanes.forEach(function (l) {
      var xs = [], first = Infinity, last = -Infinity;
      m.events.forEach(function (e) {
        if (!(e.lane === l.i || e.helpers.indexOf(l.i) >= 0 || e.from === l.i)) return;
        first = Math.min(first, e.day); last = Math.max(last, e.day);
        if (e.day >= dA && e.day <= dB) xs.push(ex(e));
      });
      if (!(first <= dB && last >= dA)) return;
      var a = first < dA ? 0 : Math.min.apply(null, xs), b = last > dB ? PW : Math.max.apply(null, xs);
      el("line", { x1: a, y1: lineY[l.i], x2: b, y2: lineY[l.i], stroke: color(l.i), "stroke-width": LINE, "data-lane": l.i }, gLane);
    });

    // events
    var pos = {}, wants = [];   // wants: names and tags to place once the marks are drawn
    evs.forEach(function (e) {
      var s = e.src, x = ex(e), ly = lineY[e.lane], c = color(e.lane), row = o.rows[e.lane], y = ly, fork = e.kind === "fork";

      if (e.helpers.length) {
        var ys = e.helpers.map(function (h) { return lineY[h]; }).concat([ly]);
        el("line", { x1: x, y1: Math.min.apply(null, ys), x2: x, y2: Math.max.apply(null, ys), stroke: "var(--faint)", "stroke-width": LEAD, "data-lane": e.lane }, gLead);
        e.helpers.forEach(function (h) { el("circle", { cx: x, cy: lineY[h], r: RS, fill: "var(--paper, #fff)", stroke: color(h), "stroke-width": EDGE, "data-lane": h }, gMark); });
      }
      if (e.from != null) {
        var fy = lineY[e.from], rr = 7, xm = Math.max(rr, x - slotW / 2), dir = ly > fy ? 1 : -1;
        el("path", { d: "M" + (xm - rr) + "," + fy + "Q" + xm + "," + fy + " " + xm + "," + (fy + dir * rr) + "V" + (ly - dir * rr) + "Q" + xm + "," + ly + " " + (xm + rr) + "," + ly + "H" + x, fill: "none", stroke: c, "stroke-width": LINE, "data-lane": e.lane }, gLink);
      }
      if (fork) {
        var fr = 7, xa = x - R - 5;
        y = ly + (row.fork || 30);
        el("path", { d: "M" + (xa - 2 * fr) + "," + ly + "Q" + (xa - fr) + "," + ly + " " + (xa - fr) + "," + (ly + fr) + "V" + (y - fr) + "Q" + (xa - fr) + "," + y + " " + xa + "," + y + "H" + (x + R + 9), fill: "none", stroke: c, "stroke-width": LINE, "data-lane": e.lane }, gLink);
        cross(gMark, x + R + 9, y, c, e.lane);
      }
      if (s.kind === "drop") cross(gMark, x + R + 8, y, c, e.lane);

      var g = el("g", { class: "mk", "data-n": e.n, "data-lane": e.lane, tabindex: 0, role: "button", "aria-label": pad2(e.n) + " " + e.date + " " + s.message }, gMark);
      el("circle", { class: "mk-ring", cx: x, cy: y, r: R + 3.5 }, g);
      el("circle", { cx: x, cy: y, r: e.large ? R : R - EDGE / 2, fill: e.large ? c : "var(--paper, #fff)", stroke: e.large ? "none" : c, "stroke-width": EDGE }, g);
      el("text", { class: "mk-n", x: x, y: y + 0.5, style: "fill:" + (e.large ? "var(--paper, #fff)" : "var(--ink)") }, g).textContent = e.n;
      el("title", {}, g).textContent = pad2(e.n) + "  " + e.date + "  " + s.message;
      pos[e.n] = { x: x, y: y, line: ly, lane: e.lane };

      if (o.names === "all") {
        // every event is named beside its mark; a tag leads its name, in bold
        var only = e.tag && s.message === e.tag, lead = e.tag && s.message.indexOf(e.tag) !== 0 ? e.tag : null;
        var name = fork || (e.large && e.short && !e.tag) ? e.short : s.message;
        wants.push({ e: e, x: x, y: y, zone: "side", text: only ? null : name, tag: only ? e.tag : lead, note: s.kind === "drop" ? W.dropped : fork ? W.forked : null });
      } else {
        if (e.tag) wants.push({ e: e, x: x, y: y, zone: "tag", text: e.tag, key: e.largest });
        if (fork) wants.push({ e: e, x: x, y: y, zone: "fork", text: e.short || s.message });
        else if (e.large && e.short && !e.tag) wants.push({ e: e, x: x, y: y, zone: row.labels, text: e.short });
      }
    });

    // names and tags: each on the first tier where it touches no other of its row; the second tier takes a leader
    var taken = {};
    wants.sort(function (a, b) { return a.x - b.x; }).forEach(function (w) {
      var e = w.e, row = o.rows[e.lane], top = rowTop[e.lane], ly = lineY[e.lane], c = color(e.lane);
      if (w.zone === "tag") {
        // [S] .sgl.exec: a thin line down to the event, its word beside the line at the top of the row
        var tiers = row.tags || [18], tx = el("text", { class: "lb-tag" + (w.key ? " is-key" : ""), "data-lane": e.lane }, gText);
        tx.textContent = w.text;
        var tw = tx.getComputedTextLength(), flip = w.x + 6 + tw > PW, a = flip ? w.x - 6 - tw : w.x + 6, k = 0, key = e.lane + "tag";
        taken[key] = taken[key] || [];
        while (k < tiers.length - 1 && taken[key].some(function (b) { return b.k === k && b.a < a + tw + 10 && a < b.b + 10; })) k++;
        taken[key].push({ k: k, a: a, b: a + tw });
        tx.setAttribute("x", a); tx.setAttribute("y", top + tiers[k]);
        ground(tx, e.lane);
        el("line", { x1: px(w.x), y1: top + tiers[k] - 14, x2: px(w.x), y2: w.y - R - 1, stroke: "var(--dim)", "stroke-width": 1, "data-lane": e.lane }, gLead);
        return;
      }
      if (w.zone === "side") {
        // above the line, from the mark's left edge; under the line where the one before is in the way.
        // A dropped attempt's name stands right of its mark, on its side track.
        var st = el("text", { class: "lb" + (e.src.kind === "drop" ? " lb-dim" : ""), "data-lane": e.lane }, gText);
        if (w.tag) el("tspan", { class: "is-key" }, st).textContent = w.tag;
        if (w.text) el("tspan", w.tag ? { dx: 8 } : {}, st).textContent = w.text;
        if (w.note) el("tspan", { class: "lb-note", dx: 8, style: "fill:" + c }, st).textContent = w.note;
        var sw = st.getComputedTextLength(), onTrack = w.y !== ly;
        var ys = onTrack ? [w.y + 5] : [ly - R - 6, ly + R + 15], sa = onTrack ? w.x + R + 20 : w.x - R + 1, sk = 0, skey = e.lane + (onTrack ? "track" : "side");
        if (sa + sw > PW - 2) sa = PW - 2 - sw;
        taken[skey] = taken[skey] || [];
        while (sk < ys.length - 1 && taken[skey].some(function (b) { return b.k === sk && b.a < sa + sw + 10 && sa < b.b + 10; })) sk++;
        taken[skey].push({ k: sk, a: sa, b: sa + sw });
        st.setAttribute("x", sa); st.setAttribute("y", ys[sk]);
        ground(st, e.lane);
        return;
      }
      var below = w.zone !== "above", base = w.zone === "fork" ? w.y + R + 16 : below ? ly + R + 18 : ly - R - 8, step = below ? 18 : -18;
      var lt = el("text", { class: "lb", "data-lane": e.lane, style: w.zone === "fork" ? "fill:" + c : null }, gText);
      lt.textContent = w.text;
      var lw = lt.getComputedTextLength(), la = Math.max(2, Math.min(PW - lw - 2, w.x - lw / 2)), lk = 0, zk = e.lane + w.zone;
      taken[zk] = taken[zk] || [];
      while (lk < 1 && taken[zk].some(function (b) { return b.k === lk && b.a < la + lw + 8 && la < b.b + 8; })) lk++;
      taken[zk].push({ k: lk, a: la, b: la + lw });
      lt.setAttribute("x", la); lt.setAttribute("y", base + lk * step);
      ground(lt, e.lane);
      if (lk) el("line", { x1: w.x, y1: below ? w.y + R + 1 : w.y - R - 1, x2: w.x, y2: below ? base + step - 12 : base + step + 4, stroke: "var(--bar)", "stroke-width": LEAD, "data-lane": e.lane }, gLead);
    });

    // changes a day, as two thin bars
    if (ch) {
      var top = lanesH + sgw.querySelector(".sgs").offsetHeight, max = 0, at = null;
      ch.values.forEach(function (vs) { vs.forEach(function (v) { max = Math.max(max, v); }); });
      ch.values.forEach(function (vs, si) {
        vs.forEach(function (v, i) {
          if (!v || i < dA || i > dB) return;
          var cx = (dayX[i] + dayX[i + 1]) / 2, h = Math.max(1, v / max * (chH - 20)), x = cx + (si ? 0.5 : -5.5);
          el("rect", { x: x, y: top + chH - 1 - h, width: 5, height: h, fill: ch.colors[si] }, gMark);
          if (v === max) at = { x: cx, y: top + chH - 1 - h, v: v };
        });
      });
      if (at) { var mt = el("text", { class: "lb-note", x: at.x + 8, y: at.y + 9 }, gText); mt.textContent = at.v; }
    }

    // the legend [S] .sglg
    if (o.legend) {
      var lg = sg.querySelector(".sglg"), c0 = "var(--ink)", c1 = color(2);
      o.legend.forEach(function (it) {
        var sp = document.createElement("span"), s = el("svg", { width: 46, height: 20, viewBox: "0 0 46 20" }, sp), k = it[0];
        if (k === "large" || k === "step") {
          el("line", { x1: 0, y1: 10, x2: 46, y2: 10, stroke: c0, "stroke-width": LINE }, s);
          el("circle", { cx: 23, cy: 10, r: k === "large" ? R : R - EDGE / 2, fill: k === "large" ? c0 : "#fff", stroke: k === "large" ? "none" : c0, "stroke-width": EDGE }, s);
        } else if (k === "helper") {
          el("line", { x1: 0, y1: 4, x2: 46, y2: 4, stroke: c0, "stroke-width": LINE }, s); el("line", { x1: 0, y1: 16, x2: 46, y2: 16, stroke: "var(--bar)", "stroke-width": LINE }, s);
          el("line", { x1: 23, y1: 4, x2: 23, y2: 16, stroke: "var(--faint)", "stroke-width": LEAD }, s);
          el("circle", { cx: 23, cy: 4, r: 4, fill: c0 }, s); el("circle", { cx: 23, cy: 16, r: RS, fill: "#fff", stroke: "var(--bar)", "stroke-width": EDGE }, s);
        } else if (k === "handover") {
          el("line", { x1: 0, y1: 16, x2: 46, y2: 16, stroke: "var(--bar)", "stroke-width": LINE }, s);
          el("path", { d: "M8,16Q15,16 15,10Q15,4 22,4H46", fill: "none", stroke: c0, "stroke-width": LINE }, s);
          el("circle", { cx: 30, cy: 4, r: 4, fill: c0 }, s);
        } else if (k === "drop") {
          el("line", { x1: 0, y1: 10, x2: 46, y2: 10, stroke: c1, "stroke-width": LINE }, s);
          el("circle", { cx: 18, cy: 10, r: R - EDGE / 2, fill: "#fff", stroke: c1, "stroke-width": EDGE }, s); cross(s, 34, 10, c1, null);
        } else if (k === "fork") {
          el("line", { x1: 0, y1: 4, x2: 46, y2: 4, stroke: c1, "stroke-width": LINE }, s);
          el("path", { d: "M4,4Q10,4 10,10Q10,15 16,15H40", fill: "none", stroke: c1, "stroke-width": LINE }, s);
          el("circle", { cx: 24, cy: 15, r: 4.5, fill: c1 }, s); cross(s, 40, 15, c1, null);
        }
        sp.appendChild(document.createTextNode(it[1]));
        lg.appendChild(sp);
      });
    }

    // pressing a lane's name brings that lane forward; pressing a mark hands it to the page
    sg.addEventListener("click", function (ev) {
      var nm = ev.target.closest(".sgn"), mk = ev.target.closest(".mk");
      if (nm) {
        var on = sg.getAttribute("data-focus") === nm.dataset.lane ? null : nm.dataset.lane;
        if (on == null) sg.removeAttribute("data-focus"); else sg.setAttribute("data-focus", on);
        sg.querySelectorAll(".sgn").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.lane === on)); });
        if (o.onLane) o.onLane(on == null ? null : +on);
        ev.stopPropagation();
      } else if (mk && o.onMark) { o.onMark(+mk.dataset.n, mk); ev.stopPropagation(); }
    });
    sg.addEventListener("keydown", function (ev) {
      var mk = ev.target.closest && ev.target.closest(".mk");
      if (mk && (ev.key === "Enter" || ev.key === " ") && o.onMark) { ev.preventDefault(); ev.stopPropagation(); o.onMark(+mk.dataset.n, mk); }
    });
    return { el: sg, svg: svg, nodes: pos };
  }

  root.Schedule = { draw: draw };
})(window);
