(function() {
	// src/lib/layout/layout.ts
	var ui = () => globalThis.UI;
	function esc$1(s) {
		return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({
			"&": "&amp;",
			"<": "&lt;",
			">": "&gt;",
			"\"": "&quot;"
		})[c] ?? c);
	}
	function attrs(o) {
		let s = "";
		for (const k in o) if (o[k] != null && o[k] !== false) s += " " + k + "=\"" + esc$1(o[k]) + "\"";
		return s;
	}
	var Layout = {};
	var L$1 = Layout;
	L$1.templates = {};
	L$1.order = [];
	L$1.parts = {};
	L$1.media = null;
	L$1.template = function(def) {
		L$1.templates[def.id] = def;
		if (L$1.order.indexOf(def.id) < 0) L$1.order.push(def.id);
	};
	function drawn() {
		const U = ui();
		const ok = !!(U && U.draw && U.draw.mark && U.draw.key);
		if (!ok) console.error("Layout: the drawing system is not loaded (ui.js, drawing/draw.js, drawing/topics/orient.js, marks.js, labels.js)");
		return ok;
	}
	function role(n, d) {
		try {
			const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--draw-" + n));
			return isNaN(v) ? d : v;
		} catch {
			return d;
		}
	}
	function drawSvg(cls, kind, box, inner, o) {
		const b = box.map((v) => Math.round(v * 1e3) / 1e3);
		return "<svg class=\"" + cls + "\"" + attrs({
			"data-draw": kind,
			"data-draw-theme": o.theme,
			viewBox: b.join(" "),
			overflow: "visible",
			role: o.label != null ? "img" : null,
			"aria-label": o.label,
			"aria-hidden": o.label != null ? null : "true",
			style: "--_vw:" + b[2] + ";--_vh:" + b[3] + (o.style ? ";" + o.style : "")
		}) + ">" + inner + "</svg>";
	}
	function embedded(p) {
		const m = p.src ? L$1.media?.pictures?.[p.src] : void 0;
		return m ? {
			...p,
			src: m.big ? m.full ?? m.small : m.small,
			full: m.full ?? m.small
		} : p;
	}
	var h$2 = {
		esc: esc$1,
		slot(name, cols, rows, html, o = {}) {
			return "<div class=\"layout-slot" + (o.cls ? " " + o.cls : "") + "\" data-slot=\"" + name + "\" style=\"--_col:" + (cols || "1 / -1") + ";--_row:" + (rows || "1 / -1") + ";" + (o.style || "") + "\">" + html + "</div>";
		},
		picture(p = {}, o = {}) {
			p = embedded(p);
			const more = p.more && p.more.length ? JSON.stringify(p.more.map(embedded).map((m) => ({
				src: m.src,
				alt: m.alt || m.caption || "",
				full: m.full
			}))) : null;
			return "<div class=\"layout-picture" + (o.cls ? " " + o.cls : "") + "\"" + attrs({
				"data-fit": p.fit,
				"data-slot": o.slot,
				"data-more": more,
				"data-set": p.set,
				style: o.style
			}) + ">" + (p.src ? "<img src=\"" + esc$1(p.src) + "\" alt=\"" + esc$1(p.alt || p.caption || "") + "\"" + (p.full ? " data-full=\"" + esc$1(p.full) + "\"" : "") + ">" : "") + "</div>";
		},
		figure(p = {}, o = {}) {
			return "<figure class=\"layout-figure\"" + attrs({
				"data-slot": o.slot,
				style: o.style
			}) + ">" + h$2.picture(p) + (p.caption != null ? "<figcaption class=\"layout-caption\">" + (o.mark != null ? h$2.mark(o.mark, o.kind) + " " : "") + esc$1(p.caption) + "</figcaption>" : "") + "</figure>";
		},
		facts(rows, o = {}) {
			return "<dl class=\"layout-facts\"" + attrs({
				"data-align": o.align,
				"data-rules": o.rules,
				"data-slot": o.slot,
				style: o.key ? "--_key:" + o.key : null
			}) + ">" + (o.head ? "<div class=\"layout-facts__head\">" + esc$1(o.head) + "</div>" : "") + rows.map((r) => "<div class=\"layout-facts__row\"><dt class=\"layout-facts__key\">" + esc$1(r[0]) + "</dt><dd class=\"layout-facts__value\">" + esc$1(r[1]) + "</dd></div>").join("") + "</dl>";
		},
		mark(n, kind, color, theme) {
			if (!drawn()) return esc$1(n);
			const d = role("size-mark", 3.53), r = -d / 2;
			return drawSvg("layout-mark", kind === "sequence" ? "sequence-mark" : "place-mark", [
				r,
				r,
				d,
				d
			], ui().draw.mark(kind, esc$1(n)), {
				theme: theme ?? void 0,
				label: String(n),
				style: color ? "--draw-mark-ink:" + color : null
			});
		},
		draw(kind, o = {}) {
			if (!drawn()) return "";
			const D = ui().draw;
			if (kind === "north-arrow") {
				const c = role("size-north-deck", 6);
				return drawSvg("layout-draw", kind, [
					-c / 2,
					-c / 2,
					c,
					c
				], D.north({
					form: "deck",
					letter: "false",
					rotation: "0"
				}, 0, 0), o);
			}
			if (kind === "leader") {
				const len = o.length || 28.22;
				return drawSvg("layout-draw", kind, [
					0,
					-1,
					len,
					2
				], D.leader({ medium: "deck" }, "M0 0H" + len, o.dot ? [o.dot === "end" ? len : 0, 0] : null), o);
			}
			if (kind === "legend") {
				const rows = o.rows || null, n = rows ? rows.length : 6;
				return drawSvg("layout-draw", kind, [
					0,
					0,
					Math.ceil(n / 3) * 30 - 30 + 20,
					role("size-key-pitch", 5.64) * Math.min(3, n) + role("size-swatch-h", 3.53)
				], D.key({ rows: "6" }, 0, 0, rows), o);
			}
			if (kind === "north-scale-pair") {
				const a = role("size-north-deck", 6), gap = role("size-pair-gap", 2.82), s = String(o.scale || 1200), bar = D.barLength(+s).mm, only = o.north === false;
				return drawSvg("layout-draw", kind, [
					0,
					-a,
					(only ? 0 : a + gap) + bar,
					a
				], "<g " + ui().attrs("north-scale-pair", {
					corner: "bl",
					"bar-only": String(only),
					scale: s
				}) + " data-mark>" + (only ? "" : "<g class=\"draw-north-scale-pair__arrow\">" + D.north({
					form: "deck",
					letter: "false",
					rotation: "0"
				}, 0, 0) + "</g>") + "<g class=\"draw-north-scale-pair__bar\">" + D.bar({
					scale: s,
					medium: "deck"
				}, 0, 0) + "</g></g>", o);
			}
			console.error("Layout.h.draw: no mark named " + kind);
			return "";
		},
		drawing(o = {}) {
			return "<div class=\"layout-drawing\"" + attrs({
				"data-slot": o.slot,
				style: o.style
			}) + ">" + (o.scale === false ? o.north === false ? "" : h$2.draw("north-arrow", { theme: o.theme }) : h$2.draw("north-scale-pair", {
				scale: o.scale === true ? null : o.scale,
				north: o.north,
				theme: o.theme
			})) + (o.inner || "") + "</div>";
		},
		legend(items, dir) {
			return "<div class=\"layout-legend\"" + attrs({ "data-dir": dir }) + ">" + items.map((it) => {
				const s = it[1] || {};
				return "<span class=\"layout-legend__item\"><i class=\"layout-legend__swatch\"" + attrs({
					"data-kind": s.kind,
					style: (s.color ? "--_c:" + s.color + ";" : "") + (s.width ? "--_w:" + s.width + ";" : "") + (s.style ? "--_s:" + s.style + ";" : "") || null
				}) + "></i>" + esc$1(it[0]) + "</span>";
			}).join("") + "</div>";
		},
		words: {
			title: "쪽 제목",
			lead: "제목 아래 한 줄: 이 쪽이 말하는 것",
			head: "묶음 이름",
			name: "이름",
			line: "한 줄 설명",
			caption: "사진 설명",
			key: "항목",
			value: "값",
			body(n) {
				const s = [];
				for (let i = 0; i < (n || 2); i++) s.push("본문이 놓이는 자리입니다.");
				return s.join(" ");
			}
		},
		times(n, f) {
			const out = [];
			for (let i = 0; i < n; i++) out.push(f(i));
			return out;
		}
	};
	L$1.h = h$2;
	function steps(f) {
		if (!f.steps) return "";
		const cur = f.at || [0, 0];
		return "<nav class=\"layout-steps\"" + attrs({ "data-names": f.names }) + "><div class=\"layout-steps__track\"><b></b></div>" + f.steps.map((g, gi) => "<div class=\"layout-steps__group\"" + (gi === cur[0] ? " data-state=\"current\"" : "") + "><span class=\"layout-steps__name\">" + esc$1(g.name) + "</span><div class=\"layout-steps__items\">" + g.pages.map((p, pi) => {
			const st = gi === cur[0] && pi === cur[1] ? "current" : gi < cur[0] || gi === cur[0] && pi < cur[1] ? "done" : null;
			const page = typeof p === "string" ? { name: p } : p;
			return "<button type=\"button\" class=\"layout-steps__item\"" + attrs({
				"data-state": st,
				"data-go": page.id
			}) + "><i></i><span>" + esc$1(page.name || p) + "</span></button>";
		}).join("") + "</div></div>").join("") + "</nav>";
	}
	function brand(f) {
		const b = f.brand;
		if (!b) return "";
		return "<button type=\"button\" class=\"layout-brand\" data-slot=\"logo\"" + attrs({
			"aria-label": b.label,
			"data-go": b.go,
			style: b.inset ? "--_inset:" + b.inset : null
		}) + "><img class=\"layout-brand__ink\" src=\"" + esc$1(b.ink) + "\" alt=\"\"><img class=\"layout-brand__white\" src=\"" + esc$1(b.white || b.ink) + "\" alt=\"\"></button>";
	}
	function other(html) {
		const o = L$1.media?.other;
		if (!o) return html;
		for (const k in o) html = html.split("src=\"" + esc$1(k) + "\"").join("src=\"" + o[k] + "\"");
		return html;
	}
	L$1.furniture = {};
	L$1.page = function(id, o = {}) {
		const t = L$1.templates[id];
		if (!t) throw new Error("Layout.page: no template named " + id);
		const frame = o.frame && t.frames.indexOf(o.frame) >= 0 ? o.frame : t.frames[0] ?? "a3";
		const s = o.slots || t.sample(frame, h$2), f = {
			...L$1.furniture,
			...o.furniture || {}
		};
		const mode = o.mode || (typeof t.mode === "function" ? t.mode(frame) : t.mode) || "light", bare = t.furniture === false;
		return other("<section class=\"layout-page template-" + id + "\" data-template=\"" + id + "\" data-frame=\"" + frame + "\" data-mode=\"" + mode + "\"" + (bare ? " data-furniture=\"none\"" : "") + (t.inset ? " data-inset=\"" + t.inset + "\"" : "") + ">" + (t.bleed ? "<div class=\"layout-bleed\">" + t.bleed(s, frame, h$2) + "</div>" : "") + (bare ? "" : brand(f) + steps(f)) + "<div class=\"layout-main\">" + ((typeof t.header === "function" ? t.header(frame) : t.header) === false ? "" : "<header class=\"layout-header\"><h1 class=\"layout-title\" data-slot=\"title\">" + esc$1(s.title) + "</h1>" + (s.lead ? "<p class=\"layout-lead\" data-slot=\"lead\">" + esc$1(s.lead) + "</p>" : "") + "</header>") + "<div class=\"layout-body\">" + t.body(s, frame, h$2) + "</div></div>" + (bare || !f.number ? "" : "<div class=\"layout-page-number\" data-slot=\"page-number\">" + esc$1(f.number) + "</div>") + (f.back ? "<button type=\"button\" class=\"layout-nav\" data-dir=\"back\"" + attrs({ "data-go": f.backId }) + ">" + esc$1(f.back) + "</button>" : "") + (f.next ? "<button type=\"button\" class=\"layout-nav\" data-dir=\"next\"" + attrs({ "data-go": f.nextId }) + ">" + esc$1(f.next) + "</button>" : "") + "</section>");
	};
	L$1.track = function(page) {
		const nav = page.querySelector(".layout-steps");
		if (!nav) return;
		const dots = nav.querySelectorAll(".layout-steps__item i"), trk = nav.querySelector(".layout-steps__track"), cur = nav.querySelector(".layout-steps__item[data-state=\"current\"] i");
		const first = dots[0], lastDot = dots[dots.length - 1];
		if (!first || !lastDot || !trk) return;
		const k = page.getBoundingClientRect().width / page.offsetWidth || 1, n = nav.getBoundingClientRect(), a = first.getBoundingClientRect(), z = lastDot.getBoundingClientRect(), c = (cur || first).getBoundingClientRect();
		trk.style.left = (a.left + a.width / 2 - n.left) / k + "px";
		trk.style.top = (a.top + a.height / 2 - n.top) / k - 1 + "px";
		trk.style.width = (z.left - a.left) / k + "px";
		trk.firstChild.style.width = (c.left - a.left) / k + "px";
	};
	L$1.fit = function(stage) {
		const page = stage.querySelector(".layout-page");
		if (!page) return;
		page.style.setProperty("--_k", String(Math.min(stage.clientWidth / page.offsetWidth, stage.clientHeight / page.offsetHeight)));
	};
	L$1.ready = function(rootEl) {
		(rootEl || document).querySelectorAll(".layout-page").forEach((page) => {
			L$1.track(page);
			const t = L$1.templates[page.dataset.template ?? ""];
			if (t && t.mount && !page.dataset.mounted) {
				page.dataset.mounted = "1";
				try {
					t.mount(page, page.dataset.frame);
				} catch (err) {
					console.error("mount of " + t.id + ": " + err.message);
				}
			}
			page.querySelectorAll("[data-part]").forEach((el) => {
				const fn = L$1.parts[el.dataset.part ?? ""];
				if (fn && !el.dataset.drawn) {
					el.dataset.drawn = "1";
					try {
						fn(el);
					} catch (err) {
						console.error("part " + el.dataset.part + ": " + err.message);
					}
				}
			});
		});
	};
	// src/lib/layout/schedule.ts
	var h$1 = Layout.h;
	var esc = h$1.esc;
	var SIZE = {
		roomy: {
			bar: 67,
			level: 27,
			bracket: 20,
			gap: 4,
			foot: 14
		},
		dense: {
			bar: 15,
			level: 14,
			bracket: 14,
			gap: 2,
			foot: 6
		}
	};
	function tag(name, go) {
		return go ? ["button type=\"button\" data-go=\"" + esc(go) + "\"", "button"] : [name, name];
	}
	function spans(list, cls) {
		return "<div class=\"layout-schedule__" + cls + "\">" + list.map((y) => "<span style=\"grid-column:span " + y.n + "\">" + esc(y.name) + "</span>").join("") + "</div>";
	}
	function row(r, z, firsts) {
		if (r.section) return "<div class=\"layout-schedule__section\">" + esc(r.section) + "</div>";
		const bars = "bars" in r && r.bars || [], lines = "lines" in r && r.lines || [], br = "brackets" in r && r.brackets || [];
		const levels = lines.reduce((m, l) => l.name ? Math.max(m, (l.level || 0) + 1) : m, 0);
		const lanes = bars.reduce((m, b) => Math.max(m, (b.lane || 0) + 1), 1);
		const top = levels * z.level + (br.length ? z.bracket : 0), total = top + (bars.length ? lanes * (z.bar + z.gap) - z.gap : z.foot);
		const named = r;
		return "<div class=\"layout-schedule__row\"" + (named.state ? " data-state=\"" + named.state + "\"" : "") + "><div class=\"layout-schedule__name\">" + esc(named.name) + "</div><div class=\"layout-schedule__track\">" + firsts.map((x) => "<i class=\"layout-schedule__yearline\" style=\"--_x:" + x + "\"></i>").join("") + "<div class=\"layout-schedule__lanes\" style=\"height:" + total + "px\">" + lines.map((l) => {
			const t = (l.level || 0) * z.level, g = tag("em", l.go);
			return "<span class=\"layout-schedule__line\"" + (l.kind ? " data-kind=\"" + l.kind + "\"" : "") + (l.side ? " data-side=\"" + l.side + "\"" : "") + " style=\"--_x:" + l.x + ";top:" + t + "px;height:" + (total - t) + "px\">" + (l.name ? "<" + g[0] + ">" + esc(l.name) + "</" + g[1] + ">" : "") + "</span>";
		}).join("") + br.map((b) => "<span class=\"layout-schedule__bracket\" style=\"--_a:" + b.a + ";--_n:" + b.n + ";top:" + (levels * z.level + z.bracket - 12) + "px\"><em>" + esc(b.name) + "</em></span>").join("") + bars.map((b) => {
			const g = tag("span", b.go);
			return "<" + g[0] + " class=\"layout-schedule__bar\"" + (b.tone ? " data-tone=\"" + b.tone + "\"" : "") + " style=\"--_a:" + b.a + ";--_n:" + b.n + ";top:" + (top + (b.lane || 0) * (z.bar + z.gap)) + "px\"><b>" + esc(b.name) + "</b>" + (b.note ? "<small>" + esc(b.note) + "</small>" : "") + "</" + g[1] + ">";
		}).join("") + "</div></div></div>";
	}
	function schedule(d, o = {}) {
		const z = SIZE[o.density === "dense" ? "dense" : "roomy"], firsts = [];
		let x = 0;
		(d.years || []).forEach((y, i) => {
			if (i) firsts.push(x);
			x += y.n;
		});
		return "<div class=\"layout-schedule\"" + (o.density ? " data-density=\"" + o.density + "\"" : "") + (o.slot ? " data-slot=\"" + o.slot + "\"" : "") + " style=\"--_cols:" + d.cols + (d.nameWidth ? ";--_namew:" + d.nameWidth : "") + "\"><div class=\"layout-schedule__head\"><div></div><div>" + spans(d.years || [], "years") + (d.quarters ? spans(d.quarters, "quarters") : "") + "<div class=\"layout-schedule__months\">" + d.months.map((m, i) => "<span" + (firsts.indexOf(i) >= 0 ? " data-first" : "") + ">" + esc(m) + "</span>").join("") + "</div></div></div>" + d.rows.map((r) => row(r, z, firsts)).join("") + (d.legend ? "<div class=\"layout-schedule__legend\">" + d.legend.map((g) => "<span" + (g.kind ? " data-kind=\"" + g.kind + "\"" : "") + (g.tone != null ? " data-tone=\"" + g.tone + "\"" : "") + "><i></i>" + esc(g.name) + "</span>").join("") + "</div>" : "") + (d.notes ? "<ul class=\"layout-schedule__notes\">" + d.notes.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul>" : "") + "</div>";
	}
	h$1.schedule = schedule;
	// src/lib/layout/lane-graph.ts
	var L = Layout;
	var h = L.h;
	var NS = "http://www.w3.org/2000/svg";
	h.laneGraph = function(data, o = {}) {
		return "<div class=\"layout-lane-graph\" data-part=\"lane-graph\"" + (o.slot ? " data-slot=\"" + h.esc(o.slot) + "\"" : "") + " data-graph=\"" + h.esc(JSON.stringify(data)) + "\"></div>";
	};
	function el(name, attrs, parent) {
		const n = document.createElementNS(NS, name);
		for (const k in attrs) if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, String(attrs[k]));
		if (parent) parent.appendChild(n);
		return n;
	}
	function text(parent, x, y, str, cls, attrs) {
		const t = el("text", {
			x,
			y,
			class: cls,
			...attrs || {}
		}, parent);
		t.textContent = str;
		return t;
	}
	function measure(t, str, size) {
		let w = 0;
		try {
			w = t.getComputedTextLength();
		} catch {
			w = 0;
		}
		if (!w) for (let i = 0; i < str.length; i++) w += str.charCodeAt(i) > 11904 ? size * .96 : size * .56;
		return w;
	}
	function hit(a, b) {
		return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
	}
	function pad2(n) {
		return (n < 10 ? "0" : "") + n;
	}
	function px(host, role, d) {
		const v = parseFloat(getComputedStyle(host).getPropertyValue(role));
		return isNaN(v) ? d : v;
	}
	function go(g, id) {
		if (!id) return;
		g.setAttribute("data-go", id);
		g.setAttribute("role", "button");
		g.setAttribute("tabindex", "0");
	}
	function hop(x0, y0, x1, y1, xm, rr) {
		if (y0 === y1) return "M" + x0 + "," + y0 + "H" + x1;
		const dir = y1 > y0 ? 1 : -1;
		rr = Math.min(rr, Math.abs(y1 - y0) / 2);
		return "M" + x0 + "," + y0 + "H" + (xm - rr) + "Q" + xm + "," + y0 + " " + xm + "," + (y0 + dir * rr) + "V" + (y1 - dir * rr) + "Q" + xm + "," + y1 + " " + (xm + rr) + "," + y1 + "H" + x1;
	}
	function circle(x, y, r) {
		return "M" + (x - r) + "," + y + "a" + r + "," + r + " 0 1,0 " + 2 * r + ",0a" + r + "," + r + " 0 1,0 " + -2 * r + ",0z";
	}
	function cross(g, x, y, d, cat) {
		return el("path", {
			class: "layout-lane-graph__cross",
			"data-cat": cat,
			d: "M" + (x - d) + "," + (y - d) + "L" + (x + d) + "," + (y + d) + "M" + (x - d) + "," + (y + d) + "L" + (x + d) + "," + (y - d)
		}, g);
	}
	function prepare(data) {
		const year = +String(data.first).slice(0, 4), f = String(data.first).split("-").map(Number);
		const d0 = Math.round(Date.UTC(f[0], f[1] - 1, f[2]) / 864e5);
		const toDay = (s) => {
			const p = String(s).split(".").map(Number);
			return Math.round(Date.UTC(year, p[0] - 1, p[1]) / 864e5) - d0;
		};
		const lanes = data.lanes.map((l, i) => ({
			key: l.key,
			name: l.name,
			i,
			cat: l.category || i + 1
		}));
		const laneOf = {};
		lanes.forEach((l) => {
			laneOf[l.key] = l.i;
		});
		const events = data.events.map((e, i) => ({
			src: e,
			n: i,
			day: toDay(e.date),
			lane: laneOf[e.lane],
			kind: e.kind || "event",
			weight: e.weight || 0,
			helpers: (e.helpers || []).map((k) => laneOf[k]).filter((v) => v != null),
			from: e.from != null && laneOf[e.from] != null ? laneOf[e.from] : null,
			label: e.label || null,
			slot: 0
		}));
		events.forEach((e, i) => {
			if (e.from == null) return;
			for (let j = i - 1; j >= 0; j--) if (events[j].lane === e.from) {
				e.source = events[j];
				break;
			}
		});
		const days = events.map((e) => e.day);
		(data.phases || []).forEach((p) => {
			days.push(toDay(p.from), toDay(p.to));
		});
		const nDays = Math.max(...days) + 1, daySlots = [], byDay = {};
		for (let d = 0; d < nDays; d++) daySlots.push(1);
		events.forEach((e) => {
			(byDay[e.day] = byDay[e.day] || []).push(e);
		});
		Object.keys(byDay).forEach((k) => {
			const placed = [];
			let cur = 0;
			byDay[+k].forEach((e) => {
				const span = [e.lane].concat(e.helpers);
				if (e.from != null) span.push(e.from);
				const lo = Math.min(...span);
				let hi = Math.max(...span);
				if (e.kind === "fork") hi = Math.max(hi, e.lane + .5);
				let s = cur;
				if (e.source && e.source.day === e.day) s = Math.max(s, e.source.slot + 1);
				if (e.kind === "head" && placed.length) s = Math.max(s, cur + 1);
				while (placed.some((p) => p.slot === s && p.lo <= hi && lo <= p.hi)) s++;
				e.slot = s;
				cur = s;
				placed.push({
					slot: s,
					lo,
					hi
				});
			});
			daySlots[+k] = cur + 1;
		});
		return {
			lanes,
			events,
			phases: (data.phases || []).map((p) => ({
				name: p.name,
				go: p.go,
				d0: toDay(p.from),
				d1: toDay(p.to)
			})),
			nDays,
			daySlots,
			d0
		};
	}
	function draw(host) {
		const data = JSON.parse(host.getAttribute("data-graph") || "{}"), m = prepare(data);
		host.textContent = "";
		const W = host.clientWidth, Hbox = host.clientHeight;
		if (!W) return;
		const fs = px(host, "--layout-type-label", 16), fsName = px(host, "--layout-type-subhead", 20), fsNote = px(host, "--layout-type-note", 14);
		const K = fs / 11, R = [
			3.75 * K,
			7 * K,
			9.5 * K
		];
		let nameW = 0;
		const probe = el("svg", { class: "layout-lane-graph__svg" }, host);
		m.lanes.forEach((l) => {
			nameW = Math.max(nameW, measure(text(probe, 0, 0, l.name, "layout-lane-graph__lane-name"), l.name, fsName));
		});
		host.removeChild(probe);
		const x0 = Math.ceil(nameW + 14 * K + fsName * .9), x1 = W - Math.ceil(R[2] + 4 * K);
		let total = 0, acc = x0;
		const dayX = [];
		for (let d = 0; d < m.nDays; d++) total += m.daySlots[d];
		const slotW = (x1 - x0) / total;
		for (let d = 0; d < m.nDays; d++) {
			dayX[d] = acc;
			acc += m.daySlots[d] * slotW;
		}
		dayX[m.nDays] = acc;
		const ex = (e) => dayX[e.day] + (e.slot + .5) * slotW;
		const forkDrop = 26 * K, hasFork = {};
		m.events.forEach((e) => {
			if (e.kind === "fork") hasFork[e.lane] = true;
		});
		const hPhase = m.phases.length ? fsNote * 2.2 : 0, flagRoom = 69 * K, axisH = fsNote * 3.2, legendH = data.legend ? fs * 2.6 : 0;
		const gapMin = 64 * K, need = [];
		m.lanes.forEach((_l, i) => {
			need.push(gapMin + (hasFork[i] ? forkDrop : 0));
		});
		let laneY = [], yFlagTop = 0, yFlagLow = 0, yAxis = 0, H = 0;
		function rows(spread) {
			let y = hPhase + flagRoom + gapMin * .35;
			laneY = [];
			m.lanes.forEach((_l, i) => {
				laneY.push(y + spread / 2);
				y += need[i] + spread;
			});
			const yLast = laneY[laneY.length - 1];
			yFlagTop = laneY[0] - 34 * K;
			yFlagLow = yLast + (hasFork[m.lanes.length - 1] ? forkDrop + 30 * K : 34 * K);
			yAxis = Math.max(y - spread / 2 - gapMin * .65 + flagRoom, yFlagLow + flagRoom - 23 * K);
			H = yAxis + axisH + legendH;
		}
		rows(0);
		if (Hbox > H + 1) rows((Hbox - H - 1) / m.lanes.length);
		const Y = (i) => laneY[i];
		const svg = el("svg", {
			class: "layout-lane-graph__svg",
			viewBox: "0 0 " + W + " " + H,
			width: W,
			height: H,
			role: "img"
		}, host);
		const gBand = el("g", {}, svg), gGuide = el("g", {}, svg), gLane = el("g", {}, svg), gHelp = el("g", {}, svg), gLink = el("g", {}, svg), gNode = el("g", {}, svg), gText = el("g", {}, svg);
		const taken = [];
		m.phases.forEach((p, i) => {
			const a = dayX[p.d0], b = dayX[Math.min(p.d1, m.nDays - 1) + 1], g = el("g", { class: "layout-lane-graph__phase" }, gBand);
			go(g, p.go);
			el("rect", {
				class: "layout-lane-graph__band",
				"data-odd": i % 2 ? "1" : null,
				x: a,
				y: 0,
				width: b - a,
				height: yAxis
			}, g);
			el("line", {
				class: "layout-lane-graph__phase-edge",
				x1: a,
				y1: 0,
				x2: a,
				y2: yAxis
			}, g);
			const t = text(g, a + 8 * K, fsNote * 1.25, p.name, "layout-lane-graph__phase-name");
			if (measure(t, p.name, fsNote) > b - a - 12 * K) t.setAttribute("class", "layout-lane-graph__phase-name layout-lane-graph__phase-name--tight");
			taken.push({
				x0: a,
				x1: a + measure(t, p.name, fsNote) + 10 * K,
				y0: 0,
				y1: hPhase
			});
		});
		m.lanes.forEach((l) => {
			const ly = Y(l.i), xs = [];
			m.events.forEach((e) => {
				if (e.lane === l.i || e.helpers.indexOf(l.i) >= 0 || e.from === l.i) xs.push(ex(e));
			});
			if (xs.length) el("line", {
				class: "layout-lane-graph__lane",
				"data-cat": l.cat,
				x1: Math.min(...xs),
				y1: ly,
				x2: Math.max(...xs),
				y2: ly
			}, gLane);
			el("path", {
				class: "layout-lane-graph__dot",
				"data-cat": l.cat,
				d: circle(fsName * .35, ly, fsName * .3)
			}, gText);
			text(gText, fsName * .9, ly, l.name, "layout-lane-graph__lane-name", { "dominant-baseline": "central" });
		});
		const flagsTop = [], flagsLow = [], named = [];
		m.events.forEach((e) => {
			const x = ex(e), ly = Y(e.lane), cat = m.lanes[e.lane].cat, r = R[e.weight] || R[0];
			if (e.helpers.length) {
				const ys = e.helpers.map(Y);
				el("line", {
					class: "layout-lane-graph__help",
					x1: x,
					y1: Math.min(ly, ...ys),
					x2: x,
					y2: Math.max(ly, ...ys)
				}, gHelp);
				e.helpers.forEach((k) => {
					el("circle", {
						class: "layout-lane-graph__helper",
						"data-cat": m.lanes[k].cat,
						cx: x,
						cy: Y(k),
						r: 2.4 * K
					}, gNode);
				});
			}
			if (e.from != null) {
				let xm = x - slotW / 2;
				const rr = Math.min(8 * K, slotW / 2 - R[0]);
				if (xm - rr < x0) xm = x0 + rr;
				taken.push({
					x0: xm - 4,
					x1: xm + 4,
					y0: Math.min(Y(e.from), ly),
					y1: Math.max(Y(e.from), ly)
				});
				el("path", {
					class: "layout-lane-graph__handover",
					"data-cat": cat,
					d: hop(xm - rr, Y(e.from), x, ly, xm, Math.max(2, rr))
				}, gLink);
			}
			let ny = ly;
			if (e.kind === "fork") {
				const fr = 7 * K, sub = ly + forkDrop, xa = x - r - 4 * K;
				ny = sub;
				el("path", {
					class: "layout-lane-graph__fork",
					"data-cat": cat,
					d: "M" + (xa - 2 * fr) + "," + ly + "Q" + (xa - fr) + "," + ly + " " + (xa - fr) + "," + (ly + fr) + "V" + (sub - fr) + "Q" + (xa - fr) + "," + sub + " " + xa + "," + sub + "H" + (x + r + 8 * K)
				}, gLink);
				cross(gNode, x + r + 8 * K, sub, 3.4 * K, cat);
				taken.push({
					x0: xa - 2 * fr,
					x1: x + r + 12 * K,
					y0: ly,
					y1: sub + 4
				});
				if (e.label) {
					const fw = measure(text(gText, x, sub + r + fs * 1.15, e.label, "layout-lane-graph__fork-name", {
						"data-cat": cat,
						"text-anchor": "middle"
					}), e.label, fs);
					taken.push({
						x0: x - fw / 2,
						x1: x + fw / 2,
						y0: sub + r + 2,
						y1: sub + r + fs * 1.4
					});
				}
			}
			const g = el("g", {
				class: "layout-lane-graph__node",
				"data-kind": e.kind,
				"data-weight": e.weight
			}, gNode);
			go(g, e.src.go);
			if (e.kind === "head") el("path", {
				class: "layout-lane-graph__ring",
				"data-cat": cat,
				d: circle(x, ny, r + 3.5 * K)
			}, g);
			el("path", {
				class: "layout-lane-graph__mark",
				"data-cat": cat,
				"data-open": e.kind === "fork" || e.kind === "drop" ? "1" : null,
				d: circle(x, ny, r)
			}, g);
			if (e.kind === "drop") {
				const dd = r + 2.5 * K;
				el("path", {
					class: "layout-lane-graph__strike",
					"data-cat": cat,
					d: "M" + (x - dd) + "," + (ny + dd) + "L" + (x + dd) + "," + (ny - dd)
				}, g);
			}
			if (e.src.title) el("title", {}, g).textContent = e.src.date + "  " + e.src.title;
			taken.push({
				x0: x - r - 2,
				x1: x + r + 2,
				y0: ny - r - 2,
				y1: ny + r + 2
			});
			if (e.kind === "key" || e.kind === "head") (e.lane >= m.lanes.length / 2 ? flagsLow : flagsTop).push({
				e,
				x,
				y: ny,
				r: r + (e.kind === "head" ? 3.5 * K : 0),
				cat
			});
			else if (e.label && e.kind !== "fork" && e.weight > 0) named.push({
				e,
				x,
				y: ny,
				r
			});
		});
		function flag(x, y, str, solid, cat) {
			const g = el("g", {
				class: "layout-lane-graph__flag",
				"data-solid": solid ? "1" : null,
				"data-cat": cat
			}, gText);
			const t = text(g, x, y, str, "layout-lane-graph__flag-name", {
				"text-anchor": "middle",
				"dominant-baseline": "central"
			});
			const w = measure(t, str, fs) + 14 * K, hh = fs * 1.6;
			g.insertBefore(el("rect", {
				class: "layout-lane-graph__flag-box",
				x: x - w / 2,
				y: y - hh / 2,
				width: w,
				height: hh
			}), t);
			return {
				x0: x - w / 2,
				x1: x + w / 2,
				h: hh,
				g
			};
		}
		[[
			flagsTop,
			-1,
			yFlagTop
		], [
			flagsLow,
			1,
			yFlagLow
		]].forEach(([set, dir, base]) => {
			const levels = [];
			set.sort((a, b) => a.x - b.x).forEach((f) => {
				let fy = base, lv = 0, b = flag(f.x, fy, f.e.label || "", f.e.weight >= 2, f.cat);
				while (levels[lv] != null && levels[lv] > b.x0 - 6) lv++;
				if (lv) {
					gText.removeChild(b.g);
					fy = base + dir * lv * (fs * 1.6 + 5 * K);
					b = flag(f.x, fy, f.e.label || "", f.e.weight >= 2, f.cat);
				}
				levels[lv] = b.x1;
				go(b.g, f.e.src.go);
				el("line", {
					class: "layout-lane-graph__leader",
					x1: f.x,
					y1: fy - dir * b.h / 2,
					x2: f.x,
					y2: f.y + dir * (f.r + 2)
				}, gLink);
				taken.push({
					x0: b.x0,
					x1: b.x1,
					y0: fy - b.h / 2,
					y1: fy + b.h / 2
				});
				taken.push({
					x0: f.x - 2,
					x1: f.x + 2,
					y0: Math.min(fy, f.y),
					y1: Math.max(fy, f.y)
				});
			});
		});
		named.forEach((nm) => {
			const label = nm.e.label || "";
			const hgt = fs * 1.25, t = text(gText, 0, 0, label, "layout-lane-graph__name", {
				"text-anchor": "middle",
				"dominant-baseline": "central"
			});
			go(t, nm.e.src.go);
			const w = measure(t, label, fs), cx = Math.max(x0 + w / 2 + 3, Math.min(x1 - w / 2 - 3, nm.x));
			const up = nm.y - nm.r - 5 * K - hgt / 2, down = nm.y + nm.r + 5 * K + hgt / 2, step = hgt + 2 * K;
			const tries = [
				up,
				down,
				up - step,
				down + step,
				up - 2 * step,
				down + 2 * step
			];
			let cy = null;
			for (let i = 0; i < tries.length && cy == null; i++) {
				const ty = tries[i], box = {
					x0: cx - w / 2 - 3,
					x1: cx + w / 2 + 3,
					y0: ty - hgt / 2,
					y1: ty + hgt / 2
				};
				if (!taken.some((b) => hit(b, box))) cy = ty;
			}
			if (cy == null) {
				gText.removeChild(t);
				return;
			}
			t.setAttribute("x", String(cx));
			t.setAttribute("y", String(cy));
			taken.push({
				x0: cx - w / 2 - 3,
				x1: cx + w / 2 + 3,
				y0: cy - hgt / 2,
				y1: cy + hgt / 2
			});
		});
		el("line", {
			class: "layout-lane-graph__axis",
			x1: x0,
			y1: yAxis,
			x2: x1,
			y2: yAxis
		}, gGuide);
		let prev = null;
		const step = slotW < fsNote * 1.6 ? 2 : 1;
		for (let d = 0; d < m.nDays; d++) {
			const date = /* @__PURE__ */ new Date((m.d0 + d) * 864e5), mo = date.getUTCMonth() + 1, dd2 = date.getUTCDate(), cx2 = (dayX[d] + dayX[d + 1]) / 2;
			el("line", {
				class: "layout-lane-graph__tick",
				x1: dayX[d],
				y1: yAxis,
				x2: dayX[d],
				y2: yAxis + 5
			}, gGuide);
			const firstOfMonth = mo !== prev;
			prev = mo;
			if (firstOfMonth || d % step === 0) text(gText, cx2, yAxis + fsNote * 1.3, pad2(dd2), "layout-lane-graph__day", { "text-anchor": "middle" });
			if (firstOfMonth) text(gText, dayX[d], yAxis + fsNote * 2.7, mo + (data.month || ""), "layout-lane-graph__month");
		}
		el("line", {
			class: "layout-lane-graph__tick",
			x1,
			y1: yAxis,
			x2: x1,
			y2: yAxis + 5
		}, gGuide);
		if (data.legend) {
			let lx = x0;
			const ly2 = yAxis + axisH + legendH * .5, cat0 = m.lanes[0]?.cat ?? 1;
			data.legend.forEach((it) => {
				const g = el("g", { class: "layout-lane-graph__key" }, gText), s = 9 * K;
				if (it.kind === "handover") el("path", {
					class: "layout-lane-graph__handover",
					"data-cat": cat0,
					d: hop(lx, ly2 - s, lx + 3 * s, ly2 + s * .6, lx + 1.5 * s, 5 * K)
				}, g);
				else if (it.kind === "fork") {
					el("path", {
						class: "layout-lane-graph__fork",
						"data-cat": cat0,
						d: "M" + lx + "," + ly2 + "H" + (lx + 2.4 * s)
					}, g);
					cross(g, lx + 2.6 * s, ly2, 3.4 * K, cat0);
				} else if (it.kind === "helper") {
					el("line", {
						class: "layout-lane-graph__help",
						x1: lx + 1.5 * s,
						y1: ly2 - s,
						x2: lx + 1.5 * s,
						y2: ly2 + s
					}, g);
					el("circle", {
						class: "layout-lane-graph__helper",
						"data-cat": cat0,
						cx: lx + 1.5 * s,
						cy: ly2 + s,
						r: 2.4 * K
					}, g);
				} else el("rect", {
					class: "layout-lane-graph__flag-box",
					x: lx,
					y: ly2 - fs * .6,
					width: 3 * s,
					height: fs * 1.2
				}, g);
				const t = text(g, lx + 3 * s + 10 * K, ly2, it.name, "layout-lane-graph__key-name", { "dominant-baseline": "central" });
				lx += 3 * s + 10 * K + measure(t, it.name, fs) + 34 * K;
			});
		}
	}
	L.parts["lane-graph"] = function(host) {
		draw(host);
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => draw(host));
	};
	L.laneGraph = { draw };
	// src/lib/layout/overlay.ts
	function overlay(page, o = {}) {
		if (!page) return;
		const show = (page.dataset.show || "").split(/\s+/).filter((x) => x && x !== "grid");
		if (o.grid) show.push("grid");
		if (show.length) page.dataset.show = show.join(" ");
		else delete page.dataset.show;
		const old = page.querySelector(":scope > .layout-overlay");
		if (old) old.remove();
		if (!o.slots) return;
		const P = page.getBoundingClientRect(), k = P.width / page.offsetWidth;
		if (!k || !isFinite(k)) return;
		let html = "";
		page.querySelectorAll("[data-slot]").forEach((el) => {
			const r = el.getBoundingClientRect();
			if (!r.width || !r.height) return;
			html += "<i class=\"layout-overlay__slot\" style=\"position:absolute;outline:1.5px solid var(--color-accent);outline-offset:-1px;left:" + (r.left - P.left) / k + "px;top:" + (r.top - P.top) / k + "px;width:" + r.width / k + "px;height:" + r.height / k + "px\"><b class=\"layout-overlay__name\" style=\"position:absolute;left:0;top:0;padding:1px 6px;background:var(--color-accent);color:var(--color-on-cta);font:600 12px/1.5 var(--font-mono);font-style:normal;white-space:nowrap;\">" + Layout.h.esc(el.dataset.slot) + "</b></i>";
		});
		const box = document.createElement("div");
		box.className = "layout-overlay";
		box.setAttribute("aria-hidden", "true");
		box.style.cssText = "position:absolute;inset:0;z-index:30;pointer-events:none;";
		box.innerHTML = html;
		page.appendChild(box);
	}
	Layout.overlay = overlay;
	// src/lib/layout/deck.ts
	function deck(host, pages, o = {}) {
		const groups = [];
		const placeAt = [];
		let at = 0;
		pages.forEach((p) => {
			let g = groups[groups.length - 1];
			if (!g || g.name !== p.group) {
				g = {
					name: p.group,
					pages: []
				};
				groups.push(g);
			}
			placeAt.push([groups.length - 1, g.pages.length]);
			g.pages.push({
				id: p.id,
				name: p.name
			});
		});
		host.classList.add("layout-deck");
		host.innerHTML = pages.map((p, i) => {
			const prev = pages[i - 1], next = pages[i + 1];
			return "<div class=\"layout-deck__cell\" id=\"" + Layout.h.esc(p.id) + "\"><div class=\"layout-stage\">" + Layout.page(p.template, {
				frame: o.frame,
				slots: p.slots,
				mode: p.mode,
				furniture: {
					brand: o.brand ? {
						go: pages[0]?.id,
						...o.brand
					} : null,
					steps: groups,
					at: placeAt[i],
					names: o.names,
					number: i + 1 + "/" + pages.length,
					back: prev ? "← " + (o.back || "이전") : null,
					backId: prev && prev.id,
					next: next ? next.name + " →" : null,
					nextId: next && next.id
				}
			}) + "</div></div>";
		}).join("") + (o.viewer === false ? "" : "<div class=\"layout-viewer\" hidden><button type=\"button\" class=\"layout-viewer__turn\" data-dir=\"back\" aria-label=\"" + Layout.h.esc(o.back || "이전") + "\">‹</button><figure class=\"layout-viewer__figure\"><img class=\"layout-viewer__picture\" alt=\"\"><figcaption class=\"layout-viewer__caption\"><span class=\"layout-viewer__count\"></span><span class=\"layout-viewer__text\"></span></figcaption></figure><button type=\"button\" class=\"layout-viewer__turn\" data-dir=\"next\" aria-label=\"" + Layout.h.esc(o.forward || "다음") + "\">›</button></div>");
		const cells = Array.from(host.querySelectorAll(".layout-deck__cell")), viewer = host.querySelector(".layout-viewer");
		const indexOf = (id) => cells.map((c) => c.id).indexOf(id);
		function fit() {
			cells.forEach((c) => {
				Layout.fit(c.firstElementChild);
				const page = c.querySelector(".layout-page");
				if (page) Layout.track(page);
			});
		}
		function closeViewer() {
			if (viewer) viewer.hidden = true;
		}
		function show(i) {
			if (typeof i === "string") i = indexOf(i);
			at = Math.max(0, Math.min(cells.length - 1, i));
			closeViewer();
			cells.forEach((c, k) => {
				if (k === at) c.dataset.state = "current";
				else delete c.dataset.state;
				c.inert = k !== at;
			});
			const cur = cells[at];
			if (cur && window.history && history.replaceState) history.replaceState(null, "", "#" + cur.id);
		}
		if (viewer) host.querySelectorAll(".layout-deck__cell .layout-picture img").forEach((img) => {
			const box = img.parentNode;
			box.setAttribute("role", "button");
			box.tabIndex = 0;
		});
		let list = [], pos = 0;
		function one(box) {
			const img = box.querySelector("img");
			return {
				src: img.getAttribute("src") || "",
				alt: img.alt,
				full: img.dataset.full
			};
		}
		function setOf(box) {
			if (box.dataset.set) {
				const same = Array.from(box.closest(".layout-page")?.querySelectorAll(".layout-picture[data-set]") ?? []).filter((b) => b.dataset.set === box.dataset.set && b.querySelector("img"));
				return {
					list: same.map(one),
					at: same.indexOf(box)
				};
			}
			let more = [];
			try {
				more = JSON.parse(box.dataset.more || "[]");
			} catch {
				more = [];
			}
			return {
				list: [one(box)].concat(more),
				at: 0
			};
		}
		function turn(i) {
			if (!viewer) return;
			pos = (i + list.length) % list.length;
			const p = list[pos], img = viewer.querySelector("img");
			if (!p) return;
			img.src = p.full || p.src;
			img.alt = p.alt || "";
			viewer.querySelector(".layout-viewer__text").textContent = p.alt || "";
			viewer.querySelector(".layout-viewer__count").textContent = list.length > 1 ? pos + 1 + " / " + list.length : "";
		}
		function open(box) {
			if (!viewer) return;
			const s = setOf(box);
			list = s.list;
			viewer.dataset.count = String(list.length);
			turn(Math.max(0, s.at));
			viewer.hidden = false;
		}
		host.addEventListener("click", (ev) => {
			const target = ev.target;
			if (viewer && !viewer.hidden) {
				const dir = target.closest(".layout-viewer__turn");
				if (dir) {
					turn(pos + (dir.dataset.dir === "back" ? -1 : 1));
					return;
				}
				if (target.closest(".layout-viewer__picture") && list.length > 1) {
					turn(pos + 1);
					return;
				}
				closeViewer();
				return;
			}
			const go = target.closest("[data-go]"), pic = viewer && target.closest(".layout-picture");
			if (go) {
				const i = indexOf(go.dataset.go || "");
				if (i >= 0) show(i);
				return;
			}
			if (pic && pic.querySelector("img")) open(pic);
		});
		document.addEventListener("keydown", (ev) => {
			if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
			const k = ev.key, open_ = viewer && !viewer.hidden, target = ev.target;
			if (k === "Escape") {
				closeViewer();
				return;
			}
			if ((k === "Enter" || k === " ") && viewer && target.classList && target.classList.contains("layout-picture")) {
				ev.preventDefault();
				if (open_) closeViewer();
				else open(target);
				return;
			}
			if (open_) {
				if (list.length > 1 && (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === " ")) {
					ev.preventDefault();
					turn(pos + 1);
				} else if (list.length > 1 && (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp")) {
					ev.preventDefault();
					turn(pos - 1);
				}
				return;
			}
			if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown") {
				ev.preventDefault();
				show(at + 1);
			} else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") {
				ev.preventDefault();
				show(at - 1);
			} else if (k === "Home") {
				ev.preventDefault();
				show(0);
			} else if (k === "End") {
				ev.preventDefault();
				show(cells.length - 1);
			}
		});
		let sum = 0, last = 0, lock = 0;
		host.addEventListener("wheel", (ev) => {
			if (ev.ctrlKey || viewer && !viewer.hidden) return;
			ev.preventDefault();
			const now = Date.now(), d = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
			if (now < lock) {
				lock = Math.max(lock, now + 140);
				return;
			}
			if (now - last > 200) sum = 0;
			last = now;
			sum += ev.deltaMode === 1 ? d * 40 : d;
			if (Math.abs(sum) < 40) return;
			show(at + (sum > 0 ? 1 : -1));
			sum = 0;
			lock = now + 620;
		}, { passive: false });
		window.addEventListener("resize", fit);
		window.addEventListener("hashchange", () => {
			const i = indexOf(location.hash.slice(1));
			if (i >= 0 && i !== at) show(i);
		});
		fit();
		Layout.ready(host);
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
		show(Math.max(0, indexOf(location.hash.slice(1))));
		return {
			show,
			at: () => at
		};
	}
	Layout.deck = deck;
	// src/lib/browser.ts
	window.Layout = Layout;
})();
