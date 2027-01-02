// The dots that are counted, the dots on one scale and the rings by size (issue #821), in five looks, alone, in a row of
// panels and in a small card:
//   count-dots: a dot for each up to sixty, above that for ten or more, and it is said; all of one size, in fives; who
//   dropped out is drawn another way, also in high contrast
//   dot-rows: each dot stands at its amount on the lines of the scale; the numbers of the scale do not touch one another
//   share-rings: the area goes with the group, one drawn larger than it is is named; the share stands whole in its ring
//   the rings of a small card grow with their place and stay in it, the marked one differs also in high contrast; the line
//   from a name ends at its dot
//   nothing cut, no words over one another, no page wider than its window
//   one stop of the Tab key, arrows, Home and End; the whole words on hover, on focus and on a tap; what is not known
//   is words; in a place with a height they fill it; as a table the same figures in full
//
// node scripts/check/dots-and-rings.ts        (about 15 s)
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
import { CountDots } from './src/components/count-dots/CountDots';
import { DotRows } from './src/components/dot-rows/DotRows';
import { ShareRings } from './src/components/share-rings/ShareRings';
const people = (a, b, c) => ({ label: '온 사람', groups: [{ name: '처음 온 사람', value: a, change: '지난달보다 5명 많음' }, { name: '다시 온 사람', value: b }, { name: '취소한 사람', value: c, crossed: true }] });
const placed = (things) => ({ label: '만족한 정도', unit: '점', max: 100, things: things.map(([name, value, more]) => ({ name, value, ...more })) });
const scores = [['물레 첫걸음', 91], ['손으로 빚는 접시', 88], ['유약 입히기', 84], ['아이와 함께 만드는 컵', 76], ['흙 고르기', 62]];
const given = {
  few: people(14, 23, 4),
  many: people(184, 203, 43),
  crowd: people(12840, 3920, 7),
  gaps: { label: '온 사람', groups: [{ name: '처음 온 사람', value: null, known: '10명 미만' }, { name: '다시 온 사람', value: null, reason: '출석부를 잃어버림' }, { name: '한 번도 안 온 사람', value: 0 }, { name: '전화로 물어본 사람', value: 12, atLeast: true }] },
  rows: { ...placed(scores), target: 80, average: 80.2 },
  own: { ...placed(scores), target: 80, min: 50 },
  eight: { ...placed([...scores, ['한여름밤에굽는라쿠가마체험', 0], ['작은 화분', 100], ['선물 포장', 99.5]]), average: 75 },
  unsure: { ...placed([['물레 첫걸음', 91, { mark: true }], ['유약 입히기', null, { reason: '다섯 명만 답함' }], ['흙 고르기', null, { known: '50점 미만' }], ['작은 화분', 100, { atLeast: true }]]), target: 80 },
  money: { label: '한 번에 쓰는 돈', unit: '원', things: [['평일 아침', 1284000], ['주말 낮', 2460000], ['저녁', 860000]].map(([name, value]) => ({ name, value })), target: 1500000 },
  rings: { label: '다시 온 사람', groups: [['20대', 48, 15], ['30대', 126, 71], ['40대', 83, 52], ['50대 이상', 21, 17]].map(([name, of, value]) => ({ name, of, value })) },
  small: { label: '다시 온 사람', groups: [{ name: '회원', of: 12400, value: 12399, atLeast: true }, { name: '처음 온 사람', of: 9, value: 9, atLeast: true }, { name: '초대받은 사람', of: 300, value: 1 }] },
  blank: { label: '다시 온 사람', groups: [{ name: '20대', of: 48, value: null, known: '10명 미만' }, { name: '30대', of: 126, value: null, reason: '출석부를 잃어버림' }, { name: '40대', of: 83, value: 0 }, { name: '50대', of: 60, value: 60 }, { name: '60대', of: 40, value: 20 }] },
};
given.led = { ...given.rows, lead: true };
given.scaled = { ...placed(scores.slice(0, 3)), target: 80, size: 's', axis: true, lead: true };
given.picked = { ...given.rings, groups: given.rings.groups.map((g, i) => ({ ...g, mark: i === 1, category: i + 1 })) };
given.grown = { ...given.picked, size: 's', width: 'fill' };
const part = (name, more) => { const g = given[name]; return g.things ? <DotRows {...g} {...more} /> : 'of' in g.groups[0] ? <ShareRings {...g} {...more} /> : <CountDots {...g} {...more} />; };
const boxed = (name, more) => <Box key={name} content="text" heading={given[name].label} caption={name}>{part(name, more)}</Box>;
const pages = {
  alone: part,
  card: boxed,
  place: (name) => <div style={{ height: 480, display: 'flex' }}>{part(name, { height: 'fill' })}</div>,
  low: (name) => <div style={{ height: 190, display: 'flex' }}>{part(name, { height: 'fill' })}</div>,
  panels: (...names) => <PanelGrid columns={3}>{names.map((name) => boxed(name, { height: 'fill' }))}</PanelGrid>,
};
let root;
window.plain = (id) => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === id).render({}); UI.init(app); };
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
const middle = (e) => box(e).left + box(e).width / 2;
const WORDS = '.ui-count-dots__words > *, .ui-count-dots__note, .ui-dot-rows__name, .ui-dot-rows__amount, .ui-dot-rows__dot[data-unknown], .ui-dot-rows__scale > span, .ui-dot-rows__keys > li, .ui-share-rings__words > *, .ui-share-rings__share > *, .ui-share-rings__note';
window.faults = () => {
  const host = document.querySelector('.ui-count-dots, .ui-dot-rows, .ui-share-rings'), edge = box(host), out = [];
  /* the words themselves, without what they say on hover */
  const words = all(WORDS, host).flatMap((e) => [...e.childNodes].filter((n) => !n.classList?.contains('ui-tooltip')).flatMap((n) => inked(n).map((b) => ({ b, said: n.textContent }))));
  words.forEach(({ b, said }, i) => {
    if (b.left < edge.left - 1 || b.right > edge.right + 1 || b.bottom > edge.bottom + 1) out.push('out: ' + said);
    for (const o of words.slice(i + 1)) if (o.said !== said && Math.min(b.right, o.b.right) - Math.max(b.left, o.b.left) > 0.5 && Math.min(b.bottom, o.b.bottom) - Math.max(b.top, o.b.top) > b.height * 0.3) out.push(said + ' over ' + o.said);
  });
  for (const e of all('.ui-count-dots i, .ui-dot-rows__dot, .ui-share-rings__ring', host)) { const b = box(e); if (b.left < edge.left - 1 || b.right > edge.right + 1 || b.bottom > edge.bottom + 1) out.push('out: a mark'); }
  const dots = all('.ui-count-dots i:not([data-rest])', host).map(box);
  for (const d of dots) if (d.width < 11 || Math.abs(d.width - d.height) > 0.1 || Math.abs(d.width - dots[0].width) > 0.1) out.push('a dot of ' + d.width + ' by ' + d.height);
  const numbers = all('.ui-dot-rows__scale > span', host);
  for (const track of all('.ui-dot-rows__track', host)) {
    const lead = track.querySelector('.ui-dot-rows__lead'), end = track.querySelector('.ui-dot-rows__dot:not([data-unknown])');
    if (lead && (box(lead).width < 1 || Math.abs(box(lead).right - middle(end)) > 0.6)) out.push('a line that misses its dot');
    const lines = all('i:not([data-line], .ui-dot-rows__lead)', track), [from, to] = [middle(lines[0]), middle(lines.at(-1))];
    const [low, high] = [numbers[0], numbers.at(-1)].map((e) => Number(e.textContent.replace(/[^0-9.]/g, '')) * (e.textContent.includes('만') ? 10000 : 1));
    const dot = track.querySelector('.ui-dot-rows__dot:not([data-unknown])');
    if (!dot) continue;
    const value = Number(dot.getAttribute('aria-label').split(',').join('').match(/([0-9.]+)[점원]/)[1]);
    const at = low + ((middle(dot) - from) / (to - from)) * (high - low);
    if (Math.abs(at - value) > (high - low) * 0.005) out.push('at ' + at + ', not ' + value);
  }
  const rings = all('.ui-share-rings__ring', host), note = host.querySelector('.ui-share-rings__note')?.textContent ?? '';
  const per = rings.map((e) => { const [name, rest] = e.getAttribute('aria-label').split(', '); return { name, each: box(e).width ** 2 / Number(e.getAttribute('aria-label').slice(name.length).replaceAll(',', '').match(/[0-9]+/)[0]) }; });
  const true_ = Math.min(...per.map((r) => r.each));
  for (const r of per) if ((r.each > true_ * 1.02) !== note.includes(r.name)) out.push('size: ' + r.name);
  for (const e of rings) {
    const r = box(e), [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    for (const s of all('.ui-share-rings__share > *', e)) for (const b of inked(s)) if (Math.hypot(Math.max(x - b.left, b.right - x), Math.max(Math.abs(b.top + b.height * 0.2 - y), Math.abs(b.bottom - b.height * 0.2 - y))) > r.width * 0.36) out.push('over its ring: ' + e.textContent);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page is wider than the window');
  return out;
};
window.stops = () => all('[tabindex="0"]').length;
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).map((t) => { const b = box(t); return (b.left < 0 || b.right > innerWidth ? 'CUT ' : '') + t.textContent; });
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];
const PARTS = [
  ...['few', 'many', 'crowd', 'gaps'],
  ...['rows', 'own', 'eight', 'unsure', 'money', 'led', 'scaled'],
  ...['rings', 'small', 'blank', 'picked', 'grown'],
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
const { pg, ask, show } = await open(1440);
for (const look of LOOKS) {
  const faults: string[] = [];
  for (const name of PARTS)
    for (const [width, page] of [
      [256, 'card'],
      [326, 'alone'],
      [390, 'card'],
      [560, 'alone'],
      [1160, 'alone'],
    ]) {
      await show(look, width, page, name);
      faults.push(...(await ask<string[]>('faults()')).map((f) => `${name} ${width}: ${f}`));
    }
  await ok(!faults.length, `${look}: true places and sizes, whole words ${[...new Set(faults)].slice(0, 6).join('; ')}`); // prettier-ignore
}

// a dot is one, and above sixty ten or more, which the chart says
const counted = () =>
  ask(`[all('.ui-count-dots__dots').map((g) => g.querySelectorAll('i').length).join(), document.querySelector('.ui-count-dots__note')?.textContent ?? '']`); // prettier-ignore
for (const [name, want] of [
  ['few', ['14,23,4', '']],
  ['many', ['19,21,5', '점 하나가 10명, 작은 점은 10명보다 적음']],
] as const) {
  await show('default', 560, 'alone', name);
  await ok(JSON.stringify(await counted()) === JSON.stringify(want), `${name}: ${want.join(' ')}`);
}
await show('default', 326, 'alone', 'gaps');
await ok(
  await ask<boolean>(
    `['10명 미만', '모름: 출석부를 잃어버림', '0명', '12명 이상'].every((w) => document.querySelector('#app').innerText.includes(w)) && all('.ui-count-dots i').length === 12`,
  ),
  'nobody and not known are words, no dots',
);

// the rings of a small card: as large as their place lets them be, up to the large form
const largest = () =>
  ask<number>("Math.max(...all('.ui-share-rings__ring').map((e) => box(e).width))");
const wide: number[] = [];
for (const width of [232, 400, 520, 1160]) {
  await show('default', width, 'alone', 'grown');
  wide.push(Math.round(await largest()));
}
await ok(
  wide[0]! >= 44 && wide.every((w, i) => !i || w > wide[i - 1]! || w === 128) && wide[3] === 128,
  `the rings grow with their place, up to 8rem: ${wide.join(', ')}`,
);
await show('default', 1160, 'low', 'grown');
const over = await ask<string[]>('faults()');
const low = await largest();
await ok(!over.length && low >= 44 && low < 128, `in a low place they are lower: ${low} ${over}`);

// a place with a height, a row of panels, and the same figures as a table
for (const name of ['few', 'rows', 'rings']) {
  await show('default', 700, 'place', name);
  const [height, inside] = await ask<[number, number]>(
    `[box(document.querySelector('#app > div > div')).height, (e => e.scrollHeight - e.clientHeight)(document.querySelector('#app > div > div'))]`,
  );
  await ok(Math.abs(height - 480) < 1 && inside < 1, `${name} fill the height of their place`);
}
for (const width of [326, 1160]) {
  await show('default', width, 'panels', 'few', 'rows', 'rings');
  await ok(
    await ask<boolean>(
      `all('.ui-box').every((p, _, every) => all('li', p).every((l) => box(l).bottom <= box(p).bottom && box(l).right <= box(p).right) && every.every((q) => box(p).top !== box(q).top || Math.abs(box(p).bottom - box(q).bottom) < 1))`,
    ),
    `panels at ${width}: all in them, their lower edges level`,
  );
}
for (const [name, ...cells] of [
  ['gaps', '10명 미만', '모름: 출석부를 잃어버림', '12명 이상'],
  ['unsure', '모름: 다섯 명만 답함', '100점 이상', '80점'],
  ['small', '12,400명', '99% 이상', '1% 미만'],
] as const) {
  await show('default', 326, 'alone', name, { view: 'table' });
  const there = await ask<string[]>("all('td').map((c) => c.textContent)");
  await ok(cells.every((c) => there.includes(c)), `${name} as a table, in full: ${there.join(' | ')}`); // prettier-ignore
}

// the keys, a mouse, a reader
const tips = () => ask<string[]>('tip()');
for (const [name, presses] of [
  [
    'few',
    [
      ['Tab', '처음 온 사람 14명\n지난달보다 5명 많음'],
      ['End', '취소한 사람 4명'],
      ['Home', '처음 온 사람 14명\n지난달보다 5명 많음'],
    ],
  ],
  [
    'unsure',
    [
      ['Tab', '물레 첫걸음 91점\n목표보다 11점 많음'],
      ['ArrowRight', '유약 입히기 모름: 다섯 명만 답함'],
      ['End', '작은 화분 100점 이상'],
    ],
  ],
  [
    'rings',
    [
      ['Tab', '20대\n48명 가운데 15명\n31%'],
      ['ArrowRight', '30대\n126명 가운데 71명\n56%'],
    ],
  ],
] as const) {
  await show('default', 560, 'alone', name);
  await ok((await ask<number>('stops()')) === 1, `${name}: one stop of the Tab key`);
  for (const [key, said] of presses) {
    await pg.keyboard.press(key);
    await ok(async () => (await tips()).join() === said, `${key}: ${said.replaceAll('\n', ', ')}`);
  }
}
for (const id of ['count-dots', 'dot-rows', 'share-rings']) {
  await ask(`plain('${id}')`);
  await settled(pg);
  await pg.locator('[role=img]').last().hover();
  await ok(async () => (await tips()).length === 1, `${id}: said on hover`);
  await pg.mouse.move(0, 0);
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('ArrowRight');
  await ok(
    await ask<boolean>("document.activeElement === all('[role=img]')[1]"),
    `${id}: the arrows in plain HTML too`,
  );
}
await pg.close();

const phone = await open(390, 844, { hasTouch: true, isMobile: true });
for (const name of ['few', 'rows', 'rings']) {
  await phone.show('default', 358, 'card', name);
  const marks = phone.pg.locator('[role=img]');
  for (const mark of [marks.first(), marks.last()]) {
    await mark.tap();
    const said = (await mark.getAttribute('aria-label'))!;
    await ok(
      async () => (await phone.ask<string[]>('tip()')).join().replaceAll('\n', ', ') === said,
      `on a tap: ${said}`,
    );
  }
}
await phone.pg.close();

const forced = await open(900, 600, { forcedColors: 'active' });
await forced.show('default', 560, 'alone', 'few');
await ok(
  await forced.ask<boolean>(
    `all('.ui-count-dots i').every((i) => i.closest('[data-crossed]') ? parseFloat(getComputedStyle(i, '::before').borderTopWidth) > 0 && !parseFloat(getComputedStyle(i).borderTopWidth) : parseFloat(getComputedStyle(i).borderTopWidth) >= box(i).width / 2 - 1)`,
  ),
  'high contrast: full dots, and a cross for who dropped out',
);
await forced.show('default', 560, 'alone', 'picked');
const thick = await forced.ask<string[]>(
  "['mark', 'faded'].map((k) => getComputedStyle(document.querySelector('li[data-' + k + '] .ui-share-rings__value')).strokeWidth)",
);
await ok(thick[0] !== thick[1], `high contrast: the marked ring differs ${thick}`);
await forced.pg.close();

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
