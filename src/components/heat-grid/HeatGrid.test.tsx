import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { HeatGrid, type HeatGridProps } from './HeatGrid';

const days = '월화수목금토일';
const cups = [
  [4, 7, 12, 21, 18, 11, 9, 8, 13, 16],
  [3, 8, 10, 19, 17, 9, 10, 7, 12, 15],
  [5, 6, 13, 24, 20, 12, 11, 9, 14, 18],
  [4, 9, 11, 22, 16, 13, 9, 10, 15, 17],
  [6, 8, 15, 26, 23, 14, 13, 12, 19, 25],
  [9, 16, 24, 33, 38, 35, 31, 27, 22, 20],
  [8, 14, 22, 30, 34, 32, 26, 19, 14, 10],
];
const left = [
  [-14, -12, -10, -8, -6],
  [-11, -8, -5, -2, 1],
  [-8, -4, 0, 4, 8],
  [-5, 0, 5, 10, 15],
  [-2, 4, 10, 16, 22],
];
const sample = ({
  sides,
  unknown,
  unfinished,
  mark,
  height,
  narrow,
  size,
  depths,
  words,
  link,
  view,
  ...more
}: Record<string, any>) => {
  const won = more['amounts-in'] === 'man';
  const two = sides === 'two' || depths || won || words;
  const rows: HeatGridProps['rows'] = (two ? left : cups).map((values, i) => ({
    name: two ? `${40 + i * 20}잔` : days[i]!,
    values: values.map((v, k) =>
      unknown === 'true' && i === 1 && k === 0
        ? { reason: '쉼' }
        : unknown === 'true' && i === 2 && k === 2
          ? null
          : unknown === 'true' && i === 3 && k === 1
            ? { known: two ? '2만원 안쪽' : '10잔 미만' }
            : unfinished === 'true' && i === 4 && k === 4
              ? { value: v, unfinished: true }
              : words === 'true' && i === 2 && k === 2
                ? { value: 0, words: '본전', note: '재료비와 가게 세만 나옴' }
                : link === 'true'
                  ? { value: v, href: '#' }
                  : won
                    ? v * 10000
                    : v,
    ),
  }));
  const marked = mark !== 'false';
  return two ? (
    <HeatGrid
      label="값과 잔 수에 따라 하루에 남는 돈"
      corner="하루에"
      columns={['3,000원', '3,500원', '4,000원', '4,500원', '5,000원']}
      rows={rows}
      unit={won ? '원' : '만원'}
      sides={['손해', '이익']}
      depths={depths && 4}
      amountsIn={won ? '만' : undefined}
      mark={marked ? { row: '80잔', column: '4,000원' } : undefined}
    />
  ) : (
    <HeatGrid
      label="요일과 시각마다 판 잔"
      corner="요일"
      columns={cups[0]!.map((_, i) => `${i + 9}시`)}
      rows={rows}
      unit="잔"
      mark={marked ? { row: '금', column: '14시' } : undefined}
      height={height}
      narrow={narrow}
      size={size}
      view={view}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('heat-grid'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('cells that are links: one stop of the Tab key with the others, and links in the table too', () => {
  const given = {
    label: '가',
    corner: '나',
    columns: ['1월', '2월', '3월'],
    rows: [{ name: '남쪽', values: [{ value: 3, href: '/a' }, { reason: '쉼', href: '/b' }, 5] }],
  };
  const html = renderToStaticMarkup(<HeatGrid {...given} />);
  expect(html.match(/<a class="ui-heat-grid__cell"/g)).toHaveLength(2);
  expect(html.match(/<td[^>]*aria-label/g)).toHaveLength(1);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  const table = renderToStaticMarkup(<HeatGrid {...given} view="table" />);
  expect(table).toContain('<a class="ui-link" href="/a">3</a>');
});

test('a table with names for its rows and columns, and one stop of the Tab key', () => {
  const html = renderToStaticMarkup(
    <HeatGrid
      label="지역과 달마다 판 것"
      corner="지역"
      columns={['1월', '2월']}
      unit="원"
      rows={[{ name: '남쪽', values: [9220000, { reason: '안 올림' }] }]}
    />,
  );
  expect(html.match(/scope="col"/g)).toHaveLength(3);
  expect(html.match(/scope="row"/g)).toHaveLength(1);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-label="9,220,000원"');
  expect(html).toContain('>922만<');
  expect(html).toContain('data-tone="none">안 올림<');
});
