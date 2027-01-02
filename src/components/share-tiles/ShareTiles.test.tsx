import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { ShareTiles } from './ShareTiles';

const paid: [string, number][] = [
  ['원두와 우유', 3120000],
  ['함께 일하는 사람', 2640000],
  ['가게 세', 1800000],
  ['전기와 물', 460000],
  ['포장 그릇', 350000],
  ['알림 글', 210000],
  ['카드 수수료', 160000],
  ['청소', 60000],
  ['보험', 52000],
  ['꽃', 45000],
  ['음악', 30000],
  ['수리', 28000],
  ['우표', 12000],
  ['열쇠', 8000],
];
const sample = (p: Record<string, any>) => (
  <ShareTiles
    style={p.light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
    label="한 달에 쓴 돈"
    parts={paid.slice(0, Number(p.parts ?? 8)).map(([name, value], i) => {
      if (p.category === 'true') return { name, value, category: ([5, 2, 3, 7] as const)[i] };
      if (p.link === 'true') return { name, value, href: '#' };
      if (p.bound === 'true' && i === 1) return { name, value, atLeast: true };
      if (p.unknown !== 'true') return { name, value };
      if (i === 3) return { name, value: null, reason: '고지서가 안 옴' };
      return { name, value: i === 5 ? 0 : value };
    })}
    unit="원"
    mark={p.mark === 'true' ? { name: '포장 그릇', words: '줄여 볼 것' } : undefined}
    height={p.height}
    fill={p.fill}
    digits={p.digits === '1' ? 1 : undefined}
    amounts={p.amounts}
    lead={p.lead}
    low={p.low === 'true'}
    view={p.view}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('share-tiles'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('parts that are links, in the tiles, the list and the table; what is gathered is none', () => {
  const given = {
    label: '가',
    limit: 3,
    parts: [5, 3, 2, 1].map((value) => ({ name: `${value}번`, value, href: `/${value}` })),
  };
  const html = renderToStaticMarkup(<ShareTiles {...given} />);
  expect(html.match(/<a class="ui-share-tiles__tile/g)).toHaveLength(2);
  expect(html.match(/<a href="[^"]*" tabindex="-1"/gi)).toHaveLength(2);
  expect(html.match(/role="img"/g)).toHaveLength(1);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  const table = renderToStaticMarkup(<ShareTiles {...given} view="table" />);
  expect(table.match(/class="ui-link"/g)).toHaveLength(4);
});

test('one stop of the Tab key; with nothing known there is no picture, only words', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html.match(/role="img"/g)).toHaveLength(8);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  const none = renderToStaticMarkup(
    <ShareTiles label="가" parts={[{ name: '나', value: null }]} />,
  );
  expect(none).not.toContain('role="img"');
  expect(none).toContain('나 모름');
});
