// Key figures with a small picture, over rows of panels (issue #796), in five looks, on the example screen and alone:
//   the pictures of a row of tiles stand on one line, in tiles and in a strip, whatever the tiles say over them
//   in a row of panels the lines under the titles start at one height where the titles are of one length, the figures start
//   at one height whatever the titles, and the lower edges are level; narrow, they stand in one column
//   the panels measure their own place; one left alone takes its row; a panel without a head or with a foot keeps the lines
//   the first and the last figure are said on hover, on focus and on a tap; what is not known is not joined over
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
  panels: (columns, n, height) => <PanelGrid columns={columns} height={height}>
    {Array.from({ length: n }, (_, i) => <Box key={i} content="text" heading={i === 1 ? long : '짧은 제목 ' + i} caption="지난 12달 · 명" foot={i === 0 && '모두 셋'} action={i === 2 && <button>더</button>}><i data-figure>그림</i></Box>)}
  </PanelGrid>,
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
/* the things side by side: those whose upper edges are level */
const rows = (s) => { const by = new Map(); for (const e of all(s)) { const y = Math.round(box(e).top); by.set(y, [...(by.get(y) ?? []), e]); } return [...by.values()]; };
const level = (ys) => ys.length < 2 || Math.max(...ys) - Math.min(...ys) < 0.6;
window.tiles = () => rows('.ui-stat-tile').map((r) => [r.length, level(r.map((t) => box(t.querySelector('.ui-mini-chart')).bottom)) && level(r.map((t) => box(t).bottom)) && r.every((t) => { const c = box(t.querySelector('.ui-mini-chart')), b = box(t); return c.top > box(t.querySelector('.ui-stat-tile__chart').previousElementSibling).bottom && c.left > b.left && c.right < b.right && c.bottom < b.bottom; })]);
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
] as const) {
  await show('default', 'panels', width, columns, n);
  const w = (await ask<number[]>('width()')).join(' ');
  await ok(w === wanted, `${n} panels, ${columns} a row, in ${width}: ${w}`);
}
await show('default', 'panels', 1200, 2, 2, 'fill');
await ok(held(await ask<Rows>('panels()'), '2'), 'height fill: the lines hold');
await show('default', 'bare', 1200);
await ok(held(await ask<Rows>('panels()'), '2'), 'a panel without a head fills its place');

// what it says, and the gaps in it
await show('default', 'tiles', 900, 'tiles');
const line = pg.locator('.ui-mini-chart').first();
const path1 = (await line.locator('.ui-mini-chart__line').getAttribute('d'))!;
await ok(path1.split('M').length === 4, `what is not known is not joined over: ${path1}`);
await ok((await pg.locator('[data-unknown]').count()) === 3, 'and has no bar');
const words = '2026.01 3명\n2026.08 9명\n모르는 값 3개';
await ok(!(await ask<string[]>('tip()')).length, 'nothing is said before');
await line.hover();
await ok(async () => (await ask<string[]>('tip()')).join() === words, 'said on hover');
await pg.mouse.move(0, 900);
await ok(async () => !(await ask<string[]>('tip()')).length, 'gone with the pointer');
await pg.keyboard.press('Tab');
await ok(async () => (await ask<string[]>('tip()')).join() === words, 'said on focus');
await pg.close();

const phone = await open(390, 844, { hasTouch: true, isMobile: true });
await phone.show('default', 'screen');
await phone.pg.locator('.ui-mini-chart').nth(1).tap();
await ok(
  async () => (await phone.ask<string[]>('tip()')).join().startsWith('2025.12 3.1일\n2026.11 1.8'),
  'said on a tap',
);
const tall = await phone.ask<number>(
  `(() => { const e = document.querySelector('.ui-mini-chart'); return e.offsetHeight - 2 * parseFloat(getComputedStyle(e, '::before').top); })()`,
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
