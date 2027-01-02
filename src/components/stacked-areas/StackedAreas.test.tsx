import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { StackedAreas } from './StackedAreas';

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
const sample = ({
  parts = '4',
  unknown,
  marks,
  category,
  least,
  light,
  ...p
}: Record<string, any>) => (
  <StackedAreas
    style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
    label="달마다 판 것"
    unit="원"
    parts={Object.entries(sold)
      .slice(0, Number(parts))
      .map(([name, values], k) => ({
        name,
        ...(category === 'true' && { category: ([5, 2, 3, 7] as const)[k] }),
        points: values.map((n, i) => ({
          month: `2026-${String(i + 1).padStart(2, '0')}`,
          ...(unknown === 'true' && k === 0 && (i === 5 || i === 6)
            ? { value: null, reason: '장부를 잃어버림' }
            : { value: n * 1e4 }),
          ...(least === 'true' && k === 0 && (i === 4 || i === 11) && { atLeast: true }),
        })),
      }))}
    marks={
      marks === 'true' || marks === 'page'
        ? [
            { month: '2026-04', words: '얼음과자를 내놓음' },
            { month: '2026-10', words: '배달을 시작함' },
          ].map((n, i) => (marks === 'page' ? { ...n, number: 2 + i * 3 } : n))
        : undefined
    }
    notes={marks === 'page' ? 'page' : undefined}
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('stacked-areas'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('every time says the whole and all its parts, and the chart is one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({ parts: '2' }));
  expect(html).toContain(
    'aria-label="2026.12 합계 7,780,000원, 얼음과자 3,180,000원 (41%), 커피 4,600,000원 (59%)"',
  );
  expect(html.match(/role="img"/g)).toHaveLength(12);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('what was done is in a list a screen reader finds', () => {
  const html = renderToStaticMarkup(sample({ marks: 'true' }));
  expect(html).toContain('<ol class="ui-line-chart__notes" aria-label="표시한 일">');
  expect(html).toContain('배달을 시작함 <small>2026.10</small>');
});
