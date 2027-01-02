import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { CountDots } from './CountDots';

const sample = ({ people, unknown, category, light, ...p }: Record<string, any>) => {
  const many = people === '430';
  const single = people === '114';
  const own = category === true || category === 'true' || light === 'true';
  const hidden = unknown === true || unknown === 'true';
  return (
    <CountDots
      style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
      label="도자기 수업에 온 사람"
      per={single ? 1 : undefined}
      groups={[
        {
          name: '처음 온 사람',
          value: many ? 184 : single ? 7 : 14,
          change: many ? '지난달보다 36명 많음' : '지난달보다 5명 많음',
          category: own ? 2 : undefined,
        },
        {
          name: '다시 온 사람',
          ...(hidden
            ? { value: null, known: '30명 미만' }
            : {
                value: many ? 203 : single ? 103 : 23,
                change: many ? '지난달보다 12명 적음' : '지난달과 같음',
              }),
          category: own ? 5 : undefined,
        },
        { name: '취소한 사람', value: many ? 43 : 4, crossed: true },
      ]}
      {...p}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('count-dots'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a group is one mark that says its number, and they are one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('aria-label="처음 온 사람 14명, 지난달보다 5명 많음"');
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('a page says how many one dot stands for, as long as the dots can be told apart', () => {
  const dots = (value: number, per?: number) => {
    const html = renderToStaticMarkup(
      <CountDots label="온 사람" groups={[{ name: '모두', value }]} per={per} />,
    );
    return [html.match(/<i/g)!.length, html.match(/점 하나가 [^,<]*/)?.[0]];
  };
  expect(dots(114)).toEqual([12, '점 하나가 10명']);
  expect(dots(114, 1)).toEqual([114, undefined]);
  expect(dots(114, 2)).toEqual([57, '점 하나가 2명']);
  expect(dots(1140, 1)).toEqual([23, '점 하나가 50명']);
});
