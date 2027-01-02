/* Topic: 대시보드 그래프 (Charts). Registry; the look is in charts.css.
   The figures of a screen made of panels. The charts by month, the ranked bars and the split bar are in indicators.ts. */
import { UI, type Topic, type Props } from '../ui';
import { wireFigureMarks } from '../behaviours/indicators/figure-marks';
import { miniBars, miniLine, miniSquares } from '../mini-figure';
import { swingFigure, type SwingGiven } from '../swing-figure';
import { waterfallFigure, type WaterfallGiven } from '../waterfall-figure';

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
/** The figures of a chart as a table. */
const tableOf = (
  id: string,
  p: Props,
  label: string,
  { heads, rows }: ReturnType<typeof swingFigure>['table'],
) =>
  `<div ${attrs(id, { height: p.height === 'fill' ? p.height : undefined, view: p.view })}><div class="ui-table-wrap" data-ui="table-scroll"><table ${attrs('table', { density: 'compact', state: 'default', total: 'false', pin: 'none', 'name-width': 'fixed', scroll: 'own', frame: 'none' })} tabindex="0" aria-label="${label}"><thead><tr>${heads.map((h, i) => `<th${i ? ' data-type="num"' : ''}><span class="ui-table__label">${h}</span></th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${r.name}</th>${r.cells.map((c) => `<td data-type="num"${c.long ? ' data-wrap=""' : ''}>${c.words}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
const tipOf = (words: string) =>
  `<span class="ui-tooltip" data-side="top" role="tooltip">${words}</span>`;
const noted = (name: string, note?: string) => name + (note ? `<small>${note}</small>` : '');

const waterfallChart = (p: Props = {}, given = waterfallSample(p)) => {
  const label = '한 달에 들어온 돈에서 빠진 것';
  const { zero, hangs, columns, table } = waterfallFigure(given);
  if (p.view === 'table') return tableOf('waterfall-chart', p, label, table);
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
  if (p.view === 'table') return tableOf('swing-bars', p, label, table);
  const head = (side: 'left' | 'right', words: string) =>
    `<span class="ui-swing-bars__side" data-side="${side}">${words}</span>`;
  const mark = (s: (typeof rows)[number]['left'], stop: boolean) =>
    s
      ? `<span class="ui-swing-bars__mark ui-tooltip-anchor" data-side="${s.side}"${s.way ? ` data-way="${s.way}"` : ''} role="img" aria-label="${s.said.replace('\n', ', ')}" tabindex="${stop ? 0 : -1}" style="--_run:${s.run}">${s.way ? '<i class="ui-swing-bars__bar"></i>' : ''}<b class="ui-swing-bars__amount">${s.words}</b>${tipOf(s.said)}</span>`
      : '';
  return `<div ${attrs('swing-bars', { height: p.height === 'fill' ? p.height : undefined })} data-ui="swing-bars"><div class="ui-swing-bars__plot"${both ? '' : ' data-sides="one"'} style="--_room:${room}"><div class="ui-swing-bars__head" aria-hidden="true">${both ? head('left', sides[0]) : ''}${head('right', sides[1])}</div><ul class="ui-swing-bars__rows" aria-label="${label}">${rows.map((r, i) => `<li class="ui-swing-bars__row"><span class="ui-swing-bars__name">${noted(r.name, r.note)}</span>${mark(r.left, !i)}${mark(r.right, !i && !r.left)}</li>`).join('')}</ul></div></div>`;
};
UI.part('swing-bars', wireFigureMarks);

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
  ],
};
