/* Topic: 대시보드 그래프 (Charts). Registry; the look is in charts.css.
   The figures of a screen made of panels. The charts by month, the ranked bars and the split bar are in indicators.ts;
   stacked-areas is drawn on the plot, the axis and the names of the months of line-chart there. */
import { UI, type Topic, type Props } from '../ui';
import { on } from '../dom';
import { beforeAfterFigure, beforeAfterTable, type BeforeAfterGiven } from '../before-after-figure';
import { wireDots } from '../behaviours/charts/dots';
import { wireHeat } from '../behaviours/charts/heat-grid';
import { wireFigureMarks } from '../behaviours/indicators/figure-marks';
import {
  figureTable,
  lightOf,
  litOf,
  maskOf,
  monthNames,
  noteList,
  noteMarks,
  periodRow,
} from '../figure-markup';
import { countFigure, countTable, type CountGiven } from '../count-figure';
import { fullAmount, moveMark } from '../figures';
import { flowFigure, flowTable, type FlowGiven, type FlowStep } from '../flow-figure';
import { heatFigure, type HeatGiven, type HeatRow } from '../heat-figure';
import type { DotNote } from '../dot-figure';
import { limitFigure, limitTable, type LimitGiven } from '../limit-figure';
import { mapFigure, mapTable, type MapDot, type MapGiven } from '../map-figure';
import { miniBars, miniLine, miniSquares } from '../mini-figure';
import type { Category } from '../react';
import { ringFigure, ringTable, type RingsGiven } from '../ring-figure';
import { rowFigure, rowTable, type RowsGiven } from '../row-figure';
import { slopeFigure, slopeTable, type SlopeGiven } from '../slope-figure';
import { stackFigure, stackTable, type StackPart } from '../stack-figure';
import { swingFigure, type SwingGiven, type SwingRow } from '../swing-figure';
import { noteFigure, type TimeNote } from '../time-notes';
import { waterfallFigure, type WaterfallGiven } from '../waterfall-figure';
import { seatFigure, type Seat, type SeatGiven } from '../seat-figure';
import { placeTiles, shareFigure, type ShareGiven } from '../share-figure';

const { attrs } = UI;
const flag = (name: string, set: boolean) => (set ? ` data-${name}="true"` : '');

const plain = (p: Props) => (p.fill === 'plain' ? p.fill : undefined);

const months = (values: number[], unknown: boolean) =>
  values.map((value, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    value: unknown && (i === 3 || i === 4) ? null : value,
  }));
const visits = [312, 330, 318, 365, 402, 391, 447, 498, 552, 540, 711, 1064];
const left = [46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66];

const HUES = ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'rest'];

/** The picture with what it says; also in the sample of a stat tile. */
export const miniChart = (p: Props = {}) => {
  const form = p.form ?? 'line';
  const below = p['below-zero'] === 'true';
  const look = {
    form,
    height: p.height !== 'own' && form !== 'squares' ? p.height : undefined,
    category: p.category !== 'none' ? p.category : p.light === 'true' ? '1' : undefined,
    'gain-loss': p['gain-loss'] === 'true' && form === 'bars' ? 'true' : undefined,
  };
  const lit = lightOf(p) && ` style="${lightOf(p).slice(1)}"`;
  const tip = (words: string) =>
    `<span class="ui-tooltip" data-side="bottom" role="tooltip">${words}</span>`;
  const pointed = (
    label: string,
    said: string[],
    marks: ReturnType<typeof miniLine>['marks'] | ReturnType<typeof miniBars>['marks'],
    picture: string,
  ) =>
    `<div ${attrs('mini-chart', look)}${lit}>${picture}<div class="ui-mini-chart__marks" style="--_n:${marks.length}"><span class="ui-mini-chart__whole ui-tooltip-anchor" role="img" aria-label="${[label, ...said].join(', ')}" tabindex="0">${tip(said.join('\n'))}</span><ul class="ui-mini-chart__points" aria-label="${label}" data-ui="mini-chart">${marks.map((m) => `<li><span class="ui-mini-chart__mark ui-tooltip-anchor" role="img" aria-label="${m.words}" tabindex="${m.stop ? 0 : -1}"${m.at ? ` style="--_x:${m.at.x};--_y:${m.at.y}"` : ''}>${tip(m.words)}</span></li>`).join('')}</ul></div></div>`;
  const whole = (label: string, said: string[], picture: string) =>
    `<div ${attrs('mini-chart', look, 'ui-tooltip-anchor')}${lit} role="img" aria-label="${[label, ...said].join(', ')}" tabindex="0">${picture}${tip(said.join('\n'))}</div>`;
  if (form === 'squares') {
    const { columns, squares, said } = miniSquares(14, 20, '장');
    return whole(
      '확인받은 도면',
      said,
      `<span class="ui-mini-chart__squares" style="--_n:${columns}">${squares.map((on) => `<i${flag('on', on)}></i>`).join('')}</span>`,
    );
  }
  const points = months(below ? left : visits, p.unknown === 'true');
  const [label, unit] = below ? ['달마다 남은 돈', '만원'] : ['달마다 온 손님', '명'];
  if (form === 'bars') {
    const { zero, bars, marks, said } = miniBars(points, unit);
    return pointed(
      label,
      said,
      marks,
      `<span class="ui-mini-chart__bars" style="--_zero:${zero}">${bars.map((b) => `<i${flag('now', b.now)}${flag('below', b.below)}${flag('unknown', b.unknown)} style="--_run:${b.run}"></i>`).join('')}</span>`,
    );
  }
  const { line, ground, dot, marks, said } = miniLine(points, unit);
  return pointed(
    label,
    said,
    marks,
    `<span class="ui-mini-chart__plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ui-mini-chart__ground" d="${ground}"></path><path class="ui-mini-chart__line" d="${line}"></path></svg>${dot ? `<i class="ui-mini-chart__dot" style="--_x:${dot.x};--_y:${dot.y}"></i>` : ''}</span>`,
  );
};
UI.part('mini-chart', (el) => on(el, 'keydown', moveMark));

const HOURS = ['9시', '10시', '11시', '12시', '13시', '14시', '15시', '16시', '17시', '18시'];
const cups = {
  월: [4, 7, 12, 21, 18, 11, 9, 8, 13, 16],
  화: [3, 8, 10, 19, 17, 9, 10, 7, 12, 15],
  수: [5, 6, 13, 24, 20, 12, 11, 9, 14, 18],
  목: [4, 9, 11, 22, 16, 13, 9, 10, 15, 17],
  금: [6, 8, 15, 26, 23, 14, 13, 12, 19, 25],
  토: [9, 16, 24, 33, 38, 35, 31, 27, 22, 20],
  일: [8, 14, 22, 30, 34, 32, 26, 19, 14, 10],
};
const PRICES = [3000, 3500, 4000, 4500, 5000];
const SOLD = [40, 60, 80, 100, 120];

/** Cups sold by weekday and hour; or what a day leaves, by price and by cups sold, when a cup costs 1,500 to make and a
    day 200,000. */
export const heatSample = (p: Props = {}): HeatGiven & { label: string; corner: string } => {
  const won = p['amounts-in'] === 'man';
  const words = p.words === 'true';
  const depths = p.depths === '4' ? 4 : undefined;
  const two = p.sides === 'two' || !!depths || won || words;
  const rows: HeatRow[] = two
    ? SOLD.map((n) => ({
        name: `${n}잔`,
        values: PRICES.map((price) => ((price - 1500) * n - 200000) / (won ? 1 : 10000)),
      }))
    : Object.entries(cups).map(([name, values]) => ({ name, values: [...values] }));
  if (p.unknown === 'true') {
    rows[1]!.values[0] = { reason: '쉼' };
    rows[2]!.values[2] = null;
    rows[3]!.values[1] = { known: two ? '2만원 안쪽' : '10잔 미만' };
  }
  if (p.unfinished === 'true') rows[4]!.values[4] = { value: two ? 22 : 23, unfinished: true };
  if (words) rows[2]!.values[2] = { value: 0, words: '본전' };
  if (p.link === 'true')
    for (const r of rows) r.values = r.values.map((v) => ({ value: v as number, href: '#' }));
  const marked = p.mark !== 'false';
  return two
    ? {
        label: '값과 잔 수에 따라 하루에 남는 돈',
        corner: '하루에',
        columns: PRICES.map((n) => fullAmount(n, '원')),
        rows,
        unit: won ? '원' : '만원',
        sides: ['손해', '이익'],
        depths,
        amountsIn: won ? '만' : undefined,
        mark: marked ? { row: '80잔', column: '4,000원' } : undefined,
      }
    : {
        label: '요일과 시각마다 판 잔',
        corner: '요일',
        columns: HOURS,
        rows,
        unit: '잔',
        mark: marked ? { row: '금', column: '14시' } : undefined,
      };
};
const heatGrid = (p: Props = {}, given = heatSample(p)) => {
  const { label, corner, columns } = given;
  const { heads, rows, legend, table } = heatFigure(given);
  const height = p.height === 'fill' ? p.height : undefined;
  const narrow = p.narrow === 'fit' ? p.narrow : undefined;
  const size = p.size === 's' ? p.size : undefined;
  const deep = (s: { deep?: number }) => (s.deep === undefined ? '' : ` style="--_deep:${s.deep}"`);
  if (p.view === 'table')
    return figureTable(
      attrs('heat-grid', { height, size, view: p.view }),
      label,
      { heads: [corner, ...columns], rows: table },
      'first',
    );
  type Cell = (typeof rows)[number]['cells'][number];
  const stop = (c: Cell) => ` aria-label="${c.said}" tabindex="${c.stop ? 0 : -1}"`;
  const cell = (c: Cell) =>
    `<td class="ui-tooltip-anchor"${flag('now', c.now)}${c.turn ? ` data-turn="${c.turn}"` : ''}${c.href === undefined ? stop(c) : ''}><${c.href === undefined ? 'span' : `a href="${c.href}"${stop(c)}`} class="ui-heat-grid__cell" data-tone="${c.tone}"${flag('unfinished', c.unfinished)}${flag('own', c.own)}${deep(c)}>${c.words}</${c.href === undefined ? 'span' : 'a'}><span class="ui-tooltip" data-side="top" role="tooltip" aria-hidden="true">${c.tip}</span></td>`;
  return `<div ${attrs('heat-grid', { height, narrow, size })} data-ui="heat-grid"><div class="ui-heat-grid__frame"><table class="ui-heat-grid__table" role="grid" aria-readonly="true" aria-label="${label}" style="--_n:${columns.length}"><thead><tr><th scope="col"><span class="ui-heat-grid__name">${corner}</span></th>${heads.map((h) => `<th scope="col"${flag('now', h.now)}>${h.name}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row"${flag('now', r.now)}><span class="ui-heat-grid__name">${r.name}</span></th>${r.cells.map(cell).join('')}</tr>`).join('')}</tbody></table></div><div class="ui-heat-grid__legend" aria-hidden="true"><span>${legend.ends[0]}<span class="ui-heat-grid__ramp">${legend.steps.map((s) => `<i data-tone="${s.tone}"${deep(s)}>${s.words}</i>`).join('')}</span>${legend.ends[1]}</span>${legend.unit ? `<span>${legend.unit}</span>` : ''}${legend.mark ? `<span><i></i>${legend.mark}</span>` : ''}${legend.unfinished ? `<span><i data-unfinished="true"></i>${legend.unfinished}</span>` : ''}${narrow ? legend.bare.map((h) => `<span class="ui-heat-grid__hint"${h.on ? ` data-on="${h.on}"` : ''}>${h.words}</span>`).join('') : ''}</div></div>`;
};
UI.part('heat-grid', wireHeat);

/* what a café sells, by month: coffee and bread as ever, and ices from the spring on */
const sold: Record<string, number[]> = {
  커피: [412, 405, 420, 418, 431, 436, 428, 440, 437, 445, 452, 460],
  얼음과자: [20, 24, 38, 61, 118, 186, 254, 291, 263, 240, 262, 318],
  빵: [180, 176, 190, 195, 188, 201, 210, 205, 214, 220, 226, 231],
  차: [96, 92, 84, 78, 70, 66, 60, 58, 72, 84, 95, 104],
  원두: [60, 58, 64, 70, 72, 69, 75, 80, 78, 84, 90, 96],
  잔: [18, 15, 22, 25, 20, 24, 28, 26, 30, 29, 34, 41],
  달력: [0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 20, 28],
  엽서: [6, 5, 7, 8, 9, 9, 10, 12, 11, 10, 12, 14],
};
const opened: TimeNote[] = [
  { month: '2026-04', words: '얼음과자를 내놓음' },
  { month: '2026-10', words: '배달을 시작함' },
];
const soldParts = (p: Props): StackPart[] =>
  Object.entries(sold)
    .slice(0, Number(p.parts ?? 4))
    .map(([name, values], k) => ({
      name,
      ...(p.category === 'true' && { category: ([5, 2, 3, 7] as const)[k] }),
      points: values.map((n, i) => ({
        month: `2026-${String(i + 1).padStart(2, '0')}`,
        ...(p.unknown === 'true' && k === 0 && (i === 5 || i === 6)
          ? { value: null, reason: '장부를 잃어버림' }
          : { value: n * 1e4 }),
        ...(p.least === 'true' && k === 0 && (i === 4 || i === 11) && { atLeast: true }),
      })),
    }));
const stackedAreas = (p: Props = {}, parts = soldParts(p)) => {
  const label = '달마다 판 것';
  const height = p.height === 'fill' ? p.height : undefined;
  const page = p.marks === 'page' ? p.marks : undefined;
  const given = page
    ? opened.map((n, i) => ({ ...n, number: 2 + i * 3 }))
    : p.marks === 'true'
      ? opened
      : [];
  const root = (view?: string) =>
    attrs(
      'stacked-areas',
      {
        height,
        view,
        ...(!view && { fill: plain(p), names: p.names === 'under' ? p.names : undefined }),
      },
      'ui-line-chart',
    );
  if (p.view === 'table')
    return figureTable(root(p.view), label, stackTable({ parts, unit: '원' }, given));
  const order = p.order === 'given' ? p.order : undefined;
  const figure = stackFigure({ parts, unit: '원', order });
  const { lines, areas, seams, whole, marks, gaps, periods, room, names } = figure;
  const notes = noteFigure(
    given,
    marks.map((m) => m.key),
  );
  return `<div ${root()}${flag('marks', !!notes.length)}${page ? ' data-notes="page"' : ''} style="--_n:${marks.length};--_k:${notes.length}${lightOf(p)}" data-ui="stacked-areas"><ul class="ui-stacked-areas__names" aria-hidden="true">${names.map((n) => `<li style="--_place:${n.place}">${n.category ? `<i class="ui-stacked-areas__swatch" data-category="${n.category}"${n.style ? ` style="${maskOf(n.style).slice(1)}"` : ''}></i>` : ''}${n.name} <b>${n.words}</b></li>`).join('')}</ul><div class="ui-line-chart__axis" aria-hidden="true">${lines.map((l) => `<span style="--_y:${l.y}">${l.words}</span>`).join('')}</div><div class="ui-line-chart__plot">${lines.map((l) => `<i class="ui-line-chart__rule" style="--_y:${l.y}"></i>`).join('')}${areas.map((a) => `<i class="ui-stacked-areas__area" data-category="${a.category}" style="clip-path:polygon(${a.shape})${maskOf(a.style)}"></i>`).join('')}<svg class="ui-line-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ui-stacked-areas__seam" d="${seams}"></path><path class="ui-stacked-areas__edge" d="${seams}"></path><path d="${whole}"></path></svg>${gaps.map((g) => `<span class="ui-stacked-areas__gap" aria-hidden="true" style="--_from:${g.from};--_to:${g.to}"><span>${g.words}</span></span>`).join('')}${noteMarks(notes)}<ul aria-label="${label}">${marks
    .map(
      (m) =>
        `<li><span class="ui-line-chart__dot ui-tooltip-anchor"${flag('now', m.now)}${flag('unknown', m.unknown)}${flag('least', m.atLeast)} role="img" aria-label="${m.words}" tabindex="${m.stop ? 0 : -1}" style="--_y:${m.y};--_x:${m.x}"><span class="ui-tooltip" data-side="${m.side}" role="tooltip">${m.tip}</span></span></li>`,
    )
    .join(
      '',
    )}</ul></div><div class="ui-stacked-areas__leads" aria-hidden="true">${names.map((n) => `<i style="--_y:${n.y};--_place:${n.place}"></i>`).join('')}</div>${monthNames(marks, room)}${periodRow('line-chart', periods)}${noteList(notes)}</div>`;
};
UI.part('stacked-areas', wireFigureMarks);

/* one month of a small café, in 만원 */
const waterfallSample = (p: Props = {}): WaterfallGiven => ({
  whole: { name: '들어온 돈', value: p['below-zero'] === 'true' ? 210 : 350 },
  steps: [
    { name: '원두와 우유', value: -96 },
    ...(p.adds === 'true' ? [{ name: '받은 지원금', value: 40 }] : []),
    { name: '가게 세', value: -80 },
    ...(p.tiny === 'true' ? [{ name: '은행 수수료', value: -1 }] : []),
    p.unknown === 'true'
      ? { name: '전기와 물', value: null, reason: '고지서가 안 옴' }
      : { name: '전기와 물', value: -18 },
    { name: '함께 일하는 사람', value: -74 },
  ],
  rest: '남는 돈',
  unit: '만원',
});
const RING = 'M50 7a43 43 0 0 1 0 86a43 43 0 0 1 0-86';
const tipOf = (words: string) =>
  `<span class="ui-tooltip" data-side="top" role="tooltip">${words}</span>`;
const styled = (vars: Record<string, string | number>) =>
  Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
const noted = (name: string, note?: string) => name + (note ? `<small>${note}</small>` : '');

const waterfallChart = (p: Props = {}, given = waterfallSample(p)) => {
  const label = '한 달에 들어온 돈에서 빠진 것';
  const { zero, hangs, columns, table, vars } = waterfallFigure(given);
  if (p.view === 'table')
    return figureTable(
      attrs('waterfall-chart', {
        height: p.height === 'fill' ? p.height : undefined,
        view: p.view,
      }),
      label,
      table,
    );
  const link = (y: number | undefined, out = false) =>
    y === undefined
      ? ''
      : `<i class="ui-waterfall-chart__link"${flag('out', out)} style="--_y:${y}"></i>`;
  return `<div ${attrs('waterfall-chart', { height: p.height === 'fill' ? p.height : undefined, orientation: p.orientation === 'vertical' ? p.orientation : undefined })} data-ui="waterfall-chart"><div class="ui-waterfall-chart__fit" style="--_n:${columns.length};--_zero:${zero};${styled(vars)}"><ul class="ui-waterfall-chart__columns" aria-label="${label}"${flag('hangs', hangs)}>${columns
    .map(
      (c, i) =>
        `<li class="ui-waterfall-chart__column" data-kind="${c.kind}"${flag('falls', c.falls)}${flag('empty', c.empty)}${flag('under', c.under)} style="--_top:${c.top};--_run:${c.run}"><span class="ui-waterfall-chart__mark ui-tooltip-anchor" role="img" aria-label="${c.said}" tabindex="${i ? -1 : 0}">${link(c.from)}${link(c.to, true)}${c.empty ? '' : '<i class="ui-waterfall-chart__bar"></i>'}${tipOf(c.said)}</span><b class="ui-waterfall-chart__amount" aria-hidden="true">${c.words}</b><span class="ui-waterfall-chart__name" aria-hidden="true">${noted(c.name, c.note)}</span></li>`,
    )
    .join('')}</ul></div></div>`;
};
UI.part('waterfall-chart', wireFigureMarks);

/* rows that go one way only: nobody raises the rent, and the café is open as long as it can be */
const ONE_WAY: Record<string, Partial<SwingRow>> = {
  '가게 세': { opposite: undefined },
  '여는 시간': { value: undefined },
};
const swingSample = (p: Props = {}): SwingGiven => ({
  rows: [
    { name: '하루에 파는 잔', note: '10잔 늘림', value: 42, opposite: -42 },
    { name: '한 잔 값', note: '500원 올림', value: 65, opposite: -71 },
    { name: '가게 세', note: '10만원 내림', value: 10, opposite: -10 },
    { name: '여는 시간', note: '한 시간 늘림', value: 24, opposite: -31 },
    {
      name: '우유 바꾸기',
      note: '한 통에 300원 쌈',
      value: 6,
      opposite: p.unknown === 'true' ? null : -4,
    },
  ]
    .map((r) => (p.opposite === 'false' ? { ...r, opposite: undefined } : r))
    .map((r) =>
      p.digits === '1' ? { ...r, value: r.value * 10400, opposite: (r.opposite ?? 0) * 10300 } : r,
    )
    .map((r) =>
      p['one-sided'] === 'true' && p.opposite !== 'false' ? { ...r, ...ONE_WAY[r.name] } : r,
    ),
  unit: p.digits === '1' ? '원' : '만원',
  digits: p.digits === '1' ? 1 : undefined,
});
const swingBars = (p: Props = {}, given = swingSample(p)) => {
  const label = '한 달에 남는 돈을 바꾸는 것';
  const { both, sides, room, rows, table } = swingFigure(given);
  if (p.view === 'table')
    return figureTable(
      attrs('swing-bars', { height: p.height === 'fill' ? p.height : undefined, view: p.view }),
      label,
      table,
    );
  const head = (side: 'left' | 'right', words: string) =>
    `<span class="ui-swing-bars__side" data-side="${side}">${words}</span>`;
  const mark = (s: (typeof rows)[number]['left'], stop: boolean) =>
    s
      ? `<span class="ui-swing-bars__mark ui-tooltip-anchor" data-side="${s.side}"${s.way ? ` data-way="${s.way}"` : ''} role="img" aria-label="${s.said.replace('\n', ', ')}" tabindex="${stop ? 0 : -1}" style="--_run:${s.run}">${s.way ? '<i class="ui-swing-bars__bar"></i>' : ''}<b class="ui-swing-bars__amount">${s.words}</b>${tipOf(s.said)}</span>`
      : '';
  return `<div ${attrs('swing-bars', { height: p.height === 'fill' ? p.height : undefined })} data-ui="swing-bars"><div class="ui-swing-bars__plot"${both ? '' : ' data-sides="one"'} style="--_room:${room}"><div class="ui-swing-bars__head" aria-hidden="true">${both ? head('left', sides[0]) : ''}${head('right', sides[1])}</div><ul class="ui-swing-bars__rows" aria-label="${label}">${rows.map((r, i) => `<li class="ui-swing-bars__row"><span class="ui-swing-bars__name">${noted(r.name, r.note)}</span>${mark(r.left, !i)}${mark(r.right, !i && !r.left)}</li>`).join('')}</ul></div></div>`;
};
UI.part('swing-bars', wireFigureMarks);

/* a shop's letter to its guests, and a class in pottery: made up */
const FLOWS: Record<string, FlowStep[]> = {
  large: [
    { name: '편지를 받음', value: 42000 },
    { name: '열어 봄', value: 1150 },
    { name: '자리를 잡음', value: 44 },
  ],
  even: [
    { name: '신청', value: 320 },
    { name: '자리 배정', value: 262 },
    { name: '수업료를 냄', value: 118 },
    { name: '끝까지 들음', value: 97 },
  ],
  eight: [
    { name: '신청', value: 320 },
    { name: '연락이 닿음', value: 296 },
    { name: '자리 배정', value: 262 },
    { name: '날짜를 정함', value: 241 },
    { name: '수업료를 냄', value: 118 },
    { name: '첫 시간에 옴', value: 112 },
    { name: '절반을 들음', value: 101 },
    { name: '끝까지 들음', value: 97 },
  ],
};
const DAYS_ON = ['평균 3일', '하루 안에', '여덟 주 동안'];
const stepFlow = (p: Props = {}, most = 8) => {
  const even = p.first !== 'large';
  const label = even ? '도자기 수업을 신청해서 끝까지 들은 사람' : '편지를 받고 자리를 잡은 손님';
  const steps = FLOWS[!even ? 'large' : p.steps === '8' ? 'eight' : 'even']!.slice(0, most).map(
    (s, i): FlowStep => {
      if (p.apart === 'true' && i === 3)
        return { name: '다음 수업을 신청', value: 140, apart: true };
      if (p.unknown === 'true' && i === 1)
        return { name: s.name, value: null, reason: '세지 않음' };
      if (p.words === 'true' && i) return { ...s, words: DAYS_ON[i - 1] };
      if (p.category === 'true') return { ...s, category: i < 2 ? '1' : '2' };
      return p.bound === 'true' && !i ? { ...s, atLeast: true } : s;
    },
  );
  const height = p.height === 'fill' ? p.height : undefined;
  const orientation = p.orientation === 'vertical' ? p.orientation : undefined;
  const size = p.size === 's' ? p.size : undefined;
  const given: FlowGiven = {
    steps,
    unit: '명',
    markWeakest: p.weakest === 'true',
    digits: p.digits === '1' ? 1 : undefined,
  };
  if (p.view === 'table')
    return figureTable(attrs('step-flow', { height, size, view: p.view }), label, flowTable(given));
  const { steps: drawn, pieces, vars } = flowFigure(given);
  const line = (name: string, d: string) => `<path class="ui-step-flow__${name}" d="${d}"></path>`;
  return `<div ${attrs('step-flow', { height, orientation, size })} style="--_n:${drawn.length};${styled(vars)}" data-ui="step-flow"><div class="ui-step-flow__place"><div class="ui-step-flow__body"><div class="ui-step-flow__plot" aria-hidden="true">${pieces
    .filter((b) => !b.apart)
    .map(
      (b) =>
        `<svg class="ui-step-flow__piece"${flag('unknown', b.unknown)} viewBox="0 0 100 100" preserveAspectRatio="none" style="--_i:${b.key}"><g>${line('shape', b.shape)}${line('edge', b.edges)}${b.tear ? line('tear', b.tear) + line('gap', b.tear) : ''}</g></svg>`,
    )
    .join(
      '',
    )}${drawn.map((s) => (s.thick === null ? '' : `<i class="ui-step-flow__bar"${flag('unmeasured', s.unmeasured)}${s.category ? ` data-category="${s.category}"` : ''} style="--_i:${s.key};--_thick:${s.thick}"></i>`)).join('')}${pieces.map((b) => (b.share ? `<span class="ui-step-flow__share"${flag('weakest', !!b.lowest)}${flag('apart', b.apart)}${flag('own', b.own)} style="--_i:${b.key}">${b.lowest ? `<small>${b.lowest}</small>` : ''}<span>${b.share}</span></span>` : '')).join('')}</div><ol aria-label="${label}">${drawn.map((s) => `<li><span class="ui-step-flow__step ui-tooltip-anchor" role="img" aria-label="${s.words}" tabindex="${s.key ? -1 : 0}"><span class="ui-step-flow__words"><span class="ui-step-flow__name">${s.name}</span><span class="ui-step-flow__count"${flag('unknown', s.unknown)}>${s.count}</span></span><span class="ui-tooltip" data-side="top" role="tooltip">${s.tip}</span></span></li>`).join('')}</ol></div></div></div>`;
};
UI.part('step-flow', (el) => on(el, 'keydown', moveMark));

/* ---- charts of dots ---- */
const at = (vars: Record<string, string | number>) =>
  Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
type Dot = {
  words: string;
  tip: string;
  side: string;
  size: string;
  stop: boolean;
  dx: number;
  dy: number;
  mark?: boolean;
  faded?: boolean;
  unsure?: boolean;
  category?: string;
};
const dotMark = (d: Dot, place: Record<string, number | string>) =>
  `<li><span class="ui-dot-map__dot ui-tooltip-anchor"${d.size === 'one' ? '' : ` data-size="${d.size}"`}${flag('mark', !!d.mark)}${flag('faded', !!d.faded)}${flag('unsure', !!d.unsure)}${d.category ? ` data-category="${d.category}"` : ''} role="img" aria-label="${d.words}" tabindex="${d.stop ? 0 : -1}" style="${at({ ...place, '--_dx': d.dx, '--_dy': d.dy })}"><span class="ui-tooltip" data-side="${d.side}" role="tooltip">${d.tip}</span></span></li>`;
const dotNotes = (sizes: DotNote[], missing?: string) =>
  (sizes.length
    ? `<ul class="ui-dot-map__sizes" aria-label="점의 뜻">${sizes.map((s) => `<li>${s.size === 'name' ? '' : `<i${s.size === 'one' ? '' : ` data-size="${s.size}"`}${s.d ? ` style="--_d:${s.d}"` : ''}></i>`}${s.words}</li>`).join('')}</ul>`
    : '') + (missing ? `<p class="ui-dot-map__missing">${missing}</p>` : '');

const plants: [string, number, number][] = [
  ['몬스테라', 46, 12400],
  ['고무나무', 18, 15800],
  ['선인장', 72, 3100],
  ['스투키', 58, 9200],
  ['올리브나무', 12, 21500],
  ['아이비', 34, 2600],
  ['유칼립투스', 27, 7400],
  ['로즈마리', 64, 1900],
];
const kindsOf = (many: string, unknown: boolean): MapDot[] => {
  const few = plants.map(([name, x, y]) => ({ name, x, y }));
  if (unknown)
    return few.map((d, i) => (i === 6 ? { ...d, y: null, reason: '들인 값을 모름' } : d));
  if (many === '8') return few;
  return Array.from({ length: Number(many) }, (_, i) => ({
    name: `화분 ${i + 1}`,
    x: 6 + ((i * 37) % 71),
    y: 1500 + ((i * i * 410 + i * 1730) % 19000),
    mark: i === 4 || i === 11,
  }));
};
const potsLeft = [12, 30, 60, 24, 8, 45, 16, 50];
const dotMap = (p: Props = {}) => {
  const equal = p.form === 'equal';
  const dots = equal
    ? plants.map(([name, x], i) => ({ name, x, y: x + [14, -6, 9, -21, 3, 0, 11, -12][i]! }))
    : kindsOf(p.dots ?? '8', p.unknown === 'true').map((d, i) => ({
        ...d,
        ...(p.size === 'true' ? { size: potsLeft[i] } : {}),
        ...(p.unsure === 'true' && (i === 0 || i === 4)
          ? { unsure: true, reason: '두 주만 셈' }
          : {}),
        ...(p.category === 'true' || p.light === 'true'
          ? { category: ([5, 2, 3, 1] as const)[i % 4] }
          : {}),
      }));
  const zero = p.zero === 'true';
  const quarter = (words: string, category: Category) =>
    p.ground === 'true' ? { words, category } : words;
  const given: MapGiven = {
    /* amounts far from zero, or its scale would begin there without being asked */
    dots: zero ? dots.map((d) => ({ ...d, x: d.x! + 100 })) : dots,
    x: { name: equal ? '팔릴 것으로 본 수' : '한 달에 팔린 수', unit: '개', zero },
    y: equal ? { name: '팔린 수', unit: '개' } : { name: '하나를 팔고 남는 돈', unit: '원' },
    size: p.size === 'true' ? { name: '남은 수', unit: '개' } : undefined,
    quarters: equal
      ? undefined
      : {
          topLeft: '적게 팔리고 많이 남음',
          topRight: quarter('많이 팔리고 많이 남음', 5),
          bottomLeft: quarter('적게 팔리고 적게 남음', 1),
          bottomRight: '많이 팔리고 적게 남음',
        },
    equal,
    counted: '가지',
  };
  const label = equal ? '화분마다 본 것과 팔린 것' : '화분마다 팔린 수와 남는 돈';
  const fill = p.height === 'fill' ? { height: 'fill' } : {};
  if (p.view === 'table')
    return figureTable(attrs('dot-map', { ...fill, view: 'table' }), label, mapTable(given));
  const f = mapFigure(given);
  const named = f.dots
    .map((d, i) => ({ ...d, i }))
    .filter((d) => d.named)
    .sort((a, b) => Number(b.mark) - Number(a.mark));
  const axisName = (way: string, n: { name: string; line?: string }) =>
    `<div class="ui-dot-map__axis-name" data-axis="${way}" aria-hidden="true">${n.name}${n.line ? ` <small>${n.line}</small>` : ''}</div>`;
  const grounds = (edge?: string) =>
    f.grounds
      .filter((g) => !edge || g.edge === edge)
      .map(
        (g) =>
          `<i class="ui-dot-map__ground" data-category="${g.category}" data-edge="${g.edge}" data-side="${g.side}" aria-hidden="true" style="${at(g.at)}"></i>`,
      )
      .join('');
  const corners = (edge: string, left: string, right: string) =>
    left || right
      ? `<div class="ui-dot-map__corners" data-edge="${edge}">${grounds(edge)}<span>${left}</span><span>${right}</span></div>`
      : '';
  return (
    `<div ${attrs('dot-map', { ...(f.equal ? { form: 'equal' } : {}), ...fill, ...(f.sized ? { sized: 'true' } : {}), ...(f.grounds.length ? { grounds: 'true' } : {}) })}${litOf(p)} data-ui="dot-map">` +
    axisName('y', f.yName) +
    `<div class="ui-dot-map__frame" aria-hidden="true"></div>` +
    (f.corners ? corners('top', f.corners.topLeft, f.corners.topRight) : '') +
    `<div class="ui-dot-map__ticks" data-axis="y" aria-hidden="true">${f.yTicks.map((t) => `<span style="--_at:${t.at}">${t.words}</span>`).join('')}</div>` +
    `<div class="ui-dot-map__plot">${grounds()}` +
    (f.lines
      ? `<div class="ui-dot-map__split" aria-hidden="true" style="${at({ '--_x': f.lines.x, '--_y': f.lines.y })}"><i></i><i></i></div>`
      : '') +
    (f.equal
      ? '<svg class="ui-dot-map__equal" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100L100 0"></path></svg>'
      : '') +
    `<ul aria-label="${label}">${f.dots.map((d) => dotMark(d, d.place)).join('')}</ul>` +
    named
      .map(
        (d) =>
          `<span class="ui-dot-map__name"${flag('mark', d.mark)} data-at="${d.i}" aria-hidden="true" style="${at({ '--_x': d.x, '--_y': d.y })}"><i></i>${d.name}</span>`,
      )
      .join('') +
    '</div>' +
    (f.corners ? corners('bottom', f.corners.bottomLeft, f.corners.bottomRight) : '') +
    `<div class="ui-dot-map__ticks" data-axis="x" aria-hidden="true">${f.xTicks.map((t) => `<span style="--_at:${t.at}">${t.words}</span>`).join('')}</div>` +
    axisName('x', f.xName) +
    dotNotes(f.sizes, f.missing) +
    '</div>'
  );
};

const daysBefore = [84, 97, 76, 102, 88, 91, 79, 95, 110, 83, 90, 86];
const daysAfter = [93, 118, 104, 121, 99, 126, 88, 115, 131, 108, 112, 119];
const beforeAfter = (p: Props = {}) => {
  const many = p.times === 'many';
  const dated = p.form === 'dates';
  const days = (values: number[], month: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const day = dated ? 1 + Math.floor(i * (month === 4 ? 2.4 : 1.5)) : i + 1;
      return {
        name: many ? `${i + 1}번째 날` : `${month}.${day}`,
        ...(dated ? { date: `2026-0${month}-${String(day).padStart(2, '0')}` } : {}),
        value: values[i % values.length]! + Math.floor(i / values.length) * ((i % 3) - 1) * 3,
      };
    });
  const given: BeforeAfterGiven = {
    before: { name: '문을 일찍 열기 전', times: days(daysBefore, 4, many ? 72 : 12) },
    after: {
      name: '일찍 연 뒤',
      times: days(daysAfter, 5, many ? 65 : p.times === 'few' ? 3 : 12).map((t, i) =>
        p.unknown === 'true' && i === 1 ? { ...t, value: null, reason: '세지 않음' } : t,
      ),
    },
    unit: '명',
    even: p.even === 'true' ? { value: 100, words: '본전' } : undefined,
    zone: p.zone === 'true' ? { under: 90, words: '한산한 날' } : undefined,
    counted: '일',
  };
  const label = '하루에 온 손님';
  const fill = p.height === 'fill' ? { height: 'fill' } : {};
  if (p.view === 'table')
    return figureTable(
      attrs('before-after', { ...fill, view: 'table' }),
      label,
      beforeAfterTable(given),
    );
  const f = beforeAfterFigure(given);
  return (
    `<div ${attrs('before-after', { ...(f.days ? { form: 'dates' } : {}), ...fill })} data-ui="before-after"><div class="ui-before-after__body"${f.days ? ` style="${at(f.days.columns)}"` : ''}>` +
    `<div class="ui-before-after__axis" aria-hidden="true">${f.lines.map((l) => `<span style="--_v:${l.v}">${l.words}</span>`).join('')}</div>` +
    f.sides
      .map(
        (s) =>
          `<div class="ui-before-after__side" data-side="${s.kind}" style="--_n:${s.slots}"><div class="ui-before-after__head"><span>${s.name}</span>${s.average ? `<span class="ui-before-after__mean"${flag('few', s.average.few)}><i aria-hidden="true"></i>${s.average.words} <b>${s.average.amount}</b></span>` : ''}</div><div class="ui-before-after__plot">${f.zone ? `<span class="ui-before-after__zone" style="${at({ '--_from': f.zone.from, '--_to': f.zone.to })}"></span>` : ''}${f.lines.map((l) => `<i class="ui-before-after__rule" style="--_v:${l.v}"></i>`).join('')}${f.even ? `<i class="ui-before-after__even" style="--_v:${f.even.v}"></i>` : ''}${s.average ? `<i class="ui-before-after__average"${flag('few', s.average.few)} style="--_v:${s.average.v}"></i>` : ''}<ul aria-label="${label}, ${s.name}">${s.dots.map((d) => dotMark(d, { '--_t': d.t, '--_v': d.v })).join('')}</ul></div></div>`,
      )
      .join('') +
    (f.even
      ? `<div class="ui-before-after__even-words"><span style="--_v:${f.even.v}">${f.even.words}</span></div>`
      : '') +
    (f.days
      ? `<div class="ui-before-after__days" aria-hidden="true">${f.days.ticks.map((t) => `<span${t.end ? ` data-end="${t.end}"` : ''} style="--_at:${t.at}">${t.words}</span>`).join('')}</div>`
      : '') +
    `</div>${dotNotes(f.sizes, f.missing)}</div>`
  );
};

const waited = [12, 18, 9, 34, 15, 22, 11, 41, 17, 8, 26, 14, 19, 37, 10, 16];
const limitDots = (p: Props = {}) => {
  const many = p.times === 'many';
  const beside = p.stretches === 'beside';
  const parted = beside || p.stretches === 'true' || p.category === 'true';
  const given: LimitGiven = {
    times: Array.from({ length: many ? 80 : 16 }, (_, i) => ({
      ...(p.order === 'true'
        ? { name: `${i + 1}번 손님` }
        : {
            date: new Date(Date.UTC(2026, 2, 3 + i * (many ? 2 : 9))).toISOString().slice(0, 10),
          }),
      stretch: parted ? (i < 12 ? '창구를 늘리기 전' : '늘린 뒤') : undefined,
      category: p.category === 'true' ? (i < 12 ? 2 : 5) : undefined,
      value: waited[i % 16]! + (i > 15 ? (i % 5) - 2 : 0),
      ...(p.unknown === 'true' && i === 5 ? { value: null, reason: '적어 두지 않음' } : {}),
    })),
    limit:
      p.limit === 'false'
        ? undefined
        : p.under === 'true'
          ? { under: 10, words: '최소' }
          : { over: 30, words: '한도' },
    unit: '분',
  };
  const label = '답을 기다린 시간';
  const fill = p.height === 'fill' ? { height: 'fill' } : {};
  const root = (more = {}) => attrs('limit-dots', { ...fill, ...more }, 'ui-dot-map');
  if (p.view === 'table') return figureTable(root({ view: 'table' }), label, limitTable(given));
  const f = limitFigure(given);
  const hueOf = (s: { category?: string }) => (s.category ? ` data-category="${s.category}"` : '');
  const ticks = (axis: string, all: { at: number; words: string }[]) =>
    `<div class="ui-dot-map__ticks" data-axis="${axis}" aria-hidden="true">${all.map((t) => `<span style="--_at:${t.at}">${t.words}</span>`).join('')}</div>`;
  return (
    `<div ${root(beside ? { averages: 'beside' } : {})} data-ui="limit-dots">${f.stretches.length ? `<ul class="ui-limit-dots__means" aria-label="구간마다 평균">${f.stretches.map((s) => `<li>${s.name} ${s.average ? `<span class="ui-before-after__mean"${flag('few', s.average.few)}${hueOf(s)}><i aria-hidden="true"></i>${s.average.words} <b>${s.average.amount}</b></span>` : ''}</li>`).join('')}</ul>` : ''}<div class="ui-dot-map__frame" aria-hidden="true"></div>${ticks('y', f.lines)}` +
    `<div class="ui-dot-map__plot">${f.limit ? `<div class="ui-dot-map__split" aria-hidden="true" style="--_y:${f.limit.y}"><i></i></div>` : ''}${f.stretches.map((s, i) => `${i ? `<i class="ui-limit-dots__turn" style="--_x:${s.from}"></i>` : ''}${s.average ? `<i class="ui-limit-dots__average"${flag('few', s.average.few)}${hueOf(s)} style="--_y:${s.average.y};--_from:${s.from};--_to:${s.to}"></i>${beside ? `<span class="ui-limit-dots__mean" aria-hidden="true" style="--_y:${s.average.y};--_from:${s.from};--_to:${s.to}">${s.average.words} <b>${s.average.amount}</b></span>` : ''}` : ''}`).join('')}` +
    `<ul aria-label="${label}${f.limit ? `, ${f.limit.said}` : ''}">${f.dots.map((d) => dotMark(d, { '--_x': d.x, '--_y': d.y })).join('')}</ul>` +
    `${f.dots.map((d, i) => (d.label ? `<span class="ui-dot-map__name" data-mark="true" data-at="${i}" aria-hidden="true" style="--_x:${d.x};--_y:${d.y}"><i></i>${d.label}</span>` : '')).join('')}</div>` +
    (f.limit
      ? `<div class="ui-limit-dots__limit" aria-hidden="true"><span style="--_y:${f.limit.y}">${f.limit.words} <b>${f.limit.amount}</b></span></div>`
      : '') +
    `${ticks('x', f.ticks)}${dotNotes(f.sizes, f.missing)}</div>`
  );
};

const slopes: [string, number, number][] = [
  ['몬스테라', 410000, 568000],
  ['고무나무', 322000, 284000],
  ['선인장', 196000, 223000],
  ['스투키', 389000, 402000],
  ['손으로 빚은 작은 화분', 141000, 388000],
  ['흙과 비료', 205000, 197000],
];
const slopeChart = (p: Props = {}, most = 6) => {
  const given: SlopeGiven = {
    things: slopes.slice(0, most).map(([name, before, after], i) => ({
      name,
      before,
      after: p.unknown === 'true' && i === 2 ? null : after,
      ...(p.unknown === 'true' && i === 2 ? { reason: '아직 세지 않음' } : {}),
      mark: p.mark === 'true' && i === 4,
    })),
    times: ['4월', '5월'],
    unit: '원',
    counted: '가지',
    zero: p.zero === 'true',
  };
  const label = '물건마다 두 달의 판 돈';
  const fill = p.height === 'fill' ? { height: 'fill' } : {};
  if (p.view === 'table')
    return figureTable(attrs('slope-chart', { ...fill, view: 'table' }), label, slopeTable(given));
  const f = slopeFigure(given);
  const ends = (kind: string, all: typeof f.before) =>
    `<ul class="ui-slope-chart__ends" data-end="${kind}" aria-hidden="true">${all.map((e) => `<li${flag('mark', e.mark)}${flag('faded', e.faded)} style="--_y:${e.y};--_place:${e.place}"><span>${e.name}</span> <b>${e.words}</b></li>`).join('')}</ul>`;
  const leads = (kind: string, all: typeof f.before) =>
    `<div class="ui-slope-chart__leads" data-end="${kind}" aria-hidden="true">${all.map((e) => `<i style="--_y:${e.y};--_place:${e.place}"></i>`).join('')}</div>`;
  return (
    `<div ${attrs('slope-chart', fill)}${flag('zero', f.zero !== undefined)} data-ui="slope-chart" style="--_n:${f.lines.length}">` +
    `<div class="ui-slope-chart__time" data-end="before">${given.times[0]}</div><div class="ui-slope-chart__time" data-end="after">${given.times[1]}</div>` +
    ends('before', f.before) +
    leads('before', f.before) +
    (f.zero === undefined
      ? ''
      : `<div class="ui-slope-chart__zero" aria-hidden="true"><i style="--_y:${f.zero}"><span>0</span></i></div>`) +
    `<ul class="ui-slope-chart__plot" aria-label="${label}">${f.lines
      .map(
        (l) =>
          `<li${flag('mark', l.mark)}${flag('faded', l.faded)}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${l.from}L100 ${l.to}"></path></svg><i style="--_y:${l.from}"></i><span class="ui-slope-chart__dot ui-tooltip-anchor" role="img" aria-label="${l.words}" tabindex="${l.stop ? 0 : -1}" style="--_y:${l.to}"><span class="ui-tooltip" data-side="left" role="tooltip">${l.tip}</span></span></li>`,
      )
      .join('')}</ul>` +
    leads('after', f.after) +
    ends('after', f.after) +
    dotNotes([], f.missing) +
    '</div>'
  );
};

UI.part('dot-map', wireDots);
UI.part('before-after', wireDots);
UI.part('limit-dots', wireDots);
UI.part('slope-chart', wireDots);

const paid: [string, number][] = [
  ['원두와 우유', 3120000],
  ['함께 일하는 사람', 2640000],
  ['가게 세', 1800000],
  ['전기와 물', 460000],
  ['포장 그릇', 350000],
  ['알림 글', 210000],
  ['카드 수수료', 160000],
  ['청소', 60000],
  ['보험', 52000],
  ['꽃', 45000],
  ['음악', 30000],
  ['수리', 28000],
  ['우표', 12000],
  ['열쇠', 8000],
];
const shareSample = (p: Props = {}): ShareGiven => ({
  parts: paid.slice(0, Number(p.parts ?? 8)).map(([name, value], i) => {
    if (p.link === 'true') return { name, value, href: '#' };
    if (p.category === 'true') return { name, value, category: ([5, 2, 3, 7] as const)[i] };
    if (p.bound === 'true' && i === 1) return { name, value, atLeast: true };
    if (p.unknown !== 'true') return { name, value };
    if (i === 3) return { name, value: null, reason: '고지서가 안 옴' };
    return { name, value: i === 5 ? 0 : value };
  }),
  unit: '원',
  digits: p.digits === '1' ? 1 : 0,
  amounts: p.amounts === 'none' ? p.amounts : undefined,
  mark: p.mark === 'true' ? { name: '포장 그릇', words: '줄여 볼 것' } : undefined,
});
const shareTiles = (p: Props = {}, given = shareSample(p)) => {
  const label = '한 달에 쓴 돈';
  const { tiles, mark, none, unknown, table } = shareFigure(given);
  const height = p.height === 'fill' ? p.height : undefined;
  if (p.view === 'table')
    return figureTable(attrs('share-tiles', { height, view: p.view }), label, table);
  const sign = (category: string, words: string) =>
    `<i class="ui-share-tiles__sign" data-category="${category}">${words}</i>`;
  const list =
    tiles.map((t) => `<li class="ui-share-tiles__row" data-words="${t.words}"${t.words === 'full' ? ' hidden=""' : ''} aria-hidden="true">${sign(t.category, String(t.number))}<b>${t.href === undefined ? t.name : `<a href="${t.href}" tabindex="-1">${t.name}</a>`}</b><span>${t.listed}</span></li>`).join('') + // prettier-ignore
    (height && p.low === 'true'
      ? '<li class="ui-share-tiles__row" data-more="" hidden="" aria-hidden="true"></li>'
      : '') + // prettier-ignore
    none.map((words) => `<li class="ui-share-tiles__row" data-none="">${words}</li>`).join('') +
    (mark
      ? `<li class="ui-share-tiles__row" aria-hidden="true"><i class="ui-share-tiles__sign" data-marked="true"></i>${mark}</li>`
      : '');
  const low = p.low === 'true' ? p.low : undefined;
  return `<div ${attrs('share-tiles', { height, fill: plain(p), low })}${litOf(p)} data-ui="share-tiles"><div class="ui-share-tiles__body">${tiles.length ? `<ul class="ui-share-tiles__tiles" aria-label="${label}">${tiles.map((t, i) => `<li data-words="${t.words}"${flag('marked', t.marked)} style="--_x:${t.x};--_y:${t.y};--_w:${t.w};--_h:${t.h};--_part:${t.part}"><${t.href === undefined ? 'span role="img"' : `a href="${t.href}"`} class="ui-share-tiles__tile ui-tooltip-anchor" data-category="${t.category}" aria-label="${t.said.replaceAll('\n', ', ')}" tabindex="${i ? -1 : 0}"><span class="ui-share-tiles__words"><b>${t.name}</b>${t.amount && `<span>${t.amount}</span>`}<span>${t.share}</span></span><i class="ui-share-tiles__number">${t.number}</i>${tipOf(t.said)}</${t.href === undefined ? 'span' : 'a'}></li>`).join('')}</ul>` : ''}<ul class="ui-share-tiles__list">${list}</ul>${unknown ? `<p class="ui-share-tiles__unknown">${unknown}</p>` : ''}</div></div>`;
};
UI.part('share-tiles', (el) => {
  wireFigureMarks(el);
  placeTiles(el);
});

const seatSample = (p: Props = {}): SeatGiven => {
  const many = p.seats === '32';
  if (p.goal === 'needed') return { of: 14, taken: 5, held: 1, goal: 9 };
  if (p.part === 'true') return { of: 14, taken: 11.5 };
  return {
    of: many ? 32 : 14,
    goal: p.goal === 'beyond' ? 8 : undefined,
    taken:
      p.unknown === 'true' ? null : (many ? 23 : 11) + (p.over === 'true' ? (many ? 9 : 4) : 0),
    held: p.held === 'false' ? undefined : many ? 4 : 1,
  };
};
const seatSquares = (p: Props = {}) => {
  const label = '도자기 수업의 자리';
  const { blocks, fives, beyond, count, aim, keys, said, table } = seatFigure(seatSample(p));
  const height = p.height === 'fill' ? p.height : undefined;
  const size = p.size === 's' ? p.size : undefined;
  if (p.view === 'table')
    return figureTable(attrs('seat-squares', { height, view: p.view }), label, table);
  const square = ({ kind, parts = [] }: Partial<Seat>) =>
    `<i data-kind="${kind}"${flag('parts', !!parts.length)}>${parts.map((q) => `<b data-kind="${q.kind}" style="--_from:${q.from};--_to:${q.to}"></b>`).join('')}</i>`;
  const block = (all: Seat[][], over = false) =>
    `<span class="ui-seat-squares__block"${flag('over', over)}>${all.map((five) => `<span>${five.map(square).join('')}</span>`).join('')}</span>`;
  return `<div ${attrs('seat-squares', { height, size })} style="--_blocks:${blocks}"><div class="ui-seat-squares__body ui-tooltip-anchor" role="img" aria-label="${[label, ...said].join(', ')}" tabindex="0">${fives.length ? `<span class="ui-seat-squares__seats">${block(fives)}${beyond.length ? block(beyond, true) : ''}</span>` : ''}${size && fives.length ? '' : `<div class="ui-seat-squares__words"><span class="ui-seat-squares__count"><b>${count.taken}</b> / ${count.of}${aim ? `<small>${aim}</small>` : ''}</span><ul class="ui-seat-squares__keys">${keys.map((k) => `<li>${square({ kind: k.kind })}<span>${k.name}</span>${k.count ? `<b>${k.count}</b>` : ''}</li>`).join('')}</ul></div>`}${tipOf(said.join('\n'))}</div></div>`;
};

/* ---- how many and who; where on one scale; shares of groups of different size ---- */
const mark = (cls: string, said: string[], stop: boolean, more = '', side = 'top') =>
  `class="${cls} ui-tooltip-anchor"${more} role="img" aria-label="${said.join(', ')}" tabindex="${stop ? 0 : -1}">` +
  `{}<span class="ui-tooltip" data-side="${side}" role="tooltip">${said.join('\n')}</span>`;

const countSample = (p: Props = {}): CountGiven => {
  const own = p.category === 'true' || p.light === 'true';
  const many = p.people === '430';
  const single = p.people === '114';
  const unknown = p.unknown === 'true';
  return {
    per: single ? 1 : undefined,
    groups: [
      {
        name: '처음 온 사람',
        value: many ? 184 : single ? 7 : 14,
        change: many ? '지난달보다 36명 많음' : '지난달보다 5명 많음',
        category: own ? 2 : undefined,
      },
      {
        name: '다시 온 사람',
        value: unknown ? null : many ? 203 : single ? 103 : 23,
        known: unknown ? '30명 미만' : undefined,
        change: unknown ? undefined : many ? '지난달보다 12명 적음' : '지난달과 같음',
        category: own ? 5 : undefined,
      },
      { name: '취소한 사람', value: many ? 43 : 4, crossed: true },
    ],
  };
};
const countDots = (p: Props = {}, given = countSample(p)) => {
  const label = '도자기 수업에 온 사람';
  const height = p.height === 'fill' ? p.height : undefined;
  if (p.view === 'table')
    return figureTable(attrs('count-dots', { height, view: p.view }), label, countTable(given));
  const { rows, most, note } = countFigure(given);
  return `<div ${attrs('count-dots', { height, per: given.per ? 'own' : undefined })} data-ui="count-dots" style="--_n:${most}${lightOf(p)}"><ul class="ui-count-dots__groups" aria-label="${label}">${rows
    .map((r, i) => {
      const fives = r.fives
        .map(
          (five) =>
            `<span>${five.map((d) => `<i${flag('rest', d === 'rest')}></i>`).join('')}</span>`,
        ) // prettier-ignore
        .join('');
      const cls = mark('ui-count-dots__dots', r.said, !i, flag('crossed', r.crossed) + flag('none', !r.fives.length) + (r.category ? ` data-category="${r.category}"` : '')); // prettier-ignore
      return `<li><div class="ui-count-dots__words" aria-hidden="true"><span>${r.name}</span><b${flag('unknown', r.unknown)}>${r.amount}</b>${r.change ? `<small>${r.change}</small>` : ''}</div><span ${cls.replace('{}', fives)}</span></li>`;
    })
    .join('')}</ul>${note ? `<p class="ui-count-dots__note">${note}</p>` : ''}</div>`;
};

/* data-size is written only when asked for */
const small = (p: Props) => (p.size === 's' ? p.size : undefined);
const rowSample = (p: Props = {}): RowsGiven => ({
  things: (
    [
      ['물레 첫걸음', 91],
      ['손으로 빚는 접시', 88],
      ['유약 입히기', 84],
      ['아이와 함께 만드는 컵', 76],
      ['흙 고르기', 62],
    ] as const
  ).map(([name, value], i) =>
    p.unknown === 'true' && i === 2
      ? { name, value: null, reason: '다섯 명만 답함' }
      : { name, value, atLeast: p.unknown === 'true' && i === 3, mark: p.mark === 'true' && i === 4, category: p.light === 'true' ? ([5, 2, 3, 7, 1] as const)[i] : undefined },
  ), // prettier-ignore
  unit: '점',
  target: p.line === 'target' || p.line === 'both' ? 70 : undefined,
  average: p.line === 'average' || p.line === 'both' ? 80.2 : undefined,
  min: p.scale === 'own' ? 50 : undefined,
  max: 100,
});
const dotRows = (p: Props = {}, given = rowSample({ line: 'target', ...p })) => {
  const label = '수업마다 준 점수';
  const height = p.height === 'fill' ? p.height : undefined;
  if (p.view === 'table')
    return figureTable(
      attrs('dot-rows', { size: small(p), height, view: p.view }),
      label,
      rowTable(given),
    );
  const axis = p.axis === 'true';
  const size = axis ? 's' : small(p);
  const lead = p.lead === 'true';
  const { lines, marks, rows } = rowFigure(given);
  const rules =
    lines.map((l) => `<i${flag('zero', l.zero)} style="--_x:${l.x}"></i>`).join('') +
    marks.map((m) => `<i data-line="${m.kind}" style="--_x:${m.x}"></i>`).join('');
  return `<div ${attrs('dot-rows', { size, lead: lead ? 'true' : undefined, axis: axis ? 'true' : undefined, height })}${litOf(p)} data-ui="dot-rows">${marks.length ? `<ul class="ui-dot-rows__keys">${marks.map((m) => `<li><i data-line="${m.kind}"></i>${m.words}</li>`).join('')}</ul>` : ''}<div class="ui-dot-rows__body"><ul class="ui-dot-rows__rows" aria-label="${label}">${rows
    .map((r) => {
      const dot = mark('ui-dot-rows__dot', r.said, r.stop, (r.category ? ` data-category="${r.category}"` : '') + flag('least', r.atLeast) + (r.at === undefined ? flag('unknown', true) : ` style="--_x:${r.at}"`), r.side); // prettier-ignore
      return `<li${flag('mark', r.mark)}${flag('faded', r.faded)}><span class="ui-dot-rows__name" aria-hidden="true">${r.name}</span><span class="ui-dot-rows__track">${rules}${lead && r.at !== undefined ? `<i class="ui-dot-rows__lead" style="--_x:${r.at}"></i>` : ''}<span ${dot.replace('{}', r.at === undefined ? r.amount : '')}</span></span>${r.at === undefined ? '' : `<b class="ui-dot-rows__amount" aria-hidden="true">${r.amount}</b>`}</li>`;
    })
    .join(
      '',
    )}</ul><div class="ui-dot-rows__scale" aria-hidden="true">${lines.map((l) => `<span style="--_x:${l.x}">${l.words}</span>`).join('')}</div></div></div>`;
};

const ringSample = (p: Props = {}): RingsGiven => ({
  groups: (
    [
      ['20대', 48, 15],
      ['30대', 126, 71],
      ['40대', 83, 52],
      ['50대 이상', 21, 17],
    ] as const
  ).map(([name, of, value], i) => ({
    name,
    of: p.small === 'true' && i === 3 ? 9 : of,
    ...(p.unknown === 'true' && i === 0
      ? { value: null, known: '10명 미만' }
      : { value: p.small === 'true' && i === 3 ? 7 : value, atLeast: p.unknown === 'true' && i === 2 }), // prettier-ignore
    category: p.category === 'true' || p.light === 'true' ? ([5, 2, 3, 7] as const)[i] : undefined,
    mark: p.mark === 'true' && i === 2,
  })),
});
const shareRings = (p: Props = {}, given = ringSample(p)) => {
  const label = '나이마다 다시 온 사람';
  const wide = p.width === 'fill';
  const size = wide ? 's' : small(p);
  const height = p.height === 'fill' ? p.height : undefined;
  if (p.view === 'table')
    return figureTable(
      attrs('share-rings', { size, height, view: p.view }),
      label,
      ringTable(given),
    );
  const { rings, note } = ringFigure(given, size);
  return `<div ${attrs('share-rings', { size, width: wide ? 'fill' : undefined, height })}${litOf(p)} data-ui="share-rings"><ul class="ui-share-rings__rings" aria-label="${label}" style="--_n:${rings.length}">${rings
    .map((r, i) => {
      const inside = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ui-share-rings__track" cx="50" cy="50" r="43"></circle><path class="ui-share-rings__rim" d="${RING}" pathLength="100"></path><path class="ui-share-rings__value" d="${RING}" pathLength="100"></path><circle class="ui-share-rings__edge" cx="50" cy="50" r="50"></circle><circle class="ui-share-rings__edge" cx="50" cy="50" r="36"></circle></svg>${size ? '' : `<span class="ui-share-rings__share"><b>${r.share?.percent ?? '–'}</b>${r.share?.bound ? `<small>${r.share.bound}</small>` : ''}</span>`}`;
      const ring = mark('ui-share-rings__ring', r.said, r.stop, (r.category ? ` data-category="${r.category}"` : '') + flag('unknown', r.unknown) + ` style="${wide ? `--_part:${r.part}` : `--_d:${r.d}rem`};--_at:${r.share?.at ?? 0}"`); // prettier-ignore
      return `<li${flag('mark', r.mark)}${flag('faded', r.faded)}><span ${ring.replace('{}', inside)}</span><span class="ui-share-rings__words" aria-hidden="true">${size ? `<span>${r.name}</span><b>${r.brief}</b>` : `<b>${r.name}</b><span>${r.count}</span>`}</span></li>`;
    })
    .join('')}</ul>${note ? `<p class="ui-share-rings__note">${note}</p>` : ''}</div>`;
};
for (const id of ['count-dots', 'dot-rows', 'share-rings']) UI.part(id, wireFigureMarks);

export const charts: Topic = {
  id: 'charts',
  ko: '대시보드 그래프',
  en: 'Charts',
  items: [
    {
      id: 'mini-chart',
      ko: '작은 그래프',
      en: 'Mini chart',
      also: ['스파크라인', '숫자 밑 그래프', '미니 차트'],
      keywords: [
        '큰 숫자 밑의 작은 선',
        '축이 없는 작은 막대',
        '몇 개 가운데 몇 개를 네모로',
        '끝에 점이 있는 선',
      ],
      use: '핵심 숫자 하나가 어떻게 움직였는지 그 숫자 칸의 발에 보일 때. 점마다 그때의 값이 가리키거나 누르면 나온다. 점이 너무 촘촘하면 처음과 마지막 값만 나온다.',
      rules: [
        '숫자 칸 안에서 height=fill이면 남은 높이를 칸의 가장자리까지 채운다. 막대가 칸의 둥근 모서리에 닿지 않게 하려면 inset을 준다.',
        '점마다 따로 할 말이 있으면 words로 준다(3월 318명, 하루 쉼). 때와 값 대신 그 말이 나온다.',
        '눈금이나 번호 표시가 있어야 하면 작은 카드에 선 그래프(line-chart)를 넣는다.',
        '한 분야의 숫자이면 그 분류 색(category)을, 다른 그래프에서 회색인 나머지의 숫자이면 rest를, 0 아래로 내려가는 막대에 번 것과 잃은 것을 색으로 보이려면 gainLoss를 준다.',
        '이어지는 값은 선, 달마다 따로 세는 양은 막대, 몇 개 가운데 몇 개는 네모로 그린다.',
        '모르는 값은 null로 준다. 0으로 그리거나 선으로 잇지 않는다. 아는 만큼(known: 3명 미만)은 말로만 나온다.',
        '네모는 마흔 개까지. 더 많으면 가로 막대 측정기(linear-meter)를 쓴다.',
      ],
      diff: {
        'line-chart': '축과 달 이름이 없고, 숫자 칸에 딸린 그림',
        'column-chart': '한 달 한 달의 값이 아니라 움직임만',
        'linear-meter': '비율이 아니라 낱개를 센다',
      },
      props: {
        form: ['line', 'bars', 'squares'],
        'below-zero': ['false', 'true'],
        unknown: ['false', 'true'],
        height: ['own', 'fill', 'inset'],
        category: HUES,
        'gain-loss': ['false', 'true'],
        light: ['false', 'true'],
      },
      labels: {
        light: '연한 면',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        inset: '칸의 여백 안에서 채움',
        category: '분류 색',
        'category.none': '없음',
        'category.rest': '나머지(회색)',
        'gain-loss': '막대의 번 것과 잃은 것 색',
        form: '모양',
        line: '선',
        bars: '막대',
        squares: '네모',
        'below-zero': '0 아래로 내려간 값',
        unknown: '모르는 값',
      },
      parts: {
        '선의 자리': 'plot',
        선: 'line',
        '옅은 바탕': 'ground',
        '마지막 점': 'dot',
        '점마다 가리키는 자리': 'mark',
        막대: 'bars',
        네모: 'squares',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['feedback'],
      tokens: [
        'color/track',
        'color/bar',
        'color/ink',
        'color/ink-3',
        'color/diverging-low-2',
        'color/diverging-high-2',
        'figure/light',
        'radius/s',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => miniChart(p),
      stage: () =>
        `<div class="demo-charts-minis">${[{ form: 'line' }, { form: 'bars', 'below-zero': 'true' }, { form: 'squares' }].map((p) => miniChart(p)).join('')}</div>`,
    },
    {
      id: 'heat-grid',
      ko: '색 칸 그래프',
      en: 'Heat grid',
      also: ['히트맵', '열지도', '색 표'],
      keywords: [
        '많을수록 짙은 칸',
        '요일과 시각마다 얼마나 많은지',
        '값과 수량에 따라 이익이 되는 곳',
        '0을 가운데 둔 두 색',
      ],
      use: '두 가지를 가로와 세로에 놓고 언제 어디가 많은지, 또는 어디서부터 이익인지 볼 때.',
      rules: [
        '많고 적음은 한 색의 짙기로, 0을 가운데 둔 값은 두 색으로 보인다(sides). 숫자는 늘 칸 안에 적는다.',
        '두 색일 때는 부호가 바뀌는 칸 사이에 선이 그어진다. 0은 어느 쪽도 아니고 가운데 색이다.',
        '이익과 손해를 더 잘게 나누려면 한쪽의 단계를 셋이나 넷으로 한다(depths). 단계의 폭은 0에서 가장 큰 값까지 고르다.',
        '칸마다 9,000과 1.2만이 섞이면 amountsIn="만"으로 한 단위에 맞춘다. 단위는 표시 설명에 한 번만 적힌다.',
        '숫자보다 뜻이 먼저인 칸(본전)에는 짧은 말(words)을 준다. 두 줄까지 쓰고, 금액은 가리키거나 표로 볼 때 나온다.',
        '작은 카드에는 낮은 모양(size=s)을 쓴다.',
        '테두리는 지금 칸이나 제목이 말하는 칸 하나에만 두른다. 그 뜻은 표시 설명에 나온다.',
        '모르거나 한 적이 없는 것은 0이 아니다. 까닭(reason: 휴무)이나 아는 만큼(known: 3명 미만)을 적은 빈칸으로 둔다.',
        '아직 다 세지 않은 칸은 지금까지의 수를 그 색으로 보이고 점선을 두른다(unfinished). 뜻은 표시 설명에 나온다.',
        '좁은 곳에서는 칸을 줄이지 않는다. 줄 이름은 그대로 있고 칸이 옆으로 밀린다.',
        '칸에 자세한 것을 여는 주소(href)를 주면 칸이 링크가 된다. 누르면 바로 열리므로, 누를 수 있다는 것을 그래프의 설명에 적는다.',
        '휴대폰에서 모든 칸을 한 번에 보이려면 narrow=fit을 준다. 열두 칸쯤까지 맞고, 숫자가 들어가지 않으면 색만 보이고 숫자는 누르면 나온다. 칸이 링크이면 휴대폰에서 숫자를 볼 수 없으니, 표로 보이거나 narrow=fit을 쓰지 않는다.',
      ],
      diff: {
        table: '정확한 수를 하나씩 읽기보다 어디가 짙은지 먼저 볼 때',
        'column-chart': '한 가지가 아니라 두 가지(요일과 시각)에 따라 달라지는 양',
      },
      props: {
        sides: ['one', 'two'],
        depths: ['2', '4'],
        'amounts-in': ['each', 'man'],
        words: ['false', 'true'],
        mark: ['true', 'false'],
        unknown: ['false', 'true'],
        unfinished: ['false', 'true'],
        link: ['false', 'true'],
        size: ['m', 's'],
        narrow: ['scroll', 'fit'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        sides: '색',
        one: '한 색의 짙기',
        two: '0을 가운데 둔 두 색',
        depths: '두 색일 때 한쪽의 단계',
        'amounts-in': '칸의 단위',
        each: '칸마다 짧게',
        man: '모두 만 단위로',
        words: '제 말을 적은 칸',
        mark: '테두리를 두른 칸',
        size: '크기',
        m: '보통',
        s: '낮은 모양',
        unknown: '값이 없는 칸',
        unfinished: '아직 진행 중인 칸',
        link: '칸이 링크',
        narrow: '좁은 곳에서',
        scroll: '옆으로 밀림',
        fit: '모든 칸을 한 번에',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '밀리는 자리': 'frame',
        표: 'table',
        '줄 이름': 'name',
        칸: 'cell',
        '표시 설명': 'legend',
        '색의 단계': 'ramp',
        '색만 보인다는 말': 'hint',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/focus',
        'color/sequential-1',
        'color/sequential-2',
        'color/sequential-3',
        'color/sequential-4',
        'color/sequential-5',
        'color/diverging-low-2',
        'color/diverging-low-1',
        'color/diverging-mid',
        'color/diverging-high-1',
        'color/diverging-high-2',
        'type/label',
        'type/small',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/s',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => heatGrid(p),
      stage: () => {
        /* two rows and four columns: a cell of the catalogue has no more room */
        const two = heatSample({ sides: 'two' });
        const rows = two.rows.slice(1, 3).map((r) => ({ ...r, values: r.values.slice(1) }));
        return `<div class="demo-charts-heat">${heatGrid({}, { ...two, columns: two.columns.slice(1), rows })}</div>`;
      },
    },
    {
      id: 'stacked-areas',
      ko: '쌓은 면 그래프',
      en: 'Stacked areas',
      also: ['누적 영역 그래프', '영역 차트', '면적 그래프'],
      keywords: [
        '전체와 그 안의 몫이 어떻게 변했는지',
        '층층이 쌓은 면',
        '오른쪽 끝에 이름이 있는 층',
        '바꾼 날에 번호를 붙인 그래프',
      ],
      use: '전체가 어떻게 변했고 그 안에서 저마다의 몫이 어떻게 달라졌는지, 우리가 바꾼 일 때문인지 볼 때.',
      rules: [
        '한 전체를 이루는 둘에서 여섯 가지만 쌓는다. 더 많으면 작은 것들이 ‘그 밖 N개’ 한 층이 된다(limit).',
        '순서를 정하지 않으면 가장 덜 변한 것이 맨 밑, 가장 많이 변한 것이 맨 위에 온다. 늘 같은 순서여야 하면 order="given"을 준다.',
        '이름이 길면 그래프 아래의 목록으로 둔다(names="under").',
        '한 전체의 부분이 아닌 여러 양은 쌓지 않는다. 겹친 면은 쌓은 면으로 잘못 읽히므로 선 그래프로 나눈다.',
        '우리가 바꾼 일은 그때에 번호로 표시한다(marks). 말은 번호 옆에, 자리가 모자라면 그래프 밑 목록에 적힌다. 쪽에 목록이 이미 있으면 번호만 둔다(notes="page", number).',
        '적어도 얼마인지만 아는 값은 그만큼 쌓는다(atLeast). 전체에도 ‘이상’이 붙고, 몫은 이상이나 이하로 적힌다.',
        '같은 것이 여러 그래프에 나오면 그것에 색을 정해 준다(category). 순서가 바뀌어도, 다른 그래프에서도 같은 색이다.',
        '하나라도 모르는 때는 전체도 모르는 때다. 모든 층을 비우고 까닭을 적는다.',
      ],
      diff: {
        'line-chart': '한 양의 오르내림이 아니라 전체와 그 안의 몫',
        'column-chart': '달마다 견주는 두세 가지 양이 아니라 이어지는 전체',
        'split-bar': '한때의 몫이 아니라 몫이 변해 온 길',
      },
      props: {
        parts: ['4', '2', '6', '8'],
        order: ['steady', 'given'],
        names: ['beside', 'under'],
        marks: ['false', 'true', 'page'],
        least: ['false', 'true'],
        unknown: ['false', 'true'],
        category: ['false', 'true'],
        fill: ['pattern', 'plain'],
        light: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        parts: '몇 가지',
        order: '쌓는 순서',
        steady: '덜 변한 것이 밑',
        names: '이름의 자리',
        beside: '층 옆',
        under: '그래프 아래',
        given: '준 순서대로',
        marks: '번호 표시',
        page: '목록은 쪽에 따로 있음',
        least: '적어도 얼마인지만 아는 때',
        unknown: '모르는 때',
        category: '정한 색',
        fill: '칠',
        pattern: '무늬 있음',
        plain: '색만',
        height: '높이',
        own: '정해진 높이',
        'height.fill': '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '이름과 몫': 'names',
        층: 'area',
        '층 사이': 'seam',
        '층의 테두리': 'edge',
        '이름을 잇는 선': 'leads',
        '모르는 때': 'gap',
        '이름의 색': 'swatch',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback', 'indicators'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'figure/light',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/meter',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => stackedAreas(p),
      stage: () => `<div class="demo-charts-stack">${stackedAreas({ parts: '3' })}</div>`,
    },
    {
      id: 'waterfall-chart',
      ko: '계단 막대',
      en: 'Waterfall chart',
      also: ['폭포 차트', '워터폴', '브리지 차트'],
      keywords: [
        '번 돈에서 무엇이 빠지고 얼마가 남는지',
        '계단처럼 내려가는 막대',
        '처음과 끝 사이에 더하고 뺀 것',
        '매출에서 이익까지',
      ],
      use: '처음 값에서 무엇이 얼마씩 빠지거나 더해져서 마지막 값이 되는지 보일 때.',
      rules: [
        '마지막 값은 주지 않는다. 처음 값과 단계를 더해 부품이 스스로 셈한다.',
        '빠지는 것은 0보다 작은 수로, 더해지는 것은 0보다 큰 수로 준다.',
        '모르는 단계는 null과 까닭(reason), 아는 만큼(known)으로 준다. 마지막 칸이 그것 없이 셈했다고 밝힌다.',
        '색은 테마에서 정한다: 처음 값(color/flow-whole), 더해진 것(flow-in), 빠진 것(flow-out), 남은 것(flow-left), 모자란 것(flow-short).',
        '아주 작은 단계도 보이도록 가장 낮은 높이가 있다. 정확한 크기는 적힌 숫자로 읽는다.',
        '좁은 곳에서는 줄이지 않고 위에서 아래로 가는 줄로 바뀐다. 단계가 많거나 이름이 길면 넓은 곳에서도 그렇게 세운다(orientation="vertical").',
      ],
      diff: {
        'split-bar': '몫이 아니라 빼고 더하는 차례를 보일 때',
        'column-chart': '달마다의 값이 아니라 한 값이 다른 값이 되는 길',
      },
      props: {
        adds: ['false', 'true'],
        'below-zero': ['false', 'true'],
        unknown: ['false', 'true'],
        tiny: ['false', 'true'],
        orientation: ['auto', 'vertical'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        adds: '더해지는 단계',
        'below-zero': '0 아래로 끝남',
        unknown: '모르는 단계',
        tiny: '아주 작은 단계',
        orientation: '가는 쪽',
        auto: '자리의 너비에 따라',
        vertical: '위에서 아래로',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '들어갈 자리를 재는 틀': 'fit',
        '칸 모두': 'columns',
        '칸 하나': 'column',
        '가리키는 자리': 'mark',
        막대: 'bar',
        '이어 주는 점선': 'link',
        값: 'amount',
        이름: 'name',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/flow-whole',
        'color/flow-in',
        'color/flow-out',
        'color/flow-left',
        'color/flow-short',
        'figure/pattern',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/2',
        'space/3',
        'radius/s',
        'radius/meter',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => waterfallChart(p),
      stage: () => {
        /* three steps: with more the columns have no room here and turn into rows */
        const given = waterfallSample();
        return `<div class="demo-charts-figure"><p class="ui-box__caption">이번 달에 들어오고 나간 돈 · 원</p>${waterfallChart({ height: 'fill' }, { ...given, steps: given.steps.slice(0, 3) })}</div>`;
      },
    },
    {
      id: 'swing-bars',
      ko: '양쪽 막대',
      en: 'Swing bars',
      also: ['토네이도 차트', '민감도 막대', '나비 막대'],
      keywords: [
        '무엇을 바꾸면 결과가 가장 많이 달라지는지',
        '가운데 줄에서 양쪽으로 뻗는 막대',
        '올리면 얼마, 내리면 얼마',
        '무엇부터 손댈지',
      ],
      use: '바꿀 수 있는 것 여럿 가운데 어느 하나가 결과를 가장 많이 바꾸는지 견줄 때.',
      rules: [
        '한 줄에 한 가지만 바꾼다. 얼마나 바꾸는지는 이름 밑의 작은 줄(note)에 적는다.',
        '줄의 차례는 주지 않아도 된다. 가장 긴 막대가 맨 위로 간다.',
        '왼쪽과 오른쪽은 무엇을 하는지이고, 이익인지 손해인지는 부호와 색이 말한다.',
        '짧게 적은 금액이 서로 같아 보이면 digits={1}로 소수 한 자리까지 적는다(12.3만).',
        '모르는 쪽은 null, 할 수 없거나 묻지 않는 쪽은 비워 둔다. 비운 쪽은 그리지 않고 표에는 없음이라고 나온다. 달라지지 않는 것은 0으로 준다.',
        '반대쪽(opposite)을 모두 비우면 한쪽만 그린다.',
      ],
      diff: {
        'rank-bars': '한 값의 크기 순서가 아니라, 바꿨을 때 양쪽으로 달라지는 폭',
        'heat-grid': '두 가지를 함께 바꿀 때가 아니라 하나씩 바꿀 때',
      },
      props: {
        opposite: ['true', 'false'],
        'one-sided': ['false', 'true'],
        unknown: ['false', 'true'],
        digits: ['0', '1'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        opposite: '반대쪽 막대',
        'one-sided': '한쪽만 있는 줄',
        unknown: '모르는 쪽',
        digits: '짧은 금액의 소수 자리',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그림 전체': 'plot',
        머리: 'head',
        '쪽의 이름': 'side',
        '줄 모두': 'rows',
        '줄 하나': 'row',
        이름: 'name',
        '가리키는 자리': 'mark',
        막대: 'bar',
        값: 'amount',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/diverging-low-2',
        'color/diverging-high-2',
        'type/label',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/2',
        'space/3',
        'radius/meter',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => swingBars(p),
      stage: () => {
        /* two rows: a cell of the catalogue has no more room */
        const given = swingSample();
        return `<div class="demo-charts-figure"><p class="ui-box__caption">한 달에 남는 돈이 달라지는 만큼 · 원</p>${swingBars({}, { ...given, rows: [given.rows[1]!, given.rows[0]!] })}</div>`;
      },
    },
    {
      id: 'step-flow',
      ko: '단계 흐름 그래프',
      en: 'Step flow',
      also: ['퍼널', '깔때기 그래프', '전환 단계'],
      keywords: [
        '어느 단계에서 사람이 빠지는지',
        '단계마다 좁아지는 그림',
        '본 사람 가운데 몇이 신청했는지',
        '다음 단계로 넘어간 비율',
      ],
      use: '같은 사람들이 차례로 거치는 단계 가운데 어디에서 가장 많이 빠지는지 볼 때.',
      rules: [
        '두께가 곧 수다. 작은 단계를 일부러 두껍게 그리지 않고, 너무 가늘면 보이는 만큼만 남긴다.',
        '첫 단계가 나머지보다 열 배 넘게 크면 그 단계만 끊어 그린다. 끊긴 곳 다음부터는 서로 같은 자로 잰 두께다.',
        '넘어간 비율은 단계 사이에 적는다. 적어도 그만큼인 수(atLeast)에서 나온 비율에는 ‘이하’가 붙는다.',
        '가장 낮은 비율은 markWeakest를 줄 때만 표시한다. 비율이 비슷하거나 모르는 단계가 있으면 주어도 표시하지 않는다.',
        '모르는 단계는 0이 아니다. 점선으로 잇고 까닭을 적으며 앞뒤의 비율은 비운다.',
        '비율을 소수 한 자리까지 적으려면 digits={1}을 준다.',
        '비율보다 먼저 알릴 것(평균 3일)이 있으면 그 단계에 words를 준다. 비율 자리에 그 말이 서고, 비율은 가리키거나 표로 볼 때 나온다.',
        '단계의 색(category)은 막대에만 든다. 옆 그래프에서 같은 것을 가리키는 색일 때만 준다.',
        '앞 단계에서 이어지지 않는 단계는 apart로 준다. 몸통을 잇지 않고 ‘따로 셈’이라고 적으며, 그 뒤의 비율은 그 단계부터 다시 센다.',
        '둘에서 열 단계까지. 이름과 비율이 들어가지 않는 곳에서는 아래로 흐르고, 늘 아래로 흐르게 하려면 orientation="vertical"을 준다. 낮은 카드에는 size=s를 쓴다.',
      ],
      diff: {
        'rank-bars': '서로 다른 것의 순위가 아니라 같은 사람들이 거치는 차례',
        'split-bar': '한 전체를 나눈 몫이 아니라 단계마다 남은 수',
        'step-indicator': '지금 어느 단계에 있는지가 아니라 단계마다 몇이 남았는지',
      },
      props: {
        first: ['even', 'large'],
        steps: ['4', '8'],
        weakest: ['false', 'true'],
        bound: ['false', 'true'],
        unknown: ['false', 'true'],
        apart: ['false', 'true'],
        digits: ['0', '1'],
        words: ['false', 'true'],
        category: ['false', 'true'],
        size: ['m', 's'],
        orientation: ['auto', 'vertical'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        first: '첫 단계',
        even: '나머지와 견줄 만함',
        large: '나머지보다 훨씬 큼',
        steps: '단계 수',
        apart: '이어지지 않는 단계',
        weakest: '가장 낮은 비율 표시',
        bound: '적어도 그만큼인 수',
        unknown: '모르는 단계',
        digits: '비율의 소수 자리',
        words: '비율 자리에 제 말',
        category: '단계의 색',
        size: '크기',
        m: '보통',
        s: '낮은 모양',
        orientation: '흐르는 쪽',
        auto: '자리의 너비에 따라',
        vertical: '아래로',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그려지는 자리': 'plot',
        단계: 'bar',
        '단계 사이': 'piece',
        '끊긴 자리': 'tear',
        '넘어간 비율': 'share',
        이름: 'name',
        수: 'count',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/label',
        'type/small',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'radius/s',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => stepFlow(p),
      stage: () => `<div class="demo-charts-flow">${stepFlow({}, 3)}</div>`,
    },
    {
      id: 'dot-map',
      ko: '점 지도',
      en: 'Dot map',
      also: ['산점도', '분산형 차트', '사분면 그래프'],
      keywords: [
        '두 가지를 함께 견주어 어디에 몰려 있는지',
        '네 칸으로 나눈 그래프',
        '생각한 것과 실제가 맞았는지',
        '자주 사고 많이 쓰는 손님',
      ],
      use: '저마다 두 가지 값이 있는 것들이 어디에 몰려 있는지, 또는 생각한 값과 실제 값이 맞았는지 볼 때.',
      rules: [
        '네 칸에는 그 자리의 뜻을 짧게 적는다(quarters). 나누는 선은 정해 준 값에, 값이 없으면 가운데값에 선다.',
        '여덟 개까지는 모두 이름이 붙는다. 더 많으면 mark를 준 것만 붙고, 나머지는 가리키거나 누르면 나온다.',
        '생각과 실제를 견줄 때는 equal을 준다. 두 축이 같은 자를 쓰고, 둘이 같은 자리에 선이 그어진다.',
        '60개가 넘으면 점 하나가 열 개를 뜻하고 그렇게 적힌다. 표시한 것은 따로 그린다.',
        '모르는 것은 0이 아니다. 그리지 않고 그래프 아래에 이름과 까닭을 적는다.',
        '세 번째 값은 size로 준다. 점의 넓이가 그 값이고, 크기의 뜻이 그래프 아래에 나온다. 60개가 넘으면 쓰지 않는다.',
        '값은 있으나 믿기에 모자란 것은 unsure로 주고 까닭을 적는다. 속이 빈 점선 동그라미가 된다.',
        '갈래가 있으면 그 분류 색(category)을 점에 준다. 어느 색이 무엇인지는 화면의 말이나 범례가 알려 준다.',
        '눈여겨볼 칸에는 말과 함께 색을 준다(quarters의 category). 칸의 바탕이 그 색으로 연해진다. 하나나 둘에만 준다.',
        '축은 값이 있는 데서 시작한다. 얼마나 큰지까지 볼 축에는 zero를 준다. 비율은 0에서 100까지의 수로 주고 unit을 %로 적는다.',
        '몰려 있다고 해서 하나가 다른 하나의 까닭이라고 적지 않는다.',
      ],
      diff: {
        'heat-grid': '정해진 칸마다 얼마인지가 아니라 하나하나가 놓인 자리',
        'rank-bars': '한 가지 값의 순위가 아니라 두 가지 값을 함께 견줌',
      },
      props: {
        form: ['quarters', 'equal'],
        dots: ['8', '24', '140'],
        unknown: ['false', 'true'],
        size: ['false', 'true'],
        unsure: ['false', 'true'],
        category: ['false', 'true'],
        ground: ['false', 'true'],
        zero: ['false', 'true'],
        height: ['own', 'fill'],
        light: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        form: '묻는 것',
        quarters: '어디에 몰려 있나',
        equal: '생각이 맞았나',
        dots: '점의 수',
        unknown: '모르는 것',
        size: '점의 넓이로 보는 값',
        unsure: '확실하지 않은 것',
        category: '정한 색',
        ground: '칸의 색',
        zero: '0에서 시작하는 가로축',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그려지는 자리': 'plot',
        점: 'dot',
        이름: 'name',
        '칸의 뜻': 'corners',
        '칸의 바탕': 'ground',
        '나누는 선': 'split',
        '같은 자리의 선': 'equal',
        '모르는 것': 'missing',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'figure/light',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => dotMap(p),
      stage: () => `<div class="demo-charts-dots">${dotMap({ dots: '24' })}</div>`,
    },
    {
      id: 'before-after',
      ko: '앞뒤 점 그래프',
      en: 'Before and after',
      also: ['전후 비교', '평균 비교', '바꾸기 전과 뒤'],
      keywords: [
        '바꾼 날 앞뒤로 달라졌는지',
        '앞뒤 평균 견주기',
        '하루하루를 점으로',
        '본전을 넘은 날',
      ],
      use: '무엇을 바꾼 날의 앞과 뒤가 다른지, 한 번 한 번의 값과 평균으로 볼 때.',
      rules: [
        '점 하나가 한 번이다. 양쪽은 같은 자를 쓰고, 저마다의 평균이 선과 수로 나온다.',
        '다섯 번이 안 되는 쪽의 평균은 점선이고 ‘3번의 평균’처럼 몇 번인지 말한다.',
        '달라진 까닭이나 증거라고 적지 않는다. 제목도 ‘일찍 연 뒤 손님이 더 왔다’까지만 쓴다.',
        '얻지도 잃지도 않는 값이 있으면 even으로 준다. 양쪽을 지나는 선과 말이 나온다.',
        '날짜가 띄엄띄엄하거나 언제였는지가 중요하면 값마다 date를 준다. 점이 제 날짜에 서고, 두 기간의 이름과 평균이 그래프 위에 나란히 나온다.',
        '어느 값 아래나 위가 뜻이 있으면 zone으로 준다. 그 구간을 옅게 칠하고 뜻을 그래프 아래에 적는다.',
        '모르는 날은 0이 아니다. 그 자리를 비우고 그래프 아래에 날과 까닭을 적는다.',
        '한쪽이 60번을 넘으면 양쪽 모두 점 하나가 열 번을 뜻하고 그렇게 적힌다.',
      ],
      diff: {
        'line-chart': '흐름이 아니라 어느 날 앞과 뒤의 차이',
        'slope-chart': '여러 가지가 아니라 한 가지의 여러 번',
      },
      props: {
        form: ['sides', 'dates'],
        times: ['12', 'few', 'many'],
        even: ['false', 'true'],
        zone: ['false', 'true'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        form: '모양',
        sides: '앞과 뒤를 나란히',
        dates: '날짜를 따라',
        times: '한쪽의 횟수',
        few: '뒤가 세 번뿐',
        many: '60번 넘음',
        even: '본전 선',
        zone: '칠한 구간',
        unknown: '모르는 날',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그려지는 자리': 'plot',
        '앞과 뒤': 'side',
        '이름과 평균': 'head',
        '평균 선': 'average',
        '본전 선': 'even',
        '칠한 구간': 'zone',
        날짜: 'days',
        '값의 눈금': 'axis',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'type/body',
        'type/small',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => beforeAfter(p),
      stage: () => `<div class="demo-charts-dots">${beforeAfter({})}</div>`,
    },
    {
      id: 'limit-dots',
      ko: '한도 점 그래프',
      en: 'Limit dots',
      also: ['기준 초과', '한도 초과', '기준선 점 그래프'],
      keywords: ['언제 한도를 넘었나', '한도 선 위의 점', '기준을 어긴 날', '몇 번 넘었는지'],
      use: '띄엄띄엄 있었던 일이 언제 한도를 넘었는지, 몇 번 넘었는지 볼 때.',
      rules: [
        '점 하나가 한 번이고 제 날짜에 선다. 점을 선으로 잇지 않는다. 그 사이에는 값이 없기 때문이다.',
        '한도를 넘은 점은 크고 진하다. 여덟 번까지는 날짜가 옆에 붙고, 몇 번인지는 그래프 위에 말로 나온다.',
        '한도와 같은 값은 넘은 것이 아니다. 밑으로 내려가면 안 되는 것은 under로 준다.',
        '이름이 날짜보다 더 말해 줄 때만 name을 준다(정기 점검). 가리키면 날짜와 함께 나온다.',
        '모르는 때는 0이 아니다. 그리지 않고 그래프 아래에 날짜와 까닭을 적는다.',
        '날짜를 모르거나 날짜가 뜻이 없으면 date를 빼고 차례대로 준다. 같은 사이를 두고 서고, name이 날짜를 대신한다.',
        '형편이 달라진 때가 있으면 stretch로 구간을 나눈다. 구간마다 평균이 앞뒤 점 그래프와 같은 선으로 서고, 다섯 번이 안 되면 몇 번의 평균인지 말한다.',
        '평균을 제 선 옆에 적으려면 averages="beside"를 준다. 모두 들어갈 자리가 없으면 그래프 위에 남는다.',
        '구간에 정해진 색이 있으면 그 구간의 때마다 같은 category를 준다. 점과 평균 선이 그 색이다.',
        '넘지 말아야 할 값이 없으면 limit를 뺀다. 언제 얼마였는지만 보인다.',
        '60번을 넘으면 한도 안의 점은 하나가 열 번을 뜻한다. 넘은 것은 언제나 하나씩 그린다.',
      ],
      diff: {
        'before-after': '바꾼 날의 앞뒤 평균이 아니라 한도를 넘은 때',
        'line-chart': '달마다 이어지는 값이 아니라 띄엄띄엄 있었던 일',
      },
      props: {
        times: ['16', 'many'],
        under: ['false', 'true'],
        order: ['false', 'true'],
        stretches: ['false', 'true', 'beside'],
        limit: ['true', 'false'],
        category: ['false', 'true'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        times: '횟수',
        many: '60번 넘음',
        under: '아래로 내려가면 안 되는 한도',
        order: '날짜 없이 차례로',
        stretches: '구간마다 평균',
        beside: '선 옆에 적음',
        limit: '한도',
        category: '구간의 색',
        unknown: '모르는 때',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '한도의 말': 'limit',
        '구간의 평균': 'means',
        '평균 선': 'average',
        '선 옆의 평균': 'mean',
        '구간의 경계': 'turn',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'figure/light',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => limitDots(p),
      stage: () => `<div class="demo-charts-dots">${limitDots({})}</div>`,
    },
    {
      id: 'slope-chart',
      ko: '앞뒤 선 그래프',
      en: 'Slope chart',
      also: ['기울기 그래프', '슬로프 차트', '두 때 비교'],
      keywords: [
        '여러 가지가 두 달 사이에 어떻게 달라졌는지',
        '무엇이 오르고 무엇이 내렸는지',
        '앞과 뒤를 선으로 잇기',
      ],
      use: '여러 가지가 두 때 사이에 저마다 늘었는지 줄었는지 한눈에 볼 때.',
      rules: [
        '선 하나가 한 가지다. 왼쪽 끝이 앞, 오른쪽 끝이 뒤이고 두 끝에 이름과 값이 선다.',
        '제목이 말하는 하나나 둘에만 mark를 준다. 나머지는 회색이 된다.',
        '열 가지까지. 더 많으면 표나 rank-bars로 보인다.',
        '긴 이름은 다음 줄로 넘어가고, 서로 닿으면 비켜서며 가는 선으로 이어진다.',
        '한쪽이라도 모르면 선을 긋지 않고 그래프 아래에 이름과 까닭을 적는다.',
        '눈금은 0에서 시작하지 않는다. 어느 쪽으로 움직였는지를 본다. 얼마나 큰지도 함께 보려면 zero로 0부터 긋고 0에 선을 둔다.',
        '앞과 뒤가 때가 아니라 예상과 실제 같은 둘이면 차이의 말을 준다(change, 예상보다 12만원 적음).',
      ],
      diff: {
        'before-after': '한 가지의 여러 번이 아니라 여러 가지의 두 때',
        'line-chart': '여러 달의 흐름이 아니라 처음과 끝 둘',
        'rank-bars': '지금의 순위가 아니라 두 때 사이의 움직임',
      },
      props: {
        mark: ['false', 'true'],
        zero: ['false', 'true'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        mark: '하나를 표시함',
        zero: '0에서 시작',
        unknown: '모르는 것',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그려지는 자리': 'plot',
        '0의 선': 'zero',
        '때의 이름': 'time',
        '끝의 이름과 값': 'ends',
        '비켜선 이름을 잇는 선': 'leads',
        '뒤의 점': 'dot',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => slopeChart(p),
      stage: () => `<div class="demo-charts-dots">${slopeChart({ mark: 'true' }, 3)}</div>`,
    },
    {
      id: 'share-tiles',
      ko: '몫 네모',
      en: 'Share tiles',
      also: ['트리맵', '나무 지도', '면적 그래프'],
      keywords: [
        '무엇이 큰 몫인지',
        '네모 하나를 크기대로 나눈 것',
        '돈이 어디로 가장 많이 나갔는지',
        '부분이 여럿인 전체',
      ],
      use: '한 전체를 이루는 다섯에서 열두 가지 가운데 무엇이 큰 몫인지 한눈에 볼 때.',
      rules: [
        '네모의 넓이가 곧 값이다. 큰 것부터 왼쪽 위에서 놓이고, 값이 조금 바뀌어도 자리는 그대로다.',
        '말이 다 들어가지 않는 네모는 번호만 달고, 이름과 값은 아래 목록에 적는다. 말을 자르지 않는다.',
        '색은 준 순서를 따른다. 열둘이 넘으면 작은 것들이 ‘그 밖 N개’ 한 네모가 된다(limit).',
        '낮은 자리에는 low를 준다. 네모가 더 낮아지고, 말이 들어가지 않는 것은 자리가 되는 만큼 목록에 적힌다. 나머지는 ‘외 N개’이고 네모를 가리키면 나온다.',
        '값이 이미 비율이면 금액을 적지 않는다(amounts="none"). 작은 차이가 중요하면 비율을 소수 한 자리까지 적는다(digits).',
        '같은 것이 여러 그래프에 나오면 그것에 색을 정해 준다(category). 순서가 바뀌어도, 다른 그래프에서도 같은 색이다.',
        '모르는 것은 null과 까닭(reason), 아는 만큼(known)으로 준다. 네모도 0도 아니고 아래에 말로 적힌다.',
        '적어도 그만큼인 값은 atLeast로 준다. 값과 몫과 합계에 ‘이상’이, 나머지의 몫에는 ‘이하’가 붙는다.',
        '부분에 자세한 것을 여는 주소(href)를 주면 네모가 링크가 된다. 네모에 이름이 안 들어가면 아래 목록의 이름도 링크다.',
        '크기가 비슷한 것을 견주지 않는다. 그때는 순위 막대(rank-bars)를 쓴다.',
      ],
      diff: {
        'split-bar': '넷까지의 몫이 아니라 크기 차이가 큰 다섯에서 열두 가지',
        'rank-bars': '비슷한 값을 견주는 것이 아니라 전체에서 큰 덩어리를 찾을 때',
        'stacked-areas': '몫이 변해 온 길이 아니라 한때의 몫',
      },
      props: {
        parts: ['8', '5', '14'],
        mark: ['false', 'true'],
        unknown: ['false', 'true'],
        bound: ['false', 'true'],
        category: ['false', 'true'],
        digits: ['0', '1'],
        amounts: ['own', 'none'],
        link: ['false', 'true'],
        fill: ['pattern', 'plain'],
        light: ['false', 'true'],
        height: ['own', 'fill'],
        low: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        parts: '몇 가지',
        mark: '테두리를 두른 네모',
        unknown: '모르는 것과 0인 것',
        bound: '적어도 그만큼인 값',
        digits: '비율의 소수 자리',
        amounts: '금액',
        'amounts.own': '비율과 함께',
        none: '적지 않음(값이 이미 비율)',
        link: '네모가 링크',
        category: '정한 색',
        fill: '칠',
        pattern: '무늬 있음',
        plain: '색만',
        low: '낮은 자리(놓인 자리를 채울 때)',
        height: '높이',
        own: '정해진 높이',
        'height.fill': '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그림과 목록': 'body',
        '네모 모두': 'tiles',
        '네모 하나': 'tile',
        '네모 안의 말': 'words',
        번호: 'number',
        목록: 'list',
        '목록의 줄': 'row',
        '목록의 표시': 'sign',
        '모르는 것': 'unknown',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'figure/pattern',
        'figure/light',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/2',
        'space/4',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'line/mark',
        'line/strong',
      ],
      wide: true,
      render: (p) => shareTiles(p),
      stage: () =>
        `<div class="demo-charts-figure">${shareTiles({ height: 'fill' }, { ...shareSample(), parts: shareSample().parts.slice(0, 5) })}</div>`,
    },
    {
      id: 'seat-squares',
      ko: '자리 네모',
      en: 'Seat squares',
      also: ['좌석 그래프', '와플 차트', '남은 자리'],
      keywords: [
        '몇 자리 가운데 몇 자리가 찼는지',
        '자리 하나에 네모 하나',
        '아직 돈을 내지 않은 자리',
        '정원이 넘쳤는지',
      ],
      use: '마흔 자리까지의 수업이나 모임에서 찬 자리, 잡아 둔 자리, 빈 자리가 몇인지 볼 때.',
      rules: [
        '네모 하나가 한 자리다. 다섯씩 끊어 놓아 세지 않아도 읽힌다.',
        '찬 자리는 채우고, 잡아 둔 자리는 빗금, 빈 자리는 비운다. 수는 옆에 말로 적힌다.',
        '숫자 칸(stat-tile) 안에는 size=s를 준다. 네모만 남고 수는 칸의 숫자와 가리키거나 누를 때 나오는 말이 맡는다.',
        '모여야 하는 수가 있으면 goal을 준다. 거기까지 더 필요한 빈 자리는 끊긴 굵은 테두리로, 그것을 넘어 찬 자리는 가운데에 구멍을 내어 그린다. 잡아 둔 자리도 모인 것으로 센다.',
        '반만 찬 자리(11.5)는 네모 하나를 그만큼만 채운다.',
        '자리보다 많으면 선 아래에 따로 그리고 몇 명이 넘쳤는지 적는다.',
        '마흔 자리가 넘으면 네모를 그리지 않는다. 그때는 완료 비율(completion-meter)이나 나눔 막대(split-bar)를 쓴다.',
      ],
      diff: {
        'mini-chart': '숫자 칸에 딸린 그림이 아니라 잡아 둔 자리와 넘친 자리까지 말하는 그림',
        'completion-meter': '비율이 아니라 낱낱의 자리',
        'split-bar': '마흔 자리까지, 세어 볼 수 있는 수일 때',
      },
      props: {
        seats: ['14', '32'],
        held: ['true', 'false'],
        over: ['false', 'true'],
        goal: ['none', 'needed', 'beyond'],
        part: ['false', 'true'],
        unknown: ['false', 'true'],
        size: ['m', 's'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        seats: '모든 자리',
        held: '잡아 둔 자리',
        over: '자리보다 많음',
        goal: '모여야 하는 수',
        none: '없음',
        needed: '아직 모자람',
        beyond: '넘음',
        part: '일부만 찬 네모',
        unknown: '찬 자리를 모름',
        size: '크기',
        m: '기본',
        s: '숫자 칸에 들어가는 작은 크기',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '그림과 말': 'body',
        '네모 모두': 'seats',
        '네모 묶음': 'block',
        말: 'words',
        '찬 수와 모든 수': 'count',
        '표시 설명': 'keys',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'type/title',
        'type/label',
        'type/small',
        'weight/title',
        'space/1',
        'space/2',
        'space/4',
        'space/6',
        'radius/s',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => seatSquares(p),
      stage: () => `<div class="demo-charts-figure">${seatSquares({ over: 'true' })}</div>`,
    },
    {
      id: 'count-dots',
      ko: '세는 점',
      en: 'Count dots',
      also: ['점 그림', '픽토그램', '사람 수 그림'],
      keywords: [
        '몇 명이고 어떤 사람들인지',
        '한 사람에 점 하나',
        '처음 온 사람과 다시 온 사람',
        '취소한 사람을 가위표로',
      ],
      use: '몇 명이고 어떤 사람들인지를 하나씩 셀 수 있는 점으로 볼 때.',
      rules: [
        '점 하나가 한 사람이고 다섯씩 끊어 놓는다. 묶음마다 이름과 수가 옆에 선다.',
        '모두 예순이 넘으면 점 하나가 열 명이나 그보다 많은 사람이 되고, 그래프가 아래에 그렇게 적는다. 남는 수는 작은 점이 된다.',
        '빠진 묶음에는 crossed를 준다. 점 대신 가위표라서 색이 없어도 갈린다.',
        '달라진 만큼은 화면의 말로 준다(change, 지난달보다 6명 많음).',
        '묶음은 준 순서로 선다. 모두 몇 명인지는 패널의 제목이나 숫자 칸이 말한다.',
      ],
      diff: {
        'seat-squares': '정해진 자리 수가 없을 때. 빈 자리가 없고 온 사람만 있다',
        'rank-bars': '많고 적음을 견주는 것이 아니라 몇 안 되는 수를 낱낱이 볼 때',
        'split-bar': '전체의 몫이 아니라 사람의 수',
      },
      props: {
        people: ['41', '430', '114'],
        unknown: ['false', 'true'],
        category: ['false', 'true'],
        height: ['own', 'fill'],
        light: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        people: '모두 몇 명',
        'people.114': '114, 한 명씩(per)',
        unknown: '정확한 수를 모름',
        category: '정한 색',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '묶음 모두': 'groups',
        '이름과 수': 'words',
        '한 묶음의 점': 'dots',
        '점 하나의 뜻': 'note',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/ink',
        'color/ink-2',
        'figure/light',
        'type/label',
        'type/small',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/s',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => countDots(p),
      stage: () => `<div class="demo-charts-figure">${countDots()}</div>`,
    },
    {
      id: 'dot-rows',
      ko: '눈금 위의 점',
      en: 'Dot rows',
      also: ['점 줄', '도트 플롯', '한 눈금 비교'],
      keywords: [
        '여럿이 눈금 하나에서 어디에 있는지',
        '줄마다 점 하나',
        '목표나 평균의 어느 쪽인지',
        '점수 견주기',
      ],
      use: '셋에서 여덟 가지가 눈금 하나 위의 어디에 있는지, 목표나 평균의 어느 쪽인지 볼 때.',
      rules: [
        '한 줄이 한 가지다. 점은 눈금 위에 서고 값은 줄 끝에 적힌다.',
        '눈금은 0에서 시작한다. 1점에서 5점처럼 처음과 끝이 따로 정해진 눈금이면 min과 max로 준다.',
        '목표(target)와 평균(average)은 모든 줄을 지나는 선이고, 뜻과 값은 그래프 위에 적힌다. 평균은 화면이 셈해서 준다.',
        '모르는 것은 점 자리에 말이 선다. 적어도 얼마인지만 알면 점 옆에 화살표가 붙고 ‘이상’이라고 적힌다(atLeast).',
        '제목이 말하는 하나나 둘에만 mark를 준다. 나머지는 회색이 된다.',
        '줄은 준 순서로 선다. 정해진 순서가 없으면 큰 것부터 준다.',
        '작은 카드에는 낮은 모양(size=s)을 쓴다. 눈금의 수가 없고, 좁아도 이름과 점과 값이 한 줄에 선다. 넷까지가 알맞다. 눈금의 수가 있어야 하면 axis를 준다.',
        '이름과 점이 멀어 줄을 놓치기 쉬우면 lead로 이름에서 점까지 가는 선을 긋는다.',
      ],
      diff: {
        'rank-bars': '길이로 크기를 견주는 것이 아니라 눈금과 선을 기준으로 자리를 볼 때',
        'slope-chart': '두 때 사이의 움직임이 아니라 한때의 자리',
        'dot-map': '값이 둘이 아니라 하나일 때',
        'meter-list': '저마다의 한도가 아니라 모두에게 같은 눈금',
      },
      props: {
        line: ['target', 'average', 'both', 'none'],
        scale: ['zero', 'own'],
        mark: ['false', 'true'],
        unknown: ['false', 'true'],
        size: ['m', 's'],
        axis: ['false', 'true'],
        lead: ['false', 'true'],
        height: ['own', 'fill'],
        light: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        axis: '낮은 모양에도 눈금의 수',
        lead: '이름에서 점까지 선',
        line: '기준선',
        target: '목표',
        average: '평균',
        both: '목표와 평균',
        none: '없음',
        scale: '눈금',
        zero: '0에서 시작',
        'scale.own': '따로 정한 눈금',
        size: '크기',
        m: '보통',
        s: '낮은 모양',
        mark: '하나를 표시함',
        unknown: '모르는 것과 적어도 그만큼인 것',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '선의 뜻': 'keys',
        '줄과 눈금': 'body',
        '줄 모두': 'rows',
        이름: 'name',
        '점이 서는 자리': 'track',
        점: 'dot',
        '점까지의 선': 'lead',
        값: 'amount',
        '눈금의 수': 'scale',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/pill',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => dotRows(p),
      stage: () => {
        const given = rowSample({ line: 'target' });
        return `<div class="demo-charts-figure">${dotRows({}, { ...given, things: given.things.slice(0, 4) })}</div>`;
      },
    },
    {
      id: 'share-rings',
      ko: '몫 고리',
      en: 'Share rings',
      also: ['크기가 다른 도넛', '비율 고리', '도넛 비교'],
      keywords: [
        '크기가 다른 모임들의 비율',
        '모임이 클수록 큰 고리',
        '나이마다 몇 퍼센트인지',
        '비율과 사람 수를 함께',
      ],
      use: '크기가 다른 둘에서 다섯 모임의 비율을 견주면서 어느 모임이 큰지도 함께 볼 때.',
      rules: [
        '고리의 넓이가 모임의 크기다. 채운 만큼이 비율이고, 비율은 고리 안에, 이름과 수는 아래에 적힌다.',
        '가장 큰 모임의 5분의 1보다 작은 모임은 글자가 읽히도록 더 크게 그리고, 그래프가 아래에 그렇게 적는다.',
        '모임은 준 순서로 선다. 나이처럼 순서가 있으면 그 순서로, 없으면 큰 모임부터 준다.',
        '몇 명 안 되는 모임의 비율은 한두 명에도 크게 바뀐다. 제목에서 그 비율을 내세우지 않는다.',
        '비율의 작은 차이를 견주는 것이 먼저면 meter-list를 쓴다.',
        '작은 카드에는 낮은 모양(size=s)을 쓴다. 작은 고리가 한 줄로 서고 비율은 고리 밑에 적힌다. 몇 명인지는 가리키거나 누르면 나온다.',
        '낮은 모양의 고리를 놓인 자리만큼 키우려면 width="fill"을 준다. 보통 모양의 고리보다 커지지는 않는다.',
        '제목이 말하는 하나나 둘에만 mark를 준다. 나머지는 회색이 된다. 가장 큰 것을 그래프가 알아서 고르지 않는다.',
      ],
      diff: {
        gauge: '비율 하나가 아니라 크기가 다른 여러 모임의 비율',
        'meter-list': '비율만이 아니라 모임의 크기까지 볼 때',
        'share-tiles': '한 전체의 몫이 아니라 모임마다 따로 셈한 비율',
      },
      props: {
        small: ['false', 'true'],
        unknown: ['false', 'true'],
        category: ['false', 'true'],
        mark: ['false', 'true'],
        size: ['m', 's'],
        width: ['own', 'fill'],
        height: ['own', 'fill'],
        light: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        mark: '하나를 표시함',
        width: '낮은 모양의 고리',
        'width.own': '정해진 크기',
        'width.fill': '놓인 자리만큼',
        small: '아주 작은 모임이 있음',
        size: '크기',
        m: '보통',
        s: '낮은 모양',
        unknown: '모르는 것과 적어도 그만큼인 것',
        category: '정한 색',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
        view: '보기',
        chart: '그래프',
        table: '표',
      },
      parts: {
        '고리 모두': 'rings',
        '고리 하나': 'ring',
        '고리의 바탕': 'track',
        '채운 만큼': 'value',
        '고리의 테두리': 'edge',
        비율: 'share',
        '이름과 수': 'words',
        '크게 그린 것': 'note',
      },
      /* slots: none; the figures come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'figure/light',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/4',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => shareRings(p),
      stage: () =>
        `<div class="demo-charts-figure">${shareRings({}, { groups: ringSample().groups.slice(0, 3) })}</div>`,
    },
  ],
};
