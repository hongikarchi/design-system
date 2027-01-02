import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { LimitDots } from './LimitDots';

const waited = [12, 18, 9, 34, 15, 22, 11, 41, 17, 8, 26, 14, 19, 37, 10, 16];
const sample = ({ times, under, unknown, ...p }: Record<string, any>) => (
  <LimitDots
    label="답을 기다린 시간"
    times={Array.from({ length: times === 'many' ? 80 : 16 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 2, 3 + i * (times === 'many' ? 2 : 9)))
        .toISOString()
        .slice(0, 10),
      value: waited[i % 16]! + (i > 15 ? (i % 5) - 9 : 0),
      ...(unknown === 'true' && i === 5 ? { value: null, reason: '적어 두지 않음' } : {}),
    }))}
    limit={under === 'true' ? { under: 10, words: '최소' } : { over: 30, words: '한도' }}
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
