import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { SlopeChart } from './SlopeChart';

const sold: [string, number, number][] = [
  ['몬스테라', 410000, 568000],
  ['고무나무', 322000, 284000],
  ['선인장', 196000, 223000],
  ['스투키', 389000, 402000],
  ['손으로 빚은 작은 화분', 141000, 388000],
  ['흙과 비료', 205000, 197000],
];
const sample = ({ mark, unknown, ...p }: Record<string, any>) => (
  <SlopeChart
    label="물건마다 두 달의 판 돈"
    things={sold.map(([name, before, after], i) => ({
      name,
      before,
      mark: mark === 'true' && i === 4,
      ...(unknown === 'true' && i === 2 ? { after: null, reason: '아직 세지 않음' } : { after }),
    }))}
    times={['4월', '5월']}
    unit="원"
    counted="가지"
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('slope-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('every line says both amounts and the change; the marked one takes the Tab key', () => {
  const html = renderToStaticMarkup(sample({ mark: 'true' }));
  expect(html).toContain(
    'aria-label="손으로 빚은 작은 화분, 4월 141,000원, 5월 388,000원, 247,000원 늘어남" tabindex="0"',
  );
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('from zero the scale has its line there, and the page says what a difference is', () => {
  const given = (more: object, before = 100) => (
    <SlopeChart
      label="든 돈"
      unit="원"
      times={['예상', '실제']}
      things={[
        { name: '가', before, after: 75, change: '예상보다 25원 적음' },
        { name: '나', before: 50, after: 60 },
      ]}
      {...more}
    />
  );
  const html = renderToStaticMarkup(given({ zero: true }));
  expect(html).toContain('__zero" aria-hidden="true"><i style="--_y:100">');
  expect(html).toContain('d="M0 0L100 25"');
  expect(html).toContain('aria-label="가, 예상 100원, 실제 75원, 예상보다 25원 적음"');
  expect(html).toContain('실제 60원, 10원 늘어남');
  expect(renderToStaticMarkup(given({ zero: true }, -25))).toContain('<i style="--_y:75">');
  expect(renderToStaticMarkup(given({}))).not.toContain('zero');
  expect(renderToStaticMarkup(given({ view: 'table', zero: true }))).toContain(
    '예상보다 25원 적음',
  );
});
