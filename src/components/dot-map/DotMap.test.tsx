import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { DotMap } from './DotMap';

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
const quarters = {
  topLeft: '적게 팔리고 많이 남음',
  topRight: '많이 팔리고 많이 남음',
  bottomLeft: '적게 팔리고 적게 남음',
  bottomRight: '많이 팔리고 적게 남음',
};
const dotsOf = (count: string, unknown?: string) =>
  unknown === 'true' || count === '8'
    ? plants.map(([name, x, y], i) =>
        unknown === 'true' && i === 6
          ? { name, x, y: null, reason: '들인 값을 모름' }
          : { name, x, y },
      )
    : Array.from({ length: Number(count) }, (_, i) => ({
        name: `화분 ${i + 1}`,
        x: 6 + ((i * 37) % 71),
        y: 1500 + ((i * i * 410 + i * 1730) % 19000),
        mark: i === 4 || i === 11,
      }));
const left = [12, 30, 60, 24, 8, 45, 16, 50];
const sample = ({
  form,
  dots = '8',
  unknown,
  size,
  unsure,
  category,
  light,
  ground,
  zero,
  ...p
}: Record<string, any>) =>
  form === 'equal' ? (
    <DotMap
      label="화분마다 본 것과 팔린 것"
      dots={plants.map(([name, x], i) => ({ name, x, y: x + [14, -6, 9, -21, 3, 0, 11, -12][i]! }))}
      x={{ name: '팔릴 것으로 본 수', unit: '개' }}
      y={{ name: '팔린 수', unit: '개' }}
      equal
      counted="가지"
      {...p}
    />
  ) : (
    <DotMap
      style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
      label="화분마다 팔린 수와 남는 돈"
      dots={dotsOf(dots, unknown).map((d, i) => ({
        ...d,
        ...(zero ? { x: d.x + 100 } : {}),
        ...(size ? { size: left[i] } : {}),
        ...(unsure && (i === 0 || i === 4) ? { unsure: true, reason: '두 주만 셈' } : {}),
        ...(category || light ? { category: ([5, 2, 3, 1] as const)[i % 4] } : {}),
      }))}
      size={size && { name: '남은 수', unit: '개' }}
      x={{ name: '한 달에 팔린 수', unit: '개', zero: !!zero }}
      y={{ name: '하나를 팔고 남는 돈', unit: '원' }}
      quarters={
        ground
          ? {
              ...quarters,
              topRight: { words: quarters.topRight, category: 5 },
              bottomLeft: { words: quarters.bottomLeft, category: 1 },
            }
          : quarters
      }
      counted="가지"
      {...p}
    />
  );

test('every variant is the registry markup', () => {
  for (const v of registryVariants('dot-map'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('every dot says both its amounts and its quarter, and the chart is one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain(
    'aria-label="몬스테라, 한 달에 팔린 수 46개, 하나를 팔고 남는 돈 12,400원, 많이 팔리고 많이 남음"',
  );
  expect(html.match(/role="img"/g)).toHaveLength(8);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('an axis begins at zero where it is asked to, with equal both; per cent goes no further than 100', () => {
  const axis = (more: object, zero = true) => {
    const html = renderToStaticMarkup(
      <DotMap
        label="비율"
        dots={[
          { name: '가', x: 60, y: 80 },
          { name: '나', x: 100, y: 95 },
        ]}
        x={{ name: '온 비율', unit: '%', zero }}
        y={{ name: '남은 비율', unit: '%' }}
        {...more}
      />,
    );
    return [...html.matchAll(/__ticks" data-axis="\w".*?<\/div>/g)].map((t) =>
      [...t[0].matchAll(/">([\d.]+)</g)].map((m) => Number(m[1])),
    );
  };
  const [y, x] = axis({});
  expect([x![0], x!.at(-1)]).toEqual([0, 100]);
  expect(Math.min(...y!)).toBeGreaterThan(0);
  expect(Math.max(...y!)).toBeLessThanOrEqual(100);
  expect(axis({ equal: true }).map((t) => t.includes(0))).toEqual([true, true]);
  expect(axis({}, false)[1]).not.toContain(0);
});

test('a quarter with a category keeps its words, in the chart and in what a dot says', () => {
  const html = renderToStaticMarkup(sample({ ground: 'true' }));
  expect(html).toContain('<span>많이 팔리고 많이 남음</span>');
  expect(html).toContain('하나를 팔고 남는 돈 12,400원, 많이 팔리고 많이 남음"');
  expect(html.match(/ui-dot-map__ground/g)).toHaveLength(4);
  expect(renderToStaticMarkup(sample({ ground: 'true', dots: '0' }))).not.toContain('__ground');
});
