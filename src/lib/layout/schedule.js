/* schedule.js: the markup of a schedule table (schedule.css). Adds Layout.h.schedule. Needs layout.js.
   Layout.h.schedule(data, { density: "dense", slot }) -> html
   data {
     cols      14                                   number of months across
     nameWidth "150px"                              optional: the width of the name column
     years     [{ name: "2026", n: 2 }]             n = months of that year shown
     quarters  [{ name: "4분기", n: 3 }]             optional row between years and months
     months    ["11", "12", "1", ...]               one per column
     rows      [ { section: "name" }                a name over the rows that follow, or
                 { name, state: "outside",
                   bars:     [{ a, n, name, note, tone: 0 | 1 | 2 | 3 | "accent", lane, go }]   a = first column (0-based), n = columns
                   lines:    [{ x, name, kind: "decision" | "key", level, side: "left", go }]   x in columns; level 0 is the top label line
                   brackets: [{ a, n, name }] } ]
     legend    [{ kind | tone, name }]
     notes     ["..."]
   }
   A row's lanes from the top: label lines (as many levels as its lines use), the brackets, the bar lanes. A line runs
   from its label down to the foot of the bars. A row without bars is a row of dates: it keeps no bar lane, and its
   lines end a short way under the lowest label.
   go: the id of a page; the bar or the line's label is then a button with data-go, which a deck turns to (deck.js). */
(function (root) {
  "use strict";
  var L = root.Layout, h = L.h, esc = h.esc;
  var SIZE = { roomy: { bar: 67, level: 27, bracket: 20, gap: 4, foot: 14 }, dense: { bar: 15, level: 14, bracket: 14, gap: 2, foot: 6 } };
  function tag(name, go) { return go ? ["button type=\"button\" data-go=\"" + esc(go) + "\"", "button"] : [name, name]; }

  function spans(list, cls) {
    return '<div class="layout-schedule__' + cls + '">' + list.map(function (y) { return '<span style="grid-column:span ' + y.n + '">' + esc(y.name) + "</span>"; }).join("") + "</div>";
  }
  function row(r, d, z, firsts) {
    if (r.section) return '<div class="layout-schedule__section">' + esc(r.section) + "</div>";
    var bars = r.bars || [], lines = r.lines || [], br = r.brackets || [];
    var levels = lines.reduce(function (m, l) { return l.name ? Math.max(m, (l.level || 0) + 1) : m; }, 0);
    var lanes = bars.reduce(function (m, b) { return Math.max(m, (b.lane || 0) + 1); }, 1);
    var top = levels * z.level + (br.length ? z.bracket : 0), total = top + (bars.length ? lanes * (z.bar + z.gap) - z.gap : z.foot);
    return '<div class="layout-schedule__row"' + (r.state ? ' data-state="' + r.state + '"' : "") + '><div class="layout-schedule__name">' + esc(r.name) + '</div><div class="layout-schedule__track">' +
      firsts.map(function (x) { return '<i class="layout-schedule__yearline" style="--_x:' + x + '"></i>'; }).join("") +
      '<div class="layout-schedule__lanes" style="height:' + total + 'px">' +
      lines.map(function (l) { var t = (l.level || 0) * z.level; return '<span class="layout-schedule__line"' + (l.kind ? ' data-kind="' + l.kind + '"' : "") + (l.side ? ' data-side="' + l.side + '"' : "") + ' style="--_x:' + l.x + ";top:" + t + "px;height:" + (total - t) + 'px">' + (l.name ? (function (t) { return "<" + t[0] + ">" + esc(l.name) + "</" + t[1] + ">"; })(tag("em", l.go)) : "") + "</span>"; }).join("") +
      br.map(function (b) { return '<span class="layout-schedule__bracket" style="--_a:' + b.a + ";--_n:" + b.n + ";top:" + (levels * z.level + z.bracket - 12) + 'px"><em>' + esc(b.name) + "</em></span>"; }).join("") +
      bars.map(function (b) { var t = tag("span", b.go); return "<" + t[0] + ' class="layout-schedule__bar"' + (b.tone ? ' data-tone="' + b.tone + '"' : "") + ' style="--_a:' + b.a + ";--_n:" + b.n + ";top:" + (top + (b.lane || 0) * (z.bar + z.gap)) + 'px"><b>' + esc(b.name) + "</b>" + (b.note ? "<small>" + esc(b.note) + "</small>" : "") + "</" + t[1] + ">"; }).join("") +
      "</div></div></div>";
  }

  h.schedule = function (d, o) {
    o = o || {};
    var z = SIZE[o.density === "dense" ? "dense" : "roomy"], firsts = [], x = 0;
    (d.years || []).forEach(function (y, i) { if (i) firsts.push(x); x += y.n; });
    return '<div class="layout-schedule"' + (o.density ? ' data-density="' + o.density + '"' : "") + (o.slot ? ' data-slot="' + o.slot + '"' : "") + ' style="--_cols:' + d.cols + (d.nameWidth ? ";--_namew:" + d.nameWidth : "") + '">' +
      '<div class="layout-schedule__head"><div></div><div>' + spans(d.years || [], "years") + (d.quarters ? spans(d.quarters, "quarters") : "") +
      '<div class="layout-schedule__months">' + d.months.map(function (m, i) { return "<span" + (firsts.indexOf(i) >= 0 ? " data-first" : "") + ">" + esc(m) + "</span>"; }).join("") + "</div></div></div>" +
      d.rows.map(function (r) { return row(r, d, z, firsts); }).join("") +
      (d.legend ? '<div class="layout-schedule__legend">' + d.legend.map(function (g) { return "<span" + (g.kind ? ' data-kind="' + g.kind + '"' : "") + (g.tone != null ? ' data-tone="' + g.tone + '"' : "") + "><i></i>" + esc(g.name) + "</span>"; }).join("") + "</div>" : "") +
      (d.notes ? '<ul class="layout-schedule__notes">' + d.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
  };
})(window);
