import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { WaterfallChart } from './WaterfallChart';

const sample = (p: Record<string, any>) => (
  <WaterfallChart
    label="한 달에 들어온 돈에서 빠진 것"
    whole={{ name: '들어온 돈', value: p['below-zero'] === 'true' ? 210 : 350 }}
    steps={[
      { name: '원두와 우유', value: -96 },
      ...(p.adds === 'true' ? [{ name: '받은 지원금', value: 40 }] : []),
      { name: '가게 세', value: -80 },
      ...(p.tiny === 'true' ? [{ name: '은행 수수료', value: -1 }] : []),
      p.unknown === 'true'
        ? { name: '전기와 물', value: null, reason: '고지서가 안 옴' }
        : { name: '전기와 물', value: -18 },
      { name: '함께 일하는 사람', value: -74 },
    ]}
    unit="만원"
    orientation={p.orientation}
    size={p.size}
    height={p.height}
    view={p.view}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('waterfall-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a list of marks that say their amount in full, one of them a stop of the Tab key', () => {
  const html = renderToStaticMarkup(
    <WaterfallChart
      label="가"
      whole={{ name: '들어온 돈', value: 3500000 }}
      steps={[{ name: '수수료', value: -10000 }]}
      rest="이익"
      unit="원"
    />,
  );
  expect(html.match(/role="img"/g)).toHaveLength(3);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toContain('aria-label="수수료 −10,000원"');
  expect(html).toContain('aria-label="이익 3,490,000원"');
});
