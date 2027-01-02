// What the charts of a whole and the small marks say of their own (issue #829), in five looks and in high contrast, on a
// phone and a wide page, in a panel and in a card of 16rem:
//   bars that fill a stat tile stand within its padding, clear of its round corners; a point says the page's own words
//   long names of stacked areas are a list under the chart, whole, each with the swatch of its layer; 모름 touches no layer
//   in a low place the list under the tiles stays inside, and its last row says how many parts more there are
//     also when the font comes only after it was drawn, and when its width changes then
//   values that are shares already have no amount beside them; a part says its share of its group
//   rows end at the right edge of their bar or list, with a target or a note on all, on one and on none (issue #846)
//   nothing is cut and no page is wider than its window
//
// node scripts/check/whole-and-parts.ts        (about 10 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/lib/ui/ui.css';
import { MeterList } from './src/components/meter-list/MeterList';
import { MiniChart } from './src/components/mini-chart/MiniChart';
import { ShareTiles } from './src/components/share-tiles/ShareTiles';
import { SplitBar } from './src/components/split-bar/SplitBar';
import { StackedAreas } from './src/components/stacked-areas/StackedAreas';
import { StatTile } from './src/components/stat-tile/StatTile';
const month = (i) => '2026-' + String(i + 1).padStart(2, '0');
const visits = [312, 330, 318, 365, 402, 391].map((value, i) => ({ month: month(i), value, words: i === 2 ? '3월 318명, 하루 쉼' : undefined }));
const names = ['아침에 내린 커피와 우유', '집에서 만든 얼음과자와 과일', '가까운 빵집에서 받아 오는 빵', '봄에 딴 잎으로 우린 차'];
const sold = names.map((name, k) => ({ name, points: [40, 44, 39, 52, 61, 58].map((n, i) => ({ month: month(i), value: k === 1 && i === 3 ? null : (n * (4 - k)) * 1e4 })) }));
const many = [30, 18, 12, 9, 8, 6, 5, 4, 3, 3, 1.6, 0.4].map((value, i) => ({ name: ['커피', '빵', '얼음과자', '차', '원두', '잔', '달력', '엽서', '꽃', '초', '비누', '실'][i], value }));
const spent = [['장보기', 41, '식비'], ['밖에서 먹기', 25, '식비'], ['월세', 22, '집'], ['전기와 물', 8, '집'], ['책', 4]].map(([label, value, group], i) => ({ label, value, group, category: i + 1 }));
const Low = (p) => <div className="low" style={{ height: p.high, display: p.as }}><ShareTiles label="달마다 판 것" parts={p.parts ?? many} amounts="none" digits={1} height="fill" low /></div>;
const All = () => <>
  <div className="card tall" data-of="mini"><StatTile label="달마다 온 손님" unit="명" chart={<MiniChart form="bars" height="inset" label="달마다 온 손님" unit="명" points={visits} />}>391</StatTile></div>
  {['card', 'panel'].map((c) => <section className={c} key={c}>
    <div data-of="areas"><StackedAreas label="달마다 판 것" unit="원" parts={sold} names="under" /></div>
    <div data-of="areas" style={{ height: 420, display: 'grid' }}><StackedAreas label="달마다 판 것" unit="원" parts={sold} names="under" height="fill" marks={[{ month: '2026-02', words: '얼음과자를 내놓음' }, { month: '2026-05', words: '배달을 시작함' }]} /></div>
    <div data-of="tiles"><Low high={110} as="grid" /></div>
    <div data-of="tiles"><Low high={140} as="block" /></div>
    <div data-of="tiles"><Low high={200} as="flex" /></div>
    <div data-of="split"><SplitBar label="한 달 살림" parts={spent} amounts="none" digits={1} /></div>
  </section>)}
</>;
const root = createRoot(document.querySelector('#app'));
window.show = (theme) => { document.documentElement.dataset.theme = theme; flushSync(() => root.render(<All key={theme + innerWidth} />)); };
const all = (s, of = document) => [...of.querySelectorAll(s)];
const box = (e) => e.getBoundingClientRect();
const inside = (a, b, by = 0.6) => a.left >= b.left - by && a.right <= b.right + by && a.top >= b.top - by && a.bottom <= b.bottom + by;
const meet = (a, b) => a.left < b.right - 0.6 && b.left < a.right - 0.6 && a.top < b.bottom - 0.6 && b.top < a.bottom - 0.6;
window.faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page is ' + document.documentElement.scrollWidth + ' wide');
  const tile = document.querySelector('.ui-stat-tile'), c = getComputedStyle(tile), t = box(tile);
  const pad = { left: t.left + parseFloat(c.paddingLeft), right: t.right - parseFloat(c.paddingRight), top: t.top, bottom: t.bottom - parseFloat(c.paddingBottom) };
  const bars = all('.ui-mini-chart__bars > i', tile);
  if (bars.length !== 6 || parseFloat(c.paddingBottom) < 4 || !bars.every((b) => inside(box(b), pad))) out.push('bars past the padding of their tile');
  if (Math.max(...bars.map((b) => box(b).height)) < 30) out.push('bars that do not take the height left');
  for (const a of all('.ui-stacked-areas')) {
    const list = a.querySelector('.ui-stacked-areas__names'), plot = box(a.querySelector('.ui-line-chart__plot')), rows = all('li', list);
    const where = a.closest('section').className + (a.dataset.height ?? '');
    if (rows.length !== 5 || rows.some((r, i) => !inside(box(r), box(a)) || r.scrollWidth > r.clientWidth || rows.some((q, k) => k > i && meet(box(q), box(r))))) out.push(where + ': names cut or over one another');
    if (box(list).top < plot.bottom) out.push(where + ': names over the plot');
    if (all('.ui-line-chart__axis > span, .ui-line-chart__names > span, .ui-line-chart__notes', a).some((e) => box(e).width && meet(box(e), box(list)))) out.push(where + ': names over the months or the notes');
    if (a.dataset.height && !inside(box(list), box(a.parentElement))) out.push(where + ': names out of their place');
    const areas = all('.ui-stacked-areas__area', a).map((e) => getComputedStyle(e)), swatches = all('.ui-stacked-areas__swatch', list).map((e) => getComputedStyle(e));
    for (const s of swatches) if (!areas.some((e) => e.backgroundColor === s.backgroundColor)) out.push(where + ': a swatch of no layer');
    /* no layer is drawn in the gap: its words lie between the two times that are known */
    const gap = a.querySelector('.ui-stacked-areas__gap'), words = gap?.firstElementChild;
    if (!gap) out.push(where + ': no gap');
    else if (box(words).width && getComputedStyle(words).visibility !== 'hidden' && !inside(box(words), { ...plot.toJSON(), left: plot.left + (plot.width * 2) / 5, right: plot.left + (plot.width * 4) / 5 }, 1)) out.push(where + ': 모름 over a layer');
  }
  for (const s of all('.ui-share-tiles')) {
    const where = s.closest('section').className + ' ' + s.parentElement.style.height, more = s.querySelector('[data-more]');
    const rows = all('.ui-share-tiles__list > li', s).filter((r) => !r.hidden && r !== more), told = all('.ui-share-tiles__tiles > li[data-words="full"]', s).length;
    /* the gap between the tiles goes half a gap past their place */
    if ([s.firstElementChild, ...all('li', s)].some((r) => !r.hidden && !inside(box(r), box(s.parentElement), 1.5))) out.push(where + ': the list runs over');
    const left = 12 - told - rows.length;
    if (more.hidden ? left && s.parentElement.style.height !== '110px' : more.textContent !== '외 ' + left + '개') out.push(where + ': ' + (more.hidden ? 'nothing' : more.textContent) + ' for ' + left);
    if (/원|만/.test(s.textContent) && all('.ui-share-tiles__words > span', s).some((e) => !e.textContent.includes('%'))) out.push(where + ': an amount');
  }
  for (const s of all('.ui-split-bar')) {
    if (s.querySelector('.ui-split-bar__amount')) out.push('an amount in the split bar');
    if (all('small', s).map((e) => e.textContent).join() !== '식비 가운데 62.1%,식비 가운데 37.9%,집 가운데 73.3%,집 가운데 26.7%') out.push('shares of a group');
    if (all('.ui-split-bar__rows *', s).some((e) => box(e).width && (!inside(box(e), box(s)) || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'))) out.push('a row of the split bar is cut');
  }
  return out;
};
/* in many widths: in some of them the last row just finds room in the font that stands in */
const paid = [['원두와 우유', 312], ['함께 일하는 사람', 264], ['가게 세', 180], ['전기와 물', 46], ['포장 그릇', 35], ['알림 글', 21], ['카드 수수료', 16], ['청소', 6], ['보험', 5.2]].map(([name, value]) => ({ name, value }));
window.late = (less) => flushSync(() => root.render(<>{Array.from({ length: 46 }, (_, i) => <div key={i} style={{ width: 300 + i * 10 - less }}><Low high={120} as="block" parts={paid} /></div>)}</>));
window.under = () => all('.low').filter((l) => all('li, .ui-share-tiles__body', l).some((e) => !e.hidden && !inside(box(e), box(l), 1.5))).map((l) => l.parentElement.style.width);
/* what stands last in the rows, against the edge: of all rows the one that reaches furthest, and each where all have it */
const budget = (targets) => spent.map(({ label, value }, i) => ({ label, value, target: i < targets ? 20 : undefined }));
const rates = (notes) => [['건폐율', 54], ['용적률', 31]].map(([label, value], i) => ({ label, value, unit: '%', max: 60, bound: i < notes ? 'limit' : 'none' }));
window.ends = () => {
  flushSync(() => root.render(<>{[560, 320].map((width) => <div key={width} style={{ width }}>
    {['own', 'beside', 'none'].map((amounts) => [0, 1, 5].map((n) => <div key={amounts + n} data-case={['split-bar', width, amounts, n].join(' ')}><SplitBar label="살림" unit="만원" parts={budget(n)} amounts={amounts} /></div>))}
    {[0, 1, 2].map((n) => <div key={n} data-case={['meter-list', width, n].join(' ')}><MeterList items={rates(n)} /></div>)}
  </div>)}</>));
  return all('[data-case]').flatMap((c) => {
    const ends = (s) => all(s, c).map((e) => box(e).right - box(c).right), last = ends('.ui-split-bar__target, .ui-linear-meter__note'), figures = ends('.ui-split-bar__share, .ui-linear-meter__value');
    const off = Math.max(...(last.length ? last : figures)), uneven = Math.max(...figures) - Math.min(...figures);
    return Math.abs(off) > 0.6 || uneven > 0.6 ? [c.dataset.case + ': ' + off.toFixed(1) + ' off the edge, ' + uneven.toFixed(1) + ' apart'] : [];
  });
};
window.low = () => all('.low').map((l) => l.querySelector('[data-more]')).filter((m) => !m.hidden).length;
`);

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1160, height: 900 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent(
  '<!doctype html><html lang="ko"><meta charset="utf-8"><style>body{margin:0;background:var(--color-surface)}#app{display:grid;gap:24px;padding:16px}section{display:grid;gap:24px;min-width:0}section>*{min-width:0}.card{width:16rem}.tall{height:220px;display:grid}</style><div id="app"></div>',
);
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const ask = <T>(what: string) => pg.evaluate(what) as Promise<T>;
const shots = path.join(ROOT, '.scratch', 'whole-and-parts');
const keep = process.argv.includes('--shots');
if (keep) fs.mkdirSync(shots, { recursive: true });

for (const forcedColors of ['none', 'active'] as const) {
  await pg.emulateMedia({ forcedColors });
  for (const width of [1160, 390]) {
    await pg.setViewportSize({ width, height: 900 });
    for (const look of ['default', 'dark', 'neobrutalism', 'bento', 'sample']) {
      await ask(`show('${look}')`);
      await settled(pg);
      const name = `${look} ${width}${forcedColors === 'active' ? ' high contrast' : ''}`;
      const faults = await ask<string[]>('faults()');
      await ok(!faults.length, `${name} ${faults.join('; ')}`);
      if (keep) await pg.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
    }
  }
}
await pg.emulateMedia({ forcedColors: 'none' });
await ask("show('default')");
await ok(async () => (await ask<number>('low()')) > 0, 'a low list says how many more there are');
const tips = pg.locator('[role="tooltip"]:visible');
const third = pg.locator('.ui-mini-chart__mark').nth(2);
await third.hover();
await ok(
  async () => (await tips.allTextContents()).includes('3월 318명, 하루 쉼'),
  'own words on hover',
);
await ok((await third.getAttribute('aria-label')) === '3월 318명, 하루 쉼', 'own words read aloud');
await pg.locator('.ui-split-bar__part').first().hover();
await ok(
  async () => (await tips.allTextContents()).includes('장보기 41.0%\n식비 가운데 62.1%'),
  'the share of a group on hover',
);
/* the smallest part has no row in the low list: its tile says it */
await pg.locator('.low .ui-share-tiles__tile[tabindex="0"]').first().focus();
await pg.keyboard.press('End');
await ok(async () => (await tips.allTextContents()).includes('실 0.4%'), 'the last tile by keys');
for (const width of [1160, 390]) {
  await pg.setViewportSize({ width, height: 900 });
  const off = await ask<string[]>('ends()');
  await ok(!off.length, `rows end at the edge, ${width} ${off.join('; ')}`);
}
/* the font comes late: the list was measured in the one that stood in for it */
let come = () => {};
const held = new Promise<void>((go) => (come = go));
await pg.route('http://page.test/**', async (r) => {
  const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
  if (!fs.existsSync(font) || !fs.statSync(font).isFile())
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><div id="app"></div>',
    });
  if (font.endsWith('.woff2')) await held;
  return r.fulfill({ path: font });
});
await pg.goto('http://page.test/');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
await ask('late(0)');
await settled(pg);
await ok((await ask('document.fonts.status')) === 'loading', 'the font is still to come');
await ok(!(await ask<string[]>('under()')).length, 'a low list before its font stays inside');
come();
await ask('document.fonts.ready.then(() => 1)');
await settled(pg);
const under = await ask<string[]>('under()');
await ok(!under.length, `and after the font has come ${under.join(', ')}`);
await ask('late(25)');
await settled(pg);
await ok(!(await ask<string[]>('under()')).length, 'and in another width then');
await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
