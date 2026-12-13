import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { Card } from './Card';

const pic = (
  <svg className="ui-pic" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true" />
);
const sample = (p: Record<string, any>) => (
  <Card
    {...p}
    media={pic}
    meta="A-101 / 1:200"
    href="#"
    action={uiIcon('bookmark')}
    actionLabel="담아 두기"
    actionPressed={false}
  >
    1층 평면도
  </Card>
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('card', sample)).toEqual([]);
});

test('with every slot filled the card is the registry markup', () => {
  // data-toggle is the registry's hook for UI.init (it flips aria-pressed); in React the caller keeps actionPressed.
  const want = registryVariants('card')[0]!.html.replace(' data-toggle', '');
  expect(renderToStaticMarkup(sample({}))).toBe(want);
});

test('without href the title is plain text and the card has no link', () => {
  const html = renderToStaticMarkup(<Card meta="색 12">색</Card>);
  expect(html).toContain('<span class="ui-card__title">색</span>');
  expect(html).not.toContain('<a ');
});
