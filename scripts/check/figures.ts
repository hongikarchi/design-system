// The charts in the place they are given: `line-chart`, `column-chart`, `rank-bars` and `split-bar` (#656), as the React
// components and the first two also as the registry's markup wired by UI.init.
//   height="fill": each ends where the place under the panel's head does, in a high one and a lower one, and in one far
//     too low keeps a height that can be read; a month answers to the pointer over the whole height
//   the names of the months: all in full where there is room, short where there is less, then every other one; none
//     touches the next, also with two years of months and in a chart that begins with a month of two figures
//   the forecast: reached from the current month by the arrows and by a tap, and it says 예상 where it is pointed at;
//     the amount of the current month stands clear of both lines, their dots, the target and the words at the end, in
//     narrow and wide charts, with one month to come and with steep lines, or is left out and still said by its dot
//   the words of the target stand clear of the lines, the dots and the other words too, also with no forecast; where no
//     place is free they are there all the same, on the panel's ground, over what runs there
//   several series: one mark a month, which says them all by the arrows and by a tap, and each has a pattern of its own,
//     also in high contrast; the names of the months stand under a chart with a value axis
//   a month that is not known has a dash, and says why; past twelve months the years stand under the names
//   split-bar: no two of twelve parts look alike, and what is off its target is as red as the look's danger (#657)
//   view="table": every month and every amount of the chart in it, reached by Tab, in a narrow place too; it scrolls by
//     the arrow keys where it is higher or wider than that (#749)
//   an amount below zero runs to the left of the line at zero, and the others from it to the right
//   node scripts/check/figures.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/tokens/ui/themes/neobrutalism.css';
import { Box } from './src/components/box/Box';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { LineChart } from './src/components/line-chart/LineChart';
import { RankBars } from './src/components/rank-bars/RankBars';
import { SplitBar } from './src/components/split-bar/SplitBar';
import exported from './src/lib/catalog/markup.json';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const months = (n, from = 0) => Array.from({ length: n }, (_, i) => ({
  month: (2026 + Math.floor((from + i) / 12)) + '-' + String(((from + i) % 12) + 1).padStart(2, '0'),
  value: 1e6 + ((i * 37) % 11) * 1e5,
}));
const rows = [['묘목', 60], ['흙', 25], ['호스', -15], ['울타리', -40]].map(([label, value]) => ({ label, value }));
const charts = {
  line: (p, n = 12, from = 0) => <LineChart label="돈" points={months(n, from).map((m, i) => ({ ...m, forecast: i > n - 4 }))} target={15e5} {...p} />,
  ahead: (p, values, to) => <LineChart label="돈" points={months(values.length).map((m, i) => ({ ...m, value: values[i] * 1e4, forecast: i >= values.length - to }))} target={12e6} {...p} />,
  several: (p, n = 12) => <ColumnChart label="돈" axis series={['묘목', '흙', '호스'].map((name, k) => ({ name, points: months(n).map((m, i) => (k === 2 && i === 3 ? { ...m, value: null, reason: '영수증을 잃어버림' } : { ...m, value: (m.value * (i === 5 ? -1 : 1)) / (k + 1) })) }))} {...p} />,
  twelve: () => <SplitBar label="돈" parts={Array.from({ length: 12 }, (_, i) => ({ label: '몫 ' + i, value: 5, target: 10, off: i === 0 }))} />,
  column: (p, n = 12, from = 0) => <ColumnChart label="돈" points={months(n, from)} {...p} />,
  tableOf: (p, name) => charts[name]({ ...p, view: 'table' }),
  rank: (p) => <RankBars rows={rows} {...p} />,
  split: (p) => <SplitBar label="돈" parts={rows.slice(0, 2)} {...p} />,
};
const root = createRoot(document.querySelector('#app'));
const place = document.querySelector('#place');
const at = (width, height) => Object.assign(place.style, { width: width + 'px', height: height ? height + 'px' : '' });
window.show = (name, width, height, ...more) => {
  at(width, height);
  const chart = charts[name](height ? { height: 'fill' } : {}, ...more);
  flushSync(() => root.render(<Box title="돈" content="text">{chart}</Box>));
};
window.still = (id, key, value, width, height) => {
  at(width, height);
  flushSync(() => root.render(null));
  const app = document.querySelector('#still');
  app.innerHTML = exported.components.find((c) => c.id === id).variants.find((v) => v.changed[key] === value).html;
  UI.init(app);
};
window.empty = () => (document.querySelector('#still').innerHTML = '');
const box = (el) => el.getBoundingClientRect();
window.foot = () => {
  const chart = document.querySelector('[data-height=fill]');
  const last = [...chart.querySelectorAll('[class$=__months], li')].at(-1);
  const inside = chart.closest('.ui-box__content') ?? place;
  return {
    left: box(inside).bottom - parseFloat(getComputedStyle(inside).paddingBottom) - box(chart).bottom,
    over: Math.max(0, box(last).bottom - box(chart).bottom),
    high: box(chart).height,
  };
};
/* what the amount of the current month runs into: the lines as they are drawn, the dots, the target and other words */
window.into = () => {
  const plot = document.querySelector('.ui-line-chart__plot');
  const amount = plot.querySelector('.ui-line-chart__end[data-side]');
  if (getComputedStyle(amount).visibility === 'hidden') return 'left out';
  const r = box(amount);
  const words = { left: r.left, right: r.right, top: r.top + 4, bottom: r.bottom - 4 };
  const meets = (b) => b.left < words.right && words.left < b.right && b.top < words.bottom && words.top < b.bottom;
  const hit = [];
  for (const path of plot.querySelectorAll('path')) {
    const on = path.getScreenCTM();
    const long = path.getTotalLength();
    for (let i = 0; i <= 600; i++) {
      const p = path.getPointAtLength((long * i) / 600).matrixTransform(on);
      if (meets({ left: p.x - 1, right: p.x + 1, top: p.y - 1, bottom: p.y + 1 })) { hit.push('a line'); break; }
    }
  }
  if ([...plot.querySelectorAll('[role=img]')].some((d) => meets(box(d)))) hit.push('a dot');
  const target = plot.querySelector('.ui-line-chart__target');
  const said = document.createRange();
  said.selectNodeContents(target);
  if (meets(box(target)) && (meets(box(said)) || meets({ ...box(target).toJSON(), [target.dataset.side === 'above' ? 'top' : 'bottom']: box(target)[target.dataset.side === 'above' ? 'bottom' : 'top'] }))) hit.push('the target');
  const end = document.querySelector('.ui-line-chart__end[data-forecast]');
  if (end && meets(box(end))) hit.push('the end');
  if (words.left < box(plot).left - 1 || words.right > box(plot.parentElement).right + 1) hit.push('the edge');
  return hit.join() || 'free';
};
/* what the words of the target run into, and whether they have a ground of their own, over whatever is there */
window.goal = () => {
  const plot = document.querySelector('.ui-line-chart__plot');
  const target = plot.querySelector('.ui-line-chart__target');
  const said = document.createRange();
  said.selectNodeContents(target.querySelector('span') ?? target);
  const r = box(said);
  const words = { left: r.left, right: r.right, top: r.top + 3, bottom: r.bottom - 3 };
  const meets = (b) => b.left < words.right && words.left < b.right && b.top < words.bottom && words.top < b.bottom;
  const hit = [];
  for (const path of plot.querySelectorAll('path')) {
    const on = path.getScreenCTM();
    const long = path.getTotalLength();
    for (let i = 0; i <= 2000; i++) {
      const p = path.getPointAtLength((long * i) / 2000).matrixTransform(on);
      if (meets({ left: p.x - 1, right: p.x + 1, top: p.y - 1, bottom: p.y + 1 })) { hit.push('a line'); break; }
    }
  }
  if ([...plot.querySelectorAll('[role=img]')].some((d) => meets(box(d)))) hit.push('a dot');
  if ([...document.querySelectorAll('.ui-line-chart__end')].some((e) => getComputedStyle(e).visibility !== 'hidden' && meets(box(e)))) hit.push('an amount');
  if (words.left < box(plot).left - 1 || words.right > box(plot).right + 1) hit.push('the edge');
  const own = target.querySelector('span');
  const ground = own && getComputedStyle(own).backgroundColor;
  const shown = !!r.width && getComputedStyle(target).visibility === 'visible';
  return { shown, hit: hit.join(), ground: !!own && ground === getComputedStyle(document.querySelector('.ui-box')).backgroundColor };
};
/* each month pointed at near the head and at the foot of the chart: how many say another month, or nothing */
window.missed = () => {
  const chart = document.querySelector('.ui-line-chart, .ui-column-chart');
  const plot = box(chart.querySelector('[class$=__plot]'));
  return [...chart.querySelectorAll('[role=img]')].filter((m) =>
    [plot.top + 3, plot.bottom - 3].some((y) => document.elementFromPoint(box(m).x + box(m).width / 2, y) !== m)).length;
};
/* the names as they are seen (one that is cut away is not hit), and the least room between two of them */
window.names = () => {
  const marks = document.querySelectorAll('[role=img]');
  marks.forEach((m) => (m.style.pointerEvents = 'none')); // each answers over its name too
  const seen = [...document.querySelectorAll('[class$=__months] > span')].flatMap((s) => {
    const month = s.querySelector('i');
    const whole = parseFloat(getComputedStyle(month).fontSize) > 0;
    const words = document.createRange();
    words.selectNodeContents(whole ? s : s.firstChild);
    const at = box(words);
    if (!document.elementsFromPoint(at.x + at.width / 2, at.y + at.height / 2).includes(s)) return [];
    return [{ words: s.firstChild.data + (whole ? '월' : ''), box: box(words) }];
  });
  return { words: seen.map((s) => s.words).join(' '), room: Math.min(...seen.slice(1).map((s, i) => s.box.left - seen[i].box.right)) };
};
`;
const file = await bundled(app);

const { ok, end } = checks();
const b = await launch();
const page = await b.newPage({ viewport: { width: 1000, height: 900 }, hasTouch: true });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.setContent(
  '<!doctype html><html lang="ko"><body class="ui-page"><div id="place" style="margin: 20px"><div id="app" style="display: contents"></div><div id="still" style="height: 100%"></div></div></body></html>',
);
await page.addStyleTag({
  content: file('.css') + '#place > #still:empty { display: none } .ui-box { height: 100% }',
});
await page.addScriptTag({ content: file('.js') });

const foot = () => page.evaluate<{ left: number; over: number; high: number }>('foot()');
const missed = () => page.evaluate<number>('missed()');
const names = () => page.evaluate<{ words: string; room: number }>('names()');
const near = (n: number) => Math.abs(n) < 1;

for (const name of ['line', 'column', 'rank', 'split']) {
  for (const high of [560, 260]) {
    await page.evaluate(`show('${name}', 420, ${high})`);
    const at = await foot();
    await ok(
      near(at.left) && near(at.over),
      `${name}: it fills a place ${high} high (${JSON.stringify(at)})`,
    );
    if (name === 'line' || name === 'column')
      await ok((await missed()) === 0, `${name}, ${high} high: each month answers over its height`);
  }
  await page.evaluate(`show('${name}', 420, 60)`);
  const { high, over } = await foot();
  await ok(high >= 90 && near(over), `${name}: far too low a place leaves it readable (${high})`);
}
for (const id of ['line-chart', 'column-chart']) {
  await page.evaluate(`still('${id}', 'height', 'fill', 420, 300)`);
  const at = await foot();
  await ok(near(at.left) && near(at.over), `${id}, plain: it fills its place`);
  await ok((await missed()) === 0, `${id}, plain: each month answers over its height`);
}
await page.evaluate('empty()');

const all = Array.from({ length: 12 }, (_, i) => i + 1);
const full = all.map((n) => `${n}월`).join(' ');
const short = all.map((n) => (n === 1 || n === 12 ? `${n}월` : n)).join(' ');
for (const name of ['line', 'column']) {
  for (const [width, words] of [
    [700, full],
    [358, short],
  ] as const) {
    await page.evaluate(`show('${name}', ${width})`);
    const at = await names();
    await ok(at.words === words, `${name}, ${width} wide: ${at.words}`);
  }
  for (const [width, n, from] of [
    [358, 12, 0],
    [240, 12, 0],
    [358, 12, 9],
    [560, 24, 3],
    [358, 24, 3],
  ]) {
    await page.evaluate(`show('${name}', ${width}, 0, ${n}, ${from})`);
    const at = await names();
    await ok(
      at.room > 0 && at.words.split(' ').length >= 3,
      `${name}, ${n} months, ${width} wide: no name touches the next (${at.room.toFixed(1)}: ${at.words})`,
    );
  }
}

const painted = () =>
  page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
for (const [what, values, ahead, leftOut] of [
  ['three to come', [820, 860, 790, 910, 880, 940, 990, 960, 1020, 980, 1040, 1090], 3, 0],
  ['one to come', [820, 860, 790, 910, 880, 940, 990, 960, 1020, 980, 1040, 1090], 1, 0],
  ['one to come, level', [820, 860, 790, 910, 880, 940, 990, 960, 990, 1010, 1040, 1050], 1, 0],
  ['steep up', [300, 310, 320, 330, 340, 350, 360, 700, 1100, 1500, 1900, 2300], 3, 1],
  ['steep down', [2300, 2280, 2260, 2240, 2220, 2200, 1800, 1400, 1000, 700, 500, 300], 3, 0],
  ['a peak', [300, 320, 310, 330, 320, 340, 330, 350, 1900, 340, 350, 360], 3, 0],
  ['a hollow', [1900, 1880, 1890, 1870, 1880, 1860, 1870, 1850, 300, 1840, 1850, 1860], 3, 0],
  ['up and down', [900, 1500, 900, 1500, 900, 1500, 900, 1500, 1200, 900, 1500, 900], 3, 3],
] as const) {
  let out = 0;
  let over = 0;
  for (const [width, high] of [
    [240, 0],
    [358, 0],
    [358, 420],
    [700, 0],
    [1200, 300],
  ]) {
    await page.evaluate(`show('ahead', ${width}, ${high}, ${JSON.stringify(values)}, ${ahead})`);
    await painted();
    const into = await page.evaluate<string>('into()');
    if (into === 'left out') out++;
    await ok(
      into === 'free' || into === 'left out',
      `${what}, ${width} by ${high || 'its own'}: the amount of the current month runs into nothing (${into})`,
    );
    for (const to of [0, ahead]) {
      await page.evaluate(`show('ahead', ${width}, ${high}, ${JSON.stringify(values)}, ${to})`);
      await painted();
      const goal = await page.evaluate<{ shown: boolean; hit: string; ground: boolean }>('goal()');
      if (goal.ground) over++;
      await ok(
        goal.shown && (!goal.hit || (goal.ground && goal.hit === 'a line')),
        `${what}, ${width} by ${high || 'its own'}, ${to} to come: the words of the target can be read (${JSON.stringify(goal)})`,
      );
    }
  }
  await ok(
    over <= (what === 'up and down' ? 8 : 2), // at 240 the plot is hardly wider than the words
    `${what}: they lie over a line only where no place is free (${over} of 10)`,
  );
  await ok(out <= leftOut, `${what}: it is left out only where no place is free (${out} of 5)`);
}
const spoken = await page.evaluate<string>(
  "document.querySelector('.ui-line-chart__dot[data-now]').getAttribute('aria-label')",
);
await ok(spoken === '2026.09 12,000,000', `its dot says it all the same (${spoken})`);
await page.evaluate("show('line', 358); still('line-chart', 'forecast', 'true', 358)");
await painted();
const placed = await page.evaluate<string>(
  "document.querySelector('.ui-line-chart__end[data-side]').style.getPropertyValue('--_shown')",
);
await ok(placed === 'visible', 'plain: the amount finds its place too');
await page.evaluate('empty()');

/* the year or the month that begins under the names stays in the chart */
for (const [what, n, from, width] of [
  ['column', 24, 3, 358],
  ['column', 24, 2, 700],
  ['column', 18, 0, 280],
  ['line', 24, 3, 358],
] as const) {
  await page.evaluate(`show('${what}', ${width}, 0, ${n}, ${from})`);
  const out = await page.evaluate<number>(`(() => {
    const edge = document.querySelector('.ui-${what}-chart').getBoundingClientRect();
    return Math.max(...[...document.querySelectorAll('[class$=__periods] > span')].map((s) => {
      const at = s.getBoundingClientRect();
      return Math.max(edge.left - at.left, at.right - edge.right);
    }));
  })()`);
  await ok(out < 0.5, `${what}, ${n} months, ${width} wide: the years stay inside (${out} over)`);
}

/* the forecast by keys and by a tap */
const said = () =>
  page.evaluate<string>(
    "[...document.querySelectorAll('.ui-tooltip')].filter((t) => getComputedStyle(t).opacity === '1').map((t) => t.textContent).join()",
  );
for (const how of ['React', 'plain']) {
  await page.evaluate(
    how === 'React'
      ? "show('line', 420)"
      : "show('line', 420); still('line-chart', 'forecast', 'true', 420)",
  );
  const dots = page.locator('.ui-line-chart__dot');
  await page.locator('[tabindex="0"][role=img]').focus();
  await ok(
    async () => /^2026\.09 [\d,]+/.test(await said()),
    `${how}: the current month has the focus`,
  );
  await page.keyboard.press('ArrowRight');
  await ok(
    async () => /^2026\.10 예상 /.test(await said()),
    `${how}: the arrow goes on to the forecast`,
  );
  await dots.last().tap();
  await settled(page);
  await ok(async () => /2026\.12 예상 /.test(await said()), `${how}: a tap says it too`);
}

/* several series, a value axis and more than a year */
await page.evaluate('empty()');
for (const [n, high] of [
  [12, 420],
  [18, 420],
  [18, 260],
] as const) {
  await page.evaluate(`show('several', 420, ${high}, ${n})`);
  const at = await foot();
  await ok(
    near(at.left) && near(at.over),
    `several, ${n} months: it fills a place ${high} high (${JSON.stringify(at)})`,
  );
}
const order = await page.evaluate<string>(`(() => {
  const of = (part) => document.querySelector('.ui-column-chart__' + part).getBoundingClientRect();
  const parts = ['legend', 'plot', 'months', 'periods'];
  return parts.filter((p, i) => i && of(p).top < of(parts[i - 1]).bottom - 1).join();
})()`);
await ok(
  order === '',
  `the names, the columns, the months and the years stand in this order ${order}`,
);
await page.evaluate("show('several', 358)");
await page.locator('[tabindex="0"][role=img]').focus();
await page.keyboard.press('Home');
await ok(
  async () => /^2026\.01\n묘목 [\d,.]+\n흙 [\d,.]+\n호스 [\d,.]+$/.test(await said()),
  'several: the arrows say every amount of a month',
);
await page.locator('.ui-column-chart__column').nth(3).tap();
await settled(page);
await ok(
  async () => /^2026\.04[^]*호스 모름: 영수증을 잃어버림$/.test(await said()),
  'several: a tap says why a month is not known',
);
const inView = await page.evaluate<boolean>(
  "[...document.querySelectorAll('.ui-tooltip')].filter((t) => getComputedStyle(t).opacity === '1').every((t) => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width <= 200; })",
);
await ok(inView, 'several: what it says stands in the window');
const alike = (parts: string) =>
  page.evaluate<number>(`(() => {
    const looks = [...document.querySelectorAll('${parts}')].map((x) => { const s = getComputedStyle(x), over = getComputedStyle(x, '::before'); return [s.backgroundColor, over.content, over.backgroundColor, over.maskImage].join(); });
    return looks.length - new Set(looks).size;
  })()`);
for (const contrast of ['none', 'active'] as const) {
  await page.emulateMedia({ forcedColors: contrast });
  await page.evaluate("show('several', 420)");
  const same = await alike('.ui-column-chart__swatch');
  await ok(same === 0, `high contrast ${contrast}: each series looks its own way (${same} alike)`);
  await page.evaluate("show('twelve', 420)");
  const parts = await alike('.ui-split-bar__swatch');
  await ok(parts === 0, `high contrast ${contrast}: no two of twelve parts look alike (${parts})`);
}
await page.emulateMedia({ forcedColors: 'none' });
for (const [theme, role] of [
  ['', '--color-warn'],
  ['neobrutalism', '--color-danger'],
] as const) {
  const [is, wants] = await page.evaluate<string[]>(`(() => {
    document.documentElement.dataset.theme = '${theme}';
    const off = document.querySelector('.ui-split-bar__target[data-off]');
    const is = getComputedStyle(off).color;
    off.style.color = 'var(${role})';
    const wants = getComputedStyle(off).color;
    off.style.color = '';
    return [is, wants];
  })()`);
  await ok(is === wants, `${theme || 'default'}: what is off its target has ${role} (${is})`);
}
await page.evaluate("document.documentElement.dataset.theme = ''");
for (const [name, series] of [
  ['line', 1],
  ['column', 1],
  ['several', 3],
] as const) {
  await page.evaluate(`show('${name}', 358)`);
  const said = await page
    .locator('.ui-box [role=img]')
    .evaluateAll((all) => all.map((x) => x.getAttribute('aria-label') ?? ''));
  await page.evaluate(`show('tableOf', 358, 0, '${name}')`);
  await page.evaluate('document.activeElement.blur()');
  await page.keyboard.press('Tab');
  const at = await page.evaluate<{
    rows: string[][];
    held: boolean;
    name: string;
    out: number;
  }>(`(() => {
    const table = document.querySelector('.ui-box table');
    const held = document.activeElement.contains(table) || document.activeElement === table;
    return { held, name: document.activeElement.getAttribute('aria-label') ?? '',
      out: document.documentElement.scrollWidth - innerWidth,
      rows: [...table.querySelectorAll('tbody tr')].map((r) => [...r.cells].map((c) => c.textContent.trim())) };
  })()`);
  const months = at.rows.slice(0, 12);
  const lost = months.filter((row, i) => row.some((words) => !said[i]?.includes(words)));
  await ok(
    at.held && at.name.startsWith('돈'),
    `${name} as a table: Tab reaches it, named as the chart (${at.name})`,
  );
  await ok(
    said.length === 12 && !lost.length && months.every((row) => row.length === series + 1),
    `${name} as a table: it has what the mark of each month says (${JSON.stringify(lost)})`,
  );
  await ok(at.out <= 0, `${name} as a table: it stays inside a narrow place`);
}
await page.evaluate("show('rank', 420)");
const sides = await page.evaluate<string>(`(() => {
  const bars = [...document.querySelectorAll('.ui-rank-bars__bar')].map((x) => x.getBoundingClientRect());
  const zero = bars[0].left;
  return bars.map((x) => (Math.abs(x.left - zero) < 1 ? 'right' : Math.abs(x.right - zero) < 1 ? 'left' : 'off')).join();
})()`);
await ok(sides === 'right,right,left,left', `below zero to the left of one line (${sides})`);
await ok(!errs.length, `no script errors ${errs.join(' | ')}`);
await b.close();
process.exit(end() ? 0 : 1);
