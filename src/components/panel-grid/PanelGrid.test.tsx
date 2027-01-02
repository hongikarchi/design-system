import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Box } from '../box/Box';
import { PanelGrid } from './PanelGrid';

const sample = ({ columns, ...p }: Record<string, any>) => (
  <PanelGrid
    columns={columns === 'rows' ? ['7-5', '5-7'] : columns === 'weighted' ? undefined : columns}
    {...p}
  >
    {['이번 달 시간', '마감이 가까운 일', '건물'].map((t) => (
      <Box key={t} content="text">
        {t}
      </Box>
    ))}
  </PanelGrid>
);

test('it is the registry grid, in the default and in every variant', () => {
  for (const v of registryVariants('panel-grid'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});
