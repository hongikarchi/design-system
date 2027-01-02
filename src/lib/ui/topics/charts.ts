/* Topic: 대시보드 그래프 (Charts). Registry; the look is in charts.css.
   The figures of a screen made of panels. The charts by month, the ranked bars and the split bar are in indicators.ts;
   stacked-areas is drawn on the plot, the axis and the names of the months of line-chart there. */
import { UI, type Topic, type Props } from '../ui';
import { on } from '../dom';
import { wireHeat } from '../behaviours/charts/heat-grid';
import { wireFigureMarks } from '../behaviours/indicators/figure-marks';
import { figureTable, noteList, noteMarks, periodRow } from '../figure-markup';
import { fullAmount, moveMark } from '../figures';
import { flowFigure, flowTable, type FlowStep } from '../flow-figure';
import { heatFigure, type HeatGiven, type HeatRow } from '../heat-figure';
import { miniBars, miniLine, miniSquares } from '../mini-figure';
import { stackFigure, stackTable, type StackPart } from '../stack-figure';
import { swingFigure, type SwingGiven } from '../swing-figure';
import { noteFigure, type TimeNote } from '../time-notes';
import { waterfallFigure, type WaterfallGiven } from '../waterfall-figure';
import { seatFigure, type SeatGiven, type SeatKind } from '../seat-figure';
import { placeTiles, shareFigure, type ShareGiven } from '../share-figure';

const { attrs } = UI;
const flag = (name: string, set: boolean) => (set ? ` data-${name}="true"` : '');

const months = (values: number[], unknown: boolean) =>
  values.map((value, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    value: unknown && (i === 3 || i === 4) ? null : value,
  }));
const visits = [312, 330, 318, 365, 402, 391, 447, 498, 552, 540, 711, 1064];
const left = [46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66];

/** The picture with what it says; also in the sample of a stat tile. */
export const miniChart = (p: Props = {}) => {
  const form = p.form ?? 'line';
  const below = p['below-zero'] === 'true';
  const whole = (label: string, said: string[], picture: string) =>
    `<div ${attrs('mini-chart', { form }, 'ui-tooltip-anchor')} role="img" aria-label="${[label, ...said].join(', ')}" tabindex="0">${picture}<span class="ui-tooltip" data-side="bottom" role="tooltip">${said.join('\n')}</span></div>`;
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
    const { zero, bars, said } = miniBars(points, unit);
    return whole(
      label,
      said,
      `<span class="ui-mini-chart__bars" style="--_zero:${zero}">${bars.map((b) => `<i${flag('now', b.now)}${flag('below', b.below)}${flag('unknown', b.unknown)} style="--_run:${b.run}"></i>`).join('')}</span>`,
    );
  }
  const { line, ground, dot, said } = miniLine(points, unit);
  return whole(
    label,
    said,
    `<span class="ui-mini-chart__plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ui-mini-chart__ground" d="${ground}"></path><path class="ui-mini-chart__line" d="${line}"></path></svg>${dot ? `<i class="ui-mini-chart__dot" style="--_x:${dot.x};--_y:${dot.y}"></i>` : ''}</span>`,
  );
};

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
  const two = p.sides === 'two';
  const rows: HeatRow[] = two
    ? SOLD.map((n) => ({
        name: `${n}잔`,
        values: PRICES.map((price) => ((price - 1500) * n - 200000) / 10000),
      }))
    : Object.entries(cups).map(([name, values]) => ({ name, values: [...values] }));
  if (p.unknown === 'true') {
    rows[1]!.values[0] = { reason: '쉼' };
    rows[2]!.values[2] = null;
  }
  const marked = p.mark !== 'false';
  return two
    ? {
        label: '값과 잔 수에 따라 하루에 남는 돈',
        corner: '하루에',
        columns: PRICES.map((n) => fullAmount(n, '원')),
        rows,
        unit: '만원',
        sides: ['손해', '이익'],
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
  if (p.view === 'table')
    return `<div ${attrs('heat-grid', { height, view: p.view })}><div class="ui-table-wrap" data-pin="first" data-ui="table-scroll"><table ${attrs('table', { density: 'compact', state: 'default', total: 'false', pin: 'first', 'name-width': 'fixed', scroll: 'own', frame: 'none' })} tabindex="0" aria-label="${label}"><thead><tr>${[corner, ...columns].map((h, i) => `<th${i ? ' data-type="num"' : ''}><span class="ui-table__label">${h}</span></th>`).join('')}</tr></thead><tbody>${table.map((r) => `<tr><th scope="row">${r.name}</th>${r.cells.map((c) => `<td data-type="num"${c.long ? ' data-wrap=""' : ''}>${c.words}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  const cell = (c: (typeof rows)[number]['cells'][number]) =>
    `<td class="ui-tooltip-anchor"${flag('now', c.now)}${c.turn ? ` data-turn="${c.turn}"` : ''} aria-label="${c.said}" tabindex="${c.stop ? 0 : -1}"><span class="ui-heat-grid__cell" data-tone="${c.tone}">${c.words}</span><span class="ui-tooltip" data-side="top" role="tooltip" aria-hidden="true">${c.tip}</span></td>`;
  return `<div ${attrs('heat-grid', { height })} data-ui="heat-grid"><div class="ui-heat-grid__frame"><table class="ui-heat-grid__table" role="grid" aria-readonly="true" aria-label="${label}" style="--_n:${columns.length}"><thead><tr><th scope="col"><span class="ui-heat-grid__name">${corner}</span></th>${heads.map((h) => `<th scope="col"${flag('now', h.now)}>${h.name}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row"${flag('now', r.now)}><span class="ui-heat-grid__name">${r.name}</span></th>${r.cells.map(cell).join('')}</tr>`).join('')}</tbody></table></div><div class="ui-heat-grid__legend" aria-hidden="true"><span>${legend.ends[0]}<span class="ui-heat-grid__ramp">${legend.steps.map((s) => `<i data-tone="${s.tone}">${s.words}</i>`).join('')}</span>${legend.ends[1]}</span>${legend.mark ? `<span><i></i>${legend.mark}</span>` : ''}</div></div>`;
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
      points: values.map((n, i) => ({
        month: `2026-${String(i + 1).padStart(2, '0')}`,
        ...(p.unknown === 'true' && k === 0 && (i === 5 || i === 6)
          ? { value: null, reason: '장부를 잃어버림' }
          : { value: n * 1e4 }),
      })),
    }));
const stackedAreas = (p: Props = {}, parts = soldParts(p)) => {
  const label = '달마다 판 것';
  const height = p.height === 'fill' ? p.height : undefined;
  const root = (view?: string) => attrs('stacked-areas', { height, view }, 'ui-line-chart');
  if (p.view === 'table')
    return figureTable(root(p.view), label, stackTable({ parts, unit: '원' }));
  const order = p.order === 'given' ? p.order : undefined;
  const figure = stackFigure({ parts, unit: '원', order });
  const { lines, areas, seams, whole, marks, gaps, periods, names } = figure;
  const notes = noteFigure(
    p.marks === 'true' ? opened : [],
    marks.map((m) => m.key),
  );
  return `<div ${root()}${flag('marks', !!notes.length)} style="--_n:${marks.length};--_k:${notes.length}" data-ui="stacked-areas"><ul class="ui-stacked-areas__names" aria-hidden="true">${names.map((n) => `<li style="--_place:${n.place}">${n.category ? `<i class="ui-stacked-areas__swatch" data-category="${n.category}"></i>` : ''}${n.name} <b>${n.words}</b></li>`).join('')}</ul><div class="ui-line-chart__axis" aria-hidden="true">${lines.map((l) => `<span style="--_y:${l.y}">${l.words}</span>`).join('')}</div><div class="ui-line-chart__plot">${lines.map((l) => `<i class="ui-line-chart__rule" style="--_y:${l.y}"></i>`).join('')}${areas.map((a) => `<i class="ui-stacked-areas__area" data-category="${a.category}" style="clip-path:polygon(${a.shape})"></i>`).join('')}<svg class="ui-line-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ui-stacked-areas__seam" d="${seams}"></path><path class="ui-stacked-areas__edge" d="${seams}"></path><path d="${whole}"></path></svg>${gaps.map((g) => `<span class="ui-stacked-areas__gap" aria-hidden="true" style="--_from:${g.from};--_to:${g.to}"><span>${g.words}</span></span>`).join('')}${noteMarks(notes)}<ul aria-label="${label}">${marks
    .map(
      (m) =>
        `<li><span class="ui-line-chart__dot ui-tooltip-anchor"${flag('now', m.now)}${flag('unknown', m.unknown)} role="img" aria-label="${m.words}" tabindex="${m.stop ? 0 : -1}" style="--_y:${m.y};--_x:${m.x}"><span class="ui-tooltip" data-side="${m.side}" role="tooltip">${m.tip}</span></span></li>`,
    )
    .join(
      '',
    )}</ul></div><div class="ui-stacked-areas__leads" aria-hidden="true">${names.map((n) => `<i style="--_y:${n.y};--_place:${n.place}"></i>`).join('')}</div><div class="ui-line-chart__months" aria-hidden="true">${marks.map((m) => `<span${flag('now', m.now)}${flag('whole', m.whole)} style="--_x:${m.x};--_room:${m.room}">${m.name}<i>${m.suffix}</i></span>`).join('')}</div>${periodRow('line-chart', periods)}${noteList(notes)}</div>`;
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
const tipOf = (words: string) =>
  `<span class="ui-tooltip" data-side="top" role="tooltip">${words}</span>`;
const noted = (name: string, note?: string) => name + (note ? `<small>${note}</small>` : '');

const waterfallChart = (p: Props = {}, given = waterfallSample(p)) => {
  const label = '한 달에 들어온 돈에서 빠진 것';
  const { zero, hangs, columns, table } = waterfallFigure(given);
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
  return `<div ${attrs('waterfall-chart', { height: p.height === 'fill' ? p.height : undefined })} data-ui="waterfall-chart"><div class="ui-waterfall-chart__fit" style="--_n:${columns.length};--_zero:${zero}"><ul class="ui-waterfall-chart__columns" aria-label="${label}"${flag('hangs', hangs)}>${columns
    .map(
      (c, i) =>
        `<li class="ui-waterfall-chart__column" data-kind="${c.kind}"${flag('falls', c.falls)}${flag('empty', c.empty)}${flag('under', c.under)} style="--_top:${c.top};--_run:${c.run}"><span class="ui-waterfall-chart__mark ui-tooltip-anchor" role="img" aria-label="${c.said}" tabindex="${i ? -1 : 0}">${link(c.from)}${link(c.to, true)}${c.empty ? '' : '<i class="ui-waterfall-chart__bar"></i>'}${tipOf(c.said)}</span><b class="ui-waterfall-chart__amount" aria-hidden="true">${c.words}</b><span class="ui-waterfall-chart__name" aria-hidden="true">${noted(c.name, c.note)}</span></li>`,
    )
    .join('')}</ul></div></div>`;
};
UI.part('waterfall-chart', wireFigureMarks);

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
  ].map((r) => (p.opposite === 'false' ? { ...r, opposite: undefined } : r)),
  unit: '만원',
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
};
const stepFlow = (p: Props = {}, most = 6) => {
  const even = p.first !== 'large';
  const label = even ? '도자기 수업을 신청해서 끝까지 들은 사람' : '편지를 받고 자리를 잡은 손님';
  const steps = FLOWS[even ? 'even' : 'large']!.slice(0, most).map((s, i): FlowStep => {
    if (p.unknown === 'true' && i === 1) return { name: s.name, value: null, reason: '세지 않음' };
    return p.bound === 'true' && !i ? { ...s, atLeast: true } : s;
  });
  const height = p.height === 'fill' ? p.height : undefined;
  const orientation = p.orientation === 'vertical' ? p.orientation : undefined;
  const given = { steps, unit: '명', markWeakest: p.weakest === 'true' };
  if (p.view === 'table')
    return figureTable(attrs('step-flow', { height, view: p.view }), label, flowTable(given));
  const { steps: drawn, pieces } = flowFigure(given);
  const line = (name: string, d: string) => `<path class="ui-step-flow__${name}" d="${d}"></path>`;
  return `<div ${attrs('step-flow', { height, orientation })} style="--_n:${drawn.length}" data-ui="step-flow"><div class="ui-step-flow__place"><div class="ui-step-flow__body"><div class="ui-step-flow__plot" aria-hidden="true">${pieces
    .map(
      (b) =>
        `<svg class="ui-step-flow__piece"${flag('unknown', b.unknown)} viewBox="0 0 100 100" preserveAspectRatio="none" style="--_i:${b.key}"><g>${line('shape', b.shape)}${line('edge', b.edges)}${b.tear ? line('tear', b.tear) + line('gap', b.tear) : ''}</g></svg>`,
    )
    .join(
      '',
    )}${drawn.map((s) => (s.thick === null ? '' : `<i class="ui-step-flow__bar"${flag('unmeasured', s.unmeasured)} style="--_i:${s.key};--_thick:${s.thick}"></i>`)).join('')}${pieces.map((b) => (b.share ? `<span class="ui-step-flow__share"${flag('weakest', b.weakest)} style="--_i:${b.key}">${b.weakest ? '<small>가장 낮음</small>' : ''}<span>${b.share}</span></span>` : '')).join('')}</div><ol aria-label="${label}">${drawn.map((s) => `<li><span class="ui-step-flow__step ui-tooltip-anchor" role="img" aria-label="${s.words}" tabindex="${s.key ? -1 : 0}"><span class="ui-step-flow__words"><span class="ui-step-flow__name">${s.name}</span><span class="ui-step-flow__count"${flag('unknown', s.unknown)}>${s.count}</span></span><span class="ui-tooltip" data-side="top" role="tooltip">${s.tip}</span></span></li>`).join('')}</ol></div></div></div>`;
};
UI.part('step-flow', (el) => on(el, 'keydown', moveMark));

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
    if (p.unknown !== 'true') return { name, value };
    if (i === 3) return { name, value: null, reason: '고지서가 안 옴' };
    return { name, value: i === 5 ? 0 : value };
  }),
  unit: '원',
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
    tiles.map((t) => `<li class="ui-share-tiles__row" data-words="${t.words}"${t.words === 'full' ? ' hidden=""' : ''} aria-hidden="true">${sign(t.category, String(t.number))}<b>${t.name}</b><span>${t.amount} (${t.share})</span></li>`).join('') + // prettier-ignore
    none.map((words) => `<li class="ui-share-tiles__row">${words}</li>`).join('') +
    (mark
      ? `<li class="ui-share-tiles__row" aria-hidden="true"><i class="ui-share-tiles__sign" data-marked="true"></i>${mark}</li>`
      : '');
  return `<div ${attrs('share-tiles', { height })} data-ui="share-tiles"><div class="ui-share-tiles__body">${tiles.length ? `<ul class="ui-share-tiles__tiles" aria-label="${label}">${tiles.map((t, i) => `<li data-words="${t.words}"${flag('marked', t.marked)} style="--_x:${t.x};--_y:${t.y};--_w:${t.w};--_h:${t.h};--_part:${t.part}"><span class="ui-share-tiles__tile ui-tooltip-anchor" data-category="${t.category}" role="img" aria-label="${t.said.replaceAll('\n', ', ')}" tabindex="${i ? -1 : 0}"><span class="ui-share-tiles__words"><b>${t.name}</b><span>${t.amount}</span><span>${t.share}</span></span><i class="ui-share-tiles__number">${t.number}</i>${tipOf(t.said)}</span></li>`).join('')}</ul>` : ''}<ul class="ui-share-tiles__list">${list}</ul>${unknown ? `<p class="ui-share-tiles__unknown">${unknown}</p>` : ''}</div></div>`;
};
UI.part('share-tiles', (el) => {
  wireFigureMarks(el);
  placeTiles(el);
});

const seatSample = (p: Props = {}): SeatGiven => {
  const many = p.seats === '32';
  return {
    of: many ? 32 : 14,
    taken:
      p.unknown === 'true' ? null : (many ? 23 : 11) + (p.over === 'true' ? (many ? 9 : 4) : 0),
    held: p.held === 'false' ? undefined : many ? 4 : 1,
  };
};
const seatSquares = (p: Props = {}) => {
  const label = '도자기 수업의 자리';
  const { blocks, fives, beyond, count, keys, said, table } = seatFigure(seatSample(p));
  const height = p.height === 'fill' ? p.height : undefined;
  if (p.view === 'table')
    return figureTable(attrs('seat-squares', { height, view: p.view }), label, table);
  const square = (kind: SeatKind) => `<i data-kind="${kind}"></i>`;
  const block = (all: SeatKind[][], over = false) =>
    `<span class="ui-seat-squares__block"${flag('over', over)}>${all.map((five) => `<span>${five.map(square).join('')}</span>`).join('')}</span>`;
  return `<div ${attrs('seat-squares', { height })} style="--_blocks:${blocks}"><div class="ui-seat-squares__body ui-tooltip-anchor" role="img" aria-label="${[label, ...said].join(', ')}" tabindex="0">${fives.length ? `<span class="ui-seat-squares__seats">${block(fives)}${beyond.length ? block(beyond, true) : ''}</span>` : ''}<div class="ui-seat-squares__words"><span class="ui-seat-squares__count"><b>${count.taken}</b> / ${count.of}</span><ul class="ui-seat-squares__keys">${keys.map((k) => `<li>${square(k.kind)}<span>${k.name}</span>${k.count ? `<b>${k.count}</b>` : ''}</li>`).join('')}</ul></div>${tipOf(said.join('\n'))}</div></div>`;
};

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
      use: '핵심 숫자 하나가 어떻게 움직였는지 그 숫자 칸의 발에 보일 때. 처음과 마지막 값은 가리키거나 누르면 나온다.',
      rules: [
        '이어지는 값은 선, 달마다 따로 세는 양은 막대, 몇 개 가운데 몇 개는 네모로 그린다.',
        '모르는 값은 null로 준다. 0으로 그리거나 선으로 잇지 않는다.',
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
      },
      labels: {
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
        '테두리는 지금 칸이나 제목이 말하는 칸 하나에만 두른다. 그 뜻은 표시 설명에 나온다.',
        '모르거나 한 적이 없는 것은 0이 아니다. 까닭을 적은 빈칸으로 둔다.',
        '좁은 곳에서는 칸을 줄이지 않는다. 줄 이름은 그대로 있고 칸이 옆으로 밀린다.',
      ],
      diff: {
        table: '정확한 수를 하나씩 읽기보다 어디가 짙은지 먼저 볼 때',
        'column-chart': '한 가지가 아니라 두 가지(요일과 시각)에 따라 달라지는 양',
      },
      props: {
        sides: ['one', 'two'],
        mark: ['true', 'false'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        sides: '색',
        one: '한 색의 짙기',
        two: '0을 가운데 둔 두 색',
        mark: '테두리를 두른 칸',
        unknown: '값이 없는 칸',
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
        '한 전체의 부분이 아닌 여러 양은 쌓지 않는다. 겹친 면은 쌓은 면으로 잘못 읽히므로 선 그래프로 나눈다.',
        '우리가 바꾼 일은 그때에 번호로 표시한다(marks). 말은 번호 옆에, 자리가 모자라면 그래프 밑 목록에 적힌다.',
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
        marks: ['false', 'true'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        parts: '몇 가지',
        order: '쌓는 순서',
        steady: '덜 변한 것이 밑',
        given: '준 순서대로',
        marks: '번호 표시',
        unknown: '모르는 때',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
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
        'color/bar',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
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
        '모르는 단계는 null과 까닭(reason)으로 준다. 마지막 칸이 그것 없이 셈했다고 밝힌다.',
        '아주 작은 단계도 보이도록 가장 낮은 높이가 있다. 정확한 크기는 적힌 숫자로 읽는다.',
        '좁은 곳에서는 줄이지 않고 위에서 아래로 가는 줄로 바뀐다.',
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
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        adds: '더해지는 단계',
        'below-zero': '0 아래로 끝남',
        unknown: '모르는 단계',
        tiny: '아주 작은 단계',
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
        'color/diverging-low-2',
        'color/diverging-high-2',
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
        '반대쪽을 모르면 null, 아예 묻지 않으면 비워 둔다. 모두 비우면 한쪽만 그린다.',
      ],
      diff: {
        'rank-bars': '한 값의 크기 순서가 아니라, 바꿨을 때 양쪽으로 달라지는 폭',
        'heat-grid': '두 가지를 함께 바꿀 때가 아니라 하나씩 바꿀 때',
      },
      props: {
        opposite: ['true', 'false'],
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        opposite: '반대쪽 막대',
        unknown: '모르는 쪽',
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
        '둘에서 여섯 단계까지. 좁은 곳에서는 아래로 흐르고, 넓은 곳의 작은 카드에는 orientation="vertical"을 준다.',
      ],
      diff: {
        'rank-bars': '서로 다른 것의 순위가 아니라 같은 사람들이 거치는 차례',
        'split-bar': '한 전체를 나눈 몫이 아니라 단계마다 남은 수',
        'step-indicator': '지금 어느 단계에 있는지가 아니라 단계마다 몇이 남았는지',
      },
      props: {
        first: ['even', 'large'],
        weakest: ['false', 'true'],
        bound: ['false', 'true'],
        unknown: ['false', 'true'],
        orientation: ['auto', 'vertical'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        first: '첫 단계',
        even: '나머지와 견줄 만함',
        large: '나머지보다 훨씬 큼',
        weakest: '가장 낮은 비율 표시',
        bound: '적어도 그만큼인 수',
        unknown: '모르는 단계',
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
        '모르는 것은 null과 까닭(reason)으로 준다. 네모도 0도 아니고 아래에 말로 적힌다.',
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
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        parts: '몇 가지',
        mark: '테두리를 두른 네모',
        unknown: '모르는 것과 0인 것',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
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
        'color/bar',
        'color/ink',
        'color/ink-2',
        'type/label',
        'type/small',
        'weight/control',
        'weight/title',
        'space/2',
        'space/4',
        'radius/s',
        'line/hair',
        'line/mark',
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
        unknown: ['false', 'true'],
        height: ['own', 'fill'],
        view: ['chart', 'table'],
      },
      labels: {
        seats: '모든 자리',
        held: '잡아 둔 자리',
        over: '자리보다 많음',
        unknown: '찬 자리를 모름',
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
  ],
};
