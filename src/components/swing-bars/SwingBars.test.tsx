import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { SwingBars } from './SwingBars';

const sample = (p: Record<string, any>) => (
  <SwingBars
    label="한 달에 남는 돈을 바꾸는 것"
    rows={[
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
    ]
      .map((r) => (p.opposite === 'false' ? { ...r, opposite: undefined } : r))
      .map((r) =>
        p.digits === '1' ? { ...r, value: r.value * 10400, opposite: r.opposite! * 10300 } : r,
      )
      .map((r) => {
        if (p['one-sided'] !== 'true') return r;
        if (r.name === '가게 세') return { ...r, opposite: undefined };
        return r.name === '여는 시간' ? { ...r, value: undefined } : r;
      })}
    unit={p.digits === '1' ? '원' : '만원'}
    digits={p.digits === '1' ? 1 : undefined}
    narrow={p.narrow}
    height={p.height}
    view={p.view}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('swing-bars'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a side that is not there is no mark, and one stop is left where the first row lacks one', () => {
  const html = renderToStaticMarkup(
    <SwingBars
      label="가"
      rows={[
        { name: '나', opposite: -9 },
        { name: '다', value: 0, opposite: 2 },
      ]}
    />,
  );
  expect(html.match(/role="img"/g)).toHaveLength(3);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
});

test('one stop of the Tab key, also where the first row has one side', () => {
  const html = renderToStaticMarkup(
    <SwingBars
      label="가"
      rows={[
        { name: '나', value: 5, opposite: -1 },
        { name: '다', value: 9 },
      ]}
    />,
  );
  expect(html.match(/role="img"/g)).toHaveLength(3);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-label="다, 이렇게 하면 +9"');
});
