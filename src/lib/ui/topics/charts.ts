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
import { noteFigure, type TimeNote } from '../time-notes';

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
  ],
};
