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
//   split-bar: no two of twelve parts look alike, and what is off its target is as red as the look's danger (#657); the
//     rest looks another way than the parts, there and in column-chart (#836)
//   view="table": every month and every amount of the chart in it, reached by Tab, in a narrow place too; it scrolls by
//     the arrow keys where it is higher or wider than that (#749)
//   a long name is never cut, so two that begin alike read apart: in rank-bars it takes the room beside the amount down to
//     a quarter for the bar, then a second line, in split-bar and over the columns of several series too (#795)
//   a month to come and one that is not finished look their own way, in high contrast too, with their words over the chart,
//     by the arrows and in the table (#795)
//   the patterns are drawn on a page that refuses pictures written as data: (#795)
//   an amount below zero runs to the left of the line at zero, and the others from it to the right
//   every chart part with words on its marks, as a component and in plain HTML, at the very edge of a phone's page and of a
//     wide one: the page is no wider than the window, at rest and with the first and the last mark focused, and the words
//     stay inside the chart (#796)
//   a sum inside the range it was expected in, and columns that are no months: their words apart, in narrow places too (#821)
//   the words under a linear meter's mark end at it and never meet those at the end, and with two sides the fill begins at
//     the line at zero (#820)
//   months that are pressed: a press, a tap and Enter choose one, seen by its strip, one stop of the Tab key, as large as
//     without, the patterns of the chosen one still there in high contrast (#836)
//   every chart is one stop of the Tab key, also when its values change after the arrows went to its first or last mark,
//     and the numbers in a plot are another: the mark one left, or where it is gone the one a new chart starts with (#844)
//   node scripts/check/figures.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { cloneElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/tokens/ui/themes/neobrutalism.css';
import './src/lib/ui/behaviours';
import { BeforeAfter } from './src/components/before-after/BeforeAfter';
import { Box } from './src/components/box/Box';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { DotMap } from './src/components/dot-map/DotMap';
import { HeatGrid } from './src/components/heat-grid/HeatGrid';
import { LimitDots } from './src/components/limit-dots/LimitDots';
import { LineChart } from './src/components/line-chart/LineChart';
import { MiniChart } from './src/components/mini-chart/MiniChart';
import { RankBars } from './src/components/rank-bars/RankBars';
import { SeatSquares } from './src/components/seat-squares/SeatSquares';
import { CountDots } from './src/components/count-dots/CountDots';
import { DotRows } from './src/components/dot-rows/DotRows';
import { ShareRings } from './src/components/share-rings/ShareRings';
import { ShareTiles } from './src/components/share-tiles/ShareTiles';
import { SlopeChart } from './src/components/slope-chart/SlopeChart';
import { SplitBar } from './src/components/split-bar/SplitBar';
import { StackedAreas } from './src/components/stacked-areas/StackedAreas';
import { StepFlow } from './src/components/step-flow/StepFlow';
import { SwingBars } from './src/components/swing-bars/SwingBars';
import { WaterfallChart } from './src/components/waterfall-chart/WaterfallChart';
import exported from './src/lib/catalog/markup.json';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const months = (n, from = 0) => Array.from({ length: n }, (_, i) => ({
  month: (2026 + Math.floor((from + i) / 12)) + '-' + String(((from + i) % 12) + 1).padStart(2, '0'),
  value: 1e6 + ((i * 37) % 11) * 1e5,
}));
const rows = [['묘목', 60], ['흙', 25], ['호스', -15], ['울타리', -40]].map(([label, value]) => ({ label, value }));
const long = ['서울 강남구 테헤란로 일대 가로수 정비와 보식', '서울 강남구 테헤란로 일대 가로수 정비와 전정', '흙'];
const coming = (n) => months(n).map((m, i) => ({ ...m, unfinished: i === n - 3, forecast: i > n - 3 }));
const charts = {
  rankLong: (p) => <RankBars rows={long.map((label, i) => ({ label, value: [9220000, 6400000, 860000][i] }))} unit="원" {...p} />,
  splitLong: (p) => <SplitBar label="돈" parts={long.map((label, i) => ({ label, value: [9220000, 6400000, 860000][i], target: 30 }))} unit="원" {...p} />,
  severalLong: (p) => <ColumnChart label="돈" axis series={long.map((name) => ({ name, points: coming(6) }))} {...p} />,
  coming: (p) => <ColumnChart label="돈" unit="원" points={coming(12)} {...p} />,
  line: (p, n = 12, from = 0) => <LineChart label="돈" points={months(n, from).map((m, i) => ({ ...m, forecast: i > n - 4 }))} target={15e5} {...p} />,
  ahead: (p, values, to) => <LineChart label="돈" points={months(values.length).map((m, i) => ({ ...m, value: values[i] * 1e4, forecast: i >= values.length - to }))} target={12e6} {...p} />,
  several: (p, n = 12) => <ColumnChart label="돈" axis series={['묘목', '흙', '호스'].map((name, k) => ({ name, points: months(n).map((m, i) => (k === 2 && i === 3 ? { ...m, value: null, reason: '영수증을 잃어버림' } : { ...m, value: (m.value * (i === 5 ? -1 : 1)) / (k + 1) })) }))} {...p} />,
  press: (p) => charts.several({ ...p, onSelect: (month) => (window.picked = month) }, 6),
  rest: () => <><ColumnChart label="돈" series={[{ name: '묘목', points: months(3) }, { name: '그 밖', category: 'rest', points: months(3) }]} /><SplitBar label="돈" height="fill" parts={[{ label: '묘목', value: 5 }, { label: '흙', value: 4 }, { label: '그 밖', value: 1, category: 'rest' }]} /><SplitBar label="돈" parts={[{ label: '묘목', value: 5, category: 3 }, { label: '그 밖', value: 1, category: 'rest' }]} /></>,
  twelve: () => <SplitBar label="돈" parts={Array.from({ length: 12 }, (_, i) => ({ label: '몫 ' + i, value: 5, target: 10, off: i === 0 }))} />,
  column: (p, n = 12, from = 0) => <ColumnChart label="돈" points={months(n, from)} {...p} />,
  sum: (p, known) => <LineChart label="합" unit="원" zero rangeWords={{ high: '한 번씩 더', low: '그대로' }} points={[-42, -51, -38, -24, 6, 11, 38, 47, 60, 68, 75, 90].map((v, i) => ({ month: months(12)[i].month, value: i < known ? v * 1e5 : null, low: (i * 11 - 55 - i) * 1e5, high: (i * 13 - 42) * 1e5 }))} {...p} />,
  named: (p, names, axis) => <ColumnChart label="양" unit="건" axis={axis} things={names.map((name, i) => ({ name, value: [1240, 862, -431, 118, 1012, 77, 640][i % 7], mark: i === 4 }))} {...p} />,
  tableOf: (p, name) => charts[name]({ ...p, view: 'table' }),
  rank: (p) => <RankBars rows={rows} {...p} />,
  split: (p) => <SplitBar label="돈" parts={rows.slice(0, 2)} {...p} />,
};
const named = rows.map((r) => ({ name: r.label, value: r.value }));
const sold = [['이름이 길어서 한 줄에 다 들어가지 않는 물건', 4200000], ['흙', 3100000], ['호스', 900000], ['울타리', 60000], ['열쇠', 9000]].map(([name, value]) => ({ name, value }));
const edges = {
  'before-after': <BeforeAfter label="손님" unit="명" before={{ name: '문을 일찍 열기 전', times: months(8) }} after={{ name: '일찍 연 뒤', times: months(8, 8) }} />,
  'column-chart': charts.coming({}),
  'count-dots': <CountDots label="온 사람" groups={[{ name: '처음 온 사람', value: 14, change: '지난달보다 5명 많음' }, { name: '취소한 사람', value: 43, crossed: true }]} />,
  'dot-rows': <DotRows label="물건마다 준 점수" unit="점" max={100} target={80} things={long.map((name, i) => ({ name, value: [100, null, 0][i], reason: '다섯 명만 답함' }))} />,
  'dot-map': <DotMap label="화분" x={{ name: '한 달에 팔린 수', unit: '개' }} y={{ name: '하나를 팔고 남는 돈', unit: '원' }} dots={sold.map((s, i) => ({ name: s.name, x: i * 20, y: s.value }))} />,
  'heat-grid': <HeatGrid label="잔" corner="요일" unit="잔" columns={['9시', '10시', '11시']} rows={['월', '화'].map((name) => ({ name, values: [1, { value: null, reason: '기계가 멈추어 세지 못함' }, 30] }))} />,
  'limit-dots': <LimitDots label="기다린 시간" unit="분" limit={{ over: 30, words: '한도' }} times={[12, 41, 18, 35].map((value, i) => ({ date: '2026-03-0' + (i + 1), value, name: '정기 점검' }))} />,
  'line-chart': charts.line({}),
  'mini-chart': <MiniChart label="달마다 온 손님" unit="명" points={months(12)} />,
  'rank-bars': charts.rankLong({}),
  'seat-squares': <SeatSquares label="자리" of={14} taken={11} held={1} />,
  'share-rings': <ShareRings label="다시 온 사람" groups={long.map((name, i) => ({ name, of: [9, 120, 60][i], value: [7, 50, null][i], reason: '출석부를 잃어버림' }))} />,
  'share-tiles': <ShareTiles label="쓴 돈" unit="원" parts={sold} />,
  'slope-chart': <SlopeChart label="판 돈" unit="원" times={['4월', '5월']} things={sold.map((s) => ({ name: s.name, before: s.value, after: s.value * 1.2 }))} />,
  'split-bar': charts.splitLong({}),
  'stacked-areas': <StackedAreas label="판 것" unit="원" parts={long.map((name) => ({ name, points: months(12) }))} />,
  'step-flow': <StepFlow label="온 사람" unit="명" steps={sold.slice(0, 4).map((s, i) => (i === 3 ? { ...s, value: null, reason: '집계가 아직 끝나지 않음' } : s))} />,
  'swing-bars': <SwingBars label="남는 돈" unit="만원" rows={named.map((r) => ({ ...r, note: '한 통에 300원 쌈', opposite: -r.value }))} />,
  'waterfall-chart': <WaterfallChart label="빠진 것" unit="만원" rest="남는 돈" whole={{ name: '들어온 돈', value: 210 }} steps={[{ name: '가게 세', value: -96 }, { name: '전기와 물', value: null, reason: '고지서가 안 옴' }, { name: '함께 일하는 사람', value: -139 }]} />,
};
window.parts = Object.keys(edges);
/* a part alone at both edges of the page, as the component and as each of its samples in plain HTML: what goes wrong */
window.edge = async (id) => {
  place.style.cssText = 'margin: 0';
  const still = document.querySelector('#still');
  const two = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const out = new Set();
  const look = async (how, host) => {
    await two();
    const wide = (when) => document.documentElement.scrollWidth > innerWidth && out.add(how + ' ' + when + ': the page is ' + document.documentElement.scrollWidth + ' wide');
    wide('at rest');
    const anchors = [...host.querySelectorAll('.ui-tooltip-anchor')].filter((a) => a.querySelector(':scope > .ui-tooltip') && box(a).width);
    for (const mark of new Set([anchors[0], anchors.at(-1)])) {
      if (!mark) continue;
      if (!mark.hasAttribute('tabindex')) mark.tabIndex = -1;
      mark.focus();
      if (how === 'component') await two(); // the plain one is placed at once
      const tip = mark.querySelector(':scope > .ui-tooltip');
      const t = box(tip), c = box(host.firstElementChild);
      const [left, right] = c.width < 160 ? [0, innerWidth] : [c.left, c.right];
      if (!t.width) out.add(how + ': no words at ' + tip.textContent);
      if (t.left < left - 1 || t.right > right + 1) out.add(how + ': ' + tip.textContent + ' from ' + Math.round(t.left) + ' to ' + Math.round(t.right) + ' of ' + Math.round(right));
      wide('with a mark focused');
      marks++;
      mark.blur();
    }
  };
  let marks = 0;
  still.innerHTML = '';
  flushSync(() => root.render(edges[id]));
  await look('component', document.querySelector('#app'));
  flushSync(() => root.render(null));
  for (const v of exported.components.find((c) => c.id === id).variants) {
    still.innerHTML = v.html;
    UI.init(still);
    await look('plain ' + JSON.stringify(v.changed), still);
  }
  still.innerHTML = '';
  return { marks, out: [...out] };
};
/* charts under the arrow keys, each with values that lose their last mark: those of a product's page that is read again */
const linked = (list) => list.map((one) => ({ ...one, href: '#' }));
const moved = {
  ...edges,
  'line-chart, numbers': <LineChart label="돈" points={months(12)} marks={[2, 5, 9].map((i) => ({ month: months(12)[i].month, words: '배달' }))} />,
  'stacked-areas, numbers': cloneElement(edges['stacked-areas'], { marks: [2, 5, 9].map((i) => ({ month: months(12)[i].month, words: '배달' })) }),
  'column-chart, no month to come': charts.column({}),
  'column-chart, pressed': charts.column({ onSelect: () => {} }),
  'column-chart, things': charts.named({}, ['월', '화', '수', '목', '금']),
  'heat-grid, links': cloneElement(edges['heat-grid'], { rows: ['월', '화', '수'].map((name) => ({ name, values: linked([{ value: 1 }, { value: 2 }, { value: 3 }]) })) }),
  'rank-bars': <RankBars rows={rows.map((r) => ({ ...r, before: 20 }))} beforeLabel="지난달" />,
  'share-tiles, links': cloneElement(edges['share-tiles'], { parts: linked(sold) }),
};
delete moved['split-bar'];
delete moved['seat-squares'];
window.movedParts = Object.keys(moved);
const shorter = (v) => (v?.times ? { ...v, times: v.times.slice(0, -1) } : !Array.isArray(v) || typeof v[0] !== 'object' ? v : v[0].points ? v.map((s) => ({ ...s, points: s.points.slice(0, -1) })) : v.slice(0, -1));
window.marksOf = (numbers) => [...document.querySelectorAll('#app [tabindex]:not(.ui-mini-chart__whole, .ui-share-tiles__list a)')].filter((m) => !!m.closest('.ui-line-chart__marks') === numbers);
/* what is wrong with the stops of a chart after the arrows went \`keys\` and its last mark went away, and came back */
window.restop = (id, keys, held) => {
  const draw = (chart) => flushSync(() => root.render(chart));
  const full = moved[id];
  const less = cloneElement(full, { ...Object.fromEntries(Object.entries(full.props).filter(([k]) => k !== 'before').map(([k, v]) => [k, shorter(v)])) });
  const out = [];
  for (const numbers of [false, true]) {
    if (numbers && !id.endsWith('numbers')) continue;
    const stops = () => marksOf(numbers).filter((m) => m.tabIndex === 0);
    draw(null);
    draw(less);
    const first = marksOf(numbers).indexOf(stops()[0]);
    draw(null);
    draw(full);
    stops()[0].focus();
    for (let i = 0; i < 40; i++) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: keys[i % keys.length], bubbles: true, cancelable: true }));
    const left = document.activeElement;
    if (!held) left.blur();
    for (const [when, chart] of [['less', less], ['again', full]]) {
      draw(chart);
      const now = stops();
      const wants = left.isConnected ? left : when === 'less' ? marksOf(numbers)[first] : now[0];
      const what = (numbers ? 'numbers, ' : '') + when + ': ';
      if (now.length !== 1) out.push(what + now.length + ' stops');
      else if (now[0] !== wants) out.push(what + 'another stop');
      if (held && document.activeElement !== (left.isConnected ? left : document.body)) out.push(what + 'the focus moved');
    }
    document.activeElement.blur();
  }
  return out;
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
/* names that do not show every letter inside their own box or the chart, and how many lines the highest has */
window.cut = (names) => {
  const all = [...document.querySelectorAll(names)];
  const chart = box(document.querySelector('.ui-box__content > *'));
  return {
    cut: all.filter((n) => {
      const words = document.createRange();
      words.selectNodeContents(n);
      const r = box(words);
      return n.scrollWidth > n.clientWidth + 1 || r.width < 1 || r.right > chart.right + 1;
    }).length,
    lines: Math.max(...all.map((n) => { const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; })),
    bar: Math.min(...[...document.querySelectorAll('.ui-rank-bars__track')].map((t) => box(t).width)) / chart.width,
  };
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
  if (target) said.selectNodeContents(target);
  if (target && meets(box(target)) && (meets(box(said)) || meets({ ...box(target).toJSON(), [target.dataset.side === 'above' ? 'top' : 'bottom']: box(target)[target.dataset.side === 'above' ? 'bottom' : 'top'] }))) hit.push('the target');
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
    [plot.top + 3, plot.bottom - 3].some((y) => document.elementFromPoint(box(m).x + box(m).width / 2, y)?.closest('[role=img]') !== m)).length;
};
/* words of a part as they are seen: how many, how many meet, and how many leave the chart */
window.apart = (of) => {
  const chart = box(document.querySelector('.ui-box__content > *'));
  const all = [...document.querySelectorAll(of)].filter((e) => {
    e.style.pointerEvents = 'auto'; // one that is cut away is not hit
    const r = box(e);
    return document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).includes(e);
  }).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return box(r); });
  const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 3 && b.top < a.bottom - 3;
  return { seen: all.length, meet: all.flatMap((a, i) => all.slice(i + 1).filter((b) => meet(a, b))).length,
    out: all.filter((a) => a.left < chart.left - 1 || a.right > chart.right + 1).length };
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

for (const width of [180, 358, 1100]) {
  await page.evaluate(`still('linear-meter', 'words', 'marked', ${width})`);
  const at = await page.evaluate<{ off: number; meet: boolean; out: boolean }>(`(() => {
    const [mark, meter, ...words] = ['__limit', '', '__words > :first-child', '__words > :last-child'].map((s) => document.querySelector('#still .ui-linear-meter' + s).getBoundingClientRect());
    const [a, b] = words;
    return { off: a.right - (mark.left + mark.right) / 2, meet: a.right > b.left && a.bottom > b.top + 1, out: words.some((w) => w.left < meter.left - 0.5 || w.right > meter.right + 0.5) };
  })()`);
  await ok(
    !at.meet && !at.out && (width === 180 || near(at.off)),
    `linear-meter, ${width} wide: the words stand at the mark and at the end (${JSON.stringify(at)})`,
  );
  for (const side of ['low', 'high']) {
    await page.evaluate(`still('linear-meter', 'sides', '${side}', ${width})`);
    const off = await page.evaluate<number>(`(() => {
      const [track, fill] = ['track', 'fill'].map((s) => document.querySelector('#still .ui-linear-meter__' + s).getBoundingClientRect());
      return (track.left + track.right) / 2 - (${side === 'low'} ? fill.right : fill.left);
    })()`);
    await ok(near(off), `linear-meter, ${width} wide, ${side}: it grows from zero (${off})`);
  }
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

/* a sum against the range it was expected in: the words at its ends apart, the line of zero at its amount, and a month of
   which only the range is known says it (#821) */
await page.evaluate('empty()');
for (const width of [256, 358, 680])
  for (const known of [2, 8, 12]) {
    await page.evaluate(`show('sum', ${width}, 0, ${known})`);
    await painted();
    const at = await page.evaluate<{ seen: number; meet: number; out: number }>(
      "apart('.ui-line-chart__ends > span')",
    );
    const zero = await page.evaluate<number>(`(() => {
      const box = (e) => e.getBoundingClientRect();
      const line = box(document.querySelector('.ui-line-chart__rule[data-zero]'));
      const name = [...document.querySelectorAll('.ui-line-chart__axis > span')].find((s) => s.textContent === '0');
      return Math.abs(line.y + line.height / 2 - box(name).y - box(name).height / 2);
    })()`);
    const into = known < 12 ? await page.evaluate<string>('into()') : 'free';
    await ok(
      /free|left out/.test(into) && at.seen > 1 && !at.meet && !at.out && zero < 1.5,
      `a sum, ${known} months known, ${width} wide: words apart, zero at its line (${JSON.stringify(at)} ${zero} ${into})`,
    );
  }
await page.evaluate("show('sum', 420, 0, 8)");
await page.locator('[tabindex="0"][role=img]').focus();
await page.keyboard.press('ArrowRight');
await ok(
  async () => /^2026\.09[^]*한 번씩 더 [\d,]+원[^]*그대로 [\d,]+원/.test(await said()),
  'a sum: the arrow goes on to a month with a range alone',
);

/* columns that are no months: names and amounts apart and inside, and the one of the title always with its own (#821) */
const week = ['월', '화', '수', '목', '금', '토', '일'];
const steps = ['1시간 안', '1~6시간', '6~24시간', '하루~사흘', '사흘 넘음'];
const hours = Array.from({ length: 12 }, (_, i) => `${i * 2}시~${i * 2 + 2}시`);
for (const width of [256, 358, 680])
  for (const [what, all] of Object.entries({ week, steps, hours }))
    for (const axis of [false, true]) {
      await page.evaluate(`show('named', ${width}, 0, ${JSON.stringify(all)}, ${axis})`);
      await settled(page);
      const kept = await page.evaluate<number>(
        "document.querySelectorAll('.ui-column-chart__amount[data-kept]').length",
      );
      const names = await page.evaluate<{ seen: number; meet: number; out: number }>(
        "apart('.ui-column-chart__names > span')",
      );
      const amounts = await page.evaluate<{ seen: number; meet: number; out: number }>(
        "apart('.ui-column-chart__amount')",
      );
      const both = await page.evaluate<{ seen: number; meet: number; out: number }>(
        "apart('.ui-column-chart__names > span, .ui-column-chart__amount')",
      );
      await ok(
        names.seen >=
          (width === 680 || (what !== 'hours' && !(axis && what === 'steps')) ? all.length : 2) &&
          ![names, amounts, both].some((w) => w.meet || w.out) &&
          kept === (axis ? 0 : 1) &&
          amounts.seen >= kept,
        `${what}, axis ${axis}, ${width} wide: names and amounts apart (${JSON.stringify([names, amounts, both])})`,
      );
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
/* months that are pressed (#836) */
const parts = () =>
  page.evaluate<string>(
    "[...document.querySelectorAll('.ui-column-chart__part')].map((e) => Object.values(e.getBoundingClientRect().toJSON()).map(Math.round)).join()",
  );
await page.evaluate("show('several', 358, 0, 6)");
const still = await parts();
for (const how of ['React', 'plain']) {
  await page.evaluate(
    how === 'React'
      ? "show('press', 358)"
      : "show('press', 358); still('column-chart', 'press', 'true', 358); document.querySelector('#still').addEventListener('ui-pick', (e) => (window.picked = e.detail.dataset.month))",
  );
  if (how === 'React') await ok((await parts()) === still, 'pressed: nothing moves by it');
  const chosen = () =>
    page.evaluate<string>(
      "(([now, ...more]) => [window.picked, now.dataset.month, more.length, document.querySelectorAll('button[tabindex=\"0\"]').length, document.activeElement === now, getComputedStyle(now.parentElement).backgroundColor !== 'rgba(0, 0, 0, 0)', document.querySelectorAll('[data-chosen]').length].join())([...document.querySelectorAll('[aria-current]')])",
    );
  const all = page.locator('button.ui-column-chart__column');
  const months = await all.evaluateAll((e) => e.map((b) => b.getAttribute('data-month')));
  const at = (i: number) => `${months[i]},${months[i]},0,1,true,true,1`;
  await all.nth(1).click();
  await ok(async () => (await chosen()) === at(1), `${how}: a press chooses ${await chosen()}`);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await ok(async () => (await chosen()) === at(2), `${how}: Enter too ${await chosen()}`);
  await page.keyboard.press('End');
  await page.keyboard.press('Space');
  await ok(async () => (await chosen()) === at(5), `${how}: and Space ${await chosen()}`);
  await all.nth(3).tap();
  await ok(async () => (await chosen()) === at(3), `${how}: and a tap ${await chosen()}`);
  await ok(async () => (await said()).includes('\n'), `${how}: which says the amounts too`);
}
await page.emulateMedia({ forcedColors: 'active' });
await ok(
  await page.evaluate<boolean>(
    "(([chosen, other]) => chosen.every((c, i) => c === other[i]) && new Set(chosen).size === chosen.length)(['button[aria-current]', 'button:not([aria-current])'].map((s) => [...document.querySelector(s).querySelectorAll('i')].map((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::before').backgroundColor, getComputedStyle(e, '::before').maskImage].join())))",
  ),
  'high contrast: the chosen month keeps the looks of the legend',
);
await page.emulateMedia({ forcedColors: 'none' });
await page.evaluate('empty()');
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
  await page.evaluate("show('rest', 420)");
  for (const part of [
    '.ui-column-chart__swatch',
    'li:first-child .ui-column-chart__part',
    '.ui-split-bar:nth-child(2) .ui-split-bar__swatch',
    '.ui-split-bar:nth-child(3) .ui-split-bar__swatch',
  ]) {
    const rest = await alike(part);
    await ok(
      rest === 0,
      `high contrast ${contrast}: the rest looks its own way, ${part} (${rest} alike)`,
    );
  }
}
await page.emulateMedia({ forcedColors: 'none' });
/* long names, and months that are not over */
for (const [name, names] of [
  ['rankLong', '.ui-rank-bars__name'],
  ['splitLong', '.ui-split-bar__name'],
  ['severalLong', '.ui-column-chart__legend > span'],
] as const)
  for (const width of [240, 358, 700]) {
    await page.evaluate(`show('${name}', ${width})`);
    const at = await page.evaluate<{ cut: number; lines: number; bar: number }>(`cut('${names}')`);
    await ok(at.cut === 0, `${name}, ${width} wide: no name is cut (${at.cut})`);
    if (name !== 'rankLong') continue;
    await ok(
      at.bar >= 0.2,
      `${name}, ${width} wide: the bars keep their part (${at.bar.toFixed(2)})`,
    );
    if (width === 700) await ok(at.lines === 1, `${name}: with the room a name has one line`);
  }
for (const [width, high] of [
  [240, 420],
  [700, 420],
] as const) {
  await page.evaluate(`show('severalLong', ${width}, ${high})`);
  const at = await foot();
  await ok(
    near(at.left) && near(at.over),
    `severalLong, ${width} wide: its names and its columns fill a place ${high} high (${JSON.stringify(at)})`,
  );
  await ok(
    (await missed()) === 0,
    `severalLong, ${width} wide: each month answers over its height`,
  );
  const axis = await page.evaluate<number>(`(() => {
    const [words, rules] = ['axis > span', 'rules > i'].map((s) => [...document.querySelectorAll('.ui-column-chart__' + s)].map((e) => e.getBoundingClientRect()));
    return Math.max(...words.map((w, i) => Math.abs((w.top + w.bottom) / 2 - rules[i].top)));
  })()`);
  await ok(axis < 1.5, `severalLong, ${width} wide: each amount stands at its line (${axis})`);
}
for (const [contrast, theme] of [
  ['none', 'neobrutalism'], // its bars are white
  ['none', ''],
  ['active', ''],
] as const) {
  await page.emulateMedia({ forcedColors: contrast });
  await page.evaluate(`document.documentElement.dataset.theme = '${theme}'; show('coming', 420)`);
  const looks = await page.evaluate<string[]>(`[9, 10, 1].map((i) => {
    const column = document.querySelectorAll('.ui-column-chart__column')[i];
    const s = getComputedStyle(column);
    return [s.backgroundColor, s.borderLeftStyle].join();
  })`);
  await ok(
    new Set(looks).size === 3 && looks.filter((l) => l.endsWith('dashed')).length === 2,
    `${theme || 'default'}, high contrast ${contrast}: a month to come, one not finished and a finished one look apart (${looks.join(' / ')})`,
  );
  const keys = await page.evaluate<string[]>(
    "[...document.querySelectorAll('.ui-column-chart__swatch')].map((e) => getComputedStyle(e).backgroundColor)",
  );
  await ok(
    keys.length === 2 && keys.every((colour, i) => looks[i]!.startsWith(colour)),
    `${theme || 'default'}, high contrast ${contrast}: each looks as its word's mark does (${keys.join(' / ')})`,
  );
}
await page.emulateMedia({ forcedColors: 'none' });
const legend = await page.evaluate<string>(
  "[...document.querySelectorAll('.ui-column-chart__legend > span')].map((s) => s.textContent).join()",
);
await ok(legend === '진행 중,예상', `their words stand over the chart (${legend})`);
await page.mouse.move(0, 0); // off the months, which would speak too
await page.locator('[tabindex="0"][role=img]').focus();
await ok(async () => /^2026\.10 진행 중 [\d,]+원$/.test(await said()), 'the current month says it');
await page.keyboard.press('ArrowRight');
await ok(
  async () => /^2026\.11 예상 [\d,]+원$/.test(await said()),
  'and the next one that it is to come',
);
await page.evaluate("show('tableOf', 420, 0, 'coming')");
const cells = await page.evaluate<string>(
  "[...document.querySelectorAll('tbody tr')].slice(-3).map((r) => r.cells[1].textContent.replace(/ [\\d,]+원/, '')).join()",
);
await ok(cells === '진행 중,예상,예상', `the table says it too (${cells})`);

/* a page that takes pictures from its own address alone */
const strict = await b.newPage({ viewport: { width: 800, height: 700 } });
await strict.route('https://strict.test/**', (route) => {
  const name = new URL(route.request().url()).pathname;
  if (name === '/')
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      headers: {
        'content-security-policy':
          "default-src 'self'; img-src 'self'; style-src 'self' 'unsafe-inline'",
      },
      body: '<!doctype html><html lang="ko"><link rel="stylesheet" href="/a.css"><body class="ui-page"><div id="place"><div id="app"></div><div id="still"></div></div><script src="/a.js"></script></body></html>',
    });
  const type = { '/a.css': 'text/css', '/a.js': 'text/javascript' }[name];
  return type
    ? route.fulfill({ contentType: `${type}; charset=utf-8`, body: file(name.slice(2)) })
    : route.fulfill({ status: 404, body: '' });
});
await strict.addInitScript(
  "window.refused = []; document.addEventListener('securitypolicyviolation', (e) => e.effectiveDirective === 'img-src' && refused.push(e.blockedURI))",
);
await strict.goto('https://strict.test/');
await strict.addStyleTag({
  content: '.no-pattern [class$=__swatch]::before { visibility: hidden }',
});
for (const contrast of ['none', 'active'] as const) {
  await strict.emulateMedia({ forcedColors: contrast });
  for (const [name, css, patterned] of [
    ['several', '.ui-column-chart__swatch', [1, 2]],
    ['twelve', '.ui-split-bar__swatch', [6, 7, 8, 9, 10, 11]],
  ] as const) {
    await strict.evaluate(`show('${name}', 420)`);
    for (const i of patterned) {
      const swatch = strict.locator(css).nth(i);
      const shot = (await swatch.screenshot()).toString('base64');
      await strict.evaluate("document.documentElement.classList.add('no-pattern')");
      const plain = (await swatch.screenshot()).toString('base64');
      await strict.evaluate("document.documentElement.classList.remove('no-pattern')");
      await ok(
        shot !== plain,
        `${name}, a strict page, high contrast ${contrast}: part ${i + 1} has its pattern`,
      );
    }
  }
}
const refused = await strict.evaluate<string[]>('refused');
await ok(!refused.length, `a strict page: no picture is refused (${refused.join()})`);

await page.evaluate("show('twelve', 420)");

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
for (const width of [390, 1160]) {
  await page.setViewportSize({ width, height: 900 });
  for (const id of await page.evaluate<string[]>('parts')) {
    const { marks, out } = await page.evaluate<{ marks: number; out: string[] }>(`edge('${id}')`);
    await ok(
      marks > 0 && !out.length,
      `${id} at the edge of a page ${width} wide: ${marks} marks inside it ${out.slice(0, 3).join('; ')}`,
    );
  }
}
for (const id of await page.evaluate<string[]>('movedParts')) {
  const out: string[] = [];
  for (const keys of [['ArrowDown'], ['ArrowUp', 'Home']])
    for (const held of [false, true])
      out.push(
        ...(await page.evaluate<string[]>(`restop('${id}', ${JSON.stringify(keys)}, ${held})`)).map(
          (o) => `${keys[0]}${held ? ', held' : ''}, ${o}`,
        ),
      );
  await ok(!out.length, `${id}: one stop of the Tab key when its values change ${out.join('; ')}`);
}
await page.evaluate("restop('share-tiles', ['ArrowDown'], false)");
await page.keyboard.press('Shift+Tab'); // from where the last tile was
await ok(
  await page.evaluate<boolean>('marksOf(false).includes(document.activeElement)'),
  'Tab reaches a chart whose mark went away',
);
await ok(!errs.length, `no script errors ${errs.join(' | ')}`);
await b.close();
process.exit(end() ? 0 : 1);
