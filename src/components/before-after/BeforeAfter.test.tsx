import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { BeforeAfter } from './BeforeAfter';

const daysBefore = [84, 97, 76, 102, 88, 91, 79, 95, 110, 83, 90, 86];
const daysAfter = [93, 118, 104, 121, 99, 126, 88, 115, 131, 108, 112, 119];
const sample = ({ form, times, even, zone, unknown, ...p }: Record<string, any>) => {
  const many = times === 'many';
  const days = (values: number[], month: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const day = form ? 1 + Math.floor(i * (month === 4 ? 2.4 : 1.5)) : i + 1;
      return {
        name: many ? `${i + 1}번째 날` : `${month}.${day}`,
        value: values[i % values.length]! + Math.floor(i / values.length) * ((i % 3) - 1) * 3,
        ...(form ? { date: `2026-0${month}-${String(day).padStart(2, '0')}` } : {}),
      };
    });
  return (
    <BeforeAfter
      label="하루에 온 손님"
      before={{ name: '문을 일찍 열기 전', times: days(daysBefore, 4, many ? 72 : 12) }}
      after={{
        name: '일찍 연 뒤',
        times: days(daysAfter, 5, many ? 65 : times === 'few' ? 3 : 12).map((t, i) =>
          unknown === 'true' && i === 1 ? { ...t, value: null, reason: '세지 않음' } : t,
        ),
      }}
      unit="명"
      even={even === 'true' ? { value: 100, words: '본전' } : undefined}
      zone={zone === 'true' ? { under: 90, words: '한산한 날' } : undefined}
      counted="일"
      {...p}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('before-after'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a side of three days says so, and the two sides are one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({ times: 'few' }));
  expect(html).toContain('3일의 평균 <b>105명</b>');
  expect(html).toContain('aria-label="일찍 연 뒤, 5.1, 93명"');
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});
