import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Category } from '../../lib/ui/react';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { ShareRings } from './ShareRings';

const ages: [string, number, number, Category][] = [
  ['20대', 48, 15, 5],
  ['30대', 126, 71, 2],
  ['40대', 83, 52, 3],
  ['50대 이상', 21, 17, 7],
];
const on = (v: unknown) => v === true || v === 'true';
const sample = ({ small, unknown, category, light, mark, ...p }: Record<string, any>) => (
  <ShareRings
    style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
    size={p.width === 'fill' ? 's' : undefined}
    label="나이마다 다시 온 사람"
    groups={ages.map(([name, of, value, own], i) => ({
      name,
      ...(on(small) && i === 3 ? { of: 9, value: 7 } : { of, value }),
      ...(on(unknown) && i === 0 ? { value: null, known: '10명 미만' } : {}),
      atLeast: on(unknown) && i === 2,
      category: on(category) || on(light) ? own : undefined,
      mark: on(mark) && i === 2,
    }))}
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('share-rings'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a ring says its group, the count and the share', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('aria-label="30대, 126명 가운데 71명, 56%"');
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});
