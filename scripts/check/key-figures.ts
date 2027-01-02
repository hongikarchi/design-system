// Key figures with a small picture, over rows of panels (issue #796), in five looks, on the example screen and alone:
//   the pictures of a row of tiles stand on one line, in tiles and in a strip, whatever the tiles say over them
//   in a row of panels the lines under the titles start at one height where the titles are of one length, the figures start
//   at one height whatever the titles, and the lower edges are level; narrow, they stand in one column
//   the panels measure their own place; one left alone takes its row; a panel without a head or with a foot keeps the lines
//   every point is said on hover, on focus with the arrows and on a tap, and the first and the last where the points are too
//   close to point at; what is not known is not joined over
//   the figures of a row of tiles are level where one name needs more lines, and nothing in a tile is cut (#819)
//   a picture that fills goes to the edges of its tile, in the colour of a category too, and panels of two widths (#819)
//   rows of panels with widths of their own close up where one is missing; a figure that fills its tile has its unit under
//   it, and a longer one goes on after a comma, in every kind of tile (#829)
//   the small marks are told from their ground, and in high contrast they are there
//
// node scripts/check/key-figures.ts        (about 10 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Box } from './src/components/box/Box';
import { MiniChart } from './src/components/mini-chart/MiniChart';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { StatRow } from './src/components/stat-row/StatRow';
import { StatTile } from './src/components/stat-tile/StatTile';
import { Figures } from './src/lib/screens/Figures';
const points = [3, 5, null, 4, null, null, 6, 9].map((value, i) => ({ month: '2026-0' + (i + 1), value }));
const line = <MiniChart label="손님" unit="명" points={points} />;
const long = '제목이 길어서 두 줄이나 세 줄로 넘어가는 판이 짧은 제목의 판과 나란히 놓였습니다';
const pages = {
  screen: () => <Figures />,
  tiles: (type) => <StatRow type={type}>
    <StatTile frame={type === 'strip' ? 'none' : 'box'} label="가" deltaContent="+1" since="어제보다" time="12.14 기준" chart={line}>1</StatTile>
    <StatTile frame={type === 'strip' ? 'none' : 'box'} label="나" chart={<MiniChart form="bars" label="남은 돈" points={points} />}>2</StatTile>
    <StatTile frame={type === 'strip' ? 'none' : 'box'} label="다" time="12.14 기준" chart={<MiniChart form="squares" label="도면" value={5} of={8} />}>3</StatTile>
  </StatRow>,
  uneven: (columns, n, type) => <StatRow columns={columns} type={type}>
    {Array.from({ length: n }, (_, i) => <StatTile key={i} size={i % 2 ? 's' : 'm'} frame={type === 'strip' ? 'none' : 'box'} label={i === 1 ? '이름이 길어서 여러 줄이 되는 숫자' : '이름'} delta={i % 3 ? 'none' : 'up'} deltaContent="+1,200" since={i ? '어제보다' : '지난해 같은 달의 같은 요일보다'} time={i % 2 ? '12.14 기준' : undefined} chart={i === 2 && line}>{i}</StatTile>)}
  </StatRow>,
  fill: (category) => <StatRow>{['line', 'bars', 'line', 'bars'].map((form, i) => <StatTile key={i} size="s" label={i ? '이름' : '이름이 길어서 여러 줄이 되는 숫자'} delta="none" chart={<MiniChart height="fill" form={form} category={category} gainLoss={i === 3} label="손님" points={points.map((p) => ({ ...p, value: p.value && p.value - 4.5 }))} />}>{i}</StatTile>)}</StatRow>,
  timed: (n, alone, more) => { const all = Array.from({ length: n }, (_, i) => <StatTile key={i} label="이름" deltaContent="+1" since={more && i === 2 ? '지난해 같은 달의 같은 요일에 센 것을 모두 더한 수보다 조금 더' : '어제보다'} time={i === 1 ? '12.14 기준' : undefined} chart={line}>{i}</StatTile>); return alone ? <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(' + n + ', 1fr)' }}>{all}</div> : <StatRow>{all}</StatRow>; },
  peak: () => <StatRow>{[4, 9, 1].map((last, i) => <StatTile key={i} label="이름" chart={<MiniChart height="fill" label="손님" points={[3, 5, last].map((value, k) => ({ month: '2026-0' + (k + 1), value }))} />}>1</StatTile>)}</StatRow>,
  close: () => <MiniChart label="손님" points={Array.from({ length: 60 }, (_, i) => ({ month: '2026-01-' + i, value: i }))} />,
  panels: (columns, n, height) => <PanelGrid columns={columns} height={height}>
    {Array.from({ length: n }, (_, i) => <Box key={i} content="text" heading={i === 1 ? long : '짧은 제목 ' + i} caption="지난 12달 · 명" foot={i === 0 && '모두 셋'} action={i === 2 && <button>더</button>}><i data-figure>그림</i></Box>)}
  </PanelGrid>,
  money: (size, type) => <StatRow type={type}>{['128,450,000', '−12,345,678', '1,284', '12'].map((n, i) => <StatTile key={i} size={size} frame={type === 'strip' ? 'none' : 'box'} label="이름" unit={i === 3 ? '명 / 반' : '원'} delta="none">{n}</StatTile>)}</StatRow>,
  bare: () => <PanelGrid columns={2}><Box content="text" heading="제목" caption="명">가</Box><Box content="text">나</Box></PanelGrid>,
};
let root;
window.show = (theme, name, width, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.width = width ? width + 'px' : '';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = (s, of = document) => [...of.querySelectorAll(s)];
const box = (e) => e.getBoundingClientRect();
/* figures and units that leave the inside of their tile, or whose letters meet */
window.money = () => all('.ui-stat-tile').flatMap((t) => { const inner = box(t), f = t.querySelector('.ui-stat-tile__figure'), u = t.querySelector('.ui-stat-tile__unit'); const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((b) => b.width); }; const [a, b] = [ink(f), ink(u)]; return [[...a, ...b].some((r) => r.left < inner.left || r.right > inner.right - (t.dataset.frame === 'box' ? 4 : 1) || r.bottom > inner.bottom) && 'out: ' + t.textContent, a.some((x) => b.some((y) => x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 8 && y.top < x.bottom - 8)) && 'on: ' + t.textContent].filter(Boolean); });
/* the things side by side: those whose upper edges are level */
const rows = (s) => { const by = new Map(); for (const e of all(s)) { const y = Math.round(box(e).top); by.set(y, [...(by.get(y) ?? []), e]); } return [...by.values()]; };
const level = (ys) => ys.length < 2 || Math.max(...ys) - Math.min(...ys) < 0.6;
window.tiles = () => rows('.ui-stat-tile').map((r) => [r.length, level(r.map((t) => box(t.querySelector('.ui-mini-chart')).bottom)) && level(r.map((t) => box(t).bottom)) && r.every((t) => { const c = box(t.querySelector('.ui-mini-chart')), b = box(t); return c.top > box(t.querySelector('.ui-stat-tile__chart').previousElementSibling).bottom && c.left > b.left && c.right < b.right && c.bottom < b.bottom; })]);
/* what goes wrong in a row of tiles: a figure off its line, feet that are not level, a word cut */
window.uneven = () => rows('.ui-stat-tile').flatMap((r) => [
  !level(r.map((t) => { const f = t.querySelector('.ui-stat-tile__value'); return box(f).top; })) && 'the figures of a row are not level',
  !level(r.map((t) => box(t).bottom)) && 'the feet are not level',
  ...r.flatMap((t) => all('.ui-stat-tile__label, .ui-stat-tile__value, .ui-stat-tile__delta, .ui-stat-tile__since, .ui-stat-tile__time', t).filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth || box(e).right > box(t).right || box(e).bottom > box(t).bottom).map((e) => 'cut: ' + e.textContent)),
  ...r.flatMap((t) => [...t.children].slice(1).map((e, i) => box(e).top < box(t.children[i]).bottom - 0.6 && 'one over the other: ' + e.textContent)),
]).filter(Boolean);
window.across = () => rows('.ui-stat-tile').map((r) => r.length).join(' + ');
/* the room under separate tiles is a margin that the row takes back */
window.hole = () => { const row = document.querySelector('.ui-stat-row'), f = box(row), under = Math.max(0, -parseFloat(getComputedStyle(row).marginBottom)); return rows('.ui-stat-tile').some((r) => Math.abs(Math.max(...r.map((t) => box(t).right)) - f.right) > 2.5) || f.bottom - under - Math.max(...all('.ui-stat-tile').map((t) => box(t).bottom)) > 2.5; };
window.high = () => { const t = all('.ui-stat-tile').map(box); return Math.max(...t.map((b) => b.bottom)) - Math.min(...t.map((b) => b.top)); };
/* the changes of a row begin on one line */
window.changes = () => level(all('.ui-stat-tile__delta b').map((e) => box(e).top));
/* a dot is whole in what cuts it, and on the end of its line */
window.dots = () => all('.ui-mini-chart__dot').every((d) => { const a = box(d), p = box(d.parentElement), l = d.parentElement.querySelector('.ui-mini-chart__line'), m = l.getScreenCTM(), e = l.getPointAtLength(l.getTotalLength()).matrixTransform(m); return a.top >= p.top && a.bottom <= p.bottom && a.right <= p.right + 0.1 && Math.abs((a.top + a.bottom) / 2 - e.y) < 0.6; });
window.filled = () => all('.ui-stat-tile').map((t) => { const e = parseFloat(getComputedStyle(t).borderLeftWidth), a = box(t), c = box(t.querySelector('.ui-mini-chart')); return [c.left - a.left - e, a.right - e - c.right, a.bottom - e - c.bottom].every((d) => Math.abs(d) < 0.6) && c.height >= 39.5 && c.top >= box(t.querySelector('.ui-stat-tile__value')).bottom; });
window.panels = () => rows('.ui-panel-grid__panels > .ui-box').map((r) => [r.length, level(r.map((b) => box(b).bottom)) && level(r.filter((b) => b.querySelector('.ui-box__head')).map((b) => box(b.querySelector('.ui-box__content')).top)) && r.every((b) => all(':scope > *', b).every((p, i, ps) => !i || Math.abs(box(p).top - box(ps[i - 1]).bottom) < 0.6)) && r.every((b) => box(b).bottom - box(b.lastElementChild).bottom < 3)]);
window.gaps = () => { const g = all('.ui-panel-grid__panels > .ui-box').map(box); const end = box(document.querySelector('.ui-panel-grid')).bottom; const col = g.filter((b) => Math.abs(b.left - g[0].left) < 1); return [col.slice(1).map((b, i) => Math.round(b.top - col[i].bottom)), Math.round(end - Math.max(...g.map((b) => b.bottom)))]; };
window.width = () => all('.ui-panel-grid__panels > .ui-box').map((b) => Math.round((box(b).width / box(b.parentElement).width) * 100));
window.wide = () => all('html, .ui-app-frame__screen').filter((e) => e.scrollWidth > e.clientWidth).map((e) => [e.className, e.scrollWidth, e.clientWidth, all('*', e).filter((x) => box(x).right > box(e).right && !x.closest('svg')).map((x) => x.className + x.textContent).slice(0, 2)].join());
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).map((t) => t.textContent);
const cv = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
const rgb = (c, under) => { cv.fillStyle = under; cv.fillRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
const light = (v) => { const [r, g, b] = v.map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/* each kind of mark against the tile: its ground, or its edge where that is what is seen */
window.marks = () => all('.ui-stat-tile').map((t) => {
  const ground = getComputedStyle(t).backgroundColor;
  const at = (c) => { const [x, y] = [light(rgb(c, ground)), light(rgb(ground, ground))].sort((a, b) => b - a); return (x + 0.05) / (y + 0.05); };
  const of = (s, pseudo) => all(s, t).map((e) => { const c = getComputedStyle(e, pseudo); return Math.max(at(c.backgroundColor), parseFloat(c.borderLeftWidth) ? at(c.borderLeftColor) : 1); });
  const line = all('.ui-mini-chart__line', t).map((e) => at(getComputedStyle(e).stroke));
  return Math.min(...line, ...of('.ui-mini-chart__dot'), ...of('.ui-mini-chart__bars > i:not([data-unknown])', '::before'), ...of('.ui-mini-chart__squares > i[data-on]'));
});
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];

async function open(width: number, height = 1000, more: object = {}) {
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
type Rows = [number, boolean][];
const say = (r: Rows) => r.map(([n]) => n).join(' + ');
const held = (r: Rows, wanted: string) => r.every(([, level]) => level) && say(r) === wanted;

// the whole: at each width so many tiles and panels side by side
for (const [width, tiles, panels] of [
  [1440, '5', '2 + 3'],
  [820, '2 + 2 + 1', '2 + 2 + 1'],
  [390, '2 + 2 + 1', '1 + 1 + 1 + 1 + 1'],
] as const) {
  const { pg, ask, show } = await open(width, width === 390 ? 844 : 1000);
  for (const look of LOOKS) {
    await show(look, 'screen');
    const t = await ask<Rows>('tiles()');
    const p = await ask<Rows>('panels()');
    // without a side menu beside it, bento has room for all five on a tablet
    const wanted = look === 'bento' && width === 820 ? '5' : tiles;
    await ok(held(t, wanted), `${look}, ${width}: tiles ${say(t)}, their pictures on one line`);
    await ok(held(p, panels), `${look}, ${width}: panels ${say(p)}, figures and feet level`);
    const wide = await ask<string[]>('wide()');
    await ok(!wide.length, `${look}, ${width}: nothing runs over its side ${wide}`);
    const least = Math.min(...(await ask<number[]>('marks()')));
    await ok(least >= 3, `${look}, ${width}: the faintest mark ${least.toFixed(2)}`);
  }
  await pg.close();
}

// the parts alone: what a tile says over its picture, and the titles of a row, differ
const { pg, ask, show } = await open(1440);
for (const look of LOOKS) {
  for (const type of ['tiles', 'strip']) {
    await show(look, 'tiles', 900, type);
    const t = await ask<Rows>('tiles()');
    await ok(held(t, '3'), `${look}: three unlike tiles, ${type}: pictures on one line`);
  }
  await show(look, 'panels', 1200, 3, 4);
  const p = await ask<Rows>('panels()');
  await ok(held(p, '3 + 1'), `${look}: a long title beside short ones: ${say(p)}`);
  const [between, under] = await ask<[number[], number]>('gaps()');
  const gap = look === 'bento' ? 12 : 16;
  await ok(between.every((g) => g === gap) && under === 0, `${look}: gaps ${between}, ${under}`);
}
for (const [columns, width, n, wanted] of [
  [2, 600, 2, '100 100'],
  [3, 700, 3, '49 49 100'],
  [4, 900, 4, '49 49 49 49'],
  [4, 1200, 4, '24 24 24 24'],
  [4, 1200, 1, '100'],
  ['2-1', 1200, 3, '66 33 100'],
  ['1-2', 1200, 2, '33 66'],
  ['2-1', 700, 2, '49 49'],
  ['1-2', 326, 2, '100 100'],
  ['7-5', 1200, 4, '58 41 58 41'],
  ['5-7', 1200, 2, '41 58'],
  ['7-5', 1200, 3, '58 41 100'],
  ['7-5', 700, 2, '49 49'],
  [['7-5', '5-7', '2-1'], 1200, 6, '58 41 41 58 66 32'],
  [['7-5', '5-7', '2-1'], 1200, 5, '58 41 41 58 100'],
  [['7-5', '5-7', '2-1'], 1200, 8, '58 41 41 58 66 32 58 41'],
  [['7-5', '5-7', '2-1'], 700, 3, '49 49 100'],
  [['7-5', '5-7'], 326, 2, '100 100'],
] as const) {
  await show('default', 'panels', width, columns, n);
  const w = (await ask<number[]>('width()')).join(' ');
  await ok(w === wanted, `${n} panels, ${columns} a row, in ${width}: ${w}`);
  await ok(
    (await ask<Rows>('panels()')).every(([, level]) => level),
    'their lines are level',
  );
}
await show('default', 'panels', 1200, 2, 2, 'fill');
await ok(held(await ask<Rows>('panels()'), '2'), 'height fill: the lines hold');
for (const look of LOOKS) {
  const faults: string[] = [];
  for (const [columns, n, width, across] of [
    ['auto', 2, 220, '2'],
    ['auto', 3, 326, '3'],
    ['auto', 4, 326, '2 + 2'],
    ['auto', 4, 900, '4'],
    ['auto', 5, 358, '2 + 2 + 1'],
    ['auto', 5, 900, '5'],
    ['auto', 6, 700, '2 + 2 + 2'],
    ['auto', 7, 358, '2 + 2 + 2 + 1'],
    ['2', 3, 900, '2 + 1'],
    ['2', 3, 1160, '2 + 1'],
    ['2', 3, 358, '2 + 1'],
    ['3', 4, 1160, '3 + 1'],
    ['3', 4, 358, '3 + 1'],
    ['4', 5, 1160, '4 + 1'],
    ['4', 5, 358, '4 + 1'],
    ['4', 3, 1160, '3'],
    ['4', 4, 358, '4'],
  ] as const)
    for (const type of ['tiles', 'strip']) {
      await show(look, 'uneven', width, columns, n, type);
      const got = await ask<string>('across()');
      const where = `${n} of ${columns}, ${type} in ${width}: `;
      if (type === 'tiles' && got !== across) faults.push(where + got);
      if (await ask<boolean>('hole()')) faults.push(`${where}a hole`);
      // rows whose last is not full, and more than six, keep the lines of a wrapping row
      if (type === 'tiles' && n !== 7 && !/[34] \+ 1/.test(across))
        faults.push(...(await ask<string[]>('uneven()')).map((f) => where + f));
    }
  await ok(!faults.length, `${look}: uneven tiles are level, nothing cut ${faults.join('; ')}`);
  const out: string[] = [];
  for (const type of ['tiles', 'strip'])
    for (const size of ['s', 'm'])
      for (const width of [358, 480, 635, 900, 1160]) {
        await show(look, 'money', width, size, type);
        out.push(...(await ask<string[]>('money()')).map((f) => `${type} ${size} ${width} ${f}`));
      }
  await ok(!out.length, `${look}: long figures and their units stay in their tiles ${out.slice(0, 4).join('; ')}`); // prettier-ignore
  for (const n of [3, 4, 5]) {
    await show(look, 'timed', 1160, n, true);
    const alone = await ask<number>('high()');
    await show(look, 'timed', 1160, n);
    const high = await ask<number>('high()');
    await ok(
      held(await ask<Rows>('tiles()'), String(n)) && high <= alone + 0.6,
      `${look}: one of ${n} tiles with a time: pictures level, ${high} high, each alone ${alone}`,
    );
    await show(look, 'timed', 1160, n, false, true);
    await ok(
      held(await ask<Rows>('tiles()'), String(n)) && (await ask<boolean>('changes()')),
      `${look}: one of ${n} changes in more lines: all begin on the first`,
    );
  }
  await show(look, 'peak', 700);
  await ok(await ask<boolean>('dots()'), `${look}: the last dot of a picture that fills is whole`);
  let least = Infinity;
  const open: string[] = [];
  for (const width of [326, 900])
    for (const category of [undefined, ...Array.from({ length: 12 }, (_, i) => String(i + 1))]) {
      await show(look, 'fill', width, category);
      if (!(await ask<boolean[]>('filled()')).every(Boolean)) open.push(`${width} ${category}`);
      // a bar has the category's own colour, as in every chart; the line is fine, so it is held to 3:1
      least = Math.min(
        least,
        ...(await ask<number[]>('marks()')).filter((_, i) => !category || i % 2 === 0),
      );
    }
  await ok(!open.length, `${look}: a picture that fills goes to the tile's edges ${open}`);
  await ok(least >= 3, `${look}: the faintest mark in a category's colour ${least.toFixed(2)}`);
}
await show('default', 'bare', 1200);
await ok(held(await ask<Rows>('panels()'), '2'), 'a panel without a head fills its place');

// what it says, and the gaps in it
await show('default', 'tiles', 900, 'tiles');
const line = pg.locator('.ui-mini-chart').first();
const path1 = (await line.locator('.ui-mini-chart__line').getAttribute('d'))!;
await ok(path1.split('M').length === 4, `what is not known is not joined over: ${path1}`);
await ok((await pg.locator('[data-unknown]').count()) === 3, 'and has no bar');
await ok(!(await ask<string[]>('tip()')).length, 'nothing is said before');
for (const [i, words] of [
  [1, '2026.02 5명'],
  [2, '2026.03 모름'],
] as const) {
  await line.locator('li').nth(i).hover();
  await ok(async () => (await ask<string[]>('tip()')).join() === words, `on hover: ${words}`);
}
await pg.mouse.move(0, 900);
await ok(async () => !(await ask<string[]>('tip()')).length, 'gone with the pointer');
for (const [key, words] of [
  ['Tab', '2026.08 9명'],
  ['ArrowLeft', '2026.07 6명'],
  ['Home', '2026.01 3명'],
] as const) {
  await pg.keyboard.press(key);
  await ok(async () => (await ask<string[]>('tip()')).join() === words, `${key}: ${words}`);
}
await pg.keyboard.press('Tab');
await ok(
  async () => (await ask<string[]>('tip()')).join() === '2026.08 9',
  'the next Tab goes to the next picture',
);
await show('default', 'close', 300);
await pg.locator('.ui-mini-chart').hover();
await ok(
  async () => (await ask<string[]>('tip()')).join().split('\n').length === 2,
  'points too close to point at: the first and the last are said',
);
await pg.close();

const phone = await open(390, 844, { hasTouch: true, isMobile: true });
await phone.show('default', 'screen');
await phone.pg.locator('.ui-mini-chart').nth(1).locator('li').nth(3).tap();
await ok(
  async () => (await phone.ask<string[]>('tip()')).join() === '2026.03 모름',
  'said on a tap',
);
const tall = await phone.ask<number>(
  `(() => { const e = document.querySelector('.ui-mini-chart__mark'), c = getComputedStyle(e, '::before'); return e.offsetHeight - parseFloat(c.top) - parseFloat(c.bottom); })()`,
);
await ok(tall >= 44, `a finger has ${tall}px`);
await phone.pg.close();

const forced = await open(900, 600, { forcedColors: 'active' });
await forced.show('default', 'tiles', 800, 'tiles');
const marks = await forced.ask<number[]>('marks()');
await ok(
  Math.min(...marks) >= 3,
  `high contrast: the marks are there ${marks.map((m) => m.toFixed(1))}`,
);
await forced.pg.close();

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
