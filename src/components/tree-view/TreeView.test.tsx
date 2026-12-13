import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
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
  const html = renderToStaticMarkup(<TreeView items={items} countLabel={(n) => `${n}장`} />);
  expect(html).toMatch(
    /<span class="ui-tree-view__count"><span class="ui-vh"> \d+장<\/span><span aria-hidden="true">\d+<\/span><\/span>/,
  );
});
