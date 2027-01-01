/* Topic: 대시보드 그래프 (Charts). Registry; the look is in charts.css.
   The figures of a screen made of panels. The charts by month, the ranked bars and the split bar are in indicators.ts. */
import { UI, type Topic, type Props } from '../ui';
import { miniBars, miniLine, miniSquares } from '../mini-figure';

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
  ],
};
