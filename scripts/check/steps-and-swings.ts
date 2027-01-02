// The waterfall chart and the two-sided bars (issue #796), in five looks, alone and in a row of panels:
//   each column begins where the one before ended; the tiniest one can be seen; names and amounts of neighbours stand
//   apart and nothing is cut, at every width; on a phone the columns are rows, with the same steps sideways
//   an amount stands clear of the line at zero; a rest under zero is told by more than its colour
//   asked to run down, it does so in a wide place too (#820)
//   in a colour of a product's own it keeps the edge in ink where the look gives its marks one (#818)
//   the bars of both sides begin at one line, and their lengths are as their amounts; the words of the sides stand over
//   their side, at the top
//   one stop of the Tab key, arrows, Home and End; the whole amount on hover, on focus and on a tap
//   seven to nine steps stand upright as long as their words have room, and are rows below that, never in between (#829)
//   in a place with a height they fill it, the two-sided bars thicker with it; as a table the same figures in full
//   a row that goes one way only has one mark, and the line in the middle runs through it (#836)
//   the low waterfall lies in rows of 32px, and the two-sided bars keep one line a row where asked to; words apart, and no
//   place for a finger over the next one (#847)
//
// node scripts/check/steps-and-swings.ts        (about 10 s)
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
import { SwingBars } from './src/components/swing-bars/SwingBars';
import { WaterfallChart } from './src/components/waterfall-chart/WaterfallChart';
const step = (name, value, reason) => ({ name, value, reason });
const whole = { name: '들어온 돈', value: 3500000 };
const steps = { label: '빠진 것', unit: '원', whole, steps: [step('원두와 우유', -960000), step('받은 지원금', 400000), step('가게 세', -800000), step('은행 수수료', -10000), step('함께 일하는 사람', -740000)] };
const under = { ...steps, whole: { ...whole, name: '이번 달에 들어온 돈 모두' }, steps: [step('원두와 우유와 시럽을 사는 데 쓴 돈', -1960000), step('카드회사가떼어가는수수료', -10000), step('전기와 물', null, '고지서가 아직 안 옴'), step('가게 세와 관리비', -1800000), step('되돌려받은 세금', 12000)] };
const row = (name, note, value, opposite) => ({ name, note, value, opposite });
const swings = { label: '바꾸는 것', unit: '원', rows: [row('단골에게 보내는 생일 축하 쿠폰을 다시 시작하기', '한 사람에 2,500원씩', 420000, -420000), row('한 잔 값', '2,500원 올림', 12345678, -9876543), row('우유바꾸기와시럽바꾸기를한꺼번에', '한 통에 300원 쌈', -4000, null)] };
const one = { ...swings, rows: swings.rows.map(({ opposite, ...r }) => r) };
/* rows that go one way only, at the top, in the middle and last, and an amount of zero */
const half = { ...swings, rows: [row('가게 여는 시간', '한 시간 줄임', undefined, -9876543), row('한 잔 값', '2,500원 올림', 5000000, -4200000), row('가게 세', '10만원 내림', undefined, 3100000), row('동네 소식지에 내는 광고', '한 달 쉼', 1200000), row('영수증 종이', '작은 것으로', 0)] };
const costs = ['강사료', '재료비', '임대료', '카드 수수료', '환불한 돈', '받은 지원금', '관리비', '세금'].map((name, i) => step(name, i === 5 ? 1500000 : [-12300000, -4100000, -6200000, -820000, -2400000, 0, -760000, -1900000][i]));
const many = (n) => ({ ...steps, whole: { ...whole, value: 41200000 }, steps: costs.slice(0, n - 2) });
/* long names over short amounts, and names and amounts that both just have room */
const paper = { ...steps, whole: { ...whole, value: 350 }, steps: ['원두와 우유', '포장·배달과 상자', '가게 세', '전기와 물', '카드 수수료', '함께 일하는 사람'].map((name, i) => step(name, [-96, -35, -60, -18, -12, -47][i])) };
const rent = { ...many(9), steps: many(9).steps.map((s, i) => (i === 2 ? { ...s, name: '가게 빌리는 값' } : s)) };
/* names as short as one line a row asks for */
const brief = { ...swings, rows: [row('수강료', undefined, 1230000, -980000), row('강사료', undefined, 640000, -640000), row('정원', undefined, 420000, -210000), row('재료비', undefined, -4000, null)] };
const lone = { ...brief, rows: brief.rows.map(({ opposite, ...r }) => r) };
const given = { brief, lone, paper, rent, steps, under, swings, one, half, seven: many(7), eight: many(8), nine: many(9), ten: many(10) };
const part = (name, more) => (['swings', 'one', 'half', 'brief', 'lone'].includes(name) ? <SwingBars {...given[name]} {...more} /> : <WaterfallChart {...given[name]} {...more} />);
const pages = {
  alone: part,
  place: (name) => <div style={{ height: 480, display: 'flex' }}>{part(name, { height: 'fill' })}</div>,
  panels: () => <PanelGrid columns={2}><Box content="text" heading="가" caption="원">{part('under', { height: 'fill' })}</Box><Box content="text" heading="나" caption="원">{part('swings', { height: 'fill' })}</Box></PanelGrid>,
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
const meet = (a, b, room = 0) => a.left < b.right + room && b.left < a.right + room && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
/* words of two neighbours nearer than 6px on one line (two names: 3px), words out of the part, and words over a bar */
window.faults = () => {
  const host = document.querySelector('#app').firstElementChild, edge = box(host);
  const words = all('[class$=__name], [class$=__amount], [class$=__side]', host).map((e) => [e, inked(e)]);
  const bars = all('[class$=__bar]', host).map(box);
  const out = [];
  words.forEach(([e, rects], i) => {
    for (const r of rects) {
      if (r.left < edge.left - 1 || r.right > edge.right + 1) out.push('out: ' + e.textContent);
      if (bars.some((b) => meet(r, b))) out.push('on a bar: ' + e.textContent);
      for (const [f, others] of words.slice(i + 1)) if (others.some((o) => meet(r, o, [e, f].every((w) => w.className.endsWith('__name')) ? 3 : 6))) out.push(e.textContent + ' | ' + f.textContent);
    }
  });
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page is wider than the window');
  return out;
};
/* how the columns stand: on their side or not, the least side of a bar, whether each begins where the one before ended,
   and whether an amount crosses the line at zero */
window.stairs = () => {
  const columns = all('.ui-waterfall-chart__column');
  const turned = box(columns[1]).top > box(columns[0]).top + 5;
  const bar = (c) => c.querySelector('.ui-waterfall-chart__bar');
  const ends = columns.filter(bar).map((c) => { const b = box(bar(c)); const [near, far] = turned ? [b.left, b.right] : [-b.bottom, -b.top]; return 'falls' in c.dataset ? [far, near] : [near, far]; });
  const tiny = box(bar(columns.find((c) => c.textContent.includes('수수료'))));
  const plot = box(columns[0].firstChild), line = plot.top + plot.height * parseFloat(getComputedStyle(columns[0]).getPropertyValue('--_zero')) / 100;
  return {
    turned,
    least: turned ? tiny.width : tiny.height,
    /* past the tiny one, which is drawn larger than it is */
    joined: ends.slice(1, -1).every((e, i) => Math.abs(e[0] - ends[i][1]) < 5),
    crossed: turned ? 0 : all('.ui-waterfall-chart__amount').filter((a) => box(a).top < line - 1 && box(a).bottom > line + 1).length,
  };
};
window.swing = () => {
  const bars = all('.ui-swing-bars__bar').map((b) => [b.parentElement.dataset.side, box(b)]);
  const at = bars.map(([side, b]) => (side === 'left' ? b.right : b.left));
  const side = (s) => all('.ui-swing-bars__side').filter((e) => e.dataset.side === s).flatMap(inked);
  return {
    apart: Math.max(...at) - Math.min(...at),
    widths: bars.map(([, b]) => b.width),
    over: side('left').every((r) => r.right < at[0]) && side('right').every((r) => r.left > at[0]),
    top: Math.max(...all('.ui-swing-bars__side').map((e) => box(e).bottom)) <= Math.min(...all('.ui-swing-bars__row').map((e) => box(e).top)) + 1,
    thick: box(all('.ui-swing-bars__bar')[0]).height,
  };
};
/* the line in the middle, a piece a row: whether the pieces stand over each other and leave no gap */
window.middle = () => {
  const pieces = all('.ui-swing-bars__mark').flatMap((m) => {
    const s = getComputedStyle(m, '::after'), b = box(m);
    if (s.content === 'none') return [];
    const w = parseFloat(s.borderLeftWidth), x = m.dataset.side === 'left' ? b.right - parseFloat(s.right) - w : b.left + parseFloat(s.left);
    return [[x, b.top + parseFloat(s.top), b.bottom]];
  });
  return pieces.length === all('.ui-swing-bars__row').length && pieces.every(([x, top], i) => !i || (Math.abs(x - pieces[0][0]) < 0.6 && top <= pieces[i - 1][2] + 0.6));
};
/* the least height of a row, and how far the place of a mark reaches over that of the next row's */
window.rows = (s) => { const r = all(s).map(box), m = all('[role=img]').map(box), over = m.flatMap((a, i) => m.slice(i + 1).map((b) => (a.left < b.right - 1 && b.left < a.right - 1 ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : 0))); return { heights: [...new Set(r.slice(1).map((b) => Math.round(b.height)))], over: Math.max(...over) }; };
/* whether each name stands beside its bars, and not over them */
window.beside = () => all('.ui-swing-bars__row').every((r) => { const n = box(r.children[0]), m = box(r.children[1]); return n.right <= m.left + 1 && n.top < m.bottom && m.top < n.bottom; });
window.stops = () => all('[tabindex="0"]').length;
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).map((t) => t.textContent);
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];
const PARTS = ['steps', 'under', 'swings', 'one', 'half'];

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
interface Stairs {
  turned: boolean;
  least: number;
  joined: boolean;
  crossed: number;
}
interface Rows {
  heights: number[];
  over: number;
}
interface Swing {
  apart: number;
  widths: number[];
  over: boolean;
  top: boolean;
  thick: number;
}

const { pg, ask, show } = await open(1440);
for (const look of LOOKS) {
  const faults: string[] = [];
  for (const name of PARTS)
    for (const width of [326, 390, 480, 560, 700, 1100]) {
      await show(look, width, 'alone', name);
      faults.push(...(await ask<string[]>('faults()')).map((f) => `${name} ${width}: ${f}`));
    }
  await ok(!faults.length, `${look}: words stand apart, whole and off the bars ${faults.slice(0, 4).join('; ')}`); // prettier-ignore
  for (const name of ['steps', 'under'])
    for (const width of [326, 700]) {
      await show(look, width, 'alone', name);
      const s = await ask<Stairs>('stairs()');
      await ok(
        s.turned === width < 400 && s.least >= 4 && s.joined && !s.crossed,
        `${look}, ${name} at ${width}: ${s.turned ? 'rows' : 'columns'}, one after the other ${JSON.stringify(s)}`,
      );
    }
  for (const width of [326, 700, 1160]) {
    await show(look, width, 'alone', 'under', { orientation: 'vertical' });
    const s = await ask<Stairs>('stairs()');
    const wrong = await ask<string[]>('faults()');
    await ok(
      s.turned && s.least >= 4 && s.joined && !wrong.length,
      `${look}, upright at ${width}: rows, one after the other ${JSON.stringify(s)} ${wrong}`,
    );
  }
  const wrong: string[] = [];
  for (const name of ['seven', 'eight', 'nine', 'ten', 'paper', 'rent']) {
    let stood = false;
    for (const width of [400, 440, 480, 535, 600, 680, 800]) {
      await show(look, width, 'alone', name);
      const { turned, joined } = await ask<Stairs>('stairs()');
      if ((stood && turned) || !joined || (turned && width >= (name === 'ten' ? 600 : 535))) wrong.push(`${name} ${width}: ${turned ? 'rows' : 'columns'}`); // prettier-ignore
      stood ||= !turned;
      wrong.push(...(await ask<string[]>('faults()')).map((f) => `${name} ${width}: ${f}`));
    }
  }
  await ok(!wrong.length, `${look}: up to nine columns stand upright in 535, ten from 600, all words apart ${wrong.slice(0, 4).join('; ')}`); // prettier-ignore
  for (const width of [232, 326]) {
    await show(look, width, 'alone', 'seven', { size: 's' });
    const s = await ask<Rows>("rows('.ui-waterfall-chart__column')");
    const cut = await ask<string[]>('faults()');
    await ok(
      s.heights.join() === '32' && s.over < 0.6 && !cut.length,
      `${look}: the low waterfall at ${width} ${JSON.stringify(s)} ${cut.slice(0, 4).join('; ')}`,
    );
  }
  for (const [name, width, line] of [
    ['brief', 326, true],
    ['brief', 290, true],
    ['brief', 232, false],
    ['lone', 232, true],
    ['lone', 180, false],
  ] as const) {
    await show(look, width, 'alone', name, { narrow: 'line' });
    const cut = await ask<string[]>('faults()');
    await ok(
      (await ask<boolean>('beside()')) === line && !cut.length,
      `${look}: ${name} at ${width}, ${line ? 'one line a row' : 'the names over the bars'} ${cut.slice(0, 4).join('; ')}`,
    );
  }
  await show(look, 700, 'alone', 'swings');
  const s = await ask<Swing>('swing()');
  await ok(
    s.apart < 1 && s.over && s.top,
    `${look}: both sides from one line, their words over them ${JSON.stringify(s)}`,
  );
  const [left, right] = s.widths as [number, number];
  await ok(
    Math.abs(left / right - 9876543 / 12345678) < 0.01 && s.widths.every((w) => w >= 4),
    `${look}: bars as long as their amounts, the tiny one seen`,
  );
}

// rows that go one way only
for (const width of [326, 700]) {
  await show('default', width, 'alone', 'half');
  await ok(
    (await ask<number>("all('[role=img]').length")) === 6 &&
      (width < 400 || (await ask<boolean>('middle()'))),
    `one way only at ${width}: no mark on the side that is not there, and the line in the middle whole`,
  );
}

// a place with a height, a row of panels, and the same figures as a table
for (const name of ['steps', 'swings']) {
  await show('default', 700, 'place', name);
  const [host, last] = await ask<[number, number]>(
    `[box(document.querySelector('#app > div > div')).height, Math.max(...all('li').map((l) => box(l).bottom)) - box(document.querySelector('#app > div > div')).top]`,
  );
  await ok(
    host === 480 && Math.abs(last - 480) < 2,
    `${name} fills the height of its place ${last}`,
  );
}
const thick = (await ask<Swing>('swing()')).thick;
await show('default', 700, 'alone', 'swings', { digits: 1 });
const own = (await ask<Swing>('swing()')).thick;
await ok(thick > own * 1.5 && thick <= 40, `a bar grows with its row: ${own}, ${thick}`);
await ok(
  (await pg.locator('.ui-swing-bars__amount').allTextContents()).join() ===
    '−987.7만,+1,234.6만,−42만,+42만,모름,−4,000',
  'amounts to one decimal where they are asked so',
);
await ask("document.documentElement.style.setProperty('--color-flow-short', 'rgb(0, 0, 255)')");
for (const look of ['default', 'neobrutalism']) {
  await show(look, 560, 'alone', 'under');
  const edge = await ask<string>(
    `(() => { const pen = document.createElement('canvas').getContext('2d'); pen.fillStyle = getComputedStyle(document.querySelector('[data-kind=rest] .ui-waterfall-chart__bar')).borderTopColor; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).join(); })()`,
  );
  await ok(
    edge === (look === 'default' ? '0,0,255' : '17,17,17'),
    `${look}: the edge of a rest under zero in a colour of its own ${edge}`,
  );
}
await ask("document.documentElement.style.removeProperty('--color-flow-short')");
await show('default', 1100, 'panels');
await ok(
  await ask<boolean>(
    `all('.ui-box').every((p) => all('li', p).every((l) => box(l).bottom <= box(p).bottom)) && Math.abs(box(all('.ui-box')[0]).bottom - box(all('.ui-box')[1]).bottom) < 1`,
  ),
  'side by side in panels both stay in them',
);
await show('default', 360, 'alone', 'under', { view: 'table' });
await ok(
  (await pg.getByRole('cell', { name: '모름, 고지서가 아직 안 옴' }).count()) === 1 &&
    (await pg.getByRole('cell', { name: '−258,000원, 전기와 물 없이 셈' }).count()) === 1,
  'a waterfall as a table: in full, with what is not known',
);
await show('default', 360, 'alone', 'swings', { view: 'table' });
await ok(
  (await pg.getByRole('cell', { name: '+12,345,678원' }).count()) === 1,
  'the swings as a table: in full',
);

// the keys, a mouse, a reader
const tips = () => ask<string[]>('tip()');
const keys = async (presses: [string, string][]) => {
  await ok((await ask<number>('stops()')) === 1, 'one stop of the Tab key');
  for (const [key, said] of presses) {
    await pg.keyboard.press(key);
    await ok(async () => (await tips()).join() === said, `${key}: ${said.replace('\n', ', ')}`);
  }
};
await show('default', 700, 'alone', 'under');
await keys([
  ['Tab', '이번 달에 들어온 돈 모두 3,500,000원'],
  ['ArrowRight', '원두와 우유와 시럽을 사는 데 쓴 돈 −1,960,000원'],
  ['End', '남는 돈 −258,000원, 전기와 물 없이 셈'],
  ['Home', '이번 달에 들어온 돈 모두 3,500,000원'],
]);
await show('default', 700, 'alone', 'swings');
await keys([
  ['Tab', '한 잔 값, 2,500원 올림\n반대로 하면 −9,876,543원'],
  ['ArrowRight', '한 잔 값, 2,500원 올림\n이렇게 하면 +12,345,678원'],
  ['End', '우유바꾸기와시럽바꾸기를한꺼번에, 한 통에 300원 쌈\n이렇게 하면 −4,000원'],
]);
await show('default', 700, 'alone', 'half');
await keys([
  ['Tab', '가게 여는 시간, 한 시간 줄임\n반대로 하면 −9,876,543원'],
  ['ArrowDown', '한 잔 값, 2,500원 올림\n반대로 하면 −4,200,000원'],
  ['End', '영수증 종이, 작은 것으로\n이렇게 하면 0원'],
]);
for (const id of ['waterfall-chart', 'swing-bars']) {
  await ask(`plain('${id}')`);
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('ArrowRight');
  await ok(
    await ask<boolean>(`document.activeElement === all('[role=img]')[1]`),
    `${id}: the arrows in plain HTML too`,
  );
  await pg.locator('[role=img]').nth(2).hover();
  await ok(async () => (await tips()).length > 0, `${id}: said on hover`);
}
await pg.close();

const phone = await open(390, 844, { hasTouch: true, isMobile: true });
for (const [name, said] of [
  ['steps', '은행 수수료 −10,000원'],
  ['swings', '한 잔 값, 2,500원 올림\n이렇게 하면 +12,345,678원'],
] as const) {
  await phone.show('default', 326, 'alone', name);
  await ok(
    await phone.ask<boolean>(`all('[role=img]').every((m) => box(m).height >= 44)`),
    `phone: a finger finds each mark of the ${name}`,
  );
  await phone.pg.locator(`[role=img][aria-label="${said.replace('\n', ', ')}"]`).tap();
  await ok(async () => (await phone.ask<string[]>('tip()')).join() === said, 'said on a tap');
}
await phone.show('default', 326, 'alone', 'seven', { size: 's' });
const low = await phone.ask<Rows>("rows('.ui-waterfall-chart__column')");
await ok(
  low.over < 0.6,
  `phone: no place of a low row reaches over the next ${JSON.stringify(low)}`,
);
await phone.show('default', 326, 'alone', 'brief', { narrow: 'line' });
await ok(
  await phone.ask<boolean>(`beside() && all('[role=img]').every((m) => box(m).height >= 44)`),
  'phone: one line a row, a finger high',
);
await phone.pg.close();

const forced = await open(900, 600, { forcedColors: 'active' });
await forced.show('default', 700, 'alone', 'under');
const drawn = await forced.ask<[boolean, boolean]>(
  `[all('.ui-waterfall-chart__bar').every((i) => getComputedStyle(i).borderTopStyle === 'solid'), getComputedStyle(all('[data-kind=rest] .ui-waterfall-chart__bar')[0]).backgroundImage.includes('gradient')]`,
);
await ok(drawn.every(Boolean), `high contrast: every bar has an edge, a rest under zero its stripes ${drawn}`); // prettier-ignore
await forced.show('default', 700, 'alone', 'swings');
await ok(
  await forced.ask<boolean>(
    `all('.ui-swing-bars__bar').every((i) => parseFloat(getComputedStyle(i).borderTopWidth) > 0)`,
  ),
  'high contrast: the two-sided bars have an edge',
);
await forced.pg.close();

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
