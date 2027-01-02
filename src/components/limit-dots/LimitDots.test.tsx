import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { LimitDots } from './LimitDots';

const waited = [12, 18, 9, 34, 15, 22, 11, 41, 17, 8, 26, 14, 19, 37, 10, 16];
const sample = ({
  times,
  under,
  unknown,
  order,
  stretches,
  limit,
  category,
  ...p
}: Record<string, any>) => (
  <LimitDots
    label="답을 기다린 시간"
    times={Array.from({ length: times === 'many' ? 80 : 16 }, (_, i) => ({
      ...(order === 'true'
        ? { name: `${i + 1}번 손님` }
        : {
            date: new Date(Date.UTC(2026, 2, 3 + i * (times === 'many' ? 2 : 9)))
              .toISOString()
              .slice(0, 10),
          }),
      stretch: stretches || category ? (i < 12 ? '창구를 늘리기 전' : '늘린 뒤') : undefined,
      category: category ? (i < 12 ? 2 : 5) : undefined,
      value: waited[i % 16]! + (i > 15 ? (i % 5) - 2 : 0),
      ...(unknown === 'true' && i === 5 ? { value: null, reason: '적어 두지 않음' } : {}),
    }))}
    limit={
      limit === 'false'
        ? undefined
        : under === 'true'
          ? { under: 10, words: '최소' }
          : { over: 30, words: '한도' }
    }
    averages={stretches === 'beside' ? stretches : undefined}
    unit="분"
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('limit-dots'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('what went over the limit says so, by its day, and is counted in words', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('aria-label="3.30, 34분, 한도 넘음"');
  expect(html).toContain('한도 30분 넘음: 3번');
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('without days the times stand evenly in their order, by their names', () => {
  const html = renderToStaticMarkup(sample({ order: 'true' }));
  expect(html).toContain('aria-label="4번 손님, 34분, 한도 넘음"');
  expect(html).toContain('--_x:3.13');
  expect(html).toContain('>16번 손님</span>');
});

test('each stretch has its average, and one of fewer than five says so', () => {
  const html = renderToStaticMarkup(sample({ stretches: 'true' }));
  expect(html).toMatch(/늘리기 전 .*평균 <b>18.9분<\/b>.*늘린 뒤 .*4번의 평균 <b>20.5분<\/b>/);
  expect(html.match(/ui-limit-dots__turn/g)).toHaveLength(1);
  const table = renderToStaticMarkup(sample({ stretches: 'true', view: 'table' }));
  expect(table).toContain('구간');
  expect(table).toContain('늘린 뒤 4번의 평균');
});
