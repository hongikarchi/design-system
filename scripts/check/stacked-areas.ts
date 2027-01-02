// The stacked areas and the numbered marks of a chart over time (issue #796), in five looks, alone and in rows of panels:
//   the names at the right never touch and stay within the chart, one a layer; narrow, they are a legend over it
//   the words of the marks stand beside their numbers, clear of one another, or all in the list under the chart; the
//   numbers never touch, also at neighbouring times; in a line-chart as well
//   a mark says its words on its number too, on hover, on focus and on a tap, and is a stop of the Tab key of its own; a
//   page that lists the marks itself has no list for the eye; times with names of their own show whole names, apart
//   a range ahead says its three ends, which never touch
//   the words over a gap are whole, or left out where it is too narrow for them; names under the chart stay in the height
//   of its place, and the plot gives way (#846)
//   one stop of the Tab key, arrows, Home and End; a time says the whole and every part on hover, on focus and on a tap
//   panels of a row end on one line and nothing leaves them; high contrast keeps the patterns
//
// node scripts/check/stacked-areas.ts        (about 10 s)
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
import { LineChart } from './src/components/line-chart/LineChart';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { StackedAreas } from './src/components/stacked-areas/StackedAreas';
const month = (i) => '2026-' + String(i + 1).padStart(2, '0');
const part = (name, value) => ({ name, points: Array.from({ length: 12 }, (_, i) => ({ month: month(i), ...value(i) })) });
const thin = ['가게에서 판 것', '배달', '모임', '나', '다', '라'].map((name, k) => part(name, (i) => ({ value: k ? 1000 * (k + i % 3) : 9000000 + i * 100000 })));
const lost = thin.map((p, k) => (k ? p : part(p.name, (i) => (i === 5 || i === 6 ? { value: null, reason: '장부 없음' } : { value: 100000 }))));
const ahead = (by) => ({ label: '모은 돈', unit: '원', points: Array.from({ length: 12 }, (_, i) => ({ month: month(i), value: 6000000 + i * 250000, ...(i > 6 && { forecast: true, low: 6000000 + i * 250000 - (i - 6) * by, high: 6000000 + i * 250000 + (i - 6) * by }) })) });
const few = [{ month: '2026-03', words: '새 메뉴를 내놓음' }, { month: '2026-11', words: '배달을 시작함' }];
const many = [4, 5, 6, 6].map((i, k) => ({ month: month(i) + (k > 2 ? '-20' : ''), words: '바꾼 일이 제법 긴 ' + (k + 1) + '번째 말' }));
const base = { label: '판 것', unit: '원' };
const run = (name, n, value) => ({ name, points: Array.from({ length: n }, (_, i) => ({ month: 2025 + Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0'), ...value(i) })) });
const six = ['가게에서 판 것', '배달로 나간 것', '모임 자리', '원두와 잔', '빵과 과자', '그 밖의 것'].map((name, k) => run(name, 18, (i) => ({ value: 1000000 * (k + 1) + i })));
const given = { thin: { parts: thin }, lost: { parts: lost }, few: { parts: thin.slice(0, 3), marks: few }, many: { parts: thin.slice(0, 3), marks: many } };
const weeks = (long, k = 1) => Array.from({ length: 12 }, (_, i) => ({ month: new Date(Date.UTC(2026, 8, 7 + i * 7)).toISOString().slice(0, 10), name: long ? 9 + Math.floor(i / 4) + '월 ' + (i % 4 + 1) + '주' : 37 + i + '주', value: (300 + ((i * 7) % 5) * 30) * 10000 / k, atLeast: k === 1 && i > 9 }));
const own = { notes: 'page', marks: [{ month: '2026-09-24', words: '새 메뉴를 내놓음', number: 2 }, { month: '2026-09-28', words: '배달을 시작하고 그릇을 바꿈', number: 5 }, { month: '2026-10-07', words: '값을 내림', number: 7 }] };
const pages = {
  gap: (n, reason) => <StackedAreas {...base} parts={['가', '나'].map((name, k) => run(name, n, (i) => (!k && i === 5 ? { value: null, reason } : { value: 1000 + i })))} />,
  under: (height, n) => <div id="place" style={{ height }}><StackedAreas {...base} names="under" height="fill" parts={six.slice(0, n)} /></div>,
  weeks: (long, more) => <LineChart {...base} points={weeks(long)} {...own} {...more} />,
  layers: (long, more) => <StackedAreas {...base} parts={['가', '나'].map((name, k) => ({ name, points: weeks(long, k + 1) }))} {...own} {...more} />,
  alone: (name, more) => <StackedAreas {...base} {...given[name]} {...more} />,
  line: (name, more) => <LineChart {...base} points={thin[1].points} marks={given[name].marks} {...more} />,
  range: (by, more) => <LineChart {...ahead(by)} {...more} />,
  panels: () => <PanelGrid columns={2}>{[['thin'], ['many'], ['few'], ['many', 1]].map(([name, line], i) => <Box key={i} content="text" heading="가" caption="원">{line ? <LineChart {...base} points={thin[1].points} marks={given[name].marks} height="fill" /> : <StackedAreas {...base} {...given[name]} height="fill" />}</Box>)}</PanelGrid>,
};
let root;
window.plain = () => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === 'stacked-areas').render({ marks: 'true' }); UI.init(app); };
window.show = (theme, width, name, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.cssText = 'width:' + width + 'px;padding:40px 0 0 8px;box-sizing:content-box';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = window.all = (s, of = document) => [...of.querySelectorAll(s)];
const box = window.box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
const seen = (e) => getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0;
/* how many pairs of boxes meet, and how many leave the chart */
const meet = (es) => es.flatMap((a, i) => es.slice(i + 1).map((b) => [box(a), box(b)])).filter(([a, b]) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5).length;
const out = (es) => es.filter((e) => { const [a, c] = [box(e), box(e.closest('.ui-line-chart'))]; return a.l < c.l - 1 || a.r > c.r + 1 || a.t < c.t - 1 || a.b > c.b + 1; }).length;
window.names = (of = document) => { const li = all('.ui-stacked-areas__names > li', of); const p = box(of.querySelector('.ui-line-chart__plot')); return { n: li.length, meet: meet(li), out: out(li), over: li.every((e) => box(e).b <= p.t), right: li.every((e) => box(e).l >= p.r), swatches: all('.ui-stacked-areas__swatch', of).filter(seen).length }; };
window.marks = (of = document) => { const chart = of.querySelector('.ui-line-chart'); const numbers = all('.ui-line-chart__marks b', chart), words = all('.ui-line-chart__marks em', chart).filter(seen), list = all('.ui-line-chart__notes li', chart); return { beside: chart.hasAttribute('data-beside'), words: words.length, listed: list.filter((e) => box(chart.querySelector('ol')).b - box(chart.querySelector('ol')).t > 2).length, meet: meet([...numbers, ...words]), out: out([...numbers, ...words]), cut: words.filter((w) => w.scrollWidth > w.clientWidth + 1).length, wide: document.documentElement.scrollWidth > innerWidth }; };
window.weeks = () => { const chart = document.querySelector('.ui-line-chart'); const months = all('.ui-line-chart__months > span').filter((e) => { const b = box(e); return document.elementsFromPoint((b.l + b.r) / 2, (b.t + b.b) / 2).includes(e); }); const plot = box(document.querySelector('.ui-line-chart__plot')); const at = all('.ui-line-chart__marks > span > i').map((e) => Math.round((box(e).l + box(e).r - 2 * plot.l) / 2 / (plot.r - plot.l) * 77)); const arrows = all('[data-least]').map((e) => getComputedStyle(e, '::after')).filter((s) => parseFloat(s.height) > 5 && s.clipPath.startsWith('polygon')); return { names: months.length, meet: meet(months), out: out(months), cut: months.filter((e) => !e.textContent.endsWith('주')).length, last: months.at(-1)?.textContent, days: at.join(), arrows: arrows.length, list: box(chart.querySelector('ol')).b - box(chart.querySelector('ol')).t > 2, wide: document.documentElement.scrollWidth > innerWidth }; };
window.ends = () => { const e = all('.ui-line-chart__ends > span'); const now = all('.ui-line-chart__end').filter(seen); return { words: e.map((x) => x.textContent), meet: meet([...e, ...now]), out: out(e), wide: document.documentElement.scrollWidth > innerWidth }; };
window.gap = () => { const g = document.querySelector('.ui-stacked-areas__gap'), [a, w] = [box(g), box(g.firstElementChild)]; return w.t >= a.b || w.b <= a.t ? 'left out' : w.l >= a.l && w.r <= a.r && w.b <= a.b + 0.5 ? 'whole' : 'cut'; };
window.under = () => { const names = all('.ui-stacked-areas__names > li'), plot = box(document.querySelector('.ui-line-chart__plot')); return { over: Math.round(Math.max(...names.map((e) => box(e).b)) - box(document.querySelector('#place')).b), cut: names.filter((e) => e.scrollWidth > e.clientWidth + 1).length + out(names) + meet(names), plot: Math.round(plot.b - plot.t) }; };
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
interface Names {
  n: number;
  meet: number;
  out: number;
  over: boolean;
  right: boolean;
  swatches: number;
}
interface Marks {
  beside: boolean;
  words: number;
  listed: number;
  meet: number;
  out: number;
  cut: number;
  wide: boolean;
}
interface Weeks {
  names: number;
  meet: number;
  out: number;
  cut: number;
  last: string;
  days: string;
  arrows: number;
  list: boolean;
  wide: boolean;
}
/** Weeks with names of their own, two of them known only as the least they can be, and the marks a page lists itself. */
async function inWeeks({ ask, show }: Awaited<ReturnType<typeof open>>, widths: number[]) {
  for (const look of LOOKS) {
    const wrong: string[] = [];
    for (const width of widths)
      for (const kind of ['weeks', 'layers'])
        for (const long of [false, true]) {
          await show(look, width, kind, long);
          const w = await ask<Weeks>('weeks()');
          const right =
            w.names >= 3 &&
            !(w.meet || w.out || w.cut || w.list || w.wide) &&
            w.last === (long ? '11월 4주' : '48주') &&
            w.days === '17,21,30' &&
            w.arrows === 2;
          if (!right) wrong.push(`${width} ${kind} ${long} ${JSON.stringify(w)}`);
        }
    await ok(!wrong.length, `${look}: weeks by their names, marks on their days ${wrong}`);
  }
}
const clear = (m: Marks) => !m.meet && !m.out && !m.cut && !m.wide;

/* the three pages are looked at side by side */
async function onPc() {
  const { pg, ask, show } = await open(1440, 1100);
  for (const look of LOOKS) {
    await show(look, 560, 'alone', 'thin');
    const wide = await ask<Names>('names()');
    await ok(
      wide.n === 7 && !wide.meet && !wide.out && wide.right && !wide.swatches,
      `${look}: six thin layers, their names apart at the right ${JSON.stringify(wide)}`,
    );
    await show(look, 1100, 'panels');
    const row = await ask<{ foot: number[]; inside: boolean; names: number; marks: Marks[] }>(
      `(() => { const p = all('.ui-box'); return { foot: p.map((e) => Math.round(box(e).b)), inside: p.every((e) => box(e.querySelector('.ui-line-chart')).b <= box(e).b && all('ol, .ui-line-chart__months', e).every((o) => box(o).b <= box(e).b)), names: p.slice(0, 3).reduce((n, e) => n + names(e).meet + names(e).out, 0), marks: p.slice(1).map((e) => marks(e)) }; })()`,
    );
    await ok(
      row.foot[0] === row.foot[1] && row.foot[2] === row.foot[3] && row.inside && !row.names,
      `${look}: in rows of panels they fill what is left and end on one line ${row.foot}`,
    );
    await ok(
      row.marks.every(clear) && row.marks.map((m) => m.listed).join() === '4,0,4',
      `${look}: marks beside their numbers or in the list ${JSON.stringify(row.marks)}`,
    );
  }

  await show('default', 560, 'alone', 'lost');
  await ok(
    (await ask<number>(`all('.ui-stacked-areas__area').length`)) === 12 &&
      (await pg.locator('.ui-stacked-areas__gap').innerText()) === '장부 없음',
    'what is not known is a gap in all layers, with its words',
  );

  // the keys, a mouse
  const focus = 'document.activeElement';
  const at = () => ask<string>(`${focus}.getAttribute('aria-label') ?? ''`);
  await pg.keyboard.press('Tab');
  await ok(async () => (await at()).startsWith('2026.12 합계'), 'Tab goes to the last known time');
  await pg.keyboard.press('Home');
  await ok((await at()).startsWith('2026.01 합계'), 'Home to the first');
  await pg.keyboard.press('ArrowRight');
  await ok((await at()).startsWith('2026.02 합계'), 'an arrow to the next');
  await ok(
    async () => (await ask<string[]>('tip()')).map((t) => t.split('\n').length).join() === '8',
    'which says the time, the whole and six parts',
  );
  for (let i = 0; i < 4; i++) await pg.keyboard.press('ArrowRight');
  await ok((await at()).includes('모름: 장부 없음'), 'a time that is not known says why');
  await pg.keyboard.press('Tab');
  await ok(await ask<boolean>(`!${focus}.closest('.ui-line-chart')`), 'Tab leaves it');
  await show('default', 560, 'alone', 'few');
  const plot = (await pg.locator('.ui-line-chart__plot').boundingBox())!;
  await pg.mouse.move(plot.x + (plot.width * 3) / 11, plot.y + plot.height - 5);
  await ok(
    async () => (await ask<string[]>('tip()')).join().startsWith('2026.04\n합계'),
    'said on hover, over the whole strip of the time',
  );
  // the numbers of what was done
  await pg.mouse.move(0, 0);
  await show('default', 300, 'weeks', false);
  await pg.keyboard.press('Tab');
  await ok((await at()) === '2번 표시, 2026.09.24 새 메뉴를 내놓음', 'Tab goes to the first mark');
  await pg.keyboard.press('End');
  await ok(
    async () => (await ask<string[]>('tip()')).join() === '2026.10.07\n값을 내림',
    'the arrows go through the marks, which say their words',
  );
  await pg.keyboard.press('Tab');
  await ok((await at()) === '48주 (2026.11.23) 3,600,000원 이상', 'Tab goes on to the times');
  await pg.keyboard.press('Home');
  await ok((await at()).startsWith('37주'), 'whose arrows leave the marks out');
  const number = (await pg.locator('.ui-line-chart__marks b').nth(1).boundingBox())!;
  await pg.mouse.move(number.x + number.width / 2, number.y + number.height / 2);
  await ok(
    async () => (await ask<string[]>('tip()')).includes('2026.09.28\n배달을 시작하고 그릇을 바꿈'),
    'a mark says its words on hover',
  );
  await show('default', 360, 'layers', false, { view: 'table' });
  await ok(
    (await pg.getByRole('columnheader').allInnerTexts()).at(-1) === '표시한 일' &&
      (await pg.getByRole('cell', { name: '2. 새 메뉴를 내놓음 (2026.09.24)' }).count()) === 1,
    'as a table: what was done too',
  );
  await show('default', 360, 'alone', 'thin', { view: 'table' });
  await ok(
    (await pg.getByRole('columnheader').allInnerTexts()).at(-1) === '합계' &&
      (await pg.getByRole('row').count()) === 13,
    'as a table: every part and the whole',
  );
  await ask('plain()');
  await ok(
    async () => (await ask<Marks>('marks()')).words === 2,
    'in plain HTML the marks find their places too',
  );
  await pg.close();
}

async function onPhone() {
  const phone = await open(390, 844, { hasTouch: true, isMobile: true });
  for (const look of LOOKS) {
    await phone.show(look, 326, 'alone', 'thin');
    const names = await phone.ask<Names>('names()');
    await ok(
      names.n === 7 && !names.meet && !names.out && names.over && names.swatches === 6,
      `${look}, phone: the names are a legend over the chart ${JSON.stringify(names)}`,
    );
    for (const kind of ['alone', 'line']) {
      await phone.show(look, 326, kind, 'few');
      const few = await phone.ask<Marks>('marks()');
      await phone.show(look, 326, kind, 'many');
      const many = await phone.ask<Marks>('marks()');
      await ok(
        clear(few) &&
          clear(many) &&
          (few.beside ? few.words : few.listed) === 2 &&
          many.listed === 4 &&
          !many.words,
        `${look}, phone, ${kind}: marks ${JSON.stringify([few, many])}`,
      );
    }
  }
  for (const look of LOOKS)
    for (const by of [1000, 300000]) {
      await phone.show(look, 326, 'range', by);
      const range = await phone.ask<{ words: string[]; meet: number; out: number; wide: boolean }>(
        'ends()',
      );
      await ok(
        range.words.map((w) => w.split(' ')[0]).join() === '높으면,예상,낮으면' &&
          !range.meet &&
          !range.out &&
          !range.wide,
        `${look}, phone: a range ${by * 5} wide each way says its three ends ${JSON.stringify(range)}`,
      );
    }
  const line = (await phone.pg.locator('.ui-line-chart__plot').boundingBox())!;
  await phone.pg.touchscreen.tap(line.x + (line.width * 8) / 11, line.y + 5);
  await ok(
    async () =>
      (await phone.ask<string[]>('tip()')).join() ===
      '2026.09 예상 8,000,000원\n높으면 8,600,000원\n낮으면 7,400,000원',
    'a month to come says all three on a tap',
  );
  await ok(
    await phone.ask<boolean>(
      `all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).every((t) => box(t).l >= 0 && box(t).r <= innerWidth)`,
    ),
    'on the screen as well',
  );
  await phone.show('default', 326, 'layers', false);
  await phone.pg.locator('.ui-line-chart__marks b').nth(2).tap();
  await ok(
    async () => (await phone.ask<string[]>('tip()')).join() === '2026.10.07\n값을 내림',
    'a mark says its words on a tap',
  );
  await phone.show('default', 326, 'alone', 'few');
  const small = (await phone.pg.locator('.ui-line-chart__plot').boundingBox())!;
  await phone.pg.touchscreen.tap(small.x + (small.width * 5) / 11, small.y + small.height / 2);
  await ok(
    async () => (await phone.ask<string[]>('tip()')).join().startsWith('2026.06\n합계'),
    'said on a tap',
  );
  await ok(
    await phone.ask<boolean>(
      `all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9).every((t) => box(t).l >= 0 && box(t).r <= innerWidth)`,
    ),
    'and all of it is on the screen',
  );
  await phone.pg.close();
}

async function inHighContrast() {
  const forced = await open(900, 600, { forcedColors: 'active' });
  await forced.show('default', 560, 'alone', 'thin');
  const grounds = await forced.ask<string[]>(
    `all('.ui-stacked-areas__area').map((a) => { const s = getComputedStyle(a, '::before'); return getComputedStyle(a).backgroundColor + (s.content === 'none' ? '' : s.backgroundColor + s.maskImage); })`,
  );
  await ok(
    new Set(grounds).size === 6 && !grounds.some((g) => g.startsWith('rgba(0, 0, 0, 0)')),
    'high contrast: six layers, told apart by their patterns',
  );
  await forced.pg.close();
}
async function weeksOnly(widths: number[], width: number, more = {}) {
  const page = await open(width, 900, more);
  await inWeeks(page, widths);
  await page.pg.close();
}
async function inLowPlaces(width: number, wide: number, more = {}) {
  const { pg, ask, show } = await open(width, 900, more);
  const long = '장부를 잃어버려서 알 수 없음';
  const gaps: string[] = [];
  for (const [n, reason] of [
    [36, long],
    [12, long],
    [12, '쉼'],
  ]) {
    await show('default', wide, 'gap', n, reason);
    gaps.push(await ask<string>('gap()'));
  }
  const wants = ['left out', wide > 1000 ? 'whole' : 'left out', 'whole'];
  await ok(gaps.join() === wants.join(), `${width}: words over a gap of a month: ${gaps}`);
  for (const look of LOOKS)
    for (const [high, n] of [
      [240, 4],
      [240, 6],
      [210, 6],
    ]) {
      await show(look, wide, 'under', high, n);
      const low = await ask<{ over: number; cut: number; plot: number }>('under()');
      await ok(
        low.over <= 0 && !low.cut && low.plot >= 88,
        `${look}, ${width}: ${n} names under a chart ${high} high ${JSON.stringify(low)}`,
      );
    }
  await pg.close();
}
await Promise.all([
  onPc(),
  inLowPlaces(1160, 1100),
  inLowPlaces(390, 326, { hasTouch: true, isMobile: true }),
  onPhone(),
  inHighContrast(),
  weeksOnly([1160, 560], 1200),
  weeksOnly([326], 390, { hasTouch: true, isMobile: true }),
]);

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
