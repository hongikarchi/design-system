import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { DotRows } from './DotRows';

const scores: [string, number][] = [
  ['물레 첫걸음', 91],
  ['손으로 빚는 접시', 88],
  ['유약 입히기', 84],
  ['아이와 함께 만드는 컵', 76],
  ['흙 고르기', 62],
];
const sample = ({
  line = 'target',
  scale,
  mark,
  unknown,
  light,
  axis,
  lead,
  ...p
}: Record<string, any>) => {
  const hidden = unknown === true || unknown === 'true';
  return (
    <DotRows
      style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
      label="수업마다 준 점수"
      things={scores.map(([name, value], i) => ({
        name,
        mark: (mark === true || mark === 'true') && i === 4,
        atLeast: hidden && i === 3,
        category: light === 'true' ? ([5, 2, 3, 7, 1] as const)[i] : undefined,
        ...(hidden && i === 2 ? { value: null, reason: '다섯 명만 답함' } : { value }),
      }))}
      lead={lead === 'true'}
      axis={axis === 'true'}
      size={axis === 'true' ? 's' : undefined}
      unit="점"
      target={line === 'target' || line === 'both' ? 70 : undefined}
      average={line === 'average' || line === 'both' ? 80.2 : undefined}
      min={scale === 'own' ? 50 : undefined}
      max={100}
      {...p}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('dot-rows'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('what is not known says its words, and the rows are one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({ unknown: true }));
  expect(html).toContain('모름: 다섯 명만 답함');
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});
