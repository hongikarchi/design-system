// The heat grid (issue #796), in five looks, alone and in a row of panels:
//   the words on every step of colour are read: 4.5:1 or more, the marked cell in its frame, in high contrast a line
//   few columns are a grid on a phone; more than fit keep their width and scroll under the names of the rows, which stay,
//   and the marked cell is in sight at first; the names of two columns never touch
//   one stop of the Tab key, arrows both ways, Home and End; what has the focus is clear of the names
//   a cell says its row, its column and the whole amount on hover, on focus and on a tap; a reader gets a grid with heads
//   asked to fit (#819), twelve columns stand on a phone without scrolling, a number whole or all cells by colour alone,
//   which the legend says, and then a tap says the number; over links it speaks of no tap, and under a finger only of
//   the cells that are none (#844)
//   a cell that still runs is as large as any other, its edge dashed and told from its colour, in high contrast too (#820)
//   three and four depths a side are told apart and read (#829); a unit said once; own words whole in their cell; a low form
//   in a place with a height the rows share it; as a table the same figures in full
//
// node scripts/check/heat-grid.ts        (about 10 s)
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
import { HeatGrid } from './src/components/heat-grid/HeatGrid';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
const one = { label: '요일과 시각', corner: '요일', unit: '원' };
const ramp = { ...one, columns: ['가', '나', '다', '라', '마', '바'], rows: [{ name: '월', values: [0, 30000, 50000, 70000, 100000, { reason: '안 올림' }] }, { name: '화', values: [1, 2, 3, 4, 5, null] }] };
const two = { ...one, label: '남는 돈', columns: ['3,000원', '3,500원', '4,000원', '4,500원', '5,000원'], sides: ['손해', '이익'], mark: { row: '80잔', column: '4,000원' },
  rows: [40, 60, 80, 100].map((n) => ({ name: n + '잔', values: [3000, 3500, 4000, 4500, 5000].map((p) => (p - 1500) * n - 200000) })) };
const hours = Array.from({ length: 24 }, (_, i) => i + '시');
const day = { ...one, columns: hours, mark: { row: '수', column: '18시' }, rows: ['월', '화', '수', '목요일, 장이 서는 날'].map((name, r) => ({ name, values: hours.map((_, i) => ((i * 7 + r * 5) % 40) * 1000) })) };
const prices = { ...two, mark: undefined, columns: [20000, 22500, 25000, 27500, 30000, 32500].map((n) => n.toLocaleString('ko-KR') + '원'), rows: two.rows.map((r) => ({ ...r, values: [...r.values, 1] })) };
const twelve = (most) => ({ ...one, label: '달마다', unit: '명', narrow: 'fit', corner: '곳', columns: Array.from({ length: 12 }, (_, i) => i + 1 + '월'), rows: ['남쪽', '북쪽 가게', '강 건너'].map((name, r) => ({ name, values: Array.from({ length: 12 }, (_, i) => Math.round((most * (i + 1 + r)) / 14)) })), mark: { row: '강 건너', column: '12월' } });
const open = { ...two, mark: { row: '40잔', column: '3,000원' }, rows: two.rows.map((r, i) => ({ ...r, values: r.values.map((value, k) => ((i + k) % 3 ? value : { value, unfinished: true })) })) };
const deep = { ...two, columns: ['가', '나', '다', '라', '마', '바', '사', '아'], mark: undefined, rows: [{ name: '월', values: [-4, -3, -2, -1, 1, 2, 3, 4].map((n) => n * 91300) }, { name: '화', values: [-500, { value: 0, words: '본전' }, { value: 365200, words: '가장 많이 남음' }, null, 1, 2, 3, 4] }] };
const linked = { ...two, rows: two.rows.map((r, y) => ({ ...r, values: r.values.map((value, x) => (x === 4 ? value : { value, href: '#' + y + '-' + x })) })) };
const opens = (left) => ({ ...twelve(8600), rows: twelve(8600).rows.map((r, y) => ({ ...r, values: r.values.map((value, x) => (x < left ? value : { value, href: '#' + y + '-' + x })) })) });
const noted = { ...two, mark: undefined, rows: two.rows.map((r) => ({ ...r, values: [{ value: -12000, words: '밑짐', note: '비가 온 날' }, ...r.values.slice(1)] })) };
const given = { noted, opens: opens(0), some: opens(2), linked, deep, open, ramp, small: twelve(9), large: twelve(8600), two, day, prices };
const pages = {
  alone: (name, more) => <HeatGrid {...given[name]} {...more} />,
  place: () => <div style={{ height: 480, display: 'flex' }}><HeatGrid {...ramp} height="fill" /></div>,
  panels: () => <PanelGrid columns={2}><Box content="text" heading="가" caption="원"><HeatGrid {...day} height="fill" /></Box><Box content="text" heading="나" caption="원"><HeatGrid {...two} height="fill" /></Box></PanelGrid>,
};
window.plain = () => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === 'heat-grid').render({}); UI.init(app); };
let root;
window.show = (theme, width, name, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.cssText = 'width:' + width + 'px;padding:40px 0 0 8px;box-sizing:content-box';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = window.all = (s, of = document) => [...of.querySelectorAll(s)];
const box = window.box = (e) => e.getBoundingClientRect();
const cv = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
const light = (c) => { const [r, g, b] = rgb(c).map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const against = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
window.tones = () => all('.ui-heat-grid__cell:not([data-tone=none])').map((e) => { const c = getComputedStyle(e); return [e.dataset.tone, against(c.color, c.backgroundColor)]; });
window.dashed = () => all('.ui-heat-grid__cell[data-unfinished]').map((e) => { const c = getComputedStyle(e), l = getComputedStyle(e, '::after'); return l.borderTopStyle === 'dashed' ? against(l.borderTopColor, c.backgroundColor) : 0; });
window.sizes = () => all('.ui-heat-grid__cell').map((e) => [box(e).width, box(e).height].map(Math.round).join());
window.hint = () => all('.ui-heat-grid__hint').filter((h) => box(h).width).map((h) => h.textContent).join(' | ');
window.frame = () => all('.ui-heat-grid__frame')[0];
window.fits = () => { const f = frame(); return { scrolls: f.dataset.scrolls, least: Math.min(...all('tbody td', f).map((c) => box(c).width)), cut: all('.ui-heat-grid__cell, thead th', f).filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent), wide: document.documentElement.scrollWidth > innerWidth }; };
/* whether a cell stands between the names of the rows and the edge of the frame */
window.clear = (cell) => { const b = box(cell); return b.left >= box(cell.parentElement.cells[0]).right - 0.6 && b.right <= box(frame()).right + 0.6; };
window.names = () => all('tbody th', frame()).every((h) => Math.abs(box(h).left - box(frame()).left) < 1 && h.contains(document.elementFromPoint(box(h).left + 4, box(h).top + box(h).height / 2)));
/* the least gap between the words of two heads side by side */
window.gap = () => { const w = all('thead th', frame()).slice(1).map((h) => { const r = document.createRange(); r.selectNodeContents(h); return box(r); }); return Math.min(...w.slice(1).map((r, i) => r.left - w[i].right)); };
window.stops = () => all('[tabindex="0"]').length;
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).map((t) => t.textContent);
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
interface Fits {
  scrolls: string;
  least: number;
  cut: string[];
  wide: boolean;
}

const { pg, ask, show } = await open(1440);
for (const look of LOOKS) {
  const tones = new Map<string, number>();
  for (const name of ['ramp', 'two']) {
    await show(look, 700, 'alone', name);
    for (const [tone, ratio] of await ask<[string, number][]>('tones()')) tones.set(tone, ratio);
  }
  const [tone, least] = [...tones].reduce((a, c) => (c[1] < a[1] ? c : a));
  await ok(
    tones.size === 10 && least >= 4.5,
    `${look}: words on ${tones.size} steps, the least ${least.toFixed(2)} on ${tone}`,
  );
  for (const depths of [3, 4]) {
    await show(look, 700, 'alone', 'deep', { depths, amountsIn: '만' });
    const deep = await ask<[string, number][]>('tones()');
    const fills = await ask<string[]>(
      "[...new Set(all('tbody tr:first-child .ui-heat-grid__cell').map((e) => getComputedStyle(e).backgroundColor))]",
    );
    const worst = Math.min(...deep.map(([, ratio]) => ratio));
    await ok(
      fills.length === depths * 2 && worst >= 4.5,
      `${look}: ${depths} depths a side, ${fills.length} colours, words at ${worst.toFixed(2)} at the least`,
    );
  }
  for (const size of ['m', 's']) {
    await show(look, 480, 'alone', 'deep', { size, amountsIn: '만' });
    const fits = await ask<Fits>('fits()');
    await ok(!fits.cut.length && !fits.wide, `${look}: own words are whole, ${size} ${fits.cut}`);
  }
  for (const width of [326, 700]) {
    await show(look, width, 'alone', 'two', { mark: { row: '40잔', column: '3,000원' } });
    const before = await ask<string[]>('sizes()');
    await show(look, width, 'alone', 'open');
    const lines = await ask<number[]>('dashed()');
    await ok(
      lines.length === 7 &&
        Math.min(...lines) >= 3 &&
        before.join() === (await ask<string[]>('sizes()')).join(),
      `${look}, ${width}: ${lines.length} cells that still run, dashed at ${Math.min(...lines).toFixed(1)}:1 and no larger`,
    );
  }
  await show(look, 1100, 'panels');
  const [high, low] = await ask<[number, number]>(
    `(() => { const g = all('.ui-heat-grid__legend').map((l) => box(l).bottom); return [Math.max(...g), Math.min(...g)]; })()`,
  );
  await ok(high - low < 1, `${look}: two grids in a row of panels end on one line`);
}

await show('default', 700, 'alone', 'deep', { amountsIn: '만' });
const cells = await pg.locator('.ui-heat-grid__cell').allTextContents();
await ok(
  cells.slice(0, 9).join() === '−37,−27,−18,−9.1,+9.1,+18,+27,+37,−0.1' &&
    (await pg.locator('.ui-heat-grid__legend').textContent())!.includes('단위 만원'),
  `all in one unit, which the legend says: ${cells.slice(0, 9)}`,
);
await pg.locator('td').nth(9).hover();
await ok(
  async () => (await ask<string[]>('tip()')).join() === '화, 나\n0원, 본전',
  'own words say their amount on hover',
);
await pg.mouse.move(0, 0);
await show('default', 260, 'alone', 'two', { size: 's', amountsIn: '만' });
const low = await ask<number>("box(document.querySelector('.ui-heat-grid')).height");
await show('default', 260, 'alone', 'two', { amountsIn: '만' });
const usual = await ask<number>("box(document.querySelector('.ui-heat-grid')).height");
await ok(low <= usual - 32, `low, for a card: ${low} for ${usual}`);

// a place with a height, and the same figures as a table
await show('default', 700, 'place');
const filled = await ask<number[]>(
  `[box(document.querySelector('.ui-heat-grid')).height, ...all('tbody tr').map((r) => box(r.cells[1].firstChild).height)]`,
);
await ok(
  filled[0] === 480 && filled.slice(1).every((h) => h > 180),
  `the rows share the height of their place: ${filled.map(Math.round)}`,
);
await show('default', 360, 'alone', 'day', { view: 'table' });
await ok(
  (await pg.getByRole('cell', { name: '35,000원' }).count()) > 0 &&
    (await pg.locator('.ui-table-wrap[data-pin="first"]').count()) === 1,
  'as a table: in full, under names that stay',
);

// the keys, a mouse, a reader
await show('default', 500, 'alone', 'day');
const focus = 'document.activeElement';
const at = () => ask<string>(`${focus}.querySelector('.ui-tooltip')?.textContent ?? ''`);
await ok(
  await ask<boolean>(`clear(document.querySelector('td[data-now]'))`),
  'the marked cell is in sight',
);
await pg.keyboard.press('Tab');
await ok(async () => (await at()) === '수, 18시\n16,000원', 'Tab goes to the marked cell');
await ok(
  async () => (await ask<string[]>('tip()')).join() === '수, 18시\n16,000원',
  'which says its row, its column and the whole amount',
);
await pg.keyboard.press('ArrowUp');
await pg.keyboard.press('ArrowRight');
await ok((await at()).startsWith('화, 19시'), 'arrows go both ways');
let hidden = 0;
for (let i = 0; i < 19; i++) {
  await pg.keyboard.press('ArrowLeft');
  if (!(await ask<boolean>(`clear(${focus})`))) hidden++;
}
await ok(
  (await at()).startsWith('화, 0시') && !hidden,
  'back to the first, never under the names of the rows',
);
await pg.keyboard.press('End');
await ok(
  (await at()).startsWith('화, 23시') && (await ask<boolean>(`clear(${focus})`)),
  'End goes to the end of the row',
);
await ok(await ask<boolean>('names()'), 'scrolled to the end, the names of the rows stay');
await pg.keyboard.press('Home');
await ok((await at()).startsWith('화, 0시'), 'Home to its beginning');
await ok((await ask<number>('stops()')) === 1, 'it is one stop of the Tab key');
await pg.keyboard.press('Tab');
await ok(await ask<boolean>(`!${focus}.closest('.ui-heat-grid')`), 'Tab leaves it');
await show('default', 700, 'alone', 'two');
await pg.locator('td').nth(1).hover();
await ok(async () => (await ask<string[]>('tip()')).length === 1, 'said on hover');
await show('default', 700, 'alone', 'noted');
await pg.locator('td').first().hover();
await ok(async () => {
  const [tip = ''] = await ask<string[]>('tip()');
  return tip.includes('비가 온 날') && !tip.includes('밑짐');
}, 'the words for pointing are said then, in place of those in the cell (#847)');
await ok(
  await ask<boolean>("all('.ui-heat-grid__cell')[0].innerText.startsWith('밑짐')"),
  'and those of the cell stand in it',
);
await show('default', 700, 'alone', 'two');
const grid = pg.getByRole('grid', { name: '남는 돈' });
await ok(
  (await grid.getByRole('columnheader').count()) === 6 &&
    (await grid.getByRole('rowheader').count()) === 4 &&
    (await grid.getByRole('gridcell', { name: '0원, 지금' }).count()) === 1,
  'a reader gets a grid, the heads of its rows and columns, and the amount in full',
);
// cells that are links, and one column that is none: as large, one stop, the same arrows; Enter and a press follow
await show('default', 700, 'alone', 'two');
await pg.mouse.move(0, 0);
const spans = await ask<string[]>('sizes()');
await show('default', 700, 'alone', 'linked');
await ok(
  (await ask<string[]>('sizes()')).join() === spans.join(),
  'a cell that is a link is as large',
);
const here = () => ask<string>('location.hash + document.activeElement.tagName');
await pg.keyboard.press('Tab');
await ok(
  (await ask<number>('stops()')) === 1 && (await at()) === '' && (await here()) === 'A',
  'Tab goes to the link of the marked cell, one stop',
);
await ok(
  async () => (await ask<string[]>('tip()')).join() === '80잔, 4,000원\n0원',
  `which says its amount ${await ask('tip()')}`,
);
await ok(
  await ask<boolean>(
    "(([c, a]) => c.outlineStyle === 'solid' && a.outlineColor !== c.outlineColor)([document.activeElement.parentElement, document.activeElement].map((e) => getComputedStyle(e)))",
  ),
  'its ring stands apart from the frame',
);
for (const [key, tag] of [
  ['ArrowRight', 'A'],
  ['ArrowRight', 'TD'],
  ['ArrowUp', 'TD'],
  ['Home', 'A'],
])
  await pg.keyboard.press(key!).then(async () => ok((await here()) === tag, `${key}: ${tag}`));
await pg.keyboard.press('Enter');
await ok((await here()) === '#1-0A', 'Enter follows the link');
await pg.getByRole('link', { name: '+40,000원' }).first().click();
await ok((await here()) === '#2-3A', 'a press too');
await ask(
  "show('default', 700, 'alone', 'linked', { onClick: (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); window.routed = a.hash; } } })",
);
await pg.locator('td a').first().click();
await ok(
  (await ask<string>('location.hash + window.routed')) === '#2-3#0-0',
  'a page with a router of its own takes the press at the chart',
);
await pg.mouse.move(0, 0);
const POINTED = '칸이 좁아 색만 보임. 칸을 가리키거나 키보드로 옮겨 가면 수가 나옴';
for (const name of ['opens', 'some']) {
  await show('default', 326, 'alone', name);
  await ok(
    async () => (await ask<string>('hint()')) === POINTED,
    `${name}, links by colour alone: ${await ask('hint()')}`,
  );
}
await pg.keyboard.press('Tab');
await ok(
  async () => (await ask<string[]>('tip()')).join() === '강 건너, 12월\n8,600명',
  'and the keys do say it',
);
await ask('plain()');
await pg.locator('td').nth(3).hover();
await ok(
  async () => (await pg.locator('.ui-tooltip:popover-open').count()) === 1,
  'in plain HTML too what a cell says is over its frame, not cut by it',
);
await pg.close();

// a phone
const phone = await open(390, 844, { hasTouch: true, isMobile: true });
for (const look of LOOKS) {
  await phone.show(look, 256, 'alone', 'two', { size: 's', amountsIn: '만' });
  const card = await phone.ask<Fits>('fits()');
  await ok(!card.cut.length && !card.wide && card.least >= 24, `${look}, phone: low in a card ${JSON.stringify(card)}`); // prettier-ignore
  await phone.show(look, 326, 'alone', 'two');
  const few = await phone.ask<Fits>('fits()');
  await ok(
    few.scrolls === '' && !few.cut.length && !few.wide && few.least >= 44,
    `${look}, phone: five columns are a grid ${JSON.stringify(few)}`,
  );
  const gaps: number[] = [];
  for (const width of [326, 420, 560, 900]) {
    await phone.show(look, width, 'alone', 'prices');
    gaps.push(await phone.ask<number>('gap()'));
  }
  await ok(
    Math.min(...gaps) >= 6,
    `${look}: long names of columns stand apart at every width ${gaps.map((g) => g.toFixed(1))}`,
  );
  await phone.show(look, 326, 'alone', 'day');
  const many = await phone.ask<Fits>('fits()');
  await ok(
    many.scrolls === 'start end' && !many.cut.length && !many.wide && many.least >= 44,
    `${look}, phone: 24 columns scroll and keep their width ${JSON.stringify(many)}`,
  );
  await ok(
    (await phone.ask<boolean>('names()')) &&
      (await phone.ask<boolean>(`clear(document.querySelector('td[data-now]'))`)),
    `${look}, phone: the names stay, the marked cell is in sight`,
  );
}
for (const look of LOOKS)
  for (const width of [342, 326, 296])
    for (const name of ['small', 'large']) {
      await phone.show(look, width, 'alone', name);
      const fits = await phone.ask<Fits>('fits()');
      const [bare, said] = await phone.ask<[boolean, boolean]>(
        `[!!document.querySelector('[data-bare]'), box(document.querySelector('.ui-heat-grid__hint')).width > 0]`,
      );
      await ok(
        fits.scrolls === '' && !fits.cut.length && !fits.wide && bare === (name === 'large') && said === bare, // prettier-ignore
        `${look}, ${width}: twelve columns, ${name}, ${bare ? 'by colour' : 'in numbers'} ${JSON.stringify(fits)}`,
      );
    }
await phone.pg.locator('td').nth(4).tap();
await ok(
  async () => (await phone.ask<string[]>('tip()')).join() === '남쪽, 5월\n3,071명',
  'a cell without its number says it on a tap',
);
for (const [name, words] of [
  ['large', '칸이 좁아 색만 보임. 칸을 누르거나 가리키면 수가 나옴'],
  ['opens', '칸이 좁아 색만 보임'],
  ['some', '칸이 좁아 색만 보임. 링크가 아닌 칸은 누르면 수가 나옴'],
]) {
  await phone.show('default', 326, 'alone', name);
  const said = await phone.ask<string>('hint()');
  await ok(said === words, `${name}, under a finger: ${said}`);
}
await phone.show('default', 700, 'alone', 'large');
await ok(
  await phone.ask<boolean>(`!document.querySelector('[data-bare]')`),
  'with room the numbers are there',
);
await phone.show('default', 326, 'alone', 'day');
await phone.pg.locator('td[data-now]').tap();
await ok(
  async () => (await phone.ask<string[]>('tip()')).join() === '수, 18시\n16,000원',
  'said on a tap',
);
await phone.pg.close();

const forced = await open(900, 600, { forcedColors: 'active' });
await forced.show('default', 700, 'alone', 'two');
const line = await forced.ask<string[]>(
  `[getComputedStyle(all('td[data-turn~=end]')[0], '::before').backgroundColor, getComputedStyle(all('td[data-now] > span')[0]).outlineStyle]`,
);
await ok(
  line[0] !== 'rgba(0, 0, 0, 0)' && line[1] === 'solid',
  `high contrast: the line and the frame are there ${line}`,
);
await forced.show('default', 700, 'alone', 'open');
await ok(
  (await forced.ask<number[]>('dashed()')).every((n) => n >= 3),
  'high contrast: what still runs is dashed',
);
await forced.pg.close();

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
