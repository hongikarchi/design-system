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
	function schedule$1(d, o = {}) {
		const z = SIZE[o.density === "dense" ? "dense" : "roomy"], firsts = [];
		let x = 0;
		(d.years || []).forEach((y, i) => {
			if (i) firsts.push(x);
			x += y.n;
		});
		return "<div class=\"layout-schedule\"" + (o.density ? " data-density=\"" + o.density + "\"" : "") + (o.slot ? " data-slot=\"" + o.slot + "\"" : "") + " style=\"--_cols:" + d.cols + (d.nameWidth ? ";--_namew:" + d.nameWidth : "") + "\"><div class=\"layout-schedule__head\"><div></div><div>" + spans(d.years || [], "years") + (d.quarters ? spans(d.quarters, "quarters") : "") + "<div class=\"layout-schedule__months\">" + d.months.map((m, i) => "<span" + (firsts.indexOf(i) >= 0 ? " data-first" : "") + ">" + esc(m) + "</span>").join("") + "</div></div></div>" + d.rows.map((r) => row(r, z, firsts)).join("") + (d.legend ? "<div class=\"layout-schedule__legend\">" + d.legend.map((g) => "<span" + (g.kind ? " data-kind=\"" + g.kind + "\"" : "") + (g.tone != null ? " data-tone=\"" + g.tone + "\"" : "") + "><i></i>" + esc(g.name) + "</span>").join("") + "</div>" : "") + (d.notes ? "<ul class=\"layout-schedule__notes\">" + d.notes.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul>" : "") + "</div>";
	}
	h$1.schedule = schedule$1;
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
	[
		{
			id: "cover",
			name: "표지",
			documents: "both",
			frames: ["a3", "wide"],
			furniture: false,
			header: false,
			slots: {
				kicker: "16:9 only: a short line over the title",
				title: "the document's name, one line",
				subtitle: "what kind of document it is",
				meta: "one or two short lines: place, date",
				logo: "the office's mark { src }; a client's mark never goes here"
			},
			sample: function(frame) {
				return {
					kicker: frame === "wide" ? "덧붙이는 제안" : null,
					title: "문서의 이름",
					subtitle: "문서의 종류",
					meta: ["곳 · 일의 이름", "2026. 00. 00."],
					logo: { src: (Layout.furniture.brand || {}).ink }
				};
			},
			bleed: function(s, frame, h) {
				return "<div class=\"template-cover__box\">" + (s.kicker ? "<p class=\"template-cover__kicker\" data-slot=\"kicker\">" + h.esc(s.kicker) + "</p>" : "") + "<h1 class=\"template-cover__title\" data-slot=\"title\">" + h.esc(s.title) + "</h1><p class=\"template-cover__subtitle\" data-slot=\"subtitle\">" + h.esc(s.subtitle) + "</p><div class=\"template-cover__meta\" data-slot=\"meta\">" + (s.meta || []).map(function(m) {
					return "<p>" + h.esc(m) + "</p>";
				}).join("") + "</div>" + (s.logo && s.logo.src ? "<img class=\"template-cover__logo\" data-slot=\"logo\" src=\"" + h.esc(s.logo.src) + "\" alt=\"\">" : "") + "</div>";
			},
			body: function() {
				return "";
			}
		},
		{
			id: "contents",
			name: "차례",
			documents: "wide",
			frames: ["wide"],
			header: false,
			slots: {
				parts: "three to seven of { no, name, line }: a numeral, the part's name, one grey line",
				index: "instead of parts: groups of { kind, items: [[name, page]] }",
				note: "{ text, small }: one line under the page, with a smaller line if needed"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					parts: [
						"I",
						"II",
						"III",
						"IV",
						"V"
					].map(function(no) {
						return {
							no,
							name: "부분의 " + w.name,
							line: w.line
						};
					}),
					note: { text: "쪽 아래 한 줄: 이 문서의 다섯 부분" }
				};
			},
			body: function(s, frame, h) {
				return (s.index ? "<div class=\"layout-toc template-contents__index\" data-slot=\"index\">" + s.index.map(function(g) {
					return "<span class=\"layout-toc__kind\">" + h.esc(g.kind) + "</span><span class=\"layout-toc__names\">" + g.items.map(function(it) {
						return "<b>" + h.esc(it[0]) + "</b>";
					}).join("") + "</span><span class=\"layout-toc__pages\">" + g.items.map(function(it) {
						return "<b>" + h.esc(it[1]) + "</b>";
					}).join("") + "</span>";
				}).join("") + "</div>" : "<ol class=\"layout-chapters template-contents__parts\" data-slot=\"parts\">" + (s.parts || []).map(function(p) {
					return "<li class=\"layout-chapters__item\"><b class=\"layout-chapters__name\"><span>" + h.esc(p.no) + "</span>" + h.esc(p.name) + "</b>" + (p.line ? "<small class=\"layout-chapters__line\">" + h.esc(p.line) + "</small>" : "") + "</li>";
				}).join("") + "</ol>") + (s.note ? "<p class=\"layout-footline\" data-slot=\"note\">" + h.esc(s.note.text) + (s.note.small ? "<small>" + h.esc(s.note.small) + "</small>" : "") + "</p>" : "");
			}
		},
		{
			id: "opener",
			name: "여는 쪽",
			documents: "a3",
			frames: ["a3"],
			mode: "dark",
			header: false,
			slots: {
				picture: "the picture behind the whole page { src }",
				name: "the name of what this part is about, one line, centred",
				line: "one line under the name",
				history: "up to 10 of { src, year, name, state }: state 'planned' for what is still to come, 'current' for the one the document is about"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					picture: {},
					name: w.name,
					line: w.line,
					history: h.times(10, function(i) {
						return {
							year: i < 7 ? String(2008 + i * 2) : "예정",
							name: w.name,
							state: i === 9 ? "current" : i >= 7 ? "planned" : null
						};
					})
				};
			},
			bleed: function(s, frame, h) {
				return h.picture(s.picture, { slot: "picture" }) + "<div class=\"template-opener__shade\"></div>";
			},
			body: function(s, frame, h) {
				return "<div class=\"layout-grid\">" + h.slot("centre", "1 / 13", "1 / 5", "<div class=\"template-opener__centre\"><h1 class=\"layout-title\" data-slot=\"name\">" + h.esc(s.name) + "</h1><p class=\"layout-lead template-opener__line\" data-slot=\"line\">" + h.esc(s.line) + "</p></div>") + h.slot("history", "1 / 13", "5 / 7", "<div class=\"layout-history\" style=\"--_n:" + s.history.length + "\">" + s.history.map(function(ev) {
					return "<div class=\"layout-history__item\"" + (ev.state ? " data-state=\"" + h.esc(ev.state) + "\"" : "") + ">" + h.picture(ev) + "<div class=\"layout-history__tick\"><i></i></div><b class=\"layout-history__year\">" + h.esc(ev.year) + "</b><span class=\"layout-history__name\">" + h.esc(ev.name) + "</span></div>";
				}).join("") + "</div>", { cls: "template-opener__history" }) + "</div>";
			}
		},
		{
			id: "bleed",
			name: "사진 가득",
			documents: "both",
			frames: ["a3", "wide"],
			mode: "dark",
			header: function(frame) {
				return frame !== "wide";
			},
			slots: {
				picture: "the picture behind the whole page { src }",
				title: "the page's title",
				lead: "one line",
				kicker: "16:9: a short line over the title",
				drawing: "A3: true leaves the place of a key drawing in white lines; its numbered marks, north arrow and scale bar are marks of the drawing system (layout helpers)",
				marks: "A3: up to three of { n, name, line }: the numbered places of the drawing"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					picture: {},
					title: w.title,
					lead: w.lead,
					kicker: frame === "wide" ? "쪽의 종류" : null,
					drawing: true,
					marks: h.times(3, function(i) {
						return {
							n: i + 1,
							name: "곳의 이름",
							line: w.line
						};
					})
				};
			},
			bleed: function(s, frame, h) {
				return h.picture(s.picture, { slot: "picture" }) + "<div class=\"template-bleed__shade\"></div>" + (frame === "wide" ? "<div class=\"template-bleed__caption\">" + (s.kicker ? "<p class=\"layout-kicker\" data-slot=\"kicker\">" + h.esc(s.kicker) + "</p>" : "") + "<h1 class=\"layout-title\" data-slot=\"title\">" + h.esc(s.title) + "</h1>" + (s.lead ? "<p class=\"layout-lead\" data-slot=\"lead\">" + h.esc(s.lead) + "</p>" : "") + "</div>" : "");
			},
			body: function(s, frame, h) {
				if (frame === "wide") return "";
				return "<div class=\"layout-grid\">" + (s.drawing ? h.slot("drawing", "1 / 4", "1 / 5", h.drawing({ theme: "deck-dark" })) : "") + h.slot("marks", "1 / 4", "5 / 7", "<ol class=\"template-bleed__marks\">" + (s.marks || []).map(function(m) {
					return "<li>" + h.mark(m.n, null, null, "deck-dark") + "<b class=\"layout-strong\">" + h.esc(m.name) + "</b><span>" + h.esc(m.line) + "</span></li>";
				}).join("") + "</ol>") + "</div>";
			}
		},
		{
			id: "statement",
			name: "한 문장",
			documents: "none",
			frames: ["a3", "wide"],
			header: false,
			slots: {
				sentence: "the one sentence the page stands on",
				quote: "optional: a second line under it, what was said at the moment",
				small: "optional: small print, one short line (date, who)",
				picture: "optional: a picture behind the whole page { src, alt, fit }, dimmed by a shade of the page's ground"
			},
			sample: function(frame) {
				return {
					sentence: "이 쪽이 서 있는 한 문장이 놓이는 자리입니다.",
					quote: "그 자리에서 나온 말 한 줄",
					small: "2026. 00. 00. · 말한 사람",
					picture: frame === "wide" ? {} : null
				};
			},
			bleed: function(s, frame, h) {
				return s.picture ? h.picture(s.picture, { slot: "picture" }) + "<div class=\"template-statement__shade\"></div>" : "";
			},
			body: function(s, frame, h) {
				return "<div class=\"layout-grid\">" + h.slot("statement", "1 / 9", "1 / -1", "<div class=\"template-statement__block\"><h1 class=\"layout-title template-statement__sentence\" data-slot=\"sentence\">" + h.esc(s.sentence) + "</h1>" + (s.quote ? "<p class=\"layout-lead template-statement__quote\" data-slot=\"quote\">" + h.esc(s.quote) + "</p>" : "") + (s.small ? "<p class=\"layout-label template-statement__small\" data-slot=\"small\">" + h.esc(s.small) + "</p>" : "") + "</div>") + "</div>";
			}
		},
		{
			id: "building",
			name: "건물 쪽",
			documents: "a3",
			frames: ["a3"],
			mode: "dark",
			slots: {
				picture: "the picture behind the whole page { src }",
				title: "the building's name and what it is, one line",
				lead: "one line",
				text: "body of three lines",
				facts: "{ head, rows: [[key, value]] }: three rows; more rows push the plan down",
				keymap: "key plan of the site, the page's building filled: a drawing, no marks",
				plan: "{ name }: the name line '<floor> 평면 · EL <level>' and the plan box; north arrow and scale bar are marks of the drawing system (layout helpers)",
				pictures: "two small pictures { src, caption }"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					picture: {},
					title: "건물 이름 : 이 건물이 하는 일",
					lead: w.lead,
					text: w.body(3),
					facts: {
						head: "건물 개요",
						rows: [
							["규모", "지상 0층"],
							["연면적", "0,000㎡"],
							["용도", w.value]
						]
					},
					plan: { name: "1층 평면 · EL 000" },
					pictures: [{ caption: w.caption }, { caption: w.caption }]
				};
			},
			bleed: function(s, frame, h) {
				return h.picture(s.picture, { slot: "picture" }) + "<div class=\"template-building__shade\"></div>";
			},
			body: function(s, frame, h) {
				return "<div class=\"layout-grid\">" + h.slot("column", "1 / 5", "1 / 7", "<p class=\"layout-text template-building__text\" data-slot=\"text\">" + h.esc(s.text) + "</p><div class=\"template-building__facts\">" + h.facts(s.facts.rows, {
					head: s.facts.head,
					slot: "facts"
				}) + "</div><div class=\"template-building__keymap\">" + h.drawing({
					slot: "keymap",
					north: false,
					scale: false
				}) + "</div><p class=\"layout-label template-building__plan-name\" data-slot=\"plan-name\">" + h.esc(s.plan.name) + "</p><div class=\"template-building__plan\">" + h.drawing({
					slot: "plan",
					theme: "deck-dark"
				}) + "</div><div class=\"template-building__pictures\" data-slot=\"pictures\">" + s.pictures.map(function(p) {
					return h.figure(p);
				}).join("") + "</div>") + "</div>";
			}
		},
		{
			id: "picture-text",
			name: "사진과 글",
			documents: "both",
			frames: ["a3", "wide"],
			inset: "document",
			header: function(frame) {
				return frame !== "wide";
			},
			slots: {
				title: "the name of the work",
				lead: "A3: one line under the title",
				sub: "16:9: one line under the name (the name in a second language)",
				pictures: "1 to 3 of { src }: the first large, two small under it",
				facts: "[[key, value]]: laid in two columns; a row of { wide: true, 0: key, 1: value } takes the whole width",
				text: "paragraphs",
				drawing: "A3: true leaves the place of a drawing under the text (north arrow and scale bar are marks of the drawing system (layout helpers))",
				foot: "16:9: { no, name }: where this page stands in a run of works"
			},
			sample: function(frame, h) {
				var w = h.words, wideRow = [w.key, w.value + " · " + w.value + " · " + w.value];
				wideRow.wide = true;
				return {
					title: "작업의 이름",
					lead: w.lead,
					sub: "둘째 줄 이름",
					pictures: [
						{},
						{},
						{}
					],
					facts: [
						[w.key, w.value],
						[w.key, w.value],
						[w.key, w.value],
						[w.key, w.value],
						wideRow
					],
					text: frame === "wide" ? [
						w.body(5),
						w.body(4),
						w.body(4)
					] : [w.body(6)],
					drawing: frame !== "wide",
					foot: {
						no: "01",
						name: "작업의 이름"
					}
				};
			},
			body: function(s, frame, h) {
				var wide = frame === "wide";
				return "<div class=\"template-picture-text__body\"><div class=\"template-picture-text__pictures\" data-slot=\"pictures\" data-count=\"" + s.pictures.length + "\">" + s.pictures.map(function(p) {
					return h.picture(p);
				}).join("") + "</div><div class=\"template-picture-text__column\">" + (wide ? "<h1 class=\"template-picture-text__title\" data-slot=\"title\">" + h.esc(s.title) + "</h1>" + (s.sub ? "<p class=\"template-picture-text__sub\" data-slot=\"sub\">" + h.esc(s.sub) + "</p>" : "") : "") + "<dl class=\"template-picture-text__facts\" data-slot=\"facts\">" + s.facts.map(function(r) {
					return "<dt>" + h.esc(r[0]) + "</dt><dd" + (r.wide ? " data-wide" : "") + ">" + h.esc(r[1]) + "</dd>";
				}).join("") + "</dl><div class=\"template-picture-text__text\" data-slot=\"text\">" + s.text.map(function(p) {
					return "<p class=\"layout-text\">" + h.esc(p) + "</p>";
				}).join("") + "</div>" + (s.drawing && !wide ? "<div class=\"template-picture-text__drawing\">" + h.drawing({ slot: "drawing" }) + "</div>" : "") + (wide && s.foot ? "<p class=\"template-picture-text__foot\" data-slot=\"foot\"><b>" + h.esc(s.foot.no) + "</b>" + h.esc(s.foot.name) + "</p>" : "") + "</div></div>";
			}
		},
		{
			id: "map-tiles",
			name: "지도와 사진",
			documents: "a3",
			frames: ["a3"],
			slots: {
				title: "the page's title",
				lead: "one line",
				map: "the map, a drawing that fills its box; north arrow, scale bar, legend and leaders are marks of the drawing system (layout helpers)",
				numbers: "2 to 4 of { figure, note }: what the map adds up to, at its upper left",
				marks: "{ right: [n], left: [n] }: the tiles' numbers as marks on the map's two edges, each with a leader to its place",
				tiles: "16 pictures { src } in 4 x 4, numbered from 1 in reading order"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					title: w.title,
					lead: w.lead,
					numbers: h.times(4, function(i) {
						return {
							figure: i === 2 ? "00.0%" : "0,000㎡",
							note: w.key
						};
					}),
					marks: {
						right: h.times(10, function(i) {
							return i + 1;
						}),
						left: h.times(6, function(i) {
							return i + 11;
						})
					},
					tiles: h.times(16, function() {
						return {};
					})
				};
			},
			body: function(s, frame, h) {
				function marks(side) {
					return "<div class=\"template-map-tiles__marks\" data-side=\"" + side + "\" data-slot=\"marks-" + side + "\">" + ((s.marks || {})[side] || []).map(function(n) {
						return "<span class=\"template-map-tiles__mark\">" + h.mark(n, "sequence") + h.draw("leader", { dot: side === "right" ? "start" : "end" }) + "</span>";
					}).join("") + "</div>";
				}
				return "<div class=\"layout-grid\">" + h.slot("map", "1 / 7", "1 / 7", h.drawing({ inner: "<div class=\"template-map-tiles__numbers\" data-slot=\"numbers\">" + (s.numbers || []).map(function(n) {
					return "<div><b class=\"layout-number__figure\">" + h.esc(n.figure) + "</b><span class=\"layout-label template-map-tiles__note\">" + h.esc(n.note) + "</span></div>";
				}).join("") + "</div>" + marks("right") + marks("left") + "<div class=\"template-map-tiles__legend\" data-slot=\"legend\">" + h.draw("legend") + "</div>" })) + h.slot("tiles", "7 / 13", "1 / 7", "<div class=\"layout-tiles\" style=\"--_n:4\">" + s.tiles.map(function(p, i) {
					return "<div class=\"layout-tiles__item\">" + h.picture(p) + h.mark(i + 1, "sequence") + "</div>";
				}).join("") + "</div>") + "</div>";
			}
		},
		{
			id: "plan-key",
			name: "도면과 열쇠 단",
			documents: "both",
			frames: ["a3", "wide"],
			slots: {
				title: "the page's title",
				lead: "one line",
				drawing: "the drawing { src }; north arrow, scale bar, numbered marks and leaders come from the drawing system",
				legend: "[[name, { kind: 'line' | 'dot', color, style }]]: what the fills and lines of the drawing mean",
				marks: "[{ n, name, note, line, color }]: the numbered places of the drawing; the same numbers stand in the drawing",
				facts: "optional { head, rows: [[key, value]] }"
			},
			sample: function(frame, h) {
				var w = h.words, wide = frame === "wide";
				return {
					title: w.title,
					lead: w.lead,
					drawing: {},
					legend: wide ? null : [
						["면의 이름", { color: "var(--color-line)" }],
						["면의 이름", { color: "var(--layout-color-bar)" }],
						["선의 이름", {
							kind: "line",
							style: "dashed"
						}]
					],
					marks: h.times(wide ? 5 : 4, function(i) {
						return {
							n: i + 1,
							name: "곳의 이름",
							note: wide ? "하는 일" : null,
							line: wide ? "000㎡" : w.line
						};
					}),
					facts: wide ? null : {
						head: "개요",
						rows: [[w.key, w.value], [w.key, w.value]]
					}
				};
			},
			body: function(s, frame, h) {
				var wide = frame === "wide";
				return "<div class=\"layout-grid\">" + h.slot("drawing", "1 / 9", "1 / 7", h.drawing({})) + h.slot("key", "9 / 13", "1 / 7", (s.legend ? "<div class=\"template-plan-key__legend\" data-slot=\"legend\">" + h.legend(s.legend, "column") + "</div>" : "") + "<ol class=\"template-plan-key__marks\" data-slot=\"marks\">" + s.marks.map(function(m) {
					return "<li>" + h.mark(m.n, wide ? null : "sequence", m.color) + "<span class=\"template-plan-key__name\">" + h.esc(m.name) + (m.note ? " <small>" + h.esc(m.note) + "</small>" : "") + "</span>" + (m.line ? "<span class=\"template-plan-key__line\">" + h.esc(m.line) + "</span>" : "") + "</li>";
				}).join("") + "</ol>" + (s.facts ? "<div class=\"template-plan-key__facts\">" + h.facts(s.facts.rows, {
					head: s.facts.head,
					align: "start",
					key: "58px",
					slot: "facts"
				}) + "</div>" : ""), { cls: "template-plan-key__key" }) + "</div>";
			}
		},
		{
			id: "picture-row",
			name: "사진 줄",
			documents: "both",
			frames: ["a3", "wide"],
			slots: {
				title: "the page's title",
				lead: "one line",
				pictures: "2 to 6 of { src, mark, name, line, facts: [[key, value]] }; mark is the number that ties the picture to the table below",
				keys: "optional: 'long' widens the key column under the pictures, for keys of more than three letters",
				below: "optional { head, rows: [[key, value]], columns }: a table under the row; columns 2 sets a long list in two columns, read down the first, then the second. On A3 the pictures then take a fixed height; on 16:9, and without a table, they fill what is left"
			},
			sample: function(frame, h) {
				var w = h.words, n = frame === "wide" ? 4 : 5;
				return {
					title: w.title,
					lead: w.lead,
					pictures: h.times(n, function(i) {
						return {
							mark: i + 1,
							name: w.name,
							line: w.line,
							facts: [[w.key, w.value], [w.key, w.value]]
						};
					}),
					below: frame === "wide" ? null : {
						head: w.head,
						rows: h.times(4, function() {
							return [w.key, w.value];
						})
					}
				};
			},
			body: function(s, frame, h) {
				return "<div class=\"template-picture-row__body\"" + (s.below ? " data-below" : "") + "><div class=\"layout-pictures\" data-slot=\"pictures\" style=\"--_n:" + s.pictures.length + "\">" + s.pictures.map(function(p) {
					return "<div class=\"template-picture-row__item\">" + h.picture(p) + "<p class=\"template-picture-row__name\">" + (p.mark != null ? h.mark(p.mark) : "") + "<span>" + h.esc(p.name) + "</span></p>" + (p.line ? "<p class=\"layout-text template-picture-row__line\">" + h.esc(p.line) + "</p>" : "") + (p.facts ? "<div class=\"template-picture-row__facts\">" + h.facts(p.facts, {
						align: "start",
						rules: "none",
						key: s.keys === "long" ? "84px" : "47px"
					}) + "</div>" : "") + "</div>";
				}).join("") + "</div>" + (s.below ? "<div class=\"template-picture-row__below\" data-slot=\"below\"" + (s.below.columns === 2 ? " data-columns=\"2\" style=\"--_rows:" + Math.ceil(s.below.rows.length / 2) + "\"" : "") + "><div class=\"layout-block-head\">" + h.esc(s.below.head) + "</div>" + h.facts(s.below.rows, {
					align: "start",
					key: "261px"
				}) + "</div>" : "") + "</div>";
			}
		},
		{
			id: "comparison",
			name: "나란히 비교",
			documents: "a3",
			frames: ["a3", "wide"],
			slots: {
				title: "the page's title",
				lead: "one line",
				legend: "one line for all drawings: items of [name, { kind, color, width, style }]",
				columns: "3 or 4 of { name, sub, line, keys: [name], rows: [[key, value]], note, picture: { src } }; line, keys, note and picture may be left out, and a column without a picture gives its room to the drawing"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					title: w.title,
					lead: w.lead,
					legend: [["범례 이름", {
						kind: "line",
						style: "dashed"
					}]],
					columns: h.times(3, function() {
						return {
							name: w.name,
							sub: "곳 · 종류",
							line: w.line,
							keys: [
								w.name,
								w.name,
								w.name
							],
							rows: [[w.key, "0,000㎡"], [w.key, "0,000㎡"]],
							picture: {}
						};
					})
				};
			},
			body: function(s, frame, h) {
				var n = s.columns.length;
				return "<div class=\"layout-grid template-comparison__grid\" data-n=\"" + n + "\" style=\"--_cols:" + n + "\">" + s.columns.map(function(c, i) {
					return h.slot("column", i + 1 + " / " + (i + 2), "1 / 7", "<h2 class=\"layout-heading\" data-slot=\"name\">" + h.esc(c.name) + "</h2><p class=\"layout-label template-comparison__sub\" data-slot=\"sub\">" + h.esc(c.sub) + "</p>" + (c.line ? "<p class=\"layout-label template-comparison__line\" data-slot=\"line\">" + h.esc(c.line) + "</p>" : "") + "<div class=\"template-comparison__drawing\">" + h.drawing({
						slot: "drawing",
						north: false,
						scale: i === 0,
						inner: c.keys && c.keys.length ? "<ol class=\"layout-keys template-comparison__keys\" data-slot=\"keys\">" + c.keys.map(function(k, j) {
							return "<li class=\"layout-keys__item\">" + h.mark(j + 1, "sequence") + h.esc(k) + "</li>";
						}).join("") + "</ol>" : ""
					}) + "</div><div class=\"template-comparison__rows\">" + h.facts(c.rows || [], {
						align: "start",
						rules: "none",
						slot: "rows"
					}) + (c.note ? "<p class=\"layout-label template-comparison__note\" data-slot=\"note\">" + h.esc(c.note) + "</p>" : "") + "</div>" + (c.picture ? "<div class=\"template-comparison__picture\">" + h.picture(c.picture, { slot: "picture" }) + "</div>" : ""), { cls: "template-comparison__column" });
				}).join("") + "</div>" + (s.legend && s.legend.length ? "<div class=\"template-comparison__legend\" data-slot=\"legend\">" + h.legend(s.legend) + "</div>" : "");
			}
		},
		{
			id: "terms",
			name: "낱말 표",
			documents: "both",
			frames: ["a3", "wide"],
			mode: function(frame) {
				return frame === "wide" ? "dark" : "light";
			},
			slots: {
				title: "the page's title",
				lead: "one line",
				heads: "A3: the small names over the cells of the first row",
				terms: "three of { name, note, sub, line, more: [{ name, note, sub, line }], picture: { src } } for A3 (a row), or { name, sub, items: [[key, text, example]] } for 16:9 (a column)",
				joiner: "16:9: a sign between the columns, such as ×"
			},
			sample: function(frame, h) {
				var w = h.words, cell = function() {
					return {
						name: "낱말",
						note: "뜻풀이",
						sub: "한마디",
						line: w.line
					};
				};
				if (frame === "wide") return {
					title: w.title,
					joiner: "×",
					terms: h.times(3, function() {
						return {
							name: "낱말",
							sub: "낱말의 다섯 갈래",
							items: h.times(5, function() {
								return [
									"갈래",
									w.line,
									"예: 보기"
								];
							})
						};
					})
				};
				return {
					title: w.title,
					lead: w.lead,
					heads: [
						"바탕",
						"원칙",
						"뜻"
					],
					terms: h.times(3, function() {
						var t = cell();
						t.more = [cell(), cell()];
						t.picture = {};
						return t;
					})
				};
			},
			body: function(s, frame, h) {
				var e = h.esc;
				if (frame === "wide") return "<div class=\"template-terms__columns\" data-slot=\"terms\">" + s.terms.map(function(t, i) {
					return "<section class=\"template-terms__column\"" + (i && s.joiner ? " data-joiner=\"" + e(s.joiner) + "\"" : "") + "><h2 class=\"layout-title\">" + e(t.name) + "</h2><p class=\"template-terms__accent\">" + e(t.sub) + "</p><dl>" + (t.items || []).map(function(it) {
						return "<dt>" + e(it[0]) + "</dt><dd>" + e(it[1]) + (it[2] ? "<small>" + e(it[2]) + "</small>" : "") + "</dd>";
					}).join("") + "</dl></section>";
				}).join("") + "</div>";
				var cell = function(c, head) {
					return "<div class=\"template-terms__cell\">" + (head ? "<p class=\"template-terms__head\">" + e(head) + "</p>" : "") + "<p class=\"layout-heading\">" + e(c.name) + (c.note ? " <small>" + e(c.note) + "</small>" : "") + "</p>" + (c.sub ? "<p class=\"template-terms__sub\">" + e(c.sub) + "</p>" : "") + (c.line ? "<p class=\"layout-text\">" + e(c.line) + "</p>" : "") + "</div>";
				};
				return "<div class=\"layout-grid\">" + s.terms.map(function(t, i) {
					var rows = 2 * i + 1 + " / " + (2 * i + 3);
					return h.slot("term", "1 / 9", rows, [t].concat(t.more || []).map(function(c, j) {
						return cell(c, i === 0 && s.heads ? s.heads[j] : null);
					}).join(""), { cls: "template-terms__row" }) + (t.picture ? h.slot("picture", "9 / 13", rows, h.picture(t.picture)) : "");
				}).join("") + "</div>";
			}
		},
		{
			id: "schedule",
			name: "일정표",
			documents: "both",
			frames: ["a3", "wide"],
			inset: "document",
			slots: {
				title: "the page's title",
				lead: "one line: the dates that matter",
				density: "'dense' for a table of many rows (bar names at the note step), otherwise the roomy table of a few rows",
				schedule: "the table's data, as Layout.h.schedule takes it: cols, years, quarters, months, rows (name, bars, lines, brackets, or a section name), legend, notes",
				graph: "in place of the table: a lane graph, as Layout.h.laneGraph takes it (src/lib/layout/lane-graph.ts): first, lanes, phases, events, legend. Lanes are rows, days are columns; it fills the content area"
			},
			sample: function(frame, h) {
				var months = function(from, n) {
					return h.times(n, function(i) {
						return String((from - 1 + i) % 12 + 1);
					});
				};
				if (frame === "wide") return {
					title: "전체 일정",
					lead: h.words.lead,
					schedule: {
						cols: 14,
						years: [{
							name: "첫 해",
							n: 2
						}, {
							name: "둘째 해",
							n: 12
						}],
						months: months(11, 14).map(function(m) {
							return m + "월";
						}),
						rows: [{
							name: "설계",
							bars: [
								{
									a: 1,
									n: 1,
									name: "단계 1",
									note: "1개월"
								},
								{
									a: 2,
									n: 2,
									name: "단계 2",
									note: "2개월",
									tone: 1
								},
								{
									a: 4,
									n: 2,
									name: "단계 3",
									note: "2개월",
									tone: 2
								},
								{
									a: 6,
									n: 1,
									name: "단계 4",
									note: "1개월",
									tone: 3
								}
							],
							lines: [
								{
									x: .8,
									name: "시작",
									kind: "key"
								},
								{
									x: 2,
									name: "보고",
									level: 1
								},
								{
									x: 4,
									name: "결정",
									kind: "decision",
									level: 1
								},
								{
									x: 6,
									name: "보고",
									level: 1
								}
							],
							brackets: [{
								a: 1,
								n: 3,
								name: "앞 묶음"
							}, {
								a: 4,
								n: 2,
								name: "뒤 묶음"
							}]
						}, {
							name: "감리",
							bars: [{
								a: 7,
								n: 4,
								name: "단계 5",
								note: "4개월",
								tone: 3
							}],
							lines: [{
								x: 7,
								name: "착수",
								kind: "key"
							}, {
								x: 11,
								name: "마침",
								kind: "key"
							}]
						}],
						legend: [
							{ name: "보고" },
							{
								kind: "decision",
								name: "결정"
							},
							{
								kind: "key",
								name: "중요한 날"
							}
						]
					}
				};
				var q = [
					"1분기",
					"2분기",
					"3분기",
					"4분기"
				], rows = [{ section: "주요 일정" }];
				[
					[
						0,
						6,
						6,
						8
					],
					[
						3,
						5,
						8,
						6
					],
					[
						6,
						4,
						10,
						8
					],
					[
						12,
						12,
						0,
						0
					]
				].forEach(function(r, i) {
					rows.push({
						name: "일의 이름 " + (i + 1),
						bars: [{
							a: r[0],
							n: r[1],
							name: "단계",
							tone: i % 2 ? 1 : 0
						}].concat(r[3] ? [{
							a: r[2] + (i ? 4 : 0),
							n: r[3],
							name: "단계",
							tone: 3
						}] : []),
						lines: i === 2 ? [{
							x: 18,
							name: "중요한 날",
							kind: "key"
						}] : []
					});
				});
				rows.push({ section: "허가와 심의" });
				h.times(6, function(i) {
					rows.push({
						name: "절차의 이름 " + (i + 1),
						state: i > 3 ? "outside" : null,
						bars: [{
							a: 7 + i * 2,
							n: 2,
							name: "작성"
						}, {
							a: 9 + i * 2,
							n: 3,
							name: "협의",
							tone: 3
						}],
						lines: [{
							x: 12 + i * 2,
							name: "완료"
						}]
					});
				});
				return {
					title: "일정 계획",
					lead: h.words.lead,
					density: "dense",
					schedule: {
						cols: 24,
						years: [{
							name: "첫 해",
							n: 12
						}, {
							name: "둘째 해",
							n: 12
						}],
						quarters: q.concat(q).map(function(n) {
							return {
								name: n,
								n: 3
							};
						}),
						months: months(1, 24),
						rows,
						notes: ["표 아래 붙이는 말이 놓이는 자리입니다.", "표 아래 붙이는 말이 놓이는 자리입니다."]
					}
				};
			},
			body: function(s, frame, h) {
				return s.graph ? h.laneGraph(s.graph, { slot: "graph" }) : h.schedule(s.schedule, {
					density: s.density,
					slot: "schedule"
				});
			}
		},
		{
			id: "work-table",
			name: "업무 표",
			documents: "both",
			frames: ["a3", "wide"],
			inset: "document",
			slots: {
				title: "the page's title",
				lead: "one line",
				head: "the names of the columns: phase, work, outputs, period",
				blocks: "[{ phase, name, work: [..], out: [..], when: [[name, length, period]] }]: one row a phase",
				columns: "2 sets two tables side by side for a long list (A3): smaller type, the period under the phase's name"
			},
			sample: function(frame, h) {
				var n = frame === "wide" ? 3 : 4;
				return {
					title: h.words.title,
					lead: h.words.lead,
					head: [
						"구분",
						"주요 업무",
						"주요 산출물",
						"기간"
					],
					columns: frame === "wide" ? 1 : 2,
					blocks: h.times(n, function(i) {
						return {
							phase: "단계 " + (i + 1),
							name: "단계의 이름",
							work: h.times(3, function() {
								return "하는 일 한 줄";
							}),
							out: ["내는 것", "내는 것"],
							when: [[
								"단계의 이름",
								"0개월",
								"0000.00 – 0000.00"
							]]
						};
					})
				};
			},
			body: function(s, frame, h) {
				var e = h.esc, two = s.columns === 2, li = function(x) {
					return "<li>" + e(x) + "</li>";
				};
				var table = function(blocks) {
					return "<table class=\"template-work-table__table\"><thead><tr>" + s.head.slice(0, two ? 3 : 4).map(function(x) {
						return "<th>" + e(x) + "</th>";
					}).join("") + "</tr></thead><tbody>" + blocks.map(function(b) {
						var when = (b.when || []).map(function(w) {
							return two ? "<span class=\"template-work-table__when\">" + e(w[1]) + "<br>" + e(w[2]) + "</span>" : "<p><b>" + e(w[0]) + "</b>" + e(w[1]) + "<br>" + e(w[2]) + "</p>";
						}).join("");
						return "<tr><th><small>" + e(b.phase) + "</small>" + e(b.name) + (two ? when : "") + "</th><td><ul>" + b.work.map(li).join("") + "</ul></td><td><ul data-kind=\"out\">" + b.out.map(li).join("") + "</ul></td>" + (two ? "" : "<td>" + when + "</td>") + "</tr>";
					}).join("") + "</tbody></table>";
				};
				var half = Math.ceil(s.blocks.length / 2);
				return "<div class=\"template-work-table__body\" data-slot=\"blocks\"" + (two ? " data-columns=\"2\"" : "") + ">" + (two ? table(s.blocks.slice(0, half)) + table(s.blocks.slice(half)) : table(s.blocks)) + "</div>";
			}
		},
		{
			id: "roles",
			name: "역할 단",
			documents: "both",
			frames: ["a3", "wide"],
			inset: "document",
			slots: {
				title: "the page's title",
				lead: "one line",
				groups: "columns of groups: [[{ name, note, own: true, lines: [{ name, text }] }]]",
				people: "instead of groups: [{ no, name, sub, items: [..], table: { head, line, rows: [[key, value]] } }]"
			},
			sample: function(frame, h) {
				var w = h.words, lines = function(n) {
					return h.times(n, function() {
						return {
							name: "맡는 곳",
							text: w.line
						};
					});
				};
				if (frame === "wide") return {
					title: w.title,
					lead: w.lead,
					people: h.times(4, function(i) {
						return {
							no: "0" + (i + 1),
							name: "역할의 이름",
							sub: "맡는 일",
							items: h.times(3, function() {
								return "하는 일 한 줄";
							}),
							table: {
								head: "참여 기간",
								line: "0000.00 – 0000.00",
								rows: [["맡은 사람", "00%"], ["맡은 사람", "00%"]]
							}
						};
					})
				};
				return {
					title: w.title,
					lead: w.lead,
					groups: [
						[{
							name: "묶음 이름",
							note: "설명",
							own: true,
							lines: lines(4)
						}],
						[{
							name: "묶음 이름",
							note: "설명",
							lines: lines(2)
						}, {
							name: "묶음 이름",
							lines: lines(2)
						}],
						[{
							name: "묶음 이름",
							note: "설명",
							lines: lines(3)
						}]
					]
				};
			},
			body: function(s, frame, h) {
				var e = h.esc;
				if (s.people) return "<div class=\"template-roles__people\" data-slot=\"people\" style=\"--_n:" + s.people.length + "\">" + s.people.map(function(p, i) {
					return "<section class=\"template-roles__person\"" + (i === 0 ? " data-own" : "") + ">" + (p.no ? "<span class=\"template-roles__no\">" + e(p.no) + "</span>" : "") + "<b class=\"template-roles__role\">" + e(p.name) + "</b>" + (p.sub ? "<span class=\"template-roles__sub\">" + e(p.sub) + "</span>" : "") + "<ul>" + (p.items || []).map(function(x) {
						return "<li>" + e(x) + "</li>";
					}).join("") + "</ul>" + (p.table ? "<div class=\"template-roles__table\"><h3>" + e(p.table.head) + "</h3><p>" + e(p.table.line) + "</p>" + h.facts(p.table.rows, { rules: "none" }) + "</div>" : "") + "</section>";
				}).join("") + "</div>";
				return "<div class=\"template-roles__groups\" data-slot=\"groups\" style=\"--_n:" + s.groups.length + "\">" + s.groups.map(function(col) {
					return "<div class=\"template-roles__column\">" + col.map(function(g) {
						return "<section class=\"template-roles__group\"" + (g.own ? " data-own" : "") + "><h3 class=\"layout-heading\">" + e(g.name) + (g.note ? "<small>" + e(g.note) + "</small>" : "") + "</h3><div class=\"layout-lines\">" + g.lines.map(function(l) {
							return "<div class=\"layout-lines__item\"><b class=\"layout-lines__name\">" + e(l.name) + "</b><span class=\"layout-lines__text\">" + e(l.text) + "</span></div>";
						}).join("") + "</div></section>";
					}).join("") + "</div>";
				}).join("") + "</div>";
			}
		},
		{
			id: "phases",
			name: "단계",
			documents: "a3",
			frames: ["a3", "wide"],
			slots: {
				title: "the page's title",
				lead: "one line",
				map: "the site map, a drawing that fills its box; north arrow, scale bar and leaders are marks of the drawing system (layout helpers)",
				stages: "3 (two rows each) or 2 (three rows each) of { name, picture: { src }, lines: [text], figures }: each stage is also a numbered mark with its name on the map"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					title: w.title,
					lead: w.lead,
					stages: h.times(3, function(i) {
						return {
							name: i + 1 + "단계 · " + w.name,
							picture: {},
							lines: [
								w.body(1),
								w.body(1),
								w.body(1)
							],
							figures: w.key + " 0,000㎡ · " + w.key + " 0,000㎡"
						};
					})
				};
			},
			body: function(s, frame, h) {
				var n = s.stages.length, span = Math.max(1, Math.floor(6 / n)), wide = frame === "wide";
				var pic = wide ? "6 / 9" : "6 / 10", stage = wide ? "9 / 13" : "10 / 13";
				return "<div class=\"layout-grid\">" + h.slot("map", "1 / 6", "1 / 7", h.drawing({ inner: "<div class=\"template-phases__marks\" data-slot=\"marks\">" + s.stages.map(function(st, i) {
					return "<span class=\"template-phases__mark\">" + h.draw("leader", { dot: "start" }) + h.mark(i + 1, "sequence") + "<b class=\"layout-label layout-strong\">" + h.esc(st.name) + "</b></span>";
				}).join("") + "</div>" })) + s.stages.map(function(st, i) {
					var rows = i * span + 1 + " / " + (i * span + span + 1);
					return h.slot("picture", pic, rows, h.picture(st.picture)) + h.slot("stage", stage, rows, "<div class=\"layout-phase\"" + (i === n - 1 ? " data-last" : "") + "><i class=\"layout-phase-point\"></i><h2 class=\"layout-heading\" data-slot=\"name\">" + h.esc(st.name) + "</h2><p class=\"layout-text layout-phase__text\" data-slot=\"lines\">" + (st.lines || []).map(h.esc).join("<br>") + "</p>" + (st.figures ? "<p class=\"layout-text layout-phase__figures\" data-slot=\"figures\">" + h.esc(st.figures) + "</p>" : "") + "</div>");
				}).join("") + "</div>";
			}
		},
		{
			id: "time-axis",
			name: "시간 축",
			documents: "a3",
			frames: ["a3", "wide"],
			slots: {
				title: "the page's title",
				lead: "one line",
				hours: "5 to 8 short labels along the axis, evenly apart",
				above: "{ name, pictures: [{ at, src, name, line }] }: the row over the line; at is the index of the hour a picture stands on, one picture an hour",
				below: "the same for the row under the line"
			},
			sample: function(frame, h) {
				var w = h.words;
				function row(name, at) {
					return {
						name,
						pictures: at.map(function(i) {
							return {
								at: i,
								name: w.name,
								line: w.line
							};
						})
					};
				}
				return {
					title: w.title,
					lead: w.lead,
					hours: [
						"08:00",
						"10:00",
						"12:00",
						"14:00",
						"16:00",
						"18:00",
						"20:00",
						"22:00"
					],
					above: row("첫째 줄", [
						1,
						2,
						3,
						4,
						6
					]),
					below: row("둘째 줄", [
						0,
						1,
						3,
						5,
						7
					])
				};
			},
			body: function(s, frame, h) {
				var rows = {
					above: s.above || { pictures: [] },
					below: s.below || { pictures: [] }
				};
				function has(side, i) {
					return rows[side].pictures.some(function(p) {
						return p.at === i;
					});
				}
				function band(side) {
					return "<div class=\"layout-axis__band\" data-side=\"" + side + "\" data-slot=\"" + side + "\">" + rows[side].pictures.map(function(p) {
						return "<figure class=\"layout-axis__event\" style=\"--_i:" + p.at + "\">" + h.picture(p) + "<b class=\"layout-axis__event-name\">" + h.esc(p.name) + "</b><span class=\"layout-axis__event-line\">" + h.esc(p.line) + "</span></figure>";
					}).join("") + "</div>";
				}
				function name(side) {
					return rows[side].name ? "<b class=\"layout-axis__name\" data-side=\"" + side + "\" data-slot=\"" + side + "-name\">" + h.esc(rows[side].name) + "</b>" : "";
				}
				return "<div class=\"layout-grid\">" + h.slot("axis", "1 / 13", "1 / 7", "<div class=\"layout-axis\" style=\"--_n:" + s.hours.length + "\">" + band("above") + band("below") + "<div class=\"layout-axis__line\"></div><div class=\"layout-axis__hours\" data-slot=\"hours\">" + s.hours.map(function(t, i) {
					var tick = (has("above", i) ? "up " : "") + (has("below", i) ? "down" : "");
					return "<div class=\"layout-axis__hour\" style=\"--_i:" + i + "\"" + (tick ? " data-tick=\"" + tick.trim() + "\"" : "") + "><i class=\"layout-phase-point\"></i><span>" + h.esc(t) + "</span></div>";
				}).join("") + "</div>" + name("above") + name("below") + "</div>") + "</div>";
			}
		},
		{
			id: "big-number",
			name: "큰 숫자",
			documents: "wide",
			frames: ["wide"],
			mode: "dark",
			slots: {
				title: "the page's title, one line",
				diagram: "the drawing the page is about (a ring, a chart): given as html; without it a circle marks its place",
				figure: "{ value, note, size }: the figure, one or two lines under it; size 'large' for a figure that is the page's subject",
				figures: "instead of the drawing and the one figure: 2 to 8 of { value, name, note }, four a row; the page is then a sheet of figures, each a number, what it counts and one line",
				legend: "up to five of [name, { kind: 'dot' | 'line', color }]: what the marks of the drawing mean"
			},
			sample: function(frame, h) {
				return {
					title: h.words.title,
					figure: {
						value: "00",
						note: "숫자가 세는 것 한 줄\n덧붙이는 둘째 줄"
					},
					legend: [
						["범례 하나", { kind: "dot" }],
						["범례 둘", {
							kind: "dot",
							color: "var(--color-ink-3)"
						}],
						["범례 셋", {
							kind: "dot",
							color: "var(--color-accent)"
						}]
					]
				};
			},
			body: function(s, frame, h) {
				if (s.figures) return "<div class=\"template-big-number__figures\" data-slot=\"figures\">" + s.figures.map(function(f) {
					return "<div class=\"layout-number\"><strong class=\"layout-number__figure\">" + h.esc(f.value) + "</strong>" + (f.name ? "<b class=\"template-big-number__name\">" + h.esc(f.name) + "</b>" : "") + (f.note ? "<span class=\"layout-number__note\">" + h.esc(f.note) + "</span>" : "") + "</div>";
				}).join("") + "</div>";
				return "<div class=\"template-big-number__diagram\" data-slot=\"diagram\">" + (s.diagram || "<i class=\"template-big-number__ring\"></i>") + "</div><div class=\"layout-number template-big-number__figure\" data-slot=\"figure\"" + (s.figure.size ? " data-size=\"" + h.esc(s.figure.size) + "\"" : "") + "><strong class=\"layout-number__figure\">" + h.esc(s.figure.value) + "</strong><span class=\"layout-number__note\">" + h.esc(s.figure.note) + "</span></div>" + (s.legend ? "<div class=\"template-big-number__legend\" data-slot=\"legend\">" + h.legend(s.legend, "column") + "</div>" : "");
			}
		},
		{
			id: "card-grid",
			name: "카드 격자",
			documents: "wide",
			frames: ["wide"],
			mode: "dark",
			slots: {
				title: "the page's title, one line",
				tabs: "two or three of { name, line, items, on }: an axis, what it is, what it holds; on marks the ones in use",
				columns: "names over the columns, as many as cards in a row (five); leave out for a plain grid",
				rows: "{ name, line } beside each row; leave out for a plain grid",
				cards: "{ no, name, on }, row by row, five a row, up to five rows; on marks the opened one",
				open: "{ kicker, name, text, pictures: up to four of { src, caption } }: the opened card"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					title: w.title,
					tabs: [
						{
							name: "첫째 축",
							line: w.line,
							items: "하나 · 둘 · 셋",
							on: true
						},
						{
							name: "둘째 축",
							line: w.line,
							items: "하나 · 둘 · 셋",
							on: true
						},
						{
							name: "셋째 축",
							line: w.line,
							items: "하나 · 둘 · 셋"
						}
					],
					columns: h.times(5, function(i) {
						return "열 " + (i + 1);
					}),
					rows: h.times(5, function(i) {
						return {
							name: "행 " + (i + 1),
							line: w.line
						};
					}),
					cards: h.times(25, function(i) {
						return {
							no: (i < 9 ? "0" : "") + (i + 1),
							name: w.name,
							on: i === 0
						};
					}),
					open: {
						kicker: "열 1 × 행 1",
						name: "펼친 카드의 " + w.name,
						text: w.body(2),
						pictures: h.times(4, function() {
							return { caption: w.caption };
						})
					}
				};
			},
			body: function(s, frame, h) {
				return "<div class=\"layout-tabs template-card-grid__tabs\" data-kind=\"box\" data-slot=\"tabs\">" + (s.tabs || []).map(function(t) {
					return "<span class=\"layout-tabs__item\"" + (t.on ? " data-state=\"on\"" : "") + "><b class=\"layout-tabs__name\">" + h.esc(t.name) + "</b><small class=\"layout-tabs__line\">" + h.esc(t.line) + "</small><em class=\"layout-tabs__items\">" + h.esc(t.items) + "</em></span>";
				}).join("<i class=\"layout-tabs__by\">×</i>") + "</div>" + (s.columns ? "<div class=\"template-card-grid__columns\" data-slot=\"columns\">" + s.columns.map(function(c) {
					return "<b class=\"layout-note layout-strong\">" + h.esc(c) + "</b>";
				}).join("") + "</div>" : "") + (s.rows ? "<div class=\"template-card-grid__rows\" data-slot=\"rows\">" + s.rows.map(function(r) {
					return "<p><b class=\"layout-small layout-strong\">" + h.esc(r.name) + "</b><span class=\"layout-note\">" + h.esc(r.line) + "</span></p>";
				}).join("") + "</div>" : "") + "<div class=\"template-card-grid__cards\" data-slot=\"cards\">" + s.cards.map(function(c) {
					return "<div class=\"layout-card\"" + (c.on ? " data-state=\"on\"" : "") + "><span class=\"layout-card__no\">" + h.esc(c.no) + "</span><b class=\"layout-card__name\">" + h.esc(c.name) + "</b></div>";
				}).join("") + "</div>" + (s.open ? "<div class=\"template-card-grid__open\" data-slot=\"open\"><p class=\"template-card-grid__kicker\">" + h.esc(s.open.kicker) + "</p><h2 class=\"template-card-grid__name\">" + h.esc(s.open.name) + "</h2><p class=\"template-card-grid__text\">" + h.esc(s.open.text) + "</p><div class=\"template-card-grid__pictures\">" + (s.open.pictures || []).map(function(p) {
					return h.figure(p);
				}).join("") + "</div></div>" : "");
			}
		},
		{
			id: "stage-card",
			name: "무대와 옆 카드",
			documents: "wide",
			frames: ["wide"],
			header: false,
			slots: {
				stage: "what fills the page: a 3D view or a plan { src }; without one, the part the view keeps free of text is outlined",
				title: "the page's title, one line",
				lines: "two of [key, text]: a short key and one line; the last one is the answer and is set strong",
				cards: "one per tab, up to four: { tab, name, line, points: [text], pictures: [{ src, caption }] }; two pictures fit under three points"
			},
			sample: function(frame, h) {
				var w = h.words;
				return {
					stage: {},
					title: w.title,
					lines: [["문제", "지금 어려운 점 한 줄"], ["해결", "그것을 푸는 방법 한 줄"]],
					cards: [
						"첫째",
						"둘째",
						"셋째"
					].map(function(t) {
						return {
							tab: t + " 쓰임",
							name: t + " 쓰임의 " + w.name,
							line: w.line,
							points: h.times(3, function() {
								return "짧게 적은 요점 한 줄";
							}),
							pictures: [{ caption: w.caption }, { caption: w.caption }]
						};
					})
				};
			},
			bleed: function(s, frame, h) {
				return "<div class=\"template-stage-card__stage\" data-slot=\"stage\">" + (s.stage && s.stage.src ? h.picture(s.stage) : "<div class=\"template-stage-card__view\">" + h.drawing({
					north: false,
					scale: false
				}) + "</div>") + "</div>";
			},
			body: function(s, frame, h) {
				return "<div class=\"template-stage-card__head\"><h1 class=\"layout-title\" data-slot=\"title\">" + h.esc(s.title) + "</h1><div class=\"layout-pairs template-stage-card__lines\" data-slot=\"lines\">" + (s.lines || []).map(function(l, i, all) {
					return "<p class=\"layout-pairs__row\"" + (i === all.length - 1 ? " data-state=\"on\"" : "") + "><i class=\"layout-pairs__key\">" + h.esc(l[0]) + "</i><span class=\"layout-pairs__text\">" + h.esc(l[1]) + "</span></p>";
				}).join("") + "</div></div><div class=\"template-stage-card__panel\" data-slot=\"cards\"><div class=\"layout-tabs template-stage-card__tabs\">" + s.cards.map(function(c, i) {
					return "<button type=\"button\" class=\"layout-tabs__item\" aria-pressed=\"" + (i === 0) + "\"" + (i === 0 ? " data-state=\"on\"" : "") + ">" + h.esc(c.tab) + "</button>";
				}).join("") + "</div><div class=\"template-stage-card__cards\">" + s.cards.map(function(c, i) {
					return "<article class=\"template-stage-card__card\"" + (i === 0 ? "" : " hidden") + "><div class=\"template-stage-card__text\"><h2 class=\"template-stage-card__name\">" + h.esc(c.name) + "</h2><p class=\"template-stage-card__line\">" + h.esc(c.line) + "</p><ul class=\"layout-points\">" + (c.points || []).map(function(p) {
						return "<li class=\"layout-points__item\">" + h.esc(p) + "</li>";
					}).join("") + "</ul></div>" + (c.pictures || []).map(function(p) {
						return "<figure class=\"layout-tagged\">" + h.picture(p) + (p.caption ? "<figcaption class=\"layout-tagged__tag\">" + h.esc(p.caption) + "</figcaption>" : "") + "</figure>";
					}).join("") + "</article>";
				}).join("") + "</div></div>";
			},
			mount: function(page) {
				var tabs = page.querySelectorAll(".template-stage-card__tabs .layout-tabs__item"), cards = page.querySelectorAll(".template-stage-card__card");
				tabs.forEach(function(tab, i) {
					tab.addEventListener("click", function() {
						tabs.forEach(function(t, j) {
							t.setAttribute("aria-pressed", String(j === i));
							if (j === i) t.dataset.state = "on";
							else delete t.dataset.state;
						});
						cards.forEach(function(c, j) {
							c.hidden = j !== i;
						});
					});
				});
			}
		},
		{
			id: "flow",
			name: "흐름",
			documents: "wide",
			frames: ["wide"],
			header: false,
			slots: {
				lines: "the left column: groups of { label, head, lines: [text] }; label is optional; a text may hold one line break",
				points: "the middle column: { text, from: [numbers of left lines, counted down the column from 1], to: number of the end }, in the order of their ends; they are numbered as they stand",
				ends: "the right column: one to three of { kicker, name, line }",
				note: "{ text, small }: one line under the page, with a smaller line if needed"
			},
			sample: function() {
				return {
					lines: [{
						label: "첫째 갈래",
						head: "묶음 이름",
						lines: [
							"살펴서 얻은 결론 한 줄",
							"두 줄에 걸친 결론은\n뜻에 맞춰 줄을 바꾼다",
							"살펴서 얻은 결론 한 줄"
						]
					}, {
						label: "둘째 갈래",
						head: "묶음 이름",
						lines: [
							"살펴서 얻은 결론 한 줄",
							"두 줄에 걸친 결론은\n뜻에 맞춰 줄을 바꾼다",
							"살펴서 얻은 결론 한 줄"
						]
					}],
					points: [
						[1, 2],
						[1],
						[2, 3],
						[3],
						[2, 4],
						[4, 5],
						[5],
						[4, 6],
						[6],
						[5, 6]
					].map(function(f, i) {
						return {
							text: "결론에서 나온 물음 한 줄",
							from: f,
							to: i < 5 ? 1 : 2
						};
					}),
					ends: [{
						kicker: "물음 1",
						name: "첫째 큰 물음",
						line: "한 줄 설명"
					}, {
						kicker: "물음 2",
						name: "둘째 큰 물음",
						line: "한 줄 설명"
					}],
					note: {
						text: "쪽 아래 한 줄: 이 쪽이 말하는 것",
						small: "덧붙이는 작은 줄"
					}
				};
			},
			body: function(s, frame, h) {
				var n = 0, lines = "<div class=\"template-flow__lines\" data-slot=\"lines\" style=\"grid-row: 1 / span " + s.ends.length + "\">" + s.lines.map(function(g) {
					return "<div class=\"template-flow__group\">" + (g.label ? "<p class=\"layout-threads__label\">" + h.esc(g.label) + "</p>" : "") + (g.head ? "<p class=\"layout-threads__head\">" + h.esc(g.head) + "</p>" : "") + g.lines.map(function(t) {
						n++;
						return "<p class=\"layout-threads__line\" data-to=\"" + s.points.map(function(p, i) {
							return (p.from || []).indexOf(n) >= 0 ? "b" + (i + 1) : "";
						}).filter(Boolean).join(" ") + "\">" + h.esc(t) + "</p>";
					}).join("") + "</div>";
				}).join("") + "</div>";
				var rows = s.ends.map(function(e, ei) {
					return "<div class=\"template-flow__points\" data-slot=\"points\">" + s.points.map(function(p, i) {
						return p.to === ei + 1 ? "<p class=\"layout-threads__point\" data-id=\"b" + (i + 1) + "\" data-to=\"c" + (ei + 1) + "\"><i>" + (i + 1) + "</i>" + h.esc(p.text) + "</p>" : "";
					}).join("") + "</div><div class=\"layout-threads__end template-flow__end\" data-slot=\"ends\" data-id=\"c" + (ei + 1) + "\">" + (e.kicker ? "<small>" + h.esc(e.kicker) + "</small>" : "") + "<b>" + h.esc(e.name) + "</b>" + (e.line ? "<span>" + h.esc(e.line) + "</span>" : "") + "</div>";
				}).join("");
				return "<div class=\"template-flow__area\"><div class=\"layout-threads template-flow__sheet\"><svg class=\"layout-threads__svg\" aria-hidden=\"true\"></svg>" + lines + rows + "</div></div>" + (s.note ? "<p class=\"layout-footline\" data-slot=\"note\">" + h.esc(s.note.text) + (s.note.small ? "<small>" + h.esc(s.note.small) + "</small>" : "") + "</p>" : "");
			},
			mount: function(page) {
				const area = page.querySelector(".template-flow__area"), sheet = page.querySelector(".template-flow__sheet"), svg = sheet && sheet.querySelector("svg");
				if (!sheet || !svg) return;
				const draw = function() {
					if (!sheet.offsetWidth || !sheet.offsetHeight || !area.clientWidth) return;
					sheet.style.setProperty("--_k", String(Math.min(1, area.clientHeight / sheet.offsetHeight, area.clientWidth / sheet.offsetWidth)));
					var S = sheet.getBoundingClientRect(), k = S.width / sheet.offsetWidth, d = "";
					function box(el) {
						var r = el.getBoundingClientRect();
						return {
							l: (r.left - S.left) / k,
							r: (r.right - S.left) / k,
							y: (r.top + r.height / 2 - S.top) / k
						};
					}
					sheet.querySelectorAll("[data-to]").forEach(function(el) {
						var a = box(el);
						el.dataset.to.split(" ").filter(Boolean).forEach(function(id) {
							var to = sheet.querySelector("[data-id=\"" + id + "\"]");
							if (!to) return;
							var b = box(to), x1 = a.r + 8, x2 = b.l - 10, m = (x1 + x2) / 2;
							d += "<path d=\"M" + x1 + " " + a.y + "C" + m + " " + a.y + " " + m + " " + b.y + " " + x2 + " " + b.y + "\"/>";
						});
					});
					svg.innerHTML = d;
				};
				draw();
				if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
			}
		},
		{
			id: "picture-wall",
			name: "사진 벽",
			documents: "wide",
			frames: ["wide"],
			mode: "dark",
			slots: {
				title: "the page's title, one line",
				lead: "one small line under the title: what the pictures are, how many of each kind",
				pictures: "up to 96 of { src, alt, wide }: twelve a row in eight rows; wide takes two columns"
			},
			sample: function(frame, h) {
				return {
					title: h.words.title,
					lead: "사진의 갈래와 수를 적는 한 줄",
					pictures: h.times(92, function(i) {
						return { wide: i < 4 };
					})
				};
			},
			body: function(s, frame, h) {
				return "<div class=\"layout-wall\" data-slot=\"pictures\">" + s.pictures.map(function(p) {
					return h.picture(p, { cls: p.wide ? "layout-wall__wide" : "" });
				}).join("") + "</div>";
			}
		},
		{
			id: "profile",
			name: "회사 소개",
			documents: "both",
			frames: ["a3", "wide"],
			inset: "document",
			slots: {
				title: "the page's title",
				lead: "A3: one line",
				mark: "the office's mark { src }",
				statements: "one to three sentences",
				facts: "[[key, value]]",
				address: "one line",
				lists: "columns of lists: [[{ head, rows: [[year, text]] }]]"
			},
			sample: function(frame, h) {
				var w = h.words, list = function(n) {
					return {
						head: w.head,
						rows: h.times(n, function(i) {
							return ["20" + String(26 - i).padStart(2, "0"), "한 일의 이름"];
						})
					};
				};
				return {
					title: "회사 소개",
					lead: frame === "wide" ? null : w.lead,
					mark: { src: (Layout.furniture.brand || {}).ink },
					statements: ["사무소가 하는 일을 말하는 한 문장.", "사무소가 일하는 방식을 말하는 한 문장."],
					facts: [
						[w.key, w.value],
						[w.key, w.value],
						[w.key, w.value]
					],
					address: "주소 한 줄",
					lists: [
						[list(5), list(4)],
						[list(10)],
						[list(6), list(3)]
					]
				};
			},
			body: function(s, frame, h) {
				var e = h.esc;
				return "<div class=\"layout-grid\">" + h.slot("about", "1 / 5", "1 / 7", (s.mark && s.mark.src ? "<img class=\"template-profile__mark\" data-slot=\"mark\" src=\"" + e(s.mark.src) + "\" alt=\"\">" : "") + "<div class=\"template-profile__statements\" data-slot=\"statements\">" + (s.statements || []).map(function(x) {
					return "<p>" + e(x) + "</p>";
				}).join("") + "</div>" + (s.facts ? "<dl class=\"template-profile__facts\" data-slot=\"facts\">" + s.facts.map(function(r) {
					return "<dt>" + e(r[0]) + "</dt><dd>" + e(r[1]) + "</dd>";
				}).join("") + "</dl>" : "") + (s.address ? "<p class=\"template-profile__address\" data-slot=\"address\">" + e(s.address) + "</p>" : "")) + h.slot("lists", "5 / 13", "1 / 7", s.lists.map(function(col) {
					return "<div class=\"template-profile__column\">" + col.map(function(l) {
						return "<h3>" + e(l.head) + "</h3><dl class=\"template-profile__list\">" + l.rows.map(function(r) {
							return "<dt>" + e(r[0]) + "</dt><dd>" + e(r[1]) + "</dd>";
						}).join("") + "</dl>";
					}).join("") + "</div>";
				}).join(""), {
					cls: "template-profile__lists",
					style: "--_n:" + s.lists.length
				}) + "</div>";
			}
		},
		{
			id: "closing",
			name: "닫는 쪽",
			documents: "both",
			frames: ["a3", "wide"],
			furniture: false,
			header: false,
			slots: {
				word: "one word or a short line",
				picture: "optional: a picture behind the whole page { src }"
			},
			sample: function() {
				return { word: "끝" };
			},
			bleed: function(s, frame, h) {
				return (s.picture ? h.picture(s.picture, { slot: "picture" }) : "") + "<div class=\"template-closing__box\"><h1 class=\"template-closing__word\" data-slot=\"word\">" + h.esc(s.word) + "</h1></div>";
			},
			body: function() {
				return "";
			}
		}
	].forEach((t) => Layout.template(t));
	// src/lib/browser.ts
	window.Layout = Layout;
})();
