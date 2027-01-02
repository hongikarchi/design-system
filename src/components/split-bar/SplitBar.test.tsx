import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { SplitBar, type SplitPart } from './SplitBar';

const parts: SplitPart[] = [
  { label: '나무', value: 5200000, target: 40, off: true },
  { label: '꽃', value: 2500000, target: 25 },
  { label: '텃밭', value: 1300000, target: 15 },
  { label: '연못', value: 600000, target: 10 },
  { label: '길', value: 300000, target: 5 },
  { label: '남겨 둔 돈', value: 100000, target: 5 },
];
const names = ['나무', '꽃', '텃밭', '연못', '길', '울타리', '의자', '등', '새집'];
const nine = [380, 210, 140, 90, 60, 45, 35, 25, 15].map((n, i) => ({
  label: names[i]!,
  value: n * 1e4,
  target: [35, 20, 15, 10, 5, 5, 5, 3, 2][i]!,
}));
const sample = ({
  targets,
  many,
  unknown,
  category,
  digits,
  light,
  groups,
  rest,
  ...p
}: Record<string, any>) => (
  <SplitBar
    style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
    label="정원 예산"
    unit="원"
    parts={(many === 'true' ? nine : parts).map((part, i) => ({
      ...part,
      ...(targets === 'false' && { target: undefined }),
      ...(unknown === 'true' && i === 2 && { value: null }),
      ...(groups === 'true' && i < 5 && { group: i < 3 ? '심는 것' : '짓는 것' }),
      ...(rest === 'true' && i === 5 && { category: 'rest' as const }),
      ...((category === 'true' || light === 'true') &&
        (i === 5 ? { tone: 6 } : { category: ([4, 2, 9, 1, 7] as const)[i] })),
    }))}
    digits={digits === '1' ? 1 : undefined}
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('split-bar'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

test('a target that is off says so in words too; a part of nothing has a row and no place in the bar', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('목표 40%<span class="ui-vh"> 벗어남</span>');
  const none = renderToStaticMarkup(
    <SplitBar
      label="예산"
      parts={[
        { label: '꽃', value: 3 },
        { label: '길', value: 0 },
      ]}
    />,
  );
  expect(none.match(/ui-split-bar__part/g)).toHaveLength(1);
  expect(none.match(/<li>/g)).toHaveLength(2);
});

test('a part below zero has its amount and no share, which is never said to be 0%', () => {
  const html = (given: object) =>
    renderToStaticMarkup(
      <SplitBar
        label="예산"
        parts={[
          { label: '꽃', value: 997 },
          { label: '길', value: 3 },
          { label: '연못', value: -40 },
        ]}
        {...given}
      />,
    );
  const own = html({ unit: '원' });
  expect(own).toContain('>−40원</span><b class="ui-split-bar__share"></b>');
  expect(own).toContain('99% 넘음');
  expect(html({ amounts: 'none' })).toContain('<b class="ui-split-bar__share">−40%</b>');
  expect(own).not.toContain('0%<');
});
