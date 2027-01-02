// What only a browser sees of the small size and the newer words of the charts (issue #835), in five looks and in high
// contrast, in a card of 16rem, of 22rem and on a phone's and a desk's width:
//   a chart of size="s" in a card with a heading is about 130px high, and nothing of it stands outside
//   no two names of months lie on one another, at any width; nor do two years under them
//   with notes="page" no words of a mark are in the chart
//   in a small card the dots that are seen lie apart, and the others are seen when they are pointed at
//   the amounts of columns with a mark of the last period stand under the plot, clear of one another and of the names
//   how many broke the limit is said over the chart, and no name of a dot is cut by the line of a turn
//   rows that are not known or still run, and amounts out of a larger one or beside the one chosen, are whole (#847)
//   every line of several is drawn, as is the mark of the last period, and the words of what is not known are seen
//
// node scripts/check/small-cards.ts        (about 20 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/lib/ui/ui.css';
import './src/lib/ui/topics/charts.css';
import './src/lib/ui/topics/indicators.css';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { LineChart } from './src/components/line-chart/LineChart';
const all = (s, of = document) => [...of.querySelectorAll(s)];
const app = document.querySelector('#app');
const html = (id, p) => { const item = UI.topics.flatMap((t) => t.items).find((i) => i.id === id); return item.render({ ...Object.fromEntries(Object.entries(item.props).map(([k, v]) => [k, v[0]])), ...p }); };
window.show = (theme, width, list) => {
  document.documentElement.dataset.theme = theme;
  app.innerHTML = list.map(([id, p]) => '<section data-of="' + id + ' ' + JSON.stringify(p).replaceAll('"', '') + '" style="box-sizing:border-box;width:' + width + 'px;padding:12px"><b style="display:block;font-size:13px;line-height:20px;margin-bottom:6px">이름</b>' + html(id, p) + '</section>').join('');
  UI.init(app);
};
/* where the words themselves are: what a clip-path hides is not there */
const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = [...r.getClientRects()].filter((q) => q.width > 0.5); return b.length && !/ 50%/.test(getComputedStyle(e).clipPath) ? { left: Math.min(...b.map((q) => q.left)), right: Math.max(...b.map((q) => q.right)), text: e.textContent } : undefined; };
const touching = (of, s) => all(s, of).map(words).filter(Boolean).flatMap((w, i, row) => (row[i + 1] && row[i + 1].left < w.right + 1 ? [w.text + '/' + row[i + 1].text] : []));
window.heights = () => all('section').map((s) => [s.dataset.of, Math.round(s.getBoundingClientRect().height)]);
window.faults = () => all('section').flatMap((s) => {
  const out = [], box = s.getBoundingClientRect(), say = (what) => out.push(s.dataset.of + ': ' + what);
  for (const e of all('*', s)) {
    if (e.closest('.ui-tooltip, svg') || !e.checkVisibility() || [...e.childNodes].every((n) => n.nodeType !== 3 || !n.data.trim())) continue;
    const w = words(e);
    if (w && (w.left < box.left - 0.5 || w.right > box.right + 0.5)) say('outside: ' + w.text);
  }
  touching(s, '.ui-line-chart__months > span').forEach((t) => say('months ' + t));
  for (const e of all('.ui-line-chart__course, .ui-line-chart__point, .ui-column-chart__before', s)) {
    const c = getComputedStyle(e), b = e.getBoundingClientRect(), pen = e.localName === 'path' ? c.stroke : e.matches('.ui-line-chart__point') ? c.borderTopColor : c.backgroundColor;
    if (b.width < 3 || pen === 'none' || pen === 'rgba(0, 0, 0, 0)') say('not drawn: ' + e.getAttribute('class'));
  }
  const box2 = (e) => e.getBoundingClientRect(), meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  if (s.querySelector('.ui-line-chart[data-size=s]')) {
    const seen = all('.ui-line-chart__dot', s).filter((e) => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || (parseFloat(c.borderTopWidth) && c.borderTopColor !== 'rgba(0, 0, 0, 0)'); });
    if (!seen.length || seen.length > 2) say(seen.length + ' dots');
    if (seen.some((a, i) => seen.slice(i + 1).some((b) => meet(box2(a), box2(b))))) say('dots on one another');
  }
  const plot = s.querySelector('.ui-column-chart__plot'), feet = s.querySelector('.ui-column-chart__feet');
  if (feet) {
    const names = s.querySelector('.ui-column-chart__names');
    if (box2(feet).top < box2(plot).bottom || box2(names).top < box2(feet).bottom || all('.ui-column-chart__before', s).some((m) => box2(m).bottom > box2(feet).top)) say('the amounts are not between the plot and the names');
    touching(s, '.ui-column-chart__feet > b').forEach((t) => say('amounts ' + t));
  } else if (s.querySelector('.ui-column-chart__before') && !s.querySelector('.ui-column-chart__axis')) say('no amounts');
  const limit = s.querySelector('.ui-limit-dots');
  if (limit) {
    const count = box2(limit.querySelector('.ui-dot-map__sizes')), frame = box2(limit.querySelector('.ui-dot-map__frame')), means = limit.querySelector('.ui-limit-dots__means');
    if (count.bottom > frame.top || (means && box2(means).bottom > count.top)) say('the count is not between the averages and the chart');
    for (const t of all('.ui-limit-dots__turn', s)) for (const n of all('.ui-dot-map__name', s)) if (n.style.visibility !== 'hidden' && meet(box2(n), { ...box2(t).toJSON(), right: box2(t).left + 1.5 }) && getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)') say('a turn through ' + n.textContent);
  }
  return out;
});
/* columns the sample has none of: below zero, and one known in words alone that has a mark */
window.below = (width, axis) => {
  const h = host(), root = createRoot(h); h.style.width = width + 'px';
  flushSync(() => root.render(<section data-of={'columns below zero ' + axis}><ColumnChart label="x" axis={axis} things={[{ name: '월', value: 18, before: -4 }, { name: '화', value: -9, before: -14 }, { name: '수', value: null, known: '3명 미만', before: 12 }, { name: '목', value: 7 }]} /></section>));
};
/* pointed at by the keys a quiet dot is seen */
window.pointed = () => { const e = document.querySelector('.ui-line-chart__dot[data-quiet]'); e.focus(); return getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'; };
/* an amount inside a larger one: both are drawn, each its own way, the one within the other */
const face = (e) => [undefined, '::before', '::after'].map((of) => { const c = getComputedStyle(e, of); return [c.content, c.backgroundColor, c.backgroundImage, c.borderTopStyle, c.borderTopWidth, c.borderTopColor].join(); }).join();
window.inner = () => { const all2 = all('.ui-column-chart__of'); return all2.length > 0 && all2.every((o) => { const c = o.parentElement.querySelector('.ui-column-chart__column'), a = o.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.height > 2 && a.top <= b.top + 1 && face(o) !== face(c); }); };
window.chosen = () => { const s = all('section')[1], quiet = all('.ui-column-chart__column[data-quiet]', s), one = all('.ui-column-chart__column:not([data-quiet])', s); return one.length === 1 && quiet.length > 0 && quiet.every((q) => face(q) !== face(one[0])); };
/* over the lines stands only what has no ground */
window.covers = () => all('.ui-line-chart__dot[data-dotless]').filter((e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').length;
const row = (from, n, now) => Array.from({ length: n }, (_, i) => ({ month: new Date(Date.UTC(2025, from - 1 + i, 1)).toISOString().slice(0, 7), value: 100 + ((i * 37) % 50), forecast: i >= now }));
const host = () => { app.innerHTML = '<div></div>'; return app.firstChild; };
window.overlaps = (theme) => {
  document.documentElement.dataset.theme = theme;
  const h = host(), root = createRoot(h), out = new Set();
  for (const [id, Chart] of [['line', LineChart], ['column', ColumnChart]]) for (const n of [3, 6, 9, 12, 14, 24]) for (const from of [1, 5, 8, 11]) for (const now of [n, n - 2]) {
    flushSync(() => root.render(<Chart label="x" points={row(from, n, now)} />));
    for (let w = 120; w <= 400; w += 14) { h.style.width = w + 'px'; for (const s of ['months', 'periods']) touching(h, '.ui-' + id + '-chart__' + s + ' > span').forEach((t) => out.add(id + ' ' + from + '+' + n + ' at ' + w + ': ' + t)); }
  }
  root.unmount();
  return [...out];
};
window.noted = (notes) => {
  const h = host(), root = createRoot(h); h.style.width = '300px';
  flushSync(() => root.render(<LineChart label="x" points={row(1, 12, 12)} notes={notes} marks={[{ month: '2025-06', words: '새 메뉴' }]} />));
  return new Promise((done) => requestAnimationFrame(() => { const seen = all('*', h).filter((e) => !e.closest('.ui-tooltip') && e.checkVisibility() && [...e.childNodes].some((n) => n.data?.includes('새 메뉴')) && e.getBoundingClientRect().width > 2 && !e.closest('[data-notes=page] > .ui-line-chart__notes')).length; root.unmount(); done(seen); }));
};
`);

const SMALL = [
  ['line-chart', {}],
  ['line-chart', { target: 'true' }],
  ['line-chart', { forecast: 'range' }],
  ['line-chart', { sum: 'true' }],
  ['share-rings', {}],
  ['share-rings', { category: 'true', unknown: 'true', small: 'true' }],
  ['dot-rows', { line: 'none' }],
  ['dot-rows', { line: 'target', unknown: 'true' }],
].map(([id, p]) => [id, { size: 's', ...(p as object) }]);
const REST = [
  ['line-chart', { series: '4' }],
  ['line-chart', { series: '4', marks: 'true' }],
  ['column-chart', { things: 'before' }],
  ['column-chart', { things: 'before', axis: 'true' }],
  ['column-chart', { things: 'steps' }],
  ['column-chart', { things: 'of' }],
  ['column-chart', { things: 'chosen' }],
  ['rank-bars', { unknown: 'true', unfinished: 'true' }],
  ['rank-bars', { unknown: 'true', unfinished: 'true', before: 'false' }],
  ['count-dots', { people: '114' }],
  ['limit-dots', { order: 'true' }],
  ['limit-dots', { stretches: 'true' }],
];

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
/* a page of its own for each look, so that they are looked at side by side */
async function open(forced = false) {
  const pg = await b.newPage({ viewport: { width: 1160, height: 900 } });
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.emulateMedia({ forcedColors: forced ? 'active' : 'none' });
  await pg.setContent(
    '<!doctype html><html lang="ko"><meta charset="utf-8"><body style="margin:0"><div id="app"></div>',
  );
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  return <T>(what: string) => pg.evaluate(what) as Promise<T>;
}

async function look(look: string) {
  const forced = look === 'high contrast';
  const theme = forced ? 'default' : look;
  const ask = await open(forced);
  const faults = async (width: number, list: unknown) => {
    await ask(`show('${theme}', ${width}, ${JSON.stringify(list)})`);
    return ask<string[]>('faults()');
  };
  for (const width of [256, 352]) {
    const found = await faults(width, SMALL);
    await ok(!found.length, `${look}: small cards of ${width} ${found.slice(0, 4).join('; ')}`);
    const high = (await ask<[string, number][]>('heights()')).filter(
      ([of, h]) => !of.startsWith('dot-rows') && h > 160,
    );
    await ok(!high.length, `${look}: their height at ${width} ${high.join('; ')}`);
  }
  for (const width of [256, 390, 1160]) {
    const found = await faults(width, REST);
    await ok(!found.length, `${look}: the others at ${width} ${found.slice(0, 4).join('; ')}`);
    await ok((await ask('covers()')) === 0, `${look}: nothing hides a line at ${width}`);
  }
  for (const [width, axis] of [
    [232, false],
    [500, false],
    [232, true],
  ]) {
    await ask(`below(${width}, ${axis})`);
    const found = await ask<string[]>('faults()');
    await ok(!found.length, `${look}: columns below zero at ${width} ${found.join('; ')}`);
  }
  const lie = await ask<string[]>(`overlaps('${theme}')`);
  await ok(
    !lie.length,
    `${look}: names of months apart ${lie.length} ${lie.slice(0, 4).join('; ')}`,
  );
}
await Promise.all(
  ['default', 'dark', 'neobrutalism', 'bento', 'sample', 'high contrast'].map(look),
);
const ask = await open();
await ask(`show('default', 256, ${JSON.stringify(SMALL)})`);
for (const [theme, more] of [
  ['default', open()],
  ['dark', open()],
  ['high contrast', open(true)],
] as const) {
  const seen = await more;
  await seen(
    `show('${theme === 'dark' ? theme : 'default'}', 390, [['column-chart', { things: 'of' }], ['column-chart', { things: 'chosen' }]])`,
  );
  await ok(
    await seen('inner()'),
    `${theme}: the amount is told from the larger one it is a part of`,
  );
  await ok(await seen('chosen()'), `${theme}: the one chosen is drawn apart from the others`);
}
await ok(await ask('pointed()'), 'a dot that is pointed at is seen');
await ok((await ask<number>("noted('chart')")) > 0, 'the words of a mark are in the chart');
await ok((await ask<number>("noted('page')")) === 0, 'with notes="page" they are not');
await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
