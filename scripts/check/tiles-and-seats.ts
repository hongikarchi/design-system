// The tiles by share and the seat squares (issue #796), in five looks, alone and in a row of panels:
//   the areas are as the amounts, no tile is a thin strip, also on a phone; the words in a tile are whole and read at
//   4.5:1, on the plain colour beside the pattern; every part without words in its tile is in the list, by its number or
//   its colour
//   a small change of the amounts moves no tile to another place
//   a square a seat, all of one size, in fives; taken, held, free and too many are told apart by more than colour
//   with a goal, the seats still needed and those past it look their own way; half a seat is half a square (#820)
//   small, in a stat tile (#819): squares alone, as wide as the tile, a finger high, and the counts on a tap
//   one stop of the Tab key, arrows, Home and End; the whole amount on hover, on focus and on a tap
//   no patterns when asked, for one chart or by the theme value, but always in high contrast (#818)
//   with the share before the amount it is larger than the name, and five names are in their tiles in a small card (#847)
//   in a place with a height the tiles fill it, with `low` also one of 200; as a table the same figures in full
//
// node scripts/check/tiles-and-seats.ts        (about 10 s)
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
import { SeatSquares } from './src/components/seat-squares/SeatSquares';
import { StatRow } from './src/components/stat-row/StatRow';
import { StatTile } from './src/components/stat-tile/StatTile';
import { ShareTiles } from './src/components/share-tiles/ShareTiles';
const named = (values) => values.map((value, i) => ({ name: ['원두와 우유', '함께 일하는 사람', '가게 세', '전기와 물', '포장 그릇', '알림 글', '카드회사가떼어가는수수료', '청소', '보험', '꽃', '음악', '수리', '우표', '열쇠'][i], value }));
const amounts = [3120000, 2640000, 1800000, 460000, 350000, 210000, 160000, 60000];
const tiles = { label: '쓴 돈', unit: '원', parts: named(amounts), mark: { name: '포장 그릇', words: '줄여 볼 것' } };
const given = {
  tiles,
  linked: { ...tiles, limit: 7, parts: tiles.parts.map((p, i) => ({ ...p, href: '#' + i })) },
  changed: { ...tiles, parts: named(amounts.map((v, i) => (i % 2 ? v * 1.08 : v))) },
  lead: { ...tiles, lead: 'share', mark: undefined },
  five: { ...tiles, lead: 'share', mark: undefined, parts: named([3120000, 2640000, 1800000, 900000, 700000]) },
  least: { ...tiles, parts: tiles.parts.map((p, i) => ({ ...p, atLeast: i === 1 || undefined })) },
  many: { ...tiles, parts: named([...amounts, 52000, 45000, 30000, 28000, 12000, 8000]) },
  near: { ...tiles, parts: named([412, 390, 368, 346, 324, 302, 280, 258, 236]), unit: '개' },
  gaps: { ...tiles, mark: undefined, parts: [...named([3120000, 2640000, 0, 9000]), { name: '포장 그릇', value: null, reason: '고지서가 안 옴' }] },
  seats: { label: '자리', of: 14, taken: 11, held: 1 },
  over: { label: '자리', of: 14, taken: 15, held: 1 },
  hall: { label: '자리', of: 40, taken: 22, held: 6, names: { held: '결제 기다림' } },
  unsure: { label: '자리', of: 14, taken: null },
  crowd: { label: '자리', of: 120, taken: 86, held: 4 },
  short: { label: '자리', of: 14, taken: 5, held: 1, goal: 9 },
  past: { label: '자리', of: 14, taken: 11, held: 1, goal: 8 },
  half: { label: '자리', of: 14, taken: 11.5, goal: 8 },
};
const part = (name, more) => ('of' in given[name] ? <SeatSquares {...given[name]} {...more} /> : <ShareTiles {...given[name]} {...more} />);
const pages = {
  small: () => <StatRow columns="2">{['seats', 'over', 'hall', 'unsure'].map((name) => <StatTile key={name} label={name} delta="none" chart={part(name, { size: 's' })}>{given[name].taken ?? '모름'}</StatTile>)}</StatRow>,
  alone: part,
  place: (name) => <div style={{ height: 480, display: 'flex' }}>{part(name, { height: 'fill' })}</div>,
  low: (name) => <div style={{ height: 200, display: 'flex' }}>{part(name, { height: 'fill', low: true })}</div>,
  panels: () => <PanelGrid columns={3}>{['many', 'over', 'hall'].map((name) => <Box key={name} content="text" heading={name} caption="원">{part(name, { height: 'fill' })}</Box>)}</PanelGrid>,
};
let root;
window.plain = (id) => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === id).render({}); UI.init(app); };
window.again = (...more) => flushSync(() => root.render(pages.alone(...more)));
window.show = (theme, width, name, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.cssText = 'width:' + width + 'px;padding:60px 0 0 8px;box-sizing:content-box';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = window.all = (s, of = document) => [...of.querySelectorAll(s)];
const box = window.box = (e) => e.getBoundingClientRect();
const inked = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((b) => b.width); };
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const light = (c) => { pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (e) => { const c = getComputedStyle(e), [a, b] = [light(c.color), light(c.backgroundColor)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
window.faults = () => {
  const host = document.querySelector('#app').firstElementChild, edge = box(host), out = [];
  const tiles = all('.ui-share-tiles__tiles > li', host), rows = all('.ui-share-tiles__row[data-words]', host);
  const place = tiles.length && box(tiles[0].parentElement);
  tiles.forEach((li, i) => {
    const said = li.textContent, r = box(li), share = +li.style.getPropertyValue('--_part'), tile = li.firstElementChild;
    if (Math.abs((r.width * r.height) / (place.width * place.height) * 100 - share) > 0.1) out.push('area: ' + said);
    if (share >= 1 && Math.max(r.width / r.height, r.height / r.width) > 5) out.push('a strip: ' + said);
    const shown = all('.ui-share-tiles__words > *, .ui-share-tiles__number', li).filter((e) => getComputedStyle(e).visibility === 'visible' && e.offsetWidth);
    const inner = box(tile), rim = parseFloat(getComputedStyle(tile).borderRightWidth);
    for (const e of shown) for (const b of inked(e)) if (b.left < r.left || b.right > inner.right - rim - parseFloat(getComputedStyle(e.closest('.ui-share-tiles__words, .ui-share-tiles__number')).paddingRight) + 0.1 || b.top < r.top || b.bottom > r.bottom) out.push('cut: ' + e.textContent);
    const begins = (e) => { const c = getComputedStyle(e).backgroundColor; return c === 'rgba(0, 0, 0, 0)' || c !== getComputedStyle(tile).backgroundColor; };
    if (all('.ui-share-tiles__words, .ui-share-tiles__number', li).some((e) => box(e).width && begins(e))) out.push('the pattern runs through the words: ' + said);
    if (shown.length && contrast(tile) < 4.5) out.push('contrast ' + contrast(tile) + ': ' + said);
    const row = rows[i], full = li.dataset.words === 'full';
    if (shown.length !== { full: host.dataset.lead ? 2 : 3, number: 1, none: 0 }[li.dataset.words]) out.push('words: ' + said);
    if (full === !!row.offsetWidth) out.push((full ? 'twice: ' : 'in no list: ') + said);
    const sign = row.firstElementChild, [digits] = inked(sign);
    if (li.dataset.words === 'number' && digits.left < box(sign).left + parseFloat(getComputedStyle(sign, '::before').width)) out.push('the pattern runs through the number: ' + said);
    if (!full && (getComputedStyle(sign).color === 'rgba(0, 0, 0, 0)') !== (li.dataset.words === 'none')) out.push('sign: ' + said);
  });
  if (tiles.length && tiles[0].dataset.words !== 'full') out.push('the largest has no words');
  const squares = all('.ui-seat-squares__block i', host).map(box);
  for (const s of squares) if (s.width < 12 || Math.abs(s.width - s.height) > 0.5 || Math.abs(s.width - squares[0].width) > 0.5) out.push('a square of ' + s.width + ' by ' + s.height);
  for (const e of all('.ui-share-tiles__row, .ui-share-tiles__unknown, .ui-seat-squares__block i, .ui-seat-squares__words span, .ui-seat-squares__words b', host)) for (const b of [box(e), ...inked(e)]) if (b.width && (b.left < edge.left - 1 || b.right > edge.right + 1 || b.bottom > edge.bottom + 1)) out.push('out: ' + e.className + e.textContent);
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page is wider than the window');
  return out;
};
window.places = () => all('.ui-share-tiles__tiles > li').map((li) => { const b = box(li), p = box(li.parentElement); return [(b.left - p.left) / p.width, (b.top - p.top) / p.height]; });
/* how each kind of seat is drawn, apart from its colour */
window.drawn = () => Object.fromEntries(['taken', 'held', 'free', 'over', 'unknown', 'needed', 'beyond'].map((kind) => { const e = document.querySelector('.ui-seat-squares__block [data-kind=' + kind + ']'); if (!e) return [kind, null]; const c = getComputedStyle(e), filled = c.backgroundImage.startsWith('radial') ? 'holed' : c.backgroundImage !== 'none' ? 'striped' : c.backgroundColor === c.borderTopColor ? 'full' : 'empty'; return [kind, [filled, c.borderTopStyle, parseFloat(c.borderTopWidth) >= 3 ? 'heavy' : parseFloat(c.borderTopWidth) >= 2 ? 'strong' : ''].join(' ').trim()]; }));
window.stops = () => all('[tabindex="0"]').length;
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).map((t) => t.textContent);
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];
const PARTS = [
  'lead',
  'tiles',
  'many',
  'least',
  'near',
  'gaps',
  'seats',
  'over',
  'hall',
  'unsure',
  'crowd',
  'short',
  'past',
  'half',
];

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
type Drawn = Record<string, string | null>;
const { pg, ask, show } = await open(1440);
for (const look of LOOKS) {
  const faults: string[] = [];
  for (const name of PARTS)
    for (const width of [280, 326, 390, 560, 1100]) {
      await show(look, width, 'alone', name);
      faults.push(...(await ask<string[]>('faults()')).map((f) => `${name} ${width}: ${f}`));
    }
  await ok(!faults.length, `${look}: true areas, whole words, every part named ${faults.slice(0, 4).join('; ')}`); // prettier-ignore
  const plainly: string[] = [];
  for (const width of [232, 326, 560]) {
    await show(look, width, 'alone', 'five');
    plainly.push(...(await ask<string[]>('faults()')));
    plainly.push(
      ...(
        await ask<string[]>(
          `all('.ui-share-tiles__tiles > li').filter((li) => li.dataset.words !== 'full' || parseFloat(getComputedStyle(li.querySelector('.ui-share-tiles__words > span')).fontSize) <= parseFloat(getComputedStyle(li.querySelector('.ui-share-tiles__words > b')).fontSize)).map((li) => li.textContent)`,
        )
      ).map((f) => `${width}: ${f}`),
    );
  }
  await ok(!plainly.length, `${look}: five names in their tiles, each share larger ${plainly.slice(0, 4).join('; ')}`); // prettier-ignore
  await show(look, 560, 'alone', 'seats');
  const seats = await ask<Drawn>('drawn()');
  await show(look, 560, 'alone', 'over');
  const { over } = await ask<Drawn>('drawn()');
  await show(look, 560, 'alone', 'unsure');
  const { unknown } = await ask<Drawn>('drawn()');
  await show(look, 560, 'alone', 'short');
  const { needed } = await ask<Drawn>('drawn()');
  await show(look, 560, 'alone', 'past');
  const { beyond } = await ask<Drawn>('drawn()');
  const ways = [seats.taken, seats.held, seats.free, over, unknown, needed, beyond];
  await ok(
    ways.every(Boolean) && new Set(ways).size === 7,
    `${look}: each kind of seat is drawn its own way: ${ways.join(', ')}`,
  );
}

await show('default', 560, 'alone', 'tiles');
const before = await ask<[number, number][]>('places()');
await ask("again('changed')");
await settled(pg);
const after = await ask<[number, number][]>('places()');
await ok(
  after.every((p, i) => p.every((v, k) => Math.abs(v - before[i]![k]!) < 0.08)) &&
    JSON.stringify(after) !== JSON.stringify(before),
  'a small change of the amounts moves no tile to another place',
);
await show('default', 560, 'alone', 'gaps');
await ok(
  await ask<boolean>(
    `['가게 세 0원', '포장 그릇 모름: 고지서가 안 옴 · 몫은 아는 것만으로 셈'].every((w) => document.querySelector('#app').innerText.includes(w)) && all('.ui-share-tiles__tiles > li').length === 3`,
  ),
  'nothing and not known are words, no tiles',
);
await show('default', 560, 'alone', 'over');
await ok(
  await ask<boolean>(
    `all('.ui-seat-squares__block [data-kind=over]').length === 2 && document.querySelector('#app').innerText.includes('2명 넘침')`,
  ),
  'more than there are seats: seen and said',
);

// half a seat: its square is filled from its left edge to its middle, as high as the square
await show('default', 560, 'alone', 'half');
await ok(
  await ask<boolean>(
    `(([b, rest, ...more]) => { const [t, u] = [box(b), box(b.parentElement)]; return !more.length && ['left', 'top', 'width', 'height'].every((k) => t[k] === u[k]) && getComputedStyle(b).clipPath === 'inset(0px 50% 0px 0%)' && getComputedStyle(rest).clipPath === 'inset(0px 0% 0px 50%)' && document.querySelector('#app').innerText.includes('11.5'); })(all('.ui-seat-squares__block i > b'))`,
  ),
  'half a seat is half a square',
);

// a place with a height, a row of panels, and the same figures as a table
for (const name of ['tiles', 'gaps']) {
  await show('default', 700, 'place', name);
  const last = await ask<number>(
    `Math.max(...all('.ui-share-tiles__body > *').map((e) => box(e).bottom)) - box(document.querySelector('#app > div')).top`,
  );
  await ok(Math.abs(last - 480) < 3, `${name} fill the height of their place ${last}`);
}
for (const width of [560, 700, 1100]) {
  await show('default', width, 'low', 'tiles');
  const [over, words] = await ask<[number, number]>(
    `[Math.max(...all('.ui-share-tiles__body > *').map((e) => box(e).bottom)) - box(document.querySelector('#app > div')).bottom, all('.ui-share-tiles__tiles > li[data-words=full]').length]`,
  );
  const faults = await ask<string[]>('faults()');
  await ok(over < 1 && words > 0 && !faults.length, `low at ${width}: over ${over}, ${words} with words ${faults.join('; ')}`); // prettier-ignore
}
const pattern = "getComputedStyle(all('.ui-share-tiles__tile')[1], '::before').opacity";
await show('default', 560, 'alone', 'tiles');
await ok((await ask(pattern)) === '1', 'with patterns when nothing is asked');
await ask("document.documentElement.style.setProperty('--figure-pattern', 0)");
await ok((await ask(pattern)) === '0', 'none by the theme value');
await ask("document.documentElement.style.removeProperty('--figure-pattern')");
await show('default', 560, 'alone', 'tiles', { fill: 'plain' });
await ok((await ask(pattern)) === '0', 'none by fill="plain"');
await pg.emulateMedia({ forcedColors: 'active' });
await ok((await ask(pattern)) === '1', 'high contrast keeps them');
await pg.emulateMedia({ forcedColors: 'none' });

for (const width of [326, 700, 1100]) {
  await show('default', width, 'panels');
  const [within, level] = await ask<[boolean, boolean]>(
    `[all('.ui-box').every((p) => all('li, .ui-seat-squares__block i', p).every((l) => box(l).bottom <= box(p).bottom && box(l).right <= box(p).right)), all('.ui-box').every((p, _, every) => every.every((q) => box(p).top !== box(q).top || Math.abs(box(p).bottom - box(q).bottom) < 1))]`,
  );
  await ok(within && level, `panels at ${width}: all in them, their lower edges level`);
}
const cell = async (name: string) =>
  (await pg.getByRole('cell', { name, exact: true }).count()) > 0;
await show('default', 360, 'alone', 'gaps', { view: 'table' });
await ok(
  (await cell('3,120,000원')) && (await cell('모름: 고지서가 안 옴')) && (await cell('1% 미만')),
  'the tiles as a table: in full, with what is not known',
);
await show('default', 360, 'alone', 'over', { view: 'table' });
await ok((await cell('14')) && (await cell('2명')), 'the seats as a table');

// the keys, a mouse, a reader
const tips = () => ask<string[]>('tip()');
const keys = async (presses: [string, string][]) => {
  await ok((await ask<number>('stops()')) === 1, 'one stop of the Tab key');
  for (const [key, said] of presses) {
    await pg.keyboard.press(key);
    await ok(async () => (await tips()).join() === said, `${key}: ${said.replaceAll('\n', ', ')}`);
  }
};
await show('default', 560, 'alone', 'tiles');
await keys([
  ['Tab', '원두와 우유 3,120,000원 (35%)'],
  ['ArrowRight', '함께 일하는 사람 2,640,000원 (30%)'],
  ['End', '청소 60,000원 (1%)'],
  ['Home', '원두와 우유 3,120,000원 (35%)'],
]);
await show('default', 560, 'alone', 'over');
await keys([['Tab', '14자리\n찬 자리 14 (100%)\n잡아 둔 자리 0 (0%)\n빈 자리 0 (0%)\n2명 넘침']]);
// parts that are links: in the tile, and in the list where the tile has no room for the name; the gathered is none
await show('default', 326, 'alone', 'linked');
const here = () => ask<string>('location.hash + document.activeElement.tagName');
await keys([
  ['Tab', '원두와 우유 3,120,000원 (35%)'],
  ['End', '그 밖 2개 220,000원 (3%)\n카드회사가떼어가는수수료 160,000원\n청소 60,000원'],
  ['ArrowLeft', '알림 글 210,000원 (2%)'],
]);
await pg.keyboard.press('Enter');
await ok((await here()) === '#5A', 'Enter follows the link of a tile');
await pg.locator('.ui-share-tiles__tile').nth(1).click();
await ok((await here()) === '#1A', 'a press too');
const row = pg.locator('.ui-share-tiles__row:visible', { hasText: '알림 글' });
await row.click({ position: { x: 6, y: 12 } });
await ok((await here()) === '#5A', 'and a press on the row of a tile too small for its name');
await ask("plain('share-tiles')");
await settled(pg);
await ok(
  async () => !(await ask<string[]>('faults()')).length,
  'the tiles in plain HTML are cut to their place too',
);
await pg.keyboard.press('Tab');
await pg.keyboard.press('ArrowRight');
await ok(
  await ask<boolean>("document.activeElement === all('[role=img]')[1]"),
  'the arrows in plain HTML too',
);
for (const id of ['share-tiles', 'seat-squares']) {
  await ask(`plain('${id}')`);
  await pg.locator('[role=img]').last().hover();
  await ok(async () => (await tips()).length > 0, `${id}: said on hover`);
}
await pg.close();

const phone = await open(390, 844, { hasTouch: true, isMobile: true });
for (const [name, said] of [
  ['tiles', '포장 그릇 350,000원 (4%)\n줄여 볼 것'],
  [
    'short',
    '14자리\n목표 9\n찬 자리 5 (36%)\n잡아 둔 자리 1 (7%)\n빈 자리 8 (57%)\n그중 더 필요한 자리 3 (21%)',
  ],
  ['seats', '14자리\n찬 자리 11 (79%)\n잡아 둔 자리 1 (7%)\n빈 자리 2 (14%)'],
] as const) {
  await phone.show('default', 326, 'alone', name);
  await phone.pg.locator(`[role=img][aria-label$="${said.replaceAll('\n', ', ')}"]`).tap();
  await ok(async () => (await phone.ask<string[]>('tip()')).join() === said, 'said on a tap');
}
for (const look of LOOKS) {
  await phone.show(look, 326, 'small');
  const bad = await phone.ask<string[]>(`all('.ui-stat-tile').flatMap((t) => {
    const s = all('.ui-seat-squares__block i', t).map(box), pad = parseFloat(getComputedStyle(t).paddingLeft), edge = box(t), body = t.querySelector('.ui-seat-squares__body'), c = getComputedStyle(body, '::before');
    return [
      s.some((q) => Math.abs(q.width - 10) > 0.5 || Math.abs(q.height - 10) > 0.5) && 'squares of ' + s[0].width,
      s.some((q) => q.right > edge.right - pad + 0.5 || q.bottom > edge.bottom) && 'over the tile',
      body.offsetHeight - parseFloat(c.top) - parseFloat(c.bottom) < 43.5 && 'not a finger high',
    ].filter(Boolean).map((w) => t.firstChild.textContent + ': ' + w);
  })`);
  await ok(!bad.length, `${look}: small seats in a tile ${bad}`);
}
await phone.pg.locator('.ui-seat-squares__body').first().tap();
await ok(
  async () => (await phone.ask<string[]>('tip()')).join().startsWith('14자리\n찬 자리 11'),
  'small seats say their counts on a tap',
);
await phone.pg.close();

const forced = await open(900, 600, { forcedColors: 'active' });
await forced.show('default', 560, 'alone', 'tiles');
await ok(
  await forced.ask<boolean>(
    "all('.ui-share-tiles__tile').every((i) => parseFloat(getComputedStyle(i, '::before').borderTopWidth) > 0)",
  ),
  'high contrast: every tile has an edge',
);
await forced.show('default', 560, 'alone', 'seats');
const kinds = await forced.ask<Drawn>('drawn()');
await forced.show('default', 560, 'alone', 'past');
const { beyond: holed } = await forced.ask<Drawn>('drawn()');
await ok(holed?.startsWith('holed'), 'high contrast: past the goal keeps its hole');
await ok(
  new Set([kinds.taken, kinds.held, kinds.free]).size === 3,
  `high contrast: taken, held and free are told apart ${JSON.stringify(kinds)}`,
);
await forced.pg.close();

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
