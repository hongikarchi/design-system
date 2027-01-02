/* Topic: 상태 표시 (Indicators). Registry and behaviour; the look is in indicators.css.
   Small marks that say where you are or what state something is in. A state colour always comes
   with a word or a sign; the point colour appears only on the live dot (something is happening now). */
import { UI, type Topic, type Props } from '../ui';
import { wireActiveIndicator } from '../behaviours/indicators/active-indicator';
import { wireColumns } from '../behaviours/indicators/columns';
import { wireFigureMarks } from '../behaviours/indicators/figure-marks';
import {
  columnFigure,
  fullAmount,
  huesOf,
  KINDS,
  lineFigure,
  rankFigure,
  sharedScale,
  tableFigure,
  splitFigure,
  unknownWords,
  type FigureScale,
  type LinePoint,
  type LineSeries,
  type MonthFigure,
  type MonthSeries,
  type Unknown,
} from '../figures';
import { linesFigure } from '../lines-figure';
import { meterFigure } from '../meter-figure';
import { namedColumns, namedTable, type NamedFigure } from '../named-columns-figure';
import { groupNumber } from '../number-text';
import {
  figureTable,
  lightOf,
  litOf,
  maskOf,
  noteList,
  noteMarks,
  periodRow,
  monthNames,
} from '../figure-markup';
import { noteFigure, type TimeNote } from '../time-notes';

const { icon, attrs, $, $$, on } = UI;
const btn = UI.button;

const dots = (p: Props, n = 4, at = 0) =>
  `<div ${attrs('page-dots', p)} role="tablist" aria-label="쪽">${Array.from({ length: n }, (_, i) => `<button type="button" role="tab" aria-selected="${i === at}" aria-label="${i + 1}쪽"></button>`).join('')}</div>`;

const statusWords: Record<string, string> = {
  ok: '동기화됨',
  warn: '연결 중',
  danger: '끊김',
  neutral: '꺼짐',
};
const statusDot = (p: Props, word?: string) =>
  `<span ${attrs('status-dot', p)}><i aria-hidden="true"></i>${word || statusWords[p.tone]}</span>`;

const typing = (p: Props) =>
  `<span ${attrs('typing-indicator', p)} role="status" aria-label="입력 중"><i></i><i></i><i></i></span>`;

const live = (p: Props) =>
  `<span ${attrs('live-indicator', p)}><i aria-hidden="true"></i>${p.state === 'paused' ? '멈춤' : '실시간'}</span>`;

/* a half ring: --_at is the value in percent; the tick marks the limit */
const tick = (max: number) => {
  const a = Math.PI * (1 - max / 100),
    pt = (r: number) => [(50 + r * Math.cos(a)).toFixed(1), (50 - r * Math.sin(a)).toFixed(1)];
  const [x1, y1] = pt(36),
    [x2, y2] = pt(48);
  return `<line class="ui-gauge__limit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
};
const ring = 'M50 8a42 42 0 0 1 0 84a42 42 0 0 1 0-84';
const gauge = (p: Props, v = 54, max = 60, name = '건폐율') => {
  if (p.form === 'ring')
    return `<div ${attrs('gauge', p)} role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${name}" style="--_at:${v}"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="ui-gauge__track" d="${ring}" pathLength="100"/><path class="ui-gauge__value" d="${ring}" pathLength="100"/></svg><span class="ui-gauge__read"><b class="ui-tabular" data-v>${v}<small>%</small></b></span></div>`;
  const over = v > max;
  return `<div ${attrs('gauge', { ...p, form: undefined })} role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${name}" style="--_at:${v};--_max:${max}"${over ? ' data-over' : ''}>
      <svg viewBox="0 0 100 56" aria-hidden="true"><path class="ui-gauge__track" d="M8 50a42 42 0 0 1 84 0" pathLength="100"/><path class="ui-gauge__value" d="M8 50a42 42 0 0 1 84 0" pathLength="100"/>${tick(max)}</svg>
      <span class="ui-gauge__read"><b class="ui-tabular" data-v>${v}%</b><small>${over ? `${icon('x-circle', 's')}한도 ${max}% 초과` : `한도 ${max}%`}</small></span></div>`;
};

/* a linear meter: a value against a limit or a target on a straight track. --_at is the value and
   --_max the limit or target, both in percent of the track; the tick marks the limit or target.
   Past a limit the fill turns the danger colour and the note says so with a cross; reaching a target
   the note says so with a tick. The value and the bound are grouped by threes (12,480㎡); the note's words are the
   caller's to replace (a React prop), the sign before them stays. */
const linearMeter = (
  p: Props,
  { name = '건폐율', v = 54, max = 60, unit = '%', scale = 100 } = {},
) => {
  const m: Props = { layout: 'stacked', bound: 'limit', state: 'under', ...p };
  const set = (x?: string) => x && x !== 'none';
  const own = (x?: string) => (set(x) ? x : undefined);
  const f = meterFigure({
    layout: m.layout as 'stacked',
    bound: m.bound as 'limit',
    state: (m.bound === 'none' ? 'under' : m.state) as 'under',
    value: v,
    max,
    unit,
    scale,
    sides: set(m.sides) ? ['모자람', '남음'] : undefined,
    maxWords: set(m.words) ? '법으로 정한 한도 60%' : undefined,
    endWords: set(m.words) ? '대지 전체' : undefined,
  });
  const words = [
    ...(f.atMax ? [`<span data-side="${f.maxSide}">${f.atMax}</span>`] : []),
    ...[f.atEnd, ...(f.ends ?? [])].filter(Boolean).map((x) => `<span>${x}</span>`),
  ].join('');
  return `<div ${attrs('linear-meter', { layout: m.layout, bound: m.bound, state: f.state, status: own(m.status), category: own(m.category) })}${flag('sides', !!set(m.sides))}${flag('falls', f.falls)}${flag('words', !!words)} role="meter" aria-valuemin="${f.from}" aria-valuemax="${scale}" aria-valuenow="${v}" aria-valuetext="${f.said}" aria-label="${name}" style="--_at:${f.at};--_max:${f.max}"><span class="ui-linear-meter__label">${name}</span><span class="ui-linear-meter__track" aria-hidden="true"><i class="ui-linear-meter__fill"></i>${f.marks.map((side) => `<i class="ui-linear-meter__limit"${side ? ` data-side="${side}"` : ''}></i>`).join('')}</span><b class="ui-linear-meter__value ui-tabular">${f.amount}</b>${words && `<span class="ui-linear-meter__words" aria-hidden="true">${words}</span>`}${f.words ? `<small class="ui-linear-meter__note">${f.over ? icon(m.bound === 'target' ? 'check-circle' : 'x-circle', 's') : ''}${f.words}</small>` : ''}</div>`;
};
const meterRows: [string, number, number, string, number][] = [
  ['건폐율', 54, 60, '%', 100],
  ['용적률', 212, 250, '%', 300],
  ['높이', 31, 28, 'm', 40],
];
/* the rows are not pressed here; a row the caller makes a link is an <a class="ui-meter-list__link"> around its
   meter, inside the <li>, which also takes the row's data-* (the React component) */
const meterList = (p: Props, rows = meterRows) =>
  `<ul ${attrs('meter-list', { density: 'regular', ...p, rules: p.rules === 'none' ? p.rules : undefined })}>${rows
    .map(
      ([name, v, max, unit, scale]) =>
        `<li>${linearMeter({ layout: 'inline', bound: 'limit', state: v > max ? 'over' : 'under' }, { name, v, max, unit, scale })}</li>`,
    )
    .join('')}</ul>`;

/* the figure parts: where their marks stand and what they say comes from figures.ts, as in the React components. A mark
   that says its amount is an anchor with its tooltip in it, named by the same words; the marks of a chart are one stop
   of the Tab key (figure-marks.ts) */
const months = (...values: (number | null)[]): MonthFigure[] =>
  values.map((value, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value }));
const flag = (name: string, set: boolean) => (set ? ` data-${name}="true"` : '');
const markTip = (words: string, side = 'top') =>
  `<span class="ui-tooltip" data-side="${side}" role="tooltip">${words}</span>`;
const markOf = (
  cls: string,
  words: string,
  stop: boolean,
  style: string,
  side?: string,
  data = '',
  tip = words,
) =>
  `<span class="${cls} ui-tooltip-anchor"${data} role="img" aria-label="${words}" tabindex="${stop ? 0 : -1}" style="${style}">${markTip(tip, side)}</span>`;

const savings = months(
  ...[641, 655, 702, 688, 731, 764, 752, 801, 836, 829, 878, 922].map((n) => n * 1e4),
);
/* the same, with the last three months still to come */
const expected = savings.map((m, i) => (i > 8 ? { ...m, forecast: true } : m));
/* the same, with two months of which only the least is known */
const partly = savings.map((m, i) => (i === 4 || i === 11 ? { ...m, atLeast: true } : m));
/* and how low and how high they may come, wider from month to month */
const ranged = expected.map((m, i) =>
  m.forecast ? { ...m, low: m.value! - (i - 8) * 4e5, high: m.value! + (i - 8) * 5e5 } : m,
);
/* a year and a half, and two weeks of days */
const longer = Array.from({ length: 18 }, (_, i) => ({
  month: `${i < 6 ? 2025 : 2026}-${String(((i + 6) % 12) + 1).padStart(2, '0')}`,
  value:
    [97, 105, 88, 112, 120, 143, 131, 118, 126, 109, 135, 148, 122, 98, 117, 129, 140, 126][i]! *
    1e4,
}));
const daily = [12, 9, 14, 0, 7, 18, 16, 11, 13, 8, 0, 15, 19, 10].map((n, i) => ({
  month: `2026-${i < 5 ? 11 : 12}-${String(i < 5 ? 26 + i : i - 4).padStart(2, '0')}`,
  value: n * 1e4,
}));
/* ten weeks, named as the office counts them */
const weekly = [310, 295, 342, 360, 351, 388, 402, 376, 415, 431].map((n, i) => ({
  month: new Date(Date.UTC(2026, 8, 7 + i * 7)).toISOString().slice(0, 10),
  name: `${37 + i}주`,
  value: n * 1e4,
}));
/* a sum that builds up from what was spent before the shop opened: what was expected each month, and what came. Four
   months are still to come, of which only the range is known */
const came = [-42, -51, -38, -24, 6, 11, 38, 47];
const sums: LinePoint[] = [-40, -44, -36, -22, -8, 8, 22, 36, 52, 66, 82, 96].map((n, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  value: came[i] === undefined ? null : came[i] * 1e5,
  low: (n - 3 - i) * 1e5,
  high: (n + 3 + i * 2) * 1e5,
}));
/* what four courses brought in, of which one began in May; the last three months are expected */
const courses: LineSeries[] = (
  [
    ['물레', 5, [210, 224, 218, 240, 252, 247, 263, 271, 280, 288, 296, 305]],
    ['손빚기', 2, [180, 176, 185, 171, 168, 174, 166, 159, 162, 158, 155, 150]],
    ['유약', 3, [60, 72, 70, 85, 96, 104, 110, 123, 131, 140, 149, 160]],
    ['아이와 함께', 7, [0, 0, 0, 0, 24, 38, 45, 61, 58, 66, 74, 80]],
  ] as const
).map(([name, category, values]) => ({
  name,
  category,
  points: values.map((n, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    value: n ? n * 1e4 : null,
    forecast: i > 8,
  })),
}));
const sumWords = { high: '한 번씩 더', low: '그대로' };
const spans: Record<string, LinePoint[]> = { long: longer, days: daily, weeks: weekly };
const done: TimeNote[] = [
  { month: '2026-04', words: '가게를 옮김' },
  { month: '2026-08', words: '온라인 주문을 받음' },
];
const lineChart = (
  p: Props,
  points: LinePoint[] = spans[p.span!] ??
    (p.sum === 'true'
      ? sums
      : p.forecast === 'all'
        ? ranged.slice(9)
        : p.forecast === 'range' || p.forecast === 'named'
          ? ranged
          : p.forecast === 'true'
            ? expected
            : p.least === 'true'
              ? partly
              : savings),
  label = '달마다 모은 돈',
) => {
  const sum = p.sum === 'true';
  const series = p.series === '4' || p.fill === 'plain' ? courses : undefined;
  const rangeWords = sum
    ? sumWords
    : p.forecast === 'named'
      ? { high: '높으면', middle: '지금대로', low: '낮으면' }
      : undefined;
  const goal = p.target === 'true' ? 1e7 : undefined;
  const page = p.marks === 'page' ? p.marks : undefined;
  const given = page
    ? done.map((n, i) => ({ ...n, number: 2 + i * 3 }))
    : p.marks === 'true'
      ? done
      : [];
  if (p.view === 'table')
    return figureTable(
      attrs('line-chart', { size: p.size, height: filled(p), view: p.view }),
      label,
      tableFigure(series ?? points, '원', goal, given, rangeWords),
    );
  const several = series && linesFigure(series, '원', goal);
  const figure =
    several ?? lineFigure(points, '원', goal, { zero: sum, area: p.area === 'true', rangeWords });
  const { lines, path, marks, spots, periods, room, end, forecast, range, target } = figure;
  const notes = noteFigure(
    given,
    marks.map((m) => m.key),
  );
  const lineOf = (s: { category: string; dash: number }, d: string, ahead = '') =>
    d
      ? `<path class="ui-line-chart__course" data-category="${s.category}" data-dash="${s.dash}"${ahead} d="${d}"></path>`
      : '';
  const last = (inPlot: boolean) =>
    [end, range ? undefined : forecast?.end]
      .map((e, i) =>
        e && e.x < 100 === inPlot
          ? `<b class="ui-line-chart__end" aria-hidden="true"${e.side ? ` data-side="${e.side}"` : ''}${flag('forecast', i === 1)} style="--_y:${e.y}${inPlot ? `;--_x:${e.x}` : ''}">${e.words}${i === 1 ? '<small>예상</small>' : ''}</b>`
          : '',
      )
      .join('');
  return `<div ${attrs('line-chart', { size: p.size, height: filled(p), marks: notes.length ? 'true' : undefined, notes: page, series: several ? 'true' : undefined, fill: plain(p) })} style="--_n:${marks.length}${several ? `;--_k:${several.series.length}` : ''}" data-ui="line-chart"><div class="ui-line-chart__axis" aria-hidden="true">${lines.map((l) => `<span style="--_y:${l.y}">${l.words}</span>`).join('')}</div><div class="ui-line-chart__plot">${lines.map((l) => `<i class="ui-line-chart__rule"${flag('zero', l.zero)} style="--_y:${l.y}"></i>`).join('')}<svg class="ui-line-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${figure.area ? `<path class="ui-line-chart__area" d="${figure.area}"></path>` : ''}${range ? `<path class="ui-line-chart__range" d="${range.ground}"></path>${range.bounds.map((d) => `<path class="ui-line-chart__bound"${flag('known', range.known)} d="${d}"></path>`).join('')}` : ''}${several ? several.series.map((s) => lineOf(s, s.path) + lineOf(s, s.forecast, ' data-ahead="true"')).join('') : `<path d="${path}"></path>`}${forecast ? `<path d="${forecast.path}" data-forecast="true"></path>` : ''}</svg>${several ? several.series.map((s) => s.dots.map((d) => `<i class="ui-line-chart__point" data-category="${s.category}"${flag('forecast', d.forecast)} style="--_y:${d.y};--_x:${d.x}"></i>`).join('')).join('') : ''}${target ? `<span class="ui-line-chart__target" aria-hidden="true" data-at="${target.at}" data-side="${target.side}" style="--_y:${target.y}"><span>${target.words}</span></span>` : ''}${noteMarks(notes)}<ul aria-label="${label}${target ? `, ${target.full}` : ''}">${spots
    .map(
      (m) =>
        `<li>${markOf('ui-line-chart__dot', m.words, m.stop, `--_y:${m.y};--_x:${m.x}`, m.side, flag('now', m.now) + flag('forecast', m.forecast) + flag('least', m.atLeast) + flag('dotless', m.bare) + flag('quiet', p.size === 's' && m.quiet), m.tip)}</li>`,
    )
    .join(
      '',
    )}</ul>${last(true)}</div>${last(false)}${several ? `<div class="ui-line-chart__ends" aria-hidden="true">${several.ends.map((e) => `<span style="--_place:${e.place}"><svg class="ui-line-chart__line ui-line-chart__swatch" viewBox="0 0 100 100" preserveAspectRatio="none">${lineOf(e, 'M0 50H100')}</svg>${e.name} <b>${e.words}</b></span>`).join('')}</div>` : ''}${range ? `<div class="ui-line-chart__ends" aria-hidden="true"${rangeWords ? ' data-words="own"' : ''}>${range.ends.map((e) => `<span data-kind="${e.kind}" style="--_place:${e.place}">${e.name} <b>${e.words}</b></span>`).join('')}</div>` : ''}${monthNames(marks, room)}${periodRow('line-chart', periods)}${noteList(notes)}</div>`;
};

/* data-height is written only when asked for */
const filled = (p: Props) => (p.height === 'fill' ? p.height : undefined);
const plain = (p: Props) => (p.fill === 'plain' ? p.fill : undefined);

const spent = months(
  ...[182, 164, 210, 195, 240, 176, 158, 221, 203, 187, 214, 171].map((n) => n * 1e4),
);
const left = months(...[46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66].map((n) => n * 1e4));
/* a month whose receipts are gone, and one of which only so much is known */
const gaps = spent.map((m, i) =>
  i === 2
    ? { ...m, value: null, reason: '영수증을 잃어버림' }
    : i === 3
      ? { ...m, value: null, known: '200만원 미만' }
      : m,
);
const several: MonthSeries[] = [
  { name: '묘목', points: spent.slice(6) },
  { name: '흙과 거름', points: savings.slice(6).map((m) => ({ ...m, value: m.value! / 8 })) },
  { name: '울타리', points: left.slice(6).map((m) => ({ ...m, value: Math.abs(m.value!) })) },
];
/* the tenth month still runs, and two are to come */
const coming = spent.map((m, i) => ({ ...m, unfinished: i === 9, forecast: i > 9 }));
const columnState = (c: { below: boolean; empty: boolean; unknown: boolean; kind?: string }) =>
  flag('below', c.below) +
  flag('empty', c.empty) +
  flag('unknown', c.unknown) +
  (c.kind ? flag(c.kind, true) : '');
/* what is no month: the days of a week, and steps of an amount, which have an order of their own */
const weekdays: NamedFigure[] = [18, 24, 21, 37, 52, 88, 64].map((value, i) => ({
  name: '월화수목금토일'[i]!,
  value,
  mark: i === 5,
}));
const waits: NamedFigure[] = [
  { name: '1시간 안', value: 46, mark: true },
  { name: '1~6시간', value: 31 },
  { name: '6~24시간', value: 12 },
  { name: '하루 넘게', value: null, known: '3명 미만' },
];
const thisWeek: NamedFigure[] = [18, 24, 21, 37, 52].map((value, i) => ({
  name: '월화수목금'[i]!,
  value,
  before: [22, 19, 26, 35, 61][i],
  unfinished: i === 4,
}));
const classes: NamedFigure[] = [
  { name: '요가', value: 18, of: 20 },
  { name: '그림', value: 9, of: 16 },
  { name: '노래', value: 24, of: 30, mark: true },
  { name: '목공', value: null, known: '5명 미만', of: 12 },
  { name: '사진', value: 7, of: 10 },
];
const chosen = weekdays.map((t, i): NamedFigure => ({
  ...t,
  category: i > 4 ? 2 : 4,
  mark: t.mark && 'category',
}));
const thingsOf: Record<string, [NamedFigure[], string, string?, string?]> = {
  of: [classes, '수업마다 온 사람', undefined, '신청'],
  chosen: [chosen, '요일마다 온 손님'],
  before: [thisWeek, '이번 주에 온 손님', '지난주'],
  weekdays: [weekdays, '요일마다 온 손님'],
  steps: [waits, '답을 기다린 시간마다 사람 수'],
};
const axisOf = (lines: { y: number; words: string }[]) =>
  `<div class="ui-column-chart__axis" aria-hidden="true">${lines.map((l) => `<span style="--_y:${l.y}">${l.words}</span>`).join('')}</div><div class="ui-column-chart__rules" aria-hidden="true">${lines.map((l) => `<i style="--_y:${l.y}"></i>`).join('')}</div>`;
const namedChart = (
  p: Props,
  [things, label, last, around]: [NamedFigure[], string, string?, string?],
) => {
  if (p.view === 'table')
    return figureTable(
      attrs('column-chart', { height: filled(p), view: p.view }),
      label,
      namedTable(things, '명', last, around),
    );
  const axis = p.axis === 'true';
  if (p.category === 'true' || p.light === 'true')
    things = things.map((t, i) => ({ ...t, category: ([4, 4, 4, 4, 4, 2, 2] as const)[i] }));
  const { zero, lines, columns, feet, vars, legend } = namedColumns(
    things,
    { axis },
    '명',
    last,
    around,
  );
  const styleOf = Object.entries(vars)
    .map(([k, v]) => `;${k}:${v}`)
    .join('');
  return `<div ${attrs('column-chart', { height: filled(p), named: 'true' })} style="--_n:${things.length};--_zero:${zero}${styleOf}${lightOf(p)}" data-ui="column-chart">${legend.length ? `<div class="ui-column-chart__legend" aria-hidden="true">${legend.map((l) => `<span><i class="ui-column-chart__swatch"${flag(l.kind, true)}></i>${l.words}</span>`).join('')}</div>` : ''}${axis ? axisOf(lines) : ''}<ul class="ui-column-chart__plot" aria-label="${label}">${columns
    .map(
      (c) =>
        `<li>${c.of ? `<i class="ui-column-chart__of" aria-hidden="true"${flag('below', c.of.below)} style="--_top:${c.of.top};--_run:${c.of.height}"></i>` : ''}${markOf('ui-column-chart__column', c.words, c.stop, `--_top:${c.top};--_run:${c.height}`, c.side, (c.category ? ` data-category="${c.category}"` : '') + (c.mark ? ` data-mark="${c.mark}"` : '') + flag('quiet', c.quiet) + columnState(c), c.tip)}${c.before === undefined ? '' : `<i class="ui-column-chart__before" aria-hidden="true" style="--_y:${c.before}"></i>`}${c.known ? `<b class="ui-column-chart__amount" aria-hidden="true" data-unknown="true" style="--_top:${c.top};--_run:${c.height};--_x:${c.x}">${c.known}</b>` : ''}${c.amount ? `<b class="ui-column-chart__amount" aria-hidden="true"${flag('below', c.below)}${flag('kept', c.kept)} style="--_top:${c.top};--_run:${c.height};--_x:${c.x}">${c.amount}</b>` : ''}</li>`,
    )
    .join(
      '',
    )}</ul>${feet ? `<div class="ui-column-chart__feet" aria-hidden="true">${columns.map((c) => `<b${flag('unknown', c.unknown)}${flag('kept', c.kept)} style="--_x:${c.x}">${c.foot ?? ''}</b>`).join('')}</div>` : ''}<div class="ui-column-chart__names" aria-hidden="true">${columns.map((c) => `<span${flag('mark', !!c.mark)} style="--_x:${c.x};--_room:${c.room}">${c.pieces}</span>`).join('')}</div></div>`;
};
const columnChart = (
  p: Props,
  points: MonthFigure[] | MonthSeries[] = Number(p.series) > 1
    ? several.slice(0, Number(p.series))
    : p.category === 'true'
      ? several.slice(0, 2).map((s, i) => ({ ...s, category: ([5, 2] as const)[i] }))
      : p.light === 'true' || p.press === 'true'
        ? several.slice(0, 2)
        : (spans[p.span!] ??
          (p.unknown === 'true'
            ? gaps
            : p.forecast === 'true'
              ? coming
              : p['below-zero'] === 'true'
                ? left
                : spent)),
  scale: Partial<FigureScale> = {},
  label = p['below-zero'] === 'true' ? '달마다 남은 돈' : '달마다 쓴 돈',
) => {
  if (p.view === 'table')
    return figureTable(
      attrs('column-chart', { height: filled(p), view: p.view }),
      label,
      tableFigure(points, '원'),
    );
  const axis = p.axis === 'true';
  const figure = columnFigure(points, { ...scale, axis }, '원');
  const { zero, lines, marks, periods, legend: kinds } = figure;
  const names = points.flatMap((s) => ('name' in s ? [s.name] : []));
  const hues = huesOf(points.flatMap((s) => ('name' in s ? [s] : [])));
  const legend =
    names.length || kinds.length
      ? `<div class="ui-column-chart__legend" aria-hidden="true">${names.map((name, i) => `<span><i data-category="${hues[i]!.category}" class="ui-column-chart__swatch"${hues[i]!.style ? ` style="${maskOf(hues[i]!.style).slice(1)}"` : ''}></i>${name}</span>`).join('')}${kinds.map((k) => `<span><i class="ui-column-chart__swatch"${flag(k.kind, true)}></i>${k.words}</span>`).join('')}</div>`
      : '';
  const scaled = axis ? axisOf(lines) : '';
  const chosen = p.press === 'true' ? '2026-10' : undefined;
  const tag = chosen ? 'button' : 'span';
  const open = (m: (typeof marks)[number], data: string) =>
    `<${tag} class="ui-column-chart__column ui-tooltip-anchor"${flag('now', m.now)}${data} ${chosen ? `type="button" data-month="${m.key}"${m.key === chosen ? ' aria-current="true"' : ''}` : 'role="img"'} aria-label="${m.words}" tabindex="${(chosen ? m.key === chosen : m.now) ? 0 : -1}"`;
  return `<div ${attrs('column-chart', { height: filled(p), fill: plain(p) })} style="--_n:${marks.length}${names.length ? `;--_s:${names.length}` : ''};--_zero:${zero}${lightOf(p)}" data-ui="column-chart">${legend}${scaled}<ul class="ui-column-chart__plot" aria-label="${label}">${marks
    .map((m) =>
      m.columns
        ? `<li>${open(m, ' data-group="true"')}>${m.columns.map((c, k) => `<i class="ui-column-chart__part" data-category="${hues[k]!.category}"${columnState(c)} style="--_at:${k};--_top:${c.top};--_run:${c.height}${maskOf(hues[k]!.style)}"></i>`).join('')}${markTip(m.tip, m.side)}</${tag}></li>`
        : `<li>${open(m, columnState(m))} style="--_top:${m.top};--_run:${m.height}">${markTip(m.tip, m.side)}</${tag}></li>`,
    )
    .join(
      '',
    )}</ul><div class="ui-column-chart__months" aria-hidden="true">${marks.map((m) => `<span${flag('now', m.now)}${flag('whole', m.whole)}${flag('chosen', m.key === chosen)} style="--_room:${m.room}">${m.name}<i>${m.suffix}</i></span>`).join('')}</div>${periodRow('column-chart', periods)}</div>`;
};

const rankRows = [
  { label: '묘목과 씨앗', value: 1240000, before: 980000 },
  { label: '흙과 거름', value: 860000, before: 1105000 },
  { label: '물뿌리개와 호스, 연결 부속', value: 415000, before: 390000 },
  { label: '울타리', value: 128000, before: 0 },
];
/* what is left over of a month's plan: two went over it */
const restRows = [
  { label: '묘목과 씨앗', value: 620000, before: 410000 },
  { label: '흙과 거름', value: 275000, before: -90000 },
  { label: '물뿌리개와 호스, 연결 부속', value: -145000, before: 60000 },
  { label: '울타리', value: -380000, before: -210000 },
];
type RankSample = {
  label: string;
  value: number | null;
  before?: number;
  unfinished?: boolean;
} & Unknown;
const rankLegend = '<span class="ui-rank-bars__legend"><i aria-hidden="true"></i>지난달</span>';
const rankBars = (p: Props, rows = p['below-zero'] === 'true' ? restRows : rankRows) => {
  const { before, category } = p;
  const shown = rows.map((r, i): RankSample => ({
    ...r,
    ...(p.unknown === 'true' && i === 2 && { value: null, known: '50만원 미만' }),
    ...(p.unknown === 'true' &&
      i === 3 && { value: null, reason: '영수증이 안 옴', before: undefined }),
    ...(p.unfinished === 'true' && i === 0 && { unfinished: true }),
    ...(before === 'false' && { before: undefined }),
  }));
  const { zero, runs } = rankFigure(shown);
  return `<ul ${attrs('rank-bars', { category: category === 'none' ? undefined : category, height: filled(p), below: zero > 0 ? 'true' : undefined })}${zero > 0 ? ` style="--_zero:${zero}"` : ''} data-ui="rank-bars">${shown
    .map((r, i) => {
      const run = runs[i]!;
      const mark =
        r.before === undefined
          ? ''
          : markOf(
              'ui-rank-bars__before',
              `${r.label} 지난달 ${fullAmount(r.before, '원')}`,
              i === 0,
              `--_x:${run.before}`,
            );
      return `<li class="ui-rank-bars__row"><span class="ui-rank-bars__name" title="${r.label}">${r.label}${r.unfinished ? ` <small>${KINDS.unfinished}</small>` : ''}</span>${r.value === null && r.before === undefined ? '' : `<span class="ui-rank-bars__track">${run.width > 0 ? `<i class="ui-rank-bars__bar"${flag('unfinished', !!r.unfinished)} style="--_run:${run.width}${run.from > 0 ? `;--_from:${run.from}` : ''}"></i>` : ''}${mark}</span>`}<b class="ui-rank-bars__amount"${flag('unknown', r.value === null)}>${r.value === null ? unknownWords(r) : fullAmount(r.value, '원')}</b></li>`;
    })
    .join('')}</ul>`;
};

const splitParts = [
  { label: '나무', value: 5200000, target: 40, off: true },
  { label: '꽃', value: 2500000, target: 25 },
  { label: '텃밭', value: 1300000, target: 15 },
  { label: '연못', value: 600000, target: 10 },
  { label: '길', value: 300000, target: 5 },
  { label: '남겨 둔 돈', value: 100000, target: 5 },
];
/* nine, as they are when nothing is put together */
const manyParts = [
  ...[380, 210, 140, 90, 60, 45, 35, 25, 15].map((n, i) => ({
    label: ['나무', '꽃', '텃밭', '연못', '길', '울타리', '의자', '등', '새집'][i]!,
    value: n * 1e4,
    target: [35, 20, 15, 10, 5, 5, 5, 3, 2][i]!,
    off: false,
  })),
];
const splitBar = (
  p: Props,
  given: { label: string; value: number; target: number; off?: boolean }[] = p.many === 'true'
    ? manyParts
    : splitParts,
) => {
  const parts = given.map((part, i) => ({
    ...part,
    ...(p.unknown === 'true' && i === 2 && { value: null }),
    ...(p.groups === 'true' && i < 5 && { group: i < 3 ? '심는 것' : '짓는 것' }),
    /* what is put aside stays grey */
    ...(p.rest === 'true' && i === given.length - 1 && { category: 'rest' as const }),
    ...((p.category === 'true' || p.light === 'true') &&
      (i === 5 ? { tone: 6 } : { category: ([4, 2, 9, 1, 7] as const)[i] })),
  }));
  const shares = splitFigure(parts, Number(p.digits ?? 0));
  const hue = (s: (typeof shares)[number]) =>
    s.category ? `data-category="${s.category}"` : `data-tone="${s.tone}"`;
  return `<div ${attrs('split-bar', { height: filled(p), amounts: p.amounts === 'own' ? undefined : p.amounts, fill: plain(p) })}${litOf(p)}><div class="ui-split-bar__bar" aria-hidden="true">${shares.map((s, i) => (s.share === 0 ? '' : `<span class="ui-split-bar__part ui-tooltip-anchor" ${hue(s)} style="--_run:${s.share}">${markTip(`${parts[i]!.label} ${s.words}${s.within ? `\n${s.within}` : ''}`)}</span>`)).join('')}</div><ul class="ui-split-bar__rows" aria-label="정원 예산">${parts
    .map((part, i) => {
      const off = p.targets !== 'false' && part.off;
      return `<li><i class="ui-split-bar__swatch" ${hue(shares[i]!)} aria-hidden="true"></i><span class="ui-split-bar__name">${part.label}${shares[i]!.within ? `<small>${shares[i]!.within}</small>` : ''}</span>${p.amounts === 'none' ? '' : `<span class="ui-split-bar__amount">${part.value === null ? '모름' : fullAmount(part.value, '원')}</span>`}<b class="ui-split-bar__share">${p.amounts === 'none' && part.value === null ? '모름' : shares[i]!.words}</b>${p.targets === 'false' ? '' : `<span class="ui-split-bar__target"${flag('off', !!off)}>목표 ${part.target}%${off ? '<span class="ui-vh"> 벗어남</span>' : ''}</span>`}</li>`;
    })
    .join('')}</ul></div>`;
};

const tabs = ['평면', '단면', '입면'];
const active = (p: Props, at = 0) =>
  `<div ${attrs('active-indicator', p)} role="tablist" aria-label="도면 종류" data-ui="active-indicator">${tabs.map((t, i) => `<button type="button" role="tab" aria-selected="${i === at}" tabindex="${i === at ? 0 : -1}">${t}</button>`).join('')}<span class="ui-active-indicator__bar" aria-hidden="true"></span></div>`;

const sortGlyph: Record<string, string> = {
  ascending: 'arrow-up',
  descending: 'arrow-down',
  none: 'chevrons-up-down',
};
const sort = (p: Props) =>
  `<span ${attrs('sort-indicator', p)} aria-hidden="true">${icon(sortGlyph[p.direction]!)}</span>`;

const required = (p: Props, label = '이름') =>
  `<span class="ui-label">${label}${p.type === 'word' ? '<span class="ui-required-mark" data-type="word">필수</span>' : '<abbr class="ui-required-mark" data-type="asterisk" title="꼭 넣어야 함">*</abbr>'}</span>`;

/* the sample of one value: --_v is the value (a CSS value or a var(--role)); the mark draws it by its group */
const swatchSample: Record<string, string> = {
  color: 'var(--color-ink-2)',
  type: 'var(--type-title)',
  space: 'var(--space-5)',
  radius: 'var(--radius-m)',
  line: 'var(--line-strong)',
};
const swatch = (p: Props, value = swatchSample[p.kind]) =>
  `<span ${attrs('value-swatch', p)} style="--_v:${value}" aria-hidden="true"><span class="ui-value-swatch__mark">${p.kind === 'type' ? '가Aa' : ''}</span></span>`;

const rows: [string, string, number][] = [
  ['배치도', '12.03', 3],
  ['단면도', '12.09', 1],
  ['평면도', '12.07', 2],
];

export const indicators: Topic = {
  id: 'indicators',
  ko: '상태 표시',
  en: 'Indicators',
  group: 'parts',
  note: '지금 어디인지, 어떤 상태인지 알리는 작은 표시',
  items: [
    {
      id: 'page-dots',
      ko: '페이지 점',
      en: 'Page dots',
      also: ['페이지 인디케이터', '도트 인디케이터', '캐러셀 점'],
      keywords: [
        '그림 밑 작은 점들',
        '몇 번째 장인지 점으로',
        '넘기면 점이 바뀜',
        '길쭉한 점 하나',
      ],
      use: '넘기는 장이 몇 개이고 지금 어디인지 보일 때.',
      diff: { carousel: '넘기는 판이 아니라 그 밑 점', pagination: '번호 없이 점만' },
      props: { style: ['bar', 'dot'] },
      labels: { bar: '길쭉하게', dot: '점만' },
      parts: { 점: 'dot', '지금 점': 'current-dot' },
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/line-control',
        'space/2',
        'size/hit-touch',
        'radius/pill',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) => dots(p),
      stage: () =>
        `<div class="demo-ind-slides" data-ui="ind-slides"><div class="demo-ind-slides__view"><div class="demo-ind-slides__track">${['site', 'plan', 'section', 'plan'].map((g, i) => `<figure>${UI.pic(g)}<figcaption class="ui-mono">${i + 1} / 4</figcaption></figure>`).join('')}</div></div>${dots({ style: 'bar' })}</div>`,
    },
    {
      id: 'status-dot',
      ko: '상태 점',
      en: 'Status dot',
      also: ['상태 표시등', '불빛', '인디케이터 점'],
      keywords: ['이름 옆 작은 초록 점', '켜짐 꺼짐 불빛', '연결 상태 점과 글자'],
      use: '하나하나의 상태를 점과 낱말로 붙일 때.',
      diff: {
        badge: '수가 아니라 상태',
        'live-indicator': '지금 움직이지 않아도 붙는다',
        tag: '점과 낱말만, 테 없이',
        'status-tag': '작업 항목이 아니라 기기나 연결의 상태',
      },
      props: { tone: ['ok', 'warn', 'danger', 'neutral'] },
      labels: { ok: '맞음', warn: '주의', danger: '오류', neutral: '꺼짐' },
      parts: { 점: 'dot', 낱말: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/ok',
        'color/warn',
        'color/danger',
        'type/label',
        'radius/pill',
        'line/mark',
      ],
      render: (p) => statusDot(p),
      stage: () =>
        `<ul class="demo-ind-files" data-ui="ind-reconnect">${[
          ['배치도.dwg', 'ok'],
          ['평면도.3dm', 'danger'],
          ['단면도.dwg', 'neutral'],
        ]
          .map(
            ([f, t]) =>
              `<li><span class="ui-mono">${f}</span>${statusDot({ tone: t })}${t === 'danger' ? btn({ size: 's', label: '다시 연결' }) : ''}</li>`,
          )
          .join('')}</ul>`,
    },
    {
      id: 'typing-indicator',
      ko: '입력 중 표시',
      en: 'Typing indicator',
      also: ['타이핑 인디케이터', '점 세 개 말풍선', '작성 중'],
      keywords: ['말풍선 안 점 세 개', '상대가 글 쓰는 중', '통통 튀는 점'],
      use: '상대가 지금 답을 쓰고 있음을 알릴 때.',
      diff: { 'thinking-indicator': '사람이 치는 중', spinner: '대화 자리에 말풍선으로' },
      props: { motion: ['bounce', 'none'] },
      labels: { bounce: '튐', none: '멈춤' },
      tokens: ['color/ink', 'color/ink-3', 'space/1', 'radius/pill', 'motion/ease'],
      render: (p) => typing(p),
      stage: () =>
        `<div class="demo-ind-chat" data-ui="ind-typing" data-demo-motion><p class="demo-ind-bubble" data-side="me">단면 수정본 있나요?</p><p class="demo-ind-bubble" data-side="them" data-typing>${typing({ motion: 'bounce' })}</p>${btn({ size: 's', variant: 'ghost', icon: 'start', glyph: 'rotate-ccw', label: '다시' })}</div>`,
    },
    {
      id: 'live-indicator',
      ko: '라이브 표시',
      en: 'Live indicator',
      also: ['실시간 표시', '온에어', '녹화 중'],
      keywords: ['깜박이는 점과 실시간', '지금 돌아가는 중', '움직이는 빨간 점 대신 주황 점'],
      use: '지금 이 순간 돌아가고 있음을 알릴 때.',
      diff: { 'status-dot': '지금 움직이는 것에만', badge: '수가 아니라 지금임' },
      props: { state: ['live', 'paused'] },
      labels: { live: '실시간', paused: '멈춤' },
      parts: { 점: 'dot', 낱말: 'label' },
      tokens: [
        'color/ink',
        'color/ink-3',
        'color/accent',
        'type/label',
        'weight/control',
        'radius/pill',
      ],
      render: (p) => live(p),
      stage: () =>
        `<div class="demo-screen demo-ind-live" data-ui="ind-live"><header>${live({ state: 'live' })}<span class="demo-ind-live__who">2명 보는 중</span>${btn({ size: 's', icon: 'only', glyph: 'pause', label: '멈추기' })}</header><div class="demo-ind-live__view">${UI.pic('site')}</div></div>`,
    },
    {
      id: 'gauge',
      ko: '게이지',
      en: 'Gauge',
      also: ['미터', '계기판', '반원 그래프'],
      keywords: ['반원 계기판', '바늘 대신 차오르는 호', '한도 눈금이 있는 반원'],
      use: '한 값이 한도에 얼마나 가까운지 볼 때.',
      diff: { 'progress-bar': '일의 진행이 아니라 값', 'completion-meter': '한도에 대한 값' },
      props: { form: ['half', 'ring'], state: ['within', 'over'] },
      labels: {
        form: '모양',
        half: '반 고리, 한도와 견줌',
        ring: '한 바퀴, 전체 가운데 몫',
        within: '한도 안',
        over: '넘음',
      },
      parts: { 호: 'track', 값: 'value', '한도 눈금': 'limit', 읽기: 'readout' },
      /* slots: none; the value, the limit and the name are data props */
      slots: {},
      tokens: [
        'color/surface',
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'color/danger',
        'type/display',
        'type/label',
        'type/small',
        'type/tracking-display',
        'weight/control',
        'weight/display',
        'space/1',
        'line/mark',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) => gauge(p, p.state === 'over' ? 64 : 54),
      stage: () =>
        `<div class="demo-ind-gauge" data-ui="ind-gauge">${gauge({ state: 'within' })}<div class="demo-ind-gauge__ctl"><span class="ui-label">건물 폭</span>${btn({ size: 's', icon: 'only', glyph: 'minus', label: '줄이기' }).replace('<button', '<button data-d="-4"')}${btn({ size: 's', icon: 'only', glyph: 'plus', label: '늘리기' }).replace('<button', '<button data-d="4"')}</div></div>`,
    },
    {
      id: 'linear-meter',
      ko: '가로 막대 측정기',
      en: 'Linear meter',
      also: ['막대 게이지', '미터', '한도 막대'],
      keywords: [
        '한도 눈금이 있는 가로 막대',
        '얼마나 찼나 막대와 숫자',
        '넘으면 빨개지는 막대',
        '목표 눈금까지 차는 막대',
      ],
      use: '한 값을 한도나 목표에 견줘 막대로 보일 때.',
      diff: {
        gauge: '호가 아니라 곧은 막대, 줄에 들어간다',
        'progress-bar': '일의 진행이 아니라 값과 한도',
      },
      props: {
        layout: ['stacked', 'inline'],
        bound: ['limit', 'target', 'none'],
        state: ['under', 'over'],
        status: ['none', 'todo', 'doing', 'review', 'ask', 'waiting', 'blocked', 'closed'],
        category: ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        words: ['none', 'marked'],
        sides: ['none', 'high', 'low'],
      },
      labels: {
        words: '길 아래 말',
        'words.none': '없음',
        marked: '눈금과 끝에',
        sides: '0의 자리',
        'sides.none': '왼쪽 끝',
        high: '가운데, 0보다 위',
        low: '가운데, 0보다 아래',
        stacked: '위아래',
        inline: '한 줄',
        bound: '기준',
        limit: '한도',
        target: '목표',
        'bound.none': '없음, 값만',
        status: '상태 색',
        category: '분류 색',
        todo: '할 일',
        doing: '진행 중',
        review: '검토 중',
        ask: '확인 필요',
        waiting: '외부 대기',
        blocked: '막힘',
        closed: '닫힘',
        under: '기준 아래',
        over: '기준 넘음',
      },
      parts: {
        이름: 'label',
        길: 'track',
        채움: 'fill',
        눈금: 'limit',
        값: 'value',
        '눈금과 끝의 말': 'words',
        기준: 'note',
      },
      slots: { children: 'label', props: ['note'] },
      tokens: [
        'color/surface',
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'color/ok',
        'color/danger',
        'color/info',
        'color/review',
        'color/ask',
        'color/diverging-low-2',
        'color/diverging-high-2',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/meter',
        'radius/meter',
        'line/hair',
        'line/mark',
        'line/strong',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) =>
        linearMeter(
          p,
          p.bound === 'target'
            ? {
                name: '이번 달 도면',
                v: p.state === 'over' ? 42 : 31,
                max: 40,
                unit: '장',
                scale: 50,
              }
            : p.sides && p.sides !== 'none'
              ? { name: '이번 달 현금', v: p.sides === 'low' ? -120 : 180, max: 300, unit: '만원', scale: 400 } // prettier-ignore
              : { name: '건폐율', v: p.state === 'over' ? 64 : 54, max: 60 },
        ),
      stage: () =>
        `<div class="demo-ind-meters">${linearMeter({ bound: 'limit', state: 'over' }, { v: 64 })}${linearMeter({ bound: 'target', state: 'over' }, { name: '이번 달 도면', v: 42, max: 40, unit: '장', scale: 50 })}</div>`,
    },
    {
      id: 'meter-list',
      ko: '측정기 목록',
      en: 'Meter list',
      also: ['막대 목록', '한도 목록', '비율 목록', '구성비', 'shares'],
      keywords: [
        '줄 맞춘 가로 막대 여러 개',
        '이름 막대 숫자가 세로로 맞음',
        '여러 한도를 한눈에',
        '합계를 나눈 비율',
      ],
      use: '여러 값을 같은 줄 맞춤으로 견주거나, 합계를 나눈 비율(구성비)을 볼 때.',
      diff: {
        'linear-meter': '여러 개를 이름, 막대, 값 칸을 맞춰 놓는다',
        table: '숫자 대신 막대로 견준다',
      },
      props: { density: ['regular', 'compact'], rules: ['hair', 'none'] },
      labels: {
        regular: '보통',
        compact: '촘촘히',
        rules: '줄 사이 선',
        hair: '있음',
        none: '없음',
      },
      parts: { 줄: 'row', '가로 막대 측정기': 'linear-meter', 링크: 'link' },
      /* slots: none; the rows come from a data prop, each a linear meter's name and values, and its link and data-* */
      slots: {},
      tokens: [
        'color/hover',
        'color/press',
        'color/ink-2',
        'color/line',
        'space/1',
        'space/2',
        'space/3',
        'size/control-s',
        'size/row',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) => meterList(p),
      /* the cell shows a piece: one row within its limit and the one over it */
      stage: (p) => meterList(p, [meterRows[0]!, meterRows[2]!]),
    },
    {
      id: 'line-chart',
      ko: '선 그래프',
      en: 'Line chart',
      also: ['꺾은선 그래프', '추이 그래프', '라인 차트'],
      keywords: ['달마다 이어진 선', '점마다 값이 있는 선', '오르내림을 보는 그래프'],
      use: '한 금액이나 양이 열두 달 동안 어떻게 변했는지 볼 때.',
      rules: [
        '선은 하나가 가장 잘 읽힌다. 같은 눈금에서 견주어야 할 때만 여섯까지 함께 긋고(series) 저마다 이름과 분류 색(category)을 준다.',
        '값이 있는 마지막 달이 이번 달이다. 그 값만 그래프에 적히고, 나머지는 가리키거나 누르면 나온다.',
        '같은 값을 판의 머리에 크게 적었으면 그 옆에 또 적지 않는다.',
        '우리가 바꾼 일은 그 달에 번호로 표시한다(marks). 말은 번호 옆에, 자리가 모자라면 그래프 밑 목록에 적힌다. 번호를 가리키거나 눌러도 나온다.',
        '그 일의 목록이 쪽에 이미 있으면 그래프 밑에는 적지 않고(notes="page"), 목록의 번호를 그대로 쓴다(number).',
        '적어도 얼마인지만 아는 달은 그만큼 그리고 위로 화살표를 붙인다(atLeast). 말에는 ‘이상’이 붙는다.',
        '주나 분기처럼 한 달이나 하루가 아닌 때에는 이름을 준다(name). 날짜는 가리키면 함께 나온다.',
        '예상이 얼마나 벗어날 수 있는지 알면 달마다 낮은 값과 높은 값을 준다(low, high). 모르면 지어내지 않는다.',
        '지난 달에도 그때 본 낮은 값과 높은 값을 주면, 온 값의 선이 그 폭 안으로 가는지 벗어나는지 보인다. 두 끝과 가운데 선의 이름은 rangeWords로 바꾼다.',
        '쌓인 합이 0을 지나면 zero를 준다. 0에 선이 하나 선다.',
        '0부터 얼마나 되는지가 중요하면 선 밑을 연하게 칠한다(area). 그러면 눈금에 0이 들어간다. 여러 선에는 칠하지 않는다.',
        '예상은 끊어진 선으로 잇고 목표는 가로선 하나로 긋는다. 눈금은 하나를 함께 쓴다.',
        '작은 카드에는 낮은 모양(size=s)을 쓴다. 값 축에는 처음과 끝만 남는다.',
        '정확한 숫자가 필요한 사람을 위해 판의 머리에 세그먼트(차트, 표)를 두고 같은 숫자를 표로 바꿔 보인다(view).',
      ],
      diff: {
        'column-chart': '달마다 따로 선 양이 아니라 이어지는 값',
        gauge: '한 값이 아니라 여러 달의 흐름',
      },
      props: {
        size: ['m', 'l', 's'],
        height: ['own', 'fill'],
        forecast: ['false', 'true', 'range', 'named', 'all'],
        series: ['1', '4'],
        fill: ['pattern', 'plain'],
        area: ['false', 'true'],
        sum: ['false', 'true'],
        target: ['false', 'true'],
        marks: ['false', 'true', 'page'],
        least: ['false', 'true'],
        span: ['year', 'long', 'days', 'weeks'],
        view: ['chart', 'table'],
      },
      labels: {
        marks: '번호 표시',
        page: '목록은 쪽에 따로 있음',
        least: '적어도 얼마인지만 아는 달',
        weeks: '이름이 있는 주마다',
        view: '보기',
        chart: '그래프',
        table: '표',
        size: '크기',
        m: '보통',
        l: '화면에서 가장 큰 그래프',
        s: '낮은 모양',
        height: '높이',
        own: '정해진 높이',
        forecast: '예상',
        range: '낮을 때와 높을 때까지',
        named: '가운데 선에 제 이름',
        series: '선의 수',
        'height.fill': '놓인 자리를 채움',
        fill: '여러 선의 모양',
        pattern: '저마다 끊어짐',
        plain: '모두 이어짐',
        area: '선 밑의 연한 칠',
        all: '모두 다가올 달',
        sum: '쌓인 합과 예상한 폭',
        target: '목표 선',
        span: '기간',
        year: '열두 달',
        long: '열두 달보다 긺',
        days: '날마다',
      },
      parts: {
        '값 축': 'axis',
        눈금선: 'rule',
        선: 'line',
        점: 'dot',
        '이번 달 값': 'end',
        '여러 선의 끝 점': 'point',
        '여러 선의 표시': 'swatch',
        '선 밑의 칠': 'area',
        '예상의 범위': 'range',
        '범위의 끝 값': 'ends',
        '목표 선': 'target',
        '번호 표시': 'marks',
        '표시한 일': 'notes',
        '달 이름': 'months',
        '해 이름': 'periods',
      },
      /* slots: none; the months come from a data prop */
      slots: {},
      needs: ['basics', 'feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'figure/pattern',
        'type/body',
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
      render: (p) => lineChart(p),
      stage: () => `<div class="demo-ind-chart">${lineChart({ size: 'm' })}</div>`,
    },
    {
      id: 'column-chart',
      ko: '달 기둥',
      en: 'Column chart',
      also: ['막대 그래프', '세로 막대', '컬럼 차트'],
      keywords: [
        '달마다 하나씩 선 기둥',
        '요일마다',
        '시간대마다',
        '이번 달만 검은 기둥',
        '0 아래로 내려가는 막대',
      ],
      use: '달마다 따로 세는 금액이나 양을 견줄 때.',
      rules: [
        '나란히 놓은 그래프는 눈금 하나를 함께 쓴다(sharedScale). 그래야 기둥의 높이를 서로 견줄 수 있다.',
        '값 축이 없으면 합계나 이번 달 값을 판의 머리에 적는다.',
        '달이 아니어도 제 차례가 있으면(요일, 시각, 양의 단계) 기둥으로 세운다(things). 준 차례대로 서고 이름은 두 줄까지 간다. 크기 순서로 볼 것은 순위 막대로 눕힌다.',
        '제목이 말하는 기둥 하나에 mark를 준다. 그 기둥만 검다. 색을 정한 기둥들이면 mark="category"로 그 기둥만 제 색을 다 쓰고 나머지는 옅게 한다. 수는 기둥 위에 서고, 자리가 모자라면 그 기둥의 수만 남는다.',
        'things에도 앞선 값(before)과 진행 중(unfinished)을 준다. 앞선 값은 순위 막대처럼 짧은 선으로 서고, 무엇인지는 그래프 위에 적힌다(beforeLabel). 말로만 아는 값(known)은 기둥 자리에 그 말이 선다.',
        '더 큰 양 가운데 얼마인지(자리 가운데 찬 자리)는 of로 준다. 빈 기둥 안에 찬 만큼이 서고, 빈 기둥이 무엇인지는 그래프 위에 적힌다(ofLabel).',
        '한 달에 기둥은 셋까지 세운다. 넷부터는 표가 낫다.',
        '값을 모르는 달은 비워 두지 말고 까닭(reason)을 적는다. 얼마쯤인지는 알면 그 말(known: 200만원 미만)을 준다. 모름 없이 그대로 나온다.',
        '같은 것이 여러 그래프에 나오면 그것에 색을 정해 준다(category). 순서가 바뀌어도, 다른 그래프에서도 같은 색이다.',
        '다가올 달은 예상(forecast), 아직 끝나지 않은 달은 진행 중(unfinished)으로 준다. 끝난 달과 모양이 달라진다.',
        '달을 눌러 그 달의 자세한 것을 옆에 보일 때는 onSelect와 selected를 준다. 고른 달은 바탕과 밑줄 그은 이름으로 드러난다.',
        '정확한 숫자가 필요한 사람을 위해 판의 머리에 세그먼트(차트, 표)를 두고 같은 숫자를 표로 바꿔 보인다(view).',
      ],
      diff: {
        'line-chart': '이어지는 값이 아니라 달마다 따로 센 양',
        'rank-bars': '때가 아니라 크기 순서일 때는 가로 막대',
      },
      props: {
        'below-zero': ['false', 'true'],
        height: ['own', 'fill'],
        series: ['1', '2', '3'],
        axis: ['false', 'true'],
        things: ['false', 'weekdays', 'steps', 'before', 'of', 'chosen'],
        span: ['year', 'long', 'days'],
        unknown: ['false', 'true'],
        forecast: ['false', 'true'],
        category: ['false', 'true'],
        press: ['false', 'true'],
        fill: ['pattern', 'plain'],
        light: ['false', 'true'],
        view: ['chart', 'table'],
      },
      labels: {
        light: '연한 면',
        view: '보기',
        chart: '그래프',
        table: '표',
        press: '눌러서 고르는 달',
        'below-zero': '0 아래로 내려간 달',
        series: '한 달의 기둥 수',
        axis: '값 축',
        things: '달이 아닌 기둥',
        weekdays: '요일',
        steps: '양의 단계',
        'things.before': '앞선 값과 진행 중',
        'things.of': '더 큰 양 가운데 얼마',
        chosen: '고른 것만 제 색',
        span: '기간',
        year: '열두 달',
        long: '열두 달보다 긺',
        days: '날마다',
        unknown: '모르는 달',
        forecast: '진행 중인 달과 다가올 달',
        category: '정한 색',
        fill: '칠',
        pattern: '무늬 있음',
        plain: '색만',
        height: '높이',
        own: '정해진 높이',
        'height.fill': '놓인 자리를 채움',
      },
      parts: {
        기둥: 'column',
        '여러 기둥의 하나': 'part',
        '이름과 색': 'legend',
        '색 표시': 'swatch',
        '값 축': 'axis',
        눈금선: 'rules',
        '0 선': 'plot',
        '기둥 위의 수': 'amount',
        '앞선 값의 표시': 'before',
        '둘러싼 기둥': 'of',
        '기둥 아래의 수': 'feet',
        '기둥 이름': 'names',
        '달 이름': 'months',
        '해 이름': 'periods',
      },
      slots: {},
      needs: ['basics', 'feedback', 'form'],
      tokens: [
        'color/surface',
        'color/bar',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'figure/pattern',
        'figure/light',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'radius/meter',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => (thingsOf[p.things!] ? namedChart(p, thingsOf[p.things!]!) : columnChart(p)),
      stage: () => {
        /* the last six months of each: a cell is half a panel wide */
        const [out, rest] = [spent.slice(6), left.slice(6)];
        const scale = sharedScale(out, rest);
        const pair = (view: string) =>
          `<div class="demo-ind-chart"${view === 'table' ? ' hidden' : ''}>${columnChart({ view }, out, scale, '달마다 쓴 돈')}${columnChart({ view }, rest, scale, '달마다 남은 돈')}</div>`;
        return `<div class="demo-ind-view" data-ui="ind-view"><div class="ui-segmented-control" data-size="s" role="radiogroup" aria-label="보기" data-ui="radios">${['차트', '표'].map((t, i) => `<button type="button" role="radio" aria-checked="${!i}" tabindex="${-i}">${t}</button>`).join('')}</div>${pair('chart')}${pair('table')}</div>`;
      },
    },
    {
      id: 'rank-bars',
      ko: '순위 막대',
      en: 'Rank bars',
      also: ['가로 막대 그래프', '순위 그래프', '바 차트'],
      keywords: ['큰 순서로 놓인 가로 막대', '지난달 자리에 세로 표시', '어디에 많이 썼나'],
      use: '무엇이 큰지 순서대로 보고, 지난 기간과 견줄 때.',
      rules: [
        '큰 것부터 놓고, 기타는 맨 끝에 둔다.',
        '세로 표시가 무엇인지는 판의 머리에 한 번만 적는다.',
        '나란히 놓은 목록은 눈금 하나를 함께 쓴다(sharedScale).',
        '모르는 값은 0이 아니라 null과 까닭(reason), 아는 만큼(known)으로 준다. 막대 없이 그 말이 적힌다.',
        '아직 끝나지 않은 기간의 값은 진행 중(unfinished)으로 준다. 막대가 옅어지고 이름 옆에 적힌다.',
      ],
      diff: {
        'meter-list': '한도나 목표가 아니라 서로의 크기를 견준다',
        'column-chart': '달이 아니라 항목을 견준다',
        'split-bar': '전체의 몫이 아니라 하나하나의 크기',
      },
      props: {
        before: ['true', 'false'],
        category: ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        'below-zero': ['false', 'true'],
        unknown: ['false', 'true'],
        unfinished: ['false', 'true'],
        height: ['own', 'fill'],
      },
      labels: {
        before: '지난 기간 표시',
        category: '분류 색',
        'below-zero': '0 아래로 내려간 항목',
        unknown: '모르는 항목',
        unfinished: '아직 진행 중인 항목',
        height: '높이',
        own: '정해진 높이',
        fill: '놓인 자리를 채움',
      },
      parts: {
        이름: 'name',
        막대: 'bar',
        '지난 기간 표시': 'before',
        금액: 'amount',
        '표시 설명': 'legend',
      },
      slots: {},
      needs: ['feedback'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-3',
        'color/sequential-3',
        'figure/light',
        'type/label',
        'type/small',
        'weight/control',
        'space/2',
        'space/3',
        'radius/meter',
        'line/hair',
        'line/mark',
      ],
      wide: true,
      render: (p) => rankBars(p),
      /* the cell shows a piece: the legend and the two largest */
      stage: (p) =>
        `<div class="demo-ind-rank"><div><b>쓴 곳</b>${rankLegend}</div>${rankBars(p, rankRows.slice(0, 2))}</div>`,
    },
    {
      id: 'split-bar',
      ko: '나눔 막대',
      en: 'Split bar',
      also: ['누적 막대', '구성 막대', '스택 바'],
      keywords: ['한 줄 막대를 여러 칸으로 나눔', '전체를 나눈 비율', '비율과 목표를 견주는 표'],
      use: '전체가 어떻게 나뉘었는지, 목표한 비율과 얼마나 다른지 볼 때.',
      rules: [
        '칸은 여섯이 읽기 좋고 열둘까지 둘 수 있다. 일곱째부터 빗금이 붙는다. 더 있으면 기타로 묶는다.',
        '모르는 몫은 0으로 적지 않는다. 줄에 모름이라고, 아는 만큼(known: 10만원 미만)을 주면 그 말이 나오고, 비율은 아는 몫끼리 센다.',
        '비율은 아래 줄에만 적고 막대 안에 또 적지 않는다.',
        '전부가 아니면 100%라고, 없는 것이 아니면 0%라고 적지 않는다(99% 넘음, 1% 미만). 0보다 작은 몫은 금액만 적는다.',
        '순서가 없는 몫에는 저마다 색을 정해 준다(category). 진한 색에서 옅은 색으로 가는 기본은 큰 순서나 위험한 순서일 때 쓴다.',
        '묶고 남은 나머지는 category를 rest로 준다. 다른 그래프의 그 밖 N개와 같은 회색이고 무늬가 없다.',
        '값이 이미 비율이면 금액을 적지 않는다(amounts: none).',
        '몇 몫이 한 묶음을 이루면 묶음의 이름을 준다(group). 이름 아래에 그 묶음 안에서의 비율도 적힌다.',
        '무늬를 빼면(fill: plain) 일곱째 몫부터 앞의 것과 같아 보이므로 색을 정해 준다.',
      ],
      diff: {
        'meter-list': '하나하나의 막대가 아니라 전체 하나를 나눈다',
        'rank-bars': '크기 순서가 아니라 전체의 몫',
      },
      props: {
        targets: ['true', 'false'],
        height: ['own', 'fill'],
        many: ['false', 'true'],
        unknown: ['false', 'true'],
        category: ['false', 'true'],
        fill: ['pattern', 'plain'],
        light: ['false', 'true'],
        digits: ['0', '1'],
        amounts: ['own', 'beside', 'none'],
        groups: ['false', 'true'],
        rest: ['false', 'true'],
      },
      labels: {
        rest: '회색인 나머지',
        light: '연한 면',
        targets: '목표',
        height: '높이',
        own: '정해진 높이',
        'height.fill': '놓인 자리를 채움',
        many: '여섯보다 많은 몫',
        unknown: '모르는 몫',
        category: '정한 색',
        fill: '칠',
        pattern: '무늬 있음',
        plain: '색만',
        digits: '비율의 소수 자리',
        amounts: '좁은 곳의 금액',
        'amounts.own': '이름 아래',
        beside: '이름과 한 줄',
        none: '적지 않음(값이 이미 비율)',
        groups: '묶음 안에서의 비율',
      },
      parts: {
        막대: 'bar',
        칸: 'part',
        '색 표시': 'swatch',
        이름: 'name',
        금액: 'amount',
        비율: 'share',
        목표: 'target',
      },
      slots: {},
      needs: ['feedback'],
      tokens: [
        'color/surface',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/sequential-2',
        'color/sequential-3',
        'color/sequential-4',
        'color/sequential-5',
        'figure/pattern',
        'figure/light',
        'type/label',
        'type/small',
        'weight/title',
        'space/2',
        'space/3',
        'radius/m',
        'radius/meter',
        'line/hair',
        'line/edge',
        'line/mark',
      ],
      wide: true,
      render: (p) => splitBar(p),
      /* the cell shows a piece: the bar and its first row */
      stage: (p) => `<div class="demo-ind-split">${splitBar(p)}</div>`,
    },
    {
      id: 'scroll-progress',
      ko: '스크롤 진행 표시',
      en: 'Scroll progress',
      also: ['읽기 진행 막대', '리딩 프로그레스'],
      keywords: ['맨 위 얇은 막대가 차오름', '글을 얼마나 읽었나', '내리면 늘어나는 줄'],
      use: '긴 글에서 얼마나 읽었는지 보일 때.',
      diff: { 'progress-bar': '일이 아니라 읽은 만큼', 'top-loading-bar': '내린 만큼 찬다' },
      props: { at: ['30', '0', '100'] },
      labels: { at: '내린 곳' },
      parts: { 막대: 'bar' },
      tokens: ['color/ink', 'color/line', 'color/cta', 'motion/fast'],
      wide: true,
      render: (p) =>
        `<div ${attrs('scroll-progress', p)} role="progressbar" aria-label="읽은 정도" aria-valuenow="${p.at}" style="--_at:${p.at}%"></div>`,
      stage: () =>
        `<div class="demo-screen demo-ind-read" data-ui="ind-read"><div class="ui-scroll-progress" role="progressbar" aria-label="읽은 정도" aria-valuenow="0" style="--_at:0%"></div><div class="demo-ind-read__text" tabindex="0"><b>설계 설명서</b><p>대지는 남쪽으로 완만하게 내려가는 땅이다. 진입은 북쪽 길에서 한다.</p><p>건물은 두 동으로 나누어 가운데 마당을 둔다. 마당은 아래층 식당과 이어진다.</p><p>단면은 층마다 0.6m씩 물러나 테라스를 만든다. 외벽은 벽돌로 마감한다.</p><p>지붕은 평지붕으로 하고 태양광 판을 얹는다. 빗물은 마당의 연못으로 모은다.</p></div></div>`,
    },
    {
      id: 'active-indicator',
      ko: '현재 위치 표시',
      en: 'Active indicator',
      also: ['액티브 인디케이터', '탭 밑줄', '움직이는 밑줄'],
      keywords: ['고른 탭 밑 굵은 선', '옆으로 미끄러지는 밑줄', '지금 고른 곳 표시'],
      use: '여럿 가운데 지금 고른 곳을 선으로 짚을 때.',
      diff: { 'top-tabs': '탭 아래 움직이는 선만', 'segmented-control': '바탕이 아니라 밑줄' },
      props: { at: ['1', '2', '3'] },
      labels: { at: '고른 탭' },
      parts: { 탭: 'tab', 밑줄: 'bar' },
      tokens: [
        'color/ink',
        'color/ink-3',
        'color/line',
        'weight/control',
        'space/1',
        'space/4',
        'size/control',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'line/strong',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) => active(p, +p.at - 1),
      stage: () =>
        `<div class="demo-screen demo-ind-tabs">${active({})}<div class="demo-ind-tabs__body">${UI.pic('plan')}</div></div>`,
    },
    {
      id: 'sort-indicator',
      ko: '정렬 표시',
      en: 'Sort indicator',
      also: ['정렬 화살표', '소트 아이콘'],
      keywords: ['머리줄 옆 위아래 화살표', '누르면 오름 내림 바뀜', '정렬 기준 표시'],
      use: '목록이 무엇으로 어느 쪽 정렬됐는지 보일 때.',
      diff: { table: '표가 아니라 그 머리의 화살표', 'sliders-icon': '거르기가 아니라 순서' },
      props: { direction: ['ascending', 'descending', 'none'] },
      labels: { ascending: '오름', descending: '내림', none: '안 함' },
      slots: {},
      tokens: ['color/ink', 'color/ink-3'],
      render: (p) => `<span class="demo-ind-sorthead">날짜${sort(p)}</span>`,
      stage: () =>
        `<div class="demo-ind-sort" data-ui="ind-sort"><div class="demo-ind-sort__head">${[
          ['name', '이름'],
          ['date', '날짜'],
          ['n', '버전'],
        ]
          .map(
            ([k, t], i) =>
              `<button type="button" data-key="${k}" aria-sort="${i === 1 ? 'descending' : 'none'}">${t}${sort({ direction: i === 1 ? 'descending' : 'none' })}</button>`,
          )
          .join('')}</div><ul>${rows
          .slice()
          .sort((a, b) => b[1].localeCompare(a[1]))
          .map(
            (r) =>
              `<li><span>${r[0]}</span><span class="ui-mono">${r[1]}</span><span class="ui-mono">${r[2]}</span></li>`,
          )
          .join('')}</ul></div>`,
    },
    {
      id: 'required-mark',
      ko: '필수 표시',
      en: 'Required mark',
      also: ['별표', '필수 입력 표시', '애스터리스크'],
      keywords: ['라벨 옆 별표', '꼭 넣어야 하는 칸', '필수라고 적힌 작은 글'],
      use: '꼭 채워야 하는 칸을 미리 알릴 때.',
      diff: { 'inline-error': '틀리기 전에 미리 알린다' },
      props: { type: ['asterisk', 'word'] },
      labels: { asterisk: '별표', word: '낱말' },
      slots: {},
      tokens: ['color/ink', 'color/ink-3', 'type/small', 'weight/body'],
      render: (p) => required(p),
      stage: () =>
        `<form class="demo-ind-form" data-ui="ind-required" novalidate><label class="ui-text-field">${required({ type: 'asterisk' }, '도면 이름')}<input class="ui-input" type="text" required placeholder="예: 1층 평면도" autocomplete="off"><span class="ui-help" hidden></span></label>${btn({ variant: 'primary', size: 's', label: '올리기' }).replace('type="button"', 'type="submit"')}</form>`,
    },
    {
      id: 'value-swatch',
      ko: '값 견본',
      en: 'Value swatch',
      also: ['색 견본', '토큰 견본', '스와치'],
      keywords: ['색 칩', '글자 크기 견본', '간격 막대', '둥근 모서리 견본', '선 굵기 견본'],
      use: '값 하나를 그 무리에 맞는 모양으로 보일 때. 이름과 값 옆에 둔다.',
      diff: {
        'status-dot': '상태가 아니라 값의 생김새',
        badge: '수가 아니라 값 하나의 모양',
      },
      props: { kind: ['color', 'type', 'space', 'radius', 'line'], size: ['m', 's'] },
      labels: {
        kind: '무리',
        color: '색',
        type: '글자',
        space: '간격',
        radius: '둥글기',
        line: '선',
      },
      parts: { 견본: 'mark' },
      slots: {},
      tokens: [
        'color/recessed',
        'color/ink',
        'color/ink-3',
        'color/line-control',
        'space/1',
        'space/2',
        'radius/s',
        'line/hair',
        'line/edge',
      ],
      render: (p) => swatch(p),
      stage: () =>
        `<dl class="demo-ind-swatches">${(
          [
            ['color', '색'],
            ['type', '글자'],
            ['space', '간격'],
            ['radius', '둥글기'],
            ['line', '선'],
          ] as [string, string][]
        )
          .map(([k, t]) => `<div><dt>${t}</dt><dd>${swatch({ kind: k, size: 'm' })}</dd></div>`)
          .join('')}</dl>`,
    },
  ],
};

/* ind-slides (sample): dots and the slides move together; the slides also follow a drag */
UI.part('ind-slides', (el) => {
  const track = $('.demo-ind-slides__track', el),
    tabsEl = $$('[role=tab]', el),
    n = tabsEl.length;
  let at = 0;
  const go = (i: number) => {
    at = (i + n) % n;
    track.style.transform = `translateX(${-at * 100}%)`;
    tabsEl.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === at));
      t.tabIndex = j === at ? 0 : -1;
    });
  };
  tabsEl.forEach((t, i) => on(t, 'click', () => go(i)));
  on(el, 'keydown', (e) => {
    const k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (k && e.target.closest('[role=tab]')) {
      e.preventDefault();
      go(at + k);
      tabsEl[at]!.focus();
    }
  });
  const view = $('.demo-ind-slides__view', el);
  let x0: number | null = null;
  on(view, 'pointerdown', (e) => {
    x0 = e.clientX;
    view.setPointerCapture(e.pointerId);
  });
  on(view, 'pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 20) go(at + (dx < 0 ? 1 : -1));
    else go(at + 1);
  });
  go(0);
});

/* ind-reconnect (sample): the broken file connects again: 연결 중, then 동기화됨 */
UI.part('ind-reconnect', (el) => {
  on(el, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const dot = b.parentElement.querySelector('.ui-status-dot');
    const set = (t: string) => {
      dot.dataset.tone = t;
      dot.lastChild!.textContent = statusWords[t];
    };
    b.disabled = true;
    set('warn');
    setTimeout(() => {
      set('ok');
      b.hidden = true;
    }, 1200);
  });
});

/* ind-typing (sample): the dots bounce three times, then the answer comes; "다시" plays it again */
UI.part('ind-typing', (el) => {
  const slot = $('[data-typing]', el);
  const play = () => {
    slot.innerHTML = typing({ motion: 'bounce' });
    slot.removeAttribute('data-done');
    setTimeout(() => {
      slot.dataset.done = '';
      slot.textContent = '네, 방금 올렸어요.';
    }, 2400);
  };
  on($('.ui-button', el), 'click', play);
  setTimeout(() => {
    if (!el.isConnected) return;
    slot.dataset.done = '';
    slot.textContent = '네, 방금 올렸어요.';
  }, 2400);
});

/* ind-live (sample): pause and resume the live view */
UI.part('ind-live', (el) => {
  const b = $('.ui-button', el),
    mark = $('.ui-live-indicator', el),
    who = $('.demo-ind-live__who', el);
  on(b, 'click', () => {
    const paused = mark.dataset.state !== 'paused';
    mark.dataset.state = paused ? 'paused' : 'live';
    mark.lastChild!.textContent = paused ? '멈춤' : '실시간';
    who.textContent = paused ? '12:04에 멈춤' : '2명 보는 중';
    b.innerHTML = icon(paused ? 'play' : 'pause');
    b.setAttribute('aria-label', paused ? '다시 보기' : '멈추기');
  });
});

/* ind-gauge (sample): the width moves the value; over the limit the gauge says so in words */
UI.part('ind-gauge', (el) => {
  const g = $('.ui-gauge', el);
  on(el, 'click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const max = +g.style.getPropertyValue('--_max');
    const v = Math.max(30, Math.min(80, +g.getAttribute('aria-valuenow')! + +b.dataset.d));
    g.setAttribute('aria-valuenow', v as any);
    g.style.setProperty('--_at', v as any);
    g.toggleAttribute('data-over', v > max);
    $('[data-v]', g).textContent = v + '%';
    $('small', g).innerHTML =
      v > max ? `${icon('x-circle', 's')}한도 ${max}% 초과` : `한도 ${max}%`;
  });
});

/* ind-read (sample): the bar follows how far the text is scrolled */
UI.part('ind-read', (el) => {
  const text = $('.demo-ind-read__text', el),
    bar = $('.ui-scroll-progress', el);
  on(text, 'scroll', () => {
    const v = Math.round(
      (text.scrollTop / Math.max(1, text.scrollHeight - text.clientHeight)) * 100,
    );
    bar.style.setProperty('--_at', v + '%');
    bar.setAttribute('aria-valuenow', v as any);
  });
});

UI.part('active-indicator', wireActiveIndicator);
UI.part('line-chart', wireFigureMarks);
UI.part('column-chart', wireColumns);
UI.part('rank-bars', wireFigureMarks);

/* ind-view (sample): 차트 or 표 */
UI.part('ind-view', (el) => {
  const views = $$('.demo-ind-chart', el);
  on(el, 'ui-pick', (e) => {
    const at = $$('[role=radio]', el).indexOf(e.detail);
    views.forEach((v, i) => (v.hidden = i !== at));
  });
});

/* ind-sort (sample): a header press sorts by it; a second press turns the order round */
UI.part('ind-sort', (el) => {
  const ul = $('ul', el),
    heads = $$('[data-key]', el);
  on(el, 'click', (e) => {
    const h = e.target.closest('[data-key]');
    if (!h) return;
    const dir = h.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    heads.forEach((x) => {
      const d = x === h ? dir : 'none';
      x.setAttribute('aria-sort', d);
      $('.ui-sort-indicator', x).outerHTML = sort({ direction: d });
    });
    const i = ({ name: 0, date: 1, n: 2 } as Record<string, number>)[h.dataset.key]!;
    const items = $$('li', ul).sort((a, b) => {
      const x: any = a.children[i]!.textContent,
        y: any = b.children[i]!.textContent;
      const c = i === 2 ? x - y : x.localeCompare(y, 'ko');
      return dir === 'ascending' ? c : -c;
    });
    ul.append(...items);
  });
});

/* ind-required (sample): sending with the marked field empty says what is missing */
UI.part('ind-required', (el) => {
  const input = $('input', el),
    help = $('.ui-help', el);
  on(el, 'submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) {
      input.setAttribute('aria-invalid', 'true');
      help.hidden = false;
      help.dataset.tone = 'error';
      help.innerHTML = icon('alert', 's') + '도면 이름을 넣어 주세요';
      input.focus();
    } else {
      input.removeAttribute('aria-invalid');
      help.hidden = true;
      UI.toast('올렸습니다', { type: 'success' });
    }
  });
  on(input, 'input', () => {
    if (input.value.trim()) {
      input.removeAttribute('aria-invalid');
      help.hidden = true;
    }
  });
});
