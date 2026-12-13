import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  matchRegistry,
  normalizeMarkup,
  propName,
  registryVariants,
} from '../../lib/catalog/markup';
import { TreeView, type TreeNode } from './TreeView';

const items: TreeNode[] = [
  {
    label: '도면',
    children: [
      {
        label: '평면도',
        children: [{ label: '1층 평면도', selected: true }, { label: '2층 평면도' }],
      },
      { label: '단면도', expanded: false, children: [{ label: '종단면도' }] },
    ],
  },
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui: the registry's behaviour is wired by UI.init; here it is React state (ADR-005, "Behaviour").
  expect(
    matchRegistry('tree-view', (p) => <TreeView items={items} {...p} />, { ignoreData: ['ui'] }),
  ).toEqual([]);
});

test('a branch opens by the tree or by its node, and the selected row is current', () => {
  const html = renderToStaticMarkup(<TreeView items={items} />);
  expect(html).toContain('aria-expanded="true"');
  expect(html).toMatch(/aria-expanded="false"[^]*<ul role="group" hidden="">/);
  expect(html).toMatch(/aria-current="true"[^>]*>.*?1층 평면도/);
  const closed = renderToStaticMarkup(<TreeView items={items} expanded="false" />);
  expect(closed).not.toContain('aria-expanded="true"');
});

test('a shown state is drawn on the selected row', () => {
  const html = renderToStaticMarkup(<TreeView items={items} state="hover" />);
  expect(html).toMatch(/data-state="hover"[^>]*>.*?1층 평면도/);
});

test("a branch's count is shown as digits and read with its words, which the caller may change", () => {
  const count = (words: string, digits: number) =>
    `<span class="ui-tree-view__count"><span class="ui-vh"> ${words}</span><span aria-hidden="true">${digits}</span></span>`;
  const one = (node: TreeNode, label?: (n: number) => string) =>
    renderToStaticMarkup(<TreeView items={[node]} countLabel={label} />);
  const branch = { label: '도면', children: [{ label: '배치도' }, { label: '평면도' }] };
  expect(one(branch)).toContain(count('2개', 2));
  expect(one(branch, (n) => `${n}장`)).toContain(count('2장', 2));
  // a count given overrides the number of children; a word is shown and read as given
  expect(one({ ...branch, count: 5 })).toContain(count('5개', 5));
  expect(one({ ...branch, count: '많음' })).toContain(
    '<span class="ui-tree-view__count">많음</span>',
  );
});

/** The registry's tree: 도면 (open) holds 평면도 (as the tree says) and 단면도 (closed); 모형 (closed) beside it. */
const registryItems: TreeNode[] = [
  {
    label: '도면',
    expanded: true,
    count: 3,
    children: [
      { label: '평면도', children: [{ label: '1층 평면도' }, { label: '2층 평면도' }] },
      { label: '단면도', expanded: false, children: [{ label: '종단면도' }] },
    ],
  },
  { label: '모형', expanded: false, children: [{ label: '1:200 모형' }] },
];

test('every variant is the registry tree: treeitems with their level, one Tab stop, groups', () => {
  for (const v of registryVariants('tree-view')) {
    const props = Object.fromEntries(Object.entries(v.changed).map(([k, x]) => [propName(k), x]));
    const got = renderToStaticMarkup(<TreeView items={registryItems} {...props} />);
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(v.html.replace(' data-ui="tree-view"', '')));
  }
  const html = renderToStaticMarkup(<TreeView items={registryItems} />);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  expect(html).toMatch(
    /^<ul[^>]*role="tree"[^>]*><li role="none"><button[^>]*role="treeitem" aria-level="1" tabindex="0"/,
  );
  expect(html).toMatch(/role="treeitem" aria-level="3" tabindex="-1"[^>]*data-leaf=""/);
});
