/* This project's page: content/content.js mapped to the slots of the design system's templates, one template a
   screen, shown as a deck (components/layout/deck.js). No layout and no look is written here.
   What is this page's own: which template shows what, the few words that name things (WORDS), which pictures must
   keep their edges (FIT), and the levels of the labels on the overview. Facts come from the content file only. */
(function () {
  "use strict";
  var D = window.PROCESS, P = D.phases, E = D.events;

  var WORDS = {
    groups: ["전체", "시기", "정리"], overview: "그래프", month: "월",
    work: "일", decision: "결정", key: "큰 날",
    result: "결과", made: "AI가 만든 것", problem: "문제", dropped: "접음", forked: "접은 갈래", others: "그 밖의 일",
    routes: "자리", routesTitle: "AI와 코드가 끝까지 쓰인 자리", droppedTitle: "접음", figures: "숫자", next: "다음", nextTitle: "다음 작업"
  };
  /* pictures that must keep their edges: drawings and sheets */
  var FIT = { ai_design_1125_1: 1, ai_design_1125_2: 1, ai_design_1127_3: 1, site_data_1: 1, site_data_2: 1, site_data_3: 1, site_model_1: 1, research_1: 1, drawing_1: 1, proposal_1: 1, proposal_3: 1, panel_1: 1 };

  function actor(key) { return D.actors.filter(function (a) { return a.key === key; })[0]; }
  /* "11.03" -> 0, the days counted from the first day of the content */
  var first = new Date(D.changes_per_day.first_day + "T00:00:00Z"), year = first.getUTCFullYear();
  function day(md) { var p = md.split("."); return Math.round((Date.UTC(year, +p[0] - 1, +p[1]) - first) / 864e5); }
  function phaseOf(e) { var d = day(e.date); for (var i = 0; i < P.length; i++) if (d >= day(P[i].from) && d <= day(P[i].to)) return i; return -1; }
  function span(is) { return P[is[0]].from + " – " + P[is[is.length - 1]].to; }
  function quote(s) { return "“" + s + "”"; }
  function picture(key) { var p = D.pictures[key]; return { src: "assets/" + p.file, alt: p.caption, fit: FIT[key] ? "contain" : null }; }

  E.forEach(function (e, i) { e._n = i + 1; e._phase = phaseOf(e); });
  var decision = E.filter(function (e) { return e.largest && e.kind === "tag"; })[0];
  var forks = E.filter(function (e) { return e.kind === "fork"; });

  /* ---------- the screens: which phases stand on which page ---------- */
  var PHASES = [{ id: "p12", is: [0, 1] }, { id: "p3", is: [2] }, { id: "p4", is: [3] }, { id: "dc" }, { id: "p5", is: [4] }, { id: "p6", is: [5] }];
  function pageOfEvent(e) {
    if (e === decision) return "dc";
    return PHASES.filter(function (s) { return s.is && s.is.indexOf(e._phase) >= 0; })[0].id;
  }

  /* ---------- 1. the whole period: the schedule template, a lane a row, an event a labelled line ---------- */
  function overview() {
    var days = day(P[P.length - 1].to) + 1, months = [], years = [];
    for (var i = 0; i < days; i++) {
      var d = new Date(first.getTime() + i * 864e5), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
      months.push((dd < 10 ? "0" : "") + dd);
      if (!years.length || years[years.length - 1].m !== m) years.push({ m: m, name: m + WORDS.month, n: 0 });
      years[years.length - 1].n++;
    }
    /* the levels of the labels: a label takes the highest line on which it does not run into the one before it.
       Widths are estimated from the letters (the page is a fixed sheet: a day is 1506 / 36 px wide) */
    var col = 1506 / days;
    function width(s) { var w = 13; for (var k = 0; k < s.length; k++) w += s.charCodeAt(k) > 0x2e7f ? 15.2 : 8.4; return w; }
    var rows = D.actors.map(function (a) {
      var mine = E.filter(function (e) { return e.led_by === a.key; }), ends = [], lines = [];
      mine.filter(function (e) { return e.tag || e.short_label; }).forEach(function (e) {
        var name = e.tag || e.short_label, x = (day(e.date) + 0.5) * col, w = width(name), left = x + w > 1506, from = left ? x - w : x, to = left ? x : x + w, lv = 0;
        while (ends[lv] != null && ends[lv] > from - 6) lv++;
        ends[lv] = to;
        lines.push({ x: day(e.date) + 0.5, name: name, level: lv, side: left ? "left" : null, go: pageOfEvent(e),
          kind: e === decision ? "decision" : e.kind === "tag" || e.kind === "head" ? "key" : null });
      });
      mine.filter(function (e) { return !(e.tag || e.short_label); }).forEach(function (e) { lines.push({ x: day(e.date) + 0.5, level: ends.length }); });
      return { name: a.name, lines: lines };
    });
    return { title: D.title, lead: D.lead, schedule: {
      cols: days, years: years, quarters: P.map(function (p) { return { name: p.title, n: day(p.to) - day(p.from) + 1 }; }), months: months, rows: rows,
      legend: [{ name: WORDS.work }, { kind: "decision", name: WORDS.decision }, { kind: "key", name: WORDS.key }],
      notes: D.actors.map(function (a) { return a.name + ": " + a.does; })
    } };
  }

  /* ---------- 2. a phase, or two that follow each other: the picture-row template ---------- */
  function phase(is) {
    var evs = E.filter(function (e) { return is.indexOf(e._phase) >= 0 && e !== decision; });
    var shown = evs.filter(function (e) { return e.pictures && e.pictures.length; });
    var rest = evs.filter(function (e) { return shown.indexOf(e) < 0; });
    return {
      title: is.map(function (i) { return P[i].title; }).join(", "), lead: is.map(function (i) { return P[i].lead; }).join(" "), keys: "long",
      pictures: shown.map(function (e) {
        var fork = e.kind === "fork", name = e.short_label || e.tag || e.message, facts = [];
        if (e.parts) D.actors.forEach(function (a) { if (e.parts[a.key]) facts.push([a.name, e.parts[a.key]]); });
        if (fork) { if (e.ai_made) facts.push([WORDS.made, e.ai_made]); if (e.problem) facts.push([WORDS.problem, e.problem]); }
        if (e.result) facts.push([WORDS.result, e.result]);
        var p = picture(e.pictures[0]);
        return { src: p.src, alt: p.alt, fit: p.fit, name: name,
          line: (e.dates_shown || e.date) + "  " + (fork && e.quote ? quote(e.quote) : e.parts || fork ? (name !== e.message ? e.message : "") : e.body || (name !== e.message ? e.message : "")),
          facts: facts.length ? facts : null };
      }),
      below: rest.length ? { head: span(is) + " " + WORDS.others, columns: rest.length > 3 ? 2 : 1, rows: rest.map(function (e) {
        var how = e.kind === "drop" ? " (" + WORDS.dropped + ")" : e.kind === "fork" ? " (" + WORDS.forked + ")" : "";
        return [e.date + "  " + actor(e.led_by).name, (e.tag && e.message.indexOf(e.tag) !== 0 ? e.tag + ". " : "") + e.message + how];
      }) } : null
    };
  }

  var pages = [{ id: "map", name: WORDS.overview, group: WORDS.groups[0], template: "schedule", slots: overview() }];
  PHASES.forEach(function (s) {
    if (s.is) pages.push({ id: s.id, name: s.is.map(function (i) { return P[i].short; }).join("·"), group: WORDS.groups[1], template: "picture-row", slots: phase(s.is) });
    /* the decision the page turns on: the bleed template with no picture, the sentence alone */
    else pages.push({ id: s.id, name: decision.tag, group: WORDS.groups[1], template: "bleed",
      slots: { kicker: decision.date + " " + decision.tag, title: decision.message, lead: quote(decision.quote) } });
  });

  /* ---------- 3. what is kept: the four routes, the three dropped attempts, the figures, what comes next ---------- */
  var count = D.figures.filter(function (f) { return f.what.indexOf(WORDS.dropped) >= 0; })[0];
  pages.push(
    { id: "rt", name: WORDS.routes, group: WORDS.groups[2], template: "roles", slots: { title: WORDS.routesTitle,
      groups: D.routes.map(function (r) { return [{ name: r.title, note: r.sub, lines: r.steps.map(function (st) { return { name: actor(st.by).name, text: st.what }; }) }]; }) } },
    { id: "dr", name: WORDS.droppedTitle, group: WORDS.groups[2], template: "terms", slots: { title: count.what, lead: count.value + ". " + count.note,
      terms: forks.map(function (e) { return { name: e.short_label, sub: quote(e.quote), items: [[e.date, e.message], [WORDS.made, e.ai_made], [WORDS.problem, e.problem]] }; }) } },
    { id: "fg", name: WORDS.figures, group: WORDS.groups[2], template: "big-number", slots: { title: WORDS.figures,
      figures: D.figures.map(function (f) { return { value: f.value, name: f.what, note: f.note }; }) } },
    { id: "nx", name: WORDS.next, group: WORDS.groups[2], template: "roles", slots: { title: WORDS.nextTitle,
      groups: D.next_time.map(function (g) { return [{ name: g.title, note: g.sub, lines: g.items.map(function (it) { return { name: it.line, text: it.note }; }) }]; }) } }
  );

  Layout.deck(document.getElementById("deck"), pages, {
    frame: "wide", brand: { ink: "../../components/layout/brand/mark-ink.png", white: "../../components/layout/brand/mark-white.png", label: "처음으로", inset: 0.117 }
  });
})();
