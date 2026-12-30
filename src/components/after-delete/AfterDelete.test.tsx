import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';
import { AfterDelete } from './AfterDelete';

const sample = (p: Record<string, any>) => (
  <AfterDelete
    {...p}
    action={
      <Button variant="secondary" size="s" icon="start" iconContent={uiIcon('undo')}>
        되돌리기
      </Button>
    }
  >
    도면을 모두 지웠습니다
  </AfterDelete>
);

test('every variant is the registry markup: icon, line and action', () => {
  for (const v of registryVariants('after-delete'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

test('className and attributes go to the root', () => {
  expect(
    renderToStaticMarkup(
      <AfterDelete className="wide" id="gone">
        지웠습니다
      </AfterDelete>,
    ),
  ).toMatch(/^<div class="ui-after-delete ui-empty-state wide" data-layout="stack" id="gone">/);
});
