import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants, rootOf } from '../../lib/catalog/markup';
import { GroupedList, type GroupedListGroup } from './GroupedList';

const groups: GroupedListGroup[] = [
  {
    id: 'today',
    title: '오늘',
    rows: [
      { id: 'a101', title: '1층 평면도', meta: '14:20' },
      { id: 'a001', title: '배치도', meta: '11:05' },
    ],
  },
  {
    id: 'yesterday',
    title: '어제',
    rows: [
      { id: 's1', title: '종단면도', meta: '17:40' },
      { id: 'e1', title: '정면도', meta: '09:12' },
    ],
  },
  {
    id: 'week',
    title: '지난주',
    rows: [
      { id: 'p1', title: '현장 사진', meta: '12.03' },
      { id: 'p2', title: '모형 사진', meta: '12.02' },
    ],
  },
];
const sample = (p: Record<string, any>) => (
  <GroupedList groups={groups} aria-label="최근 연 도면" {...p} />
);
/** The registry's grouped list inside its demo frame, from its own root on. */
const own = (html: string) => html.slice(html.indexOf('<div class="ui-grouped-list"'));

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // The registry draws the list inside a demo frame (div.demo-list-views-frame, which gives it a height), so its
  // root is that frame; every variant is compared from the list's own root in the next test.
  const all = registryVariants('grouped-list').map(
    (v) =>
      Object.entries(v.changed)
        .map(([k, x]) => `${k}=${x}`)
        .join(',') || 'defaults',
  );
  expect(matchRegistry('grouped-list', sample, { skip: all })).toEqual([]);
});

test('every variant matches the registry list inside its demo frame, root and inner markup', () => {
  for (const v of registryVariants('grouped-list')) {
    // data-ui ("grouped-list pick") and data-current are the hooks of UI.init; here opening a group and the current
    // row are React state (ADR-005, "Behaviour"). The registry marks its rows data-pick for the same hook.
    const want = own(v.html)
      .replace(' data-ui="grouped-list pick" data-current="true"', '')
      .replace(/ data-pick/g, '')
      .replace(/<\/div>$/, '');
    const got = renderToStaticMarkup(sample(v.changed));
    expect(rootOf(got)).toEqual(rootOf(want));
    expect(got).toBe(want);
  }
});

test('a closed group hides its rows; the current row is marked', () => {
  const html = renderToStaticMarkup(
    <GroupedList groups={[{ ...groups[0]!, expanded: false }, groups[1]!]} defaultSelected="s1" />,
  );
  expect(html).toMatch(
    /aria-expanded="false">오늘<span>2<\/span><\/button><\/h3><div class="ui-grouped-list__rows" hidden="">/,
  );
  expect(html).toMatch(/aria-current="true"><span>종단면도<\/span>/);
});
