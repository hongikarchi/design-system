// The charts of dots (issue #796), `dot-map`, `before-after`, `limit-dots` and `slope-chart`, in five looks, alone and in rows of panels:
//   no name touches a dot, another name or the edge; eight have their names on a PC, the marked ones always
//   two dots at one place are seen as two; the map is a square on a phone, and with `equal` everywhere
//   with a third amount the areas are true, and no dot lies wholly under another (#820)
//   the averages stand over their sides and never on a dot; before and after stand beside each other, narrow under each other
//   with dates a dot stands at its day, at every width, the averages side by side; the shade holds the dots that say so
//   a dot stands at its day and on its side of the limit, whose words stand clear of all dots; those over it are counted
//   without a limit there is no line of it; the averages stand at their lines clear of dots and words, or all over the chart
//   the ground of a quarter reaches from the two lines to the frame, and an axis with zero begins at it
//   the words at the two ends of a slope stand apart, long ones in lines, and the chart grows with them
//   a slope from zero has its line at the foot, with its 0 inside the chart
//   one stop of the Tab key, arrows, Home and End; a dot says all it has on hover, on focus and on a tap
//   panels of a row end on one line; high contrast keeps the dots and tells the two sides apart
//
// node scripts/check/dot-figures.ts        (about 10 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/lib/ui/behaviours';
import { UI } from './src/lib/ui/ui';
import { charts } from './src/lib/ui/topics/charts';
import { Box } from './src/components/box/Box';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { BeforeAfter } from './src/components/before-after/BeforeAfter';
import { DotMap } from './src/components/dot-map/DotMap';
import { LimitDots } from './src/components/limit-dots/LimitDots';
import { SlopeChart } from './src/components/slope-chart/SlopeChart';
const LONG = '손으로 빚어 두 번 구운 작은 화분과 받침';
const quarters = { topLeft: '적게 팔리고 많이 남음', topRight: '많이 팔리고 많이 남음', bottomLeft: '적게 팔리고 적게 남음', bottomRight: '많이 팔리고 적게 남음' };
const axes = { x: { name: '팔린 수', unit: '개' }, y: { name: '남는 돈', unit: '원' } };
const few = [[46, 12400], [18, 15800], [72, 3100], [58, 9200], [12, 21500], [34, 2600], [27, 7400], [64, 1900]].map(([x, y], i) => ({ name: '화분 ' + (i + 1), x, y }));
const some = (n) => Array.from({ length: n }, (_, i) => ({ name: '화분 ' + (i + 1), x: 6 + ((i * 37) % 71), y: 1500 + ((i * i * 410 + i * 1730) % 19000), mark: i === 4 || i === 11 }));
const maps = {
  few: { dots: few },
  crowd: { dots: few.map((d, i) => ({ ...d, name: i === 2 ? LONG : d.name, x: 40 + i, y: 9000 + i * 150 })) },
  twins: { dots: few.map((d, i) => (i === 1 ? { ...d, x: 46, y: 12400 } : i === 6 ? { ...d, y: null, reason: '안 셈' } : d)) },
  edges: { dots: few.map((d, i) => ({ ...d, x: i % 2 ? 0 : 80, y: i < 4 ? 0 : 20000 - i * 1500 })) },
  sized: { dots: few.map((d, i) => ({ ...d, size: [12, 30, 60, 24, 8, 45, 16, 50][i], unsure: i === 4, reason: '안 셈' })), size: { name: '남은 수', unit: '개' } },
  heap: { dots: few.map((d, i) => ({ ...d, x: i % 2 ? 40 : 0, y: i % 2 ? 9000 + i * 90 : i * 2000, size: [400, 380, 300, 4, 200, 90, 100, 1][i] })), size: { name: '남은 수', unit: '개' } },
  some: { dots: some(24) },
  ground: { dots: few, x: { ...axes.x, zero: true }, y: { ...axes.y, zero: true }, quarters: { ...quarters, topRight: { words: quarters.topRight, category: 3 }, bottomLeft: { words: quarters.bottomLeft, category: 1 } } },
  many: { dots: some(140) },
};
const map = (name, more) => <DotMap label="화분" {...axes} quarters={quarters} {...maps[name]} {...more} />;
const equal = (more) => <DotMap label="화분" x={{ name: '본 수', unit: '개' }} y={{ name: '팔린 수', unit: '개' }} equal dots={few.map((d, i) => ({ name: d.name, x: d.x, y: d.x + [14, -6, 9, -21, 3, 0, 11, -12][i] }))} {...more} />;
const days = (n, from) => Array.from({ length: n }, (_, i) => ({ name: (i + 1) + '일', value: from + ((i * 29) % 41) }));
const sides = { even: [12, 12], few: [12, 3], many: [72, 65] };
const turn = (name, more) => <BeforeAfter label="손님" before={{ name: '문을 일찍 열기 전', times: days(sides[name][0], 70) }} after={{ name: '일찍 연 뒤', times: days(sides[name][1], 92) }} unit="명" even={{ value: 100, words: '본전' }} {...more} />;
const dated = (n, from, month, step) => days(n, from).map((d, i) => ({ ...d, name: month + '.' + (1 + i * step), date: '2026-0' + month + '-' + String(1 + i * step).padStart(2, '0') }));
const along = (name, more) => { const [n, m, a, b] = { even: [12, 12, 2, 2], short: [14, 2, 2, 1], late: [1, 28, 1, 1] }[name]; return <BeforeAfter label="손님" before={{ name: '문을 일찍 열기 전', times: dated(n, 70, 4, a) }} after={{ name: '일찍 연 뒤', times: dated(m, 92, 5, b) }} unit="명" even={{ value: 100, words: '본전' }} zone={{ under: 90, words: '한산한 날' }} {...more} />; };
const near = [['몬스테라', 41, 57], ['고무나무', 32, 28], ['선인장', 20, 22], ['스투키', 39, 40], [LONG, 14, 39], ['흙과 비료', 21, 20], ['올리브나무', 40, 39.5], ['아이비', 20.5, 21], ['유칼립투스', 39.5, 40.5], ['로즈마리', 21.5, 20.5]];
const slope = (n, more) => <SlopeChart label="판 돈" unit="원" times={['4월', '5월']} things={near.slice(0, n).map(([name, a, b], i) => ({ name, before: a * 1e4, after: b * 1e4, mark: i === 4 }))} {...more} />;
const waited = [12, 18, 9, 34, 15, 22, 11, 41, 17, 8, 26, 14, 19, 37, 10, 30];
const on = (n, step) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2026, 2, 3 + i * step)).toISOString().slice(0, 10), value: waited[i % 16] }));
const limits = { some: on(16, 9), many: on(80, 5), close: [31, 35, 33, 40, 12, 38, 9].map((value, i) => ({ date: '2026-0' + (i < 6 ? '3-0' + (i + 1) : '8-20'), value })), none: on(3, 9), one: on(1, 1) };
const limit = (name, more) => <LimitDots label="기다린 시간" times={limits[name]} limit={{ over: 30, words: '약속한 한도' }} unit="분" {...more} />;
const stretched = (name, more) => <LimitDots label="기다린 시간" times={limits[name].map((t, i, all) => ({ ...t, ...(i < all.length * 0.6 ? { stretch: '늘리기 전', category: 1 } : { stretch: '늘린 뒤', category: 3, value: t.value / 2 }) }))} unit="분" averages="beside" {...more} />;
const pages = { map, equal, turn, along, limit, stretched, slope,
  panels: () => <PanelGrid columns={2}>{[map('few', { height: 'fill' }), equal({ height: 'fill' }), turn('even', { height: 'fill' }), along('even', { height: 'fill' }), slope(10, { height: 'fill' }), map('twins', { height: 'fill' }), turn('many', { height: 'fill' }), turn('even', { height: 'fill', zone: { over: 110, words: '붐빔' } }), limit('some', { height: 'fill' }), limit('many', { height: 'fill' })].map((c, i) => <Box key={i} content="text" heading="가" caption="나">{c}</Box>)}</PanelGrid>,
};
let root;
window.plain = (id) => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === id).render({}); UI.init(app); };
window.show = (theme, width, name, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.cssText = 'width:' + width + 'px;padding:80px 0 0 8px;box-sizing:content-box';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = window.all = (s, of = document) => [...of.querySelectorAll(s)];
const box = window.box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
const meet = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const pairs = (bs) => bs.flatMap((a, i) => bs.slice(i + 1).filter((b) => meet(a, b))).length;
const out = (bs, c) => bs.filter((a) => a.l < c.l - 1 || a.r > c.r + 1 || a.t < c.t - 1 || a.b > c.b + 1).length;
const wide = () => document.documentElement.scrollWidth > innerWidth;
window.mapped = (of = document) => {
  const c = of.querySelector('.ui-dot-map'), dots = all('.ui-dot-map__dot', c).map(box);
  const names = all('.ui-dot-map__name', c).filter((e) => getComputedStyle(e).visibility !== 'hidden');
  const plot = box(c.querySelector('.ui-dot-map__plot'));
  const words = names.map(box), corners = all('.ui-dot-map__corners > span', c).filter((e) => e.textContent).map(box);
  return { dots: dots.length, names: names.length, marked: names.filter((e) => e.dataset.mark).length,
    meet: pairs([...words, ...corners]) + words.filter((w) => dots.some((d) => meet(w, d))).length + corners.filter((w) => dots.some((d) => meet(w, d))).length,
    out: out([...words, ...dots], box(c.querySelector('.ui-dot-map__frame'))), same: pairs(dots.map((d) => ({ l: d.l + d.w / 2 - 0.6, r: d.l + d.w / 2 + 0.6, t: d.t + d.h / 2 - 0.6, b: d.t + d.h / 2 + 0.6 }))),
    ticks: pairs(all('.ui-dot-map__ticks[data-axis=x] > span', c).map(box)) + pairs(all('.ui-dot-map__ticks[data-axis=y] > span', c).map(box)),
    areas: all('.ui-dot-map__dot', c).map((e) => [parseInt(e.getAttribute('aria-label').split('남은 수 ')[1]), e.offsetWidth ** 2]), ratio: plot.w / plot.h, wide: wide() };
};
window.turned = (of = document) => {
  const c = of.querySelector('.ui-before-after'), side = all('.ui-before-after__plot', c).map(box);
  const dots = all('.ui-dot-map__dot', c).map(box), heads = all('.ui-before-after__head > span', c).map(box);
  const words = [...heads, ...all('.ui-before-after__axis > span, .ui-before-after__even-words > span, .ui-before-after__days > span', c).map(box)];
  const plots = all('.ui-before-after__plot', c), shade = all('.ui-before-after__zone', c).map(box);
  const shaded = !shade.length || plots.every((p, i) => all('.ui-dot-map__dot', p).every((e) => { const d = box(e), z = shade[i], x = d.l + d.w / 2, y = d.t + d.h / 2; return /한산한 날|붐빔/.test(e.ariaLabel) === (x > z.l - 0.1 && x < z.r + 0.1 && y > z.t + 0.1 && y < z.b - 0.1); }));
  const whole = plots.map(box), first = whole[0].l, span = whole[1].r - first;
  const dayAt = all('.ui-dot-map__dot', c).map((e) => { const [m, d] = (e.ariaLabel.match(/, (\\d+)\\.(\\d+),/) ?? []).slice(1).map(Number), b = box(e); return [(m === 5 ? 30 : 0) + d, (b.l + b.w / 2 - first) / span]; });
  return { shaded, dayAt: c.dataset.form ? dayAt : [], beside: heads.length === 4 && Math.abs(heads[1].t - heads[3].t) < 1 && heads[3].l > heads[1].r, down: side[1].t > side[0].t + 1, means: all('.ui-before-after__mean', c).map((e) => e.textContent), meet: pairs(words) + words.filter((w) => dots.some((d) => meet(w, d))).length, out: out([...dots, ...words], box(c)), wide: wide() };
};
window.limited = () => {
  const c = document.querySelector('.ui-limit-dots'), plot = box(c.querySelector('.ui-dot-map__plot')), marks = all('.ui-dot-map__dot', c);
  const dots = marks.map(box), line = box(c.querySelector('.ui-dot-map__split > i')), words = [...all('.ui-dot-map__name', c).filter((e) => getComputedStyle(e).visibility !== 'hidden'), ...all('.ui-limit-dots__limit > span', c)].map(box);
  return { side: marks.every((e) => { const d = box(e), y = d.t + d.h / 2, at = (line.t + line.b) / 2; return e.dataset.mark ? y < at : y > at - 1; }),
    over: marks.filter((e) => e.dataset.mark).length, names: words.length - 1, said: c.querySelector('.ui-dot-map__sizes').textContent, high: plot.h,
    meet: pairs(words) + words.filter((w) => dots.some((d) => meet(w, d))).length + pairs(all('.ui-dot-map__ticks[data-axis=x] > span', c).map(box)), out: out([...dots, ...words], box(c)), wide: wide() };
};
window.parted = () => {
  const c = document.querySelector('.ui-limit-dots'), dots = all('.ui-dot-map__dot', c).map(box), beside = c.hasAttribute('data-beside');
  const at = all('.ui-limit-dots__mean', c), over = all('.ui-limit-dots__means .ui-before-after__mean', c), lines = all('.ui-limit-dots__average', c).map(box);
  const seen = at.filter((e) => getComputedStyle(e).visibility !== 'hidden').map(box);
  return { beside, shown: seen.length, over: over.filter((e) => parseFloat(getComputedStyle(e).fontSize) > 0).length, line: all('.ui-dot-map__split, .ui-limit-dots__limit', c).length,
    meet: pairs(seen) + seen.filter((w) => dots.some((d) => meet(w, d))).length, off: seen.filter((w, i) => w.l < lines[i].l - 1 || w.r > lines[i].r + 1).length, out: out([...dots, ...seen], box(c)), wide: wide() };
};
window.grounded = () => {
  const c = document.querySelector('.ui-dot-map'), f = box(c.querySelector('.ui-dot-map__frame')), [v, h] = all('.ui-dot-map__split > i', c).map(box).sort((a, b) => b.h - a.h);
  const [x, y] = [(v.l + v.r) / 2, (h.t + h.b) / 2], near = (a, b) => Math.abs(a - b) < 2;
  const sides = all('.ui-dot-map__ground', c).map((e) => { const b = box(e), left = e.dataset.side === 'left'; return near(b.l, left ? f.l : x) && near(b.r, left ? x : f.r) && (e.closest('.ui-dot-map__corners') || (e.dataset.edge === 'top' ? near(b.b, y) : near(b.t, y))); });
  return { sides: sides.length === 4 && sides.every(Boolean), zero: ['x', 'y'].every((a) => all('.ui-dot-map__ticks[data-axis=' + a + '] > span', c).some((e) => e.textContent === '0')) };
};
window.sloped = (of = document) => {
  const c = of.querySelector('.ui-slope-chart'), plot = box(c.querySelector('.ui-slope-chart__plot'));
  const ends = all('.ui-slope-chart__ends', c).map((u) => [...u.children].map(box));
  return { meet: ends.reduce((n, e) => n + pairs(e), 0) + ends.flat().filter((e) => meet(e, plot)).length, out: ends.flat().filter((e) => e.t < plot.t - 1 || e.b > plot.b + 1).length, zero: [all('.ui-slope-chart__zero', c).length, all('.ui-slope-chart__zero span', c).every((e) => e.textContent === '0' && box(e).b <= box(c).b + 0.5 && Math.abs((box(e).t + box(e).b) / 2 - plot.b) < 1)], plot: plot.w, lines: Math.max(...ends.flat().map((e) => Math.round(e.h / 16))), wide: wide() };
};
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9);
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];

async function open(width: number, height = 900, more: object = {}) {
  const pg = await b.newPage({ viewport: { width, height }, ...more });
  pg.on('pageerror', (e) => errs.push(`${width}: ${e.message}`));
  await pg.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await pg.goto('http://page.test/');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  const ask = <T>(what: string) => pg.evaluate(what) as Promise<T>;
  const show = async (...args: unknown[]) => {
    await ask(`show(...${JSON.stringify(args)})`);
    await ask('document.fonts.ready');
    await settled(pg);
  };
  return { pg, ask, show };
}
type Open = Awaited<ReturnType<typeof open>>;
interface Mapped {
  dots: number;
  names: number;
  marked: number;
  meet: number;
  out: number;
  same: number;
  ticks: number;
  ratio: number;
  areas: [number, number][];
  wide: boolean;
}
interface Turned {
  down: boolean;
  shaded: boolean;
  dayAt: [number, number][];
  beside: boolean;
  means: string[];
  meet: number;
  out: number;
  wide: boolean;
}
interface Limited {
  side: boolean;
  over: number;
  names: number;
  said: string;
  high: number;
  meet: number;
  out: number;
  wide: boolean;
}
interface Parted {
  beside: boolean;
  shown: number;
  over: number;
  line: number;
  meet: number;
  off: number;
  out: number;
  wide: boolean;
}
interface Sloped {
  /** How many lines at zero, and whether their 0 stands at the foot of the plot, inside the chart. */
  zero: [number, boolean];
  meet: number;
  out: number;
  plot: number;
  lines: number;
  wide: boolean;
}

/** Every chart at one width: the words whole and apart, and the form that belongs to the width. */
async function charts(page: Open, look: string, width: number) {
  const { ask, show } = page;
  const phone = width < 440;
  const wrong: string[] = [];
  const clear = (m: Mapped) => !m.meet && !m.out && !m.same && !m.ticks && !m.wide;
  for (const name of [
    'few',
    'crowd',
    'twins',
    'edges',
    'sized',
    'heap',
    'ground',
    'some',
    'many',
    'equal',
  ]) {
    if (name === 'equal') await show(look, width, 'equal');
    else await show(look, width, 'map', name);
    const m = await ask<Mapped>('mapped()');
    const square = Math.abs(m.ratio - 1) < 0.02;
    const named =
      name === 'some' || name === 'many'
        ? m.names === 2 && m.marked === 2
        : m.names >= (name === 'few' ? 8 : name === 'twins' ? 7 : phone ? 3 : 5);
    const most = Math.max(...m.areas.map(([, area]) => area));
    const top = Math.max(...m.areas.map(([n]) => n));
    const untrue =
      (name === 'sized' || name === 'heap') &&
      m.areas.some(
        ([n, area]) =>
          Math.abs(Math.sqrt(area / most) - Math.max(1 / 9, Math.sqrt(n / top))) > 0.03,
      );
    if (!clear(m) || !named || untrue || (phone || name === 'equal') !== square)
      wrong.push(`${name} ${JSON.stringify(m)}`);
    if (name !== 'ground') continue;
    const g = await ask<{ sides: boolean; zero: boolean }>('grounded()');
    if (!g.sides || !g.zero) wrong.push(`grounds ${JSON.stringify(g)}`);
  }
  for (const name of ['even', 'few', 'many']) {
    await show(look, width, 'turn', name);
    const t = await ask<Turned>('turned()');
    const said = t.means[1]!.startsWith(name === 'few' ? '3번의 평균' : '평균');
    if (t.down !== phone || !said || t.meet || t.out || t.wide)
      wrong.push(`before-after ${name} ${JSON.stringify(t)}`);
  }
  for (const [name, all] of [
    ['even', 53],
    ['short', 32],
    ['late', 58],
  ] as const) {
    await show(look, width, 'along', name);
    const t = await ask<Turned>('turned()');
    /* each at the middle of its day, counted from the first day to the last */
    const first = t.dayAt[0]![0];
    const off = t.dayAt.some(([day, at]) => Math.abs(at - (day - first + 0.5) / all) > 0.01);
    if (t.down || off || !t.shaded || !t.beside || t.meet || t.out || t.wide)
      wrong.push(`along ${name} ${JSON.stringify(t)}`);
  }
  await show(look, width, 'turn', 'even', { zone: { under: 90, words: '한산한 날' } });
  const zoned = await ask<Turned>('turned()');
  if (!zoned.shaded || zoned.meet || zoned.out) wrong.push(`zone ${JSON.stringify(zoned)}`);
  for (const [name, over, named] of [
    ['some', 3, 3],
    ['many', 15, 0],
    ['close', 5, 1],
    ['none', 0, 0],
    ['one', 0, 0],
  ] as const) {
    await show(look, width, 'limit', name);
    const l = await ask<Limited>('limited()');
    const said = l.said.includes(`약속한 한도 30분 넘음: ${over ? `${over}번` : '없음'}`);
    if (!l.side || l.over !== over || l.names < named || !said || l.meet || l.out || l.wide)
      wrong.push(`limit ${name} ${JSON.stringify(l)}`);
  }
  for (const name of ['some', 'many', 'close']) {
    await show(look, width, 'stretched', name);
    const p = await ask<Parted>('parted()');
    const once = p.beside ? p.shown === 2 && !p.over : !p.shown && p.over === 2;
    const room = name !== 'some' || width < 600 || p.beside;
    if (!once || !room || p.line || p.meet || p.off || p.out || p.wide)
      wrong.push(`stretched ${name} ${JSON.stringify(p)}`);
  }
  for (const n of [5, 10])
    for (const zero of [false, true]) {
      await show(look, width, 'slope', n, { zero });
      const s = await ask<Sloped>('sloped()');
      const line = zero ? [1, true] : [0, true];
      if (
        s.meet ||
        s.out ||
        s.wide ||
        s.plot < 80 ||
        (phone && s.lines < 2) ||
        s.zero.join() !== line.join()
      )
        wrong.push(`slope ${n} ${JSON.stringify(s)}`);
    }
  await ok(!wrong.length, `${look}, ${width}: dots and words whole and apart ${wrong}`);
}

async function inLooks(looks: string[]) {
  const pc = await open(1440, 1100);
  for (const look of looks) {
    await charts(pc, look, 680);
    await charts(pc, look, 460);
    await pc.show(look, 1160, 'panels');
    const row = await pc.ask<{ foot: number[]; inside: boolean }>(
      `(() => { const p = all('.ui-box'); return { foot: p.map((e) => Math.round(box(e).b)), inside: p.every((e) => box(e.querySelector('.ui-dot-map, .ui-before-after, .ui-slope-chart')).b <= box(e).b) }; })()`,
    );
    await ok(
      [0, 2, 4, 6, 8].every((i) => row.foot[i] === row.foot[i + 1]) && row.inside,
      `${look}: panels of a row end on one line, and hold all of it ${JSON.stringify(row)}`,
    );
  }
  await pc.pg.close();
}

async function byKeys() {
  const { pg, ask, show } = await open(900, 900);
  const focus = 'document.activeElement';
  const at = () => ask<string>(`${focus}.getAttribute('aria-label') ?? ''`);
  const said = () => ask<string[]>('tip().map((t) => t.textContent)');
  await show('default', 680, 'map', 'few');
  await pg.keyboard.press('Tab');
  await ok(
    async () => (await at()).startsWith('화분 5, 팔린 수 12개'),
    'Tab goes to the first dot',
  );
  await pg.keyboard.press('ArrowRight');
  await ok(
    async () =>
      (await said()).join() === '화분 2\n팔린 수 18개\n남는 돈 15,800원\n적게 팔리고 많이 남음',
    'the next to the right says its amounts and its quarter',
  );
  await pg.keyboard.press('End');
  await ok((await at()).startsWith('화분 3'), 'End to the last');
  await pg.keyboard.press('Home');
  await ok((await at()).startsWith('화분 5'), 'Home to the first');
  await pg.keyboard.press('Tab');
  await ok(await ask<boolean>(`!${focus}.closest('.ui-dot-map')`), 'Tab leaves it');
  await show('default', 680, 'map', 'twins');
  for (const name of ['화분 1', '화분 2']) {
    const dot = (await pg.locator(`.ui-dot-map__dot[aria-label^="${name},"]`).boundingBox())!;
    await pg.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await ok(
      async () => (await said()).join().startsWith(name),
      `${name}, one of two at one place, says its own on hover`,
    );
  }
  await show('default', 680, 'map', 'heap');
  const hidden = await ask<string[]>(
    `all('.ui-dot-map__dot').filter((d) => { const r = box(d); for (let x = r.l + 1; x < r.r; x += 2) for (let y = r.t + 1; y < r.b; y += 2) if (document.elementFromPoint(x, y)?.closest('.ui-dot-map__dot') === d) return false; return true; }).map((d) => d.ariaLabel)`,
  );
  await ok(!hidden.length, `of dots over one another each can be pointed at ${hidden}`);
  await show('default', 680, 'map', 'sized');
  await pg.locator('.ui-dot-map__dot[data-unsure]').hover();
  await ok(
    async () =>
      (await said()).join().endsWith('남은 수 8개\n적게 팔리고 많이 남음\n확실하지 않음, 안 셈'),
    'a dot says its third amount, and that it is not sure',
  );
  await show('default', 680, 'turn', 'even');
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('End');
  await ok((await at()).startsWith('일찍 연 뒤, 12일'), 'the arrows go through both sides');
  await show('default', 680, 'slope', 5);
  await pg.keyboard.press('Tab');
  await ok(
    async () => (await said()).join().endsWith('250,000원 늘어남'),
    'a slope says its change',
  );
  for (const [name, rows] of [
    ['map', 9],
    ['turn', 27],
    ['along', 27],
    ['limit', 18],
    ['slope', 11],
  ] as const) {
    const first = { map: 'few', turn: 'even', along: 'even', limit: 'some', slope: 10 }[name];
    await show('default', 360, name, first, { view: 'table' });
    await ok((await pg.getByRole('row').count()) === rows, `${name}: as a table`);
  }
  for (const id of ['dot-map', 'before-after', 'limit-dots', 'slope-chart']) {
    await ask(`plain('${id}')`);
    await pg.keyboard.press('Tab');
    const first = await at();
    await pg.keyboard.press('ArrowRight');
    await ok(!!first && first !== (await at()), `${id} in plain HTML: the arrows go too`);
  }
  await ask(`plain('dot-map')`);
  await ok(async () => !(await ask<Mapped>('mapped()')).meet, 'in plain HTML names find places');
  await pg.close();
}

async function onPhone() {
  const phone = await open(390, 844, { hasTouch: true, isMobile: true });
  for (const look of LOOKS) await charts(phone, look, 326);
  for (const [name, first] of [
    ['map', 'some'],
    ['turn', 'even'],
    ['limit', 'some'],
    ['slope', 10],
  ] as const) {
    await phone.show('default', 326, name, first);
    const dots = phone.pg.locator('[role=img]');
    for (const i of [0, (await dots.count()) - 1]) {
      await dots.nth(i).tap({ timeout: 5000 });
      await ok(
        async () =>
          phone.ask<boolean>(
            `tip().length === 1 && tip().every((t) => box(t).l >= 0 && box(t).r <= innerWidth && t.parentElement === all('[role=img]')[${i}])`,
          ),
        `${name}, dot ${i}: said on a tap, on the screen`,
      );
    }
  }
  await phone.pg.close();
}

async function inHighContrast() {
  const forced = await open(900, 600, { forcedColors: 'active' });
  const fill = (of: string) =>
    forced.ask<string>(`getComputedStyle(document.querySelector('${of}')).backgroundColor`);
  await forced.show('neobrutalism', 680, 'turn', 'even');
  const [before, after] = [
    await fill('[data-side=before] .ui-dot-map__dot'),
    await fill('[data-side=after] .ui-dot-map__dot'),
  ];
  await ok(before !== after, `high contrast: the two sides differ ${before} ${after}`);
  await forced.show('neobrutalism', 680, 'along', 'even');
  await ok(
    await forced.ask<boolean>(
      `getComputedStyle(document.querySelector('.ui-before-after__zone')).borderTopWidth === '2px'`,
    ),
    'high contrast: the shade has a frame',
  );
  await forced.show('neobrutalism', 680, 'limit', 'some');
  const [broke, kept] = [
    await fill('.ui-dot-map__dot[data-mark]'),
    await fill('.ui-dot-map__dot[data-faded]'),
  ];
  await ok(broke !== kept, `high contrast: what is over the limit differs ${broke} ${kept}`);
  for (const name of ['limit', 'map']) {
    await forced.show('neobrutalism', 680, name, 'many');
    const [legend, plot] = [
      await fill('.ui-dot-map__sizes [data-size=ten]'),
      await fill('.ui-dot-map__dot[data-size=ten]'),
    ];
    await ok(legend === plot, `high contrast: ${name}, a ten in the legend is as in the plot`);
  }
  await forced.show('neobrutalism', 680, 'map', 'some');
  const [marked, other] = [
    await fill('.ui-dot-map__dot[data-mark]'),
    await fill('.ui-dot-map__dot[data-faded]'),
  ];
  await ok(marked !== other, `high contrast: the marked dot differs ${marked} ${other}`);
  await forced.show('neobrutalism', 680, 'map', 'sized');
  const [sure, unsure] = [
    await fill('.ui-dot-map__dot:not([data-unsure])'),
    await fill('.ui-dot-map__dot[data-unsure]'),
  ];
  await ok(sure !== unsure, `high contrast: a dot not sure differs ${sure} ${unsure}`);
  await forced.pg.close();
}
await Promise.all([
  inLooks(LOOKS.slice(0, 3)),
  inLooks(LOOKS.slice(3)),
  byKeys().then(inHighContrast),
  onPhone(),
]);

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
