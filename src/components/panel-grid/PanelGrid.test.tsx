import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Box } from '../box/Box';
import { PanelGrid } from './PanelGrid';

const sample = (p: Record<string, any>) => (
  <PanelGrid {...p}>
    {['이번 달 시간', '마감이 가까운 일', '건물'].map((t) => (
      <Box key={t} content="text">
        {t}
      </Box>
    ))}
  </PanelGrid>
);

test('it is the registry grid, in the default and in every variant', () => {
  expect(matchRegistry('panel-grid', sample)).toEqual([]);
  for (const v of registryVariants('panel-grid'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});
