import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { TopTabs, type TopTab } from './TopTabs';

const tabs: TopTab[] = [
  { id: 'plan', label: '평면' },
  { id: 'section', label: '단면' },
  { id: 'site', label: '배치' },
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui: the registry's tab switching is wired by UI.init; here it is React state (ADR-005, "Behaviour").
  expect(
    matchRegistry(
      'top-tabs',
      (p) => (
        <TopTabs tabs={tabs} {...p}>
          1층 평면도
        </TopTabs>
      ),
      {
        ignoreData: ['ui'],
      },
    ),
  ).toEqual([]);
});

test('the first tab is current unless one is chosen, and the panel is labelled by it', () => {
  const first = renderToStaticMarkup(<TopTabs tabs={tabs}>속</TopTabs>);
  expect(first).toMatch(/aria-selected="true" tabindex="0">평면</);
  const chosen = renderToStaticMarkup(
    <TopTabs tabs={tabs} selected="section" listLabel="도면 종류">
      속
    </TopTabs>,
  );
  expect(chosen).toContain('role="tablist" aria-label="도면 종류"');
  expect(chosen).toMatch(/id="([^"]+)-t1"[^>]*aria-selected="true"[^>]*>단면</);
  expect(chosen).toMatch(/role="tabpanel" id="[^"]+-p" aria-labelledby="[^"]+-t1">속</);
});
