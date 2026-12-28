import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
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

test('Tab enters the row at a tab that is on', () => {
  const off = [{ ...tabs[0]!, tabProps: { disabled: true } }, tabs[1]!];
  expect(renderToStaticMarkup(<TopTabs tabs={off} />)).toMatch(
    /aria-selected="true" tabindex="0">단면</,
  );
  expect(renderToStaticMarkup(<TopTabs tabs={off} selected="plan" />)).toMatch(
    /aria-selected="false" tabindex="0">단면</,
  );
});

test('a tab may say how many, or that something is new; without a panel nothing is controlled', () => {
  const html = renderToStaticMarkup(
    <TopTabs
      panel="none"
      tabs={[
        { id: 'a', label: '일', count: 12 },
        { id: 'b', label: '글', dot: '새 글' },
      ]}
      countLabel={(n) => `${n}건`}
    />,
  );
  expect(html).toContain('data-panel="none" data-badge="true"');
  expect(html).toContain('<span class="ui-vh"> 12건</span><span aria-hidden="true">12</span>');
  expect(html).toContain('<span class="ui-vh"> 새 글</span>');
  expect(html).not.toMatch(/aria-controls|tabpanel/);
});

test('an icon stands before the label, and the root says that there is one', () => {
  const html = renderToStaticMarkup(
    <TopTabs panel="none" tabs={[{ id: 'a', label: '일', icon: uiIcon('grid') }, ...tabs]} />,
  );
  expect(html).toContain('data-panel="none" data-icon="true"');
  expect(html).toMatch(/<svg class="ui-icon"[^>]*aria-hidden="true">.*?<\/svg>일</);
  expect(html.match(/<svg/g)).toHaveLength(1);
});

test('a row that stays or stands in a bar has no panel; one that is only put somewhere says nothing', () => {
  for (const place of ['sticky', 'bar'] as const) {
    const html = renderToStaticMarkup(
      <TopTabs tabs={tabs} place={place}>
        속
      </TopTabs>,
    );
    expect(html).toContain(`data-panel="none" data-place="${place}"`);
    expect(html).not.toMatch(/aria-controls|tabpanel|속/);
  }
  expect(renderToStaticMarkup(<TopTabs tabs={tabs} place="flow" />)).toBe(
    renderToStaticMarkup(<TopTabs tabs={tabs} />),
  );
});
