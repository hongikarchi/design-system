import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants, rootOf } from '../../lib/catalog/markup';
import { LayoutSteps, type LayoutStepsGroup } from './LayoutSteps';

/** The registry's step bar on its sample page, from its own root to its end. */
const own = (html: string) => {
  const at = html.indexOf('<nav class="layout-steps"');
  return html.slice(at, html.indexOf('</nav>', at) + 6);
};
/** The groups the sample furniture gives (src/lib/catalog/layout/sample.ts), the fifth page current. */
const groups: LayoutStepsGroup[] = [
  { name: '첫째 묶음', pages: ['쪽 1', '쪽 2', '쪽 3'] },
  { name: '둘째 묶음', pages: ['쪽 4', '쪽 5', '쪽 6', '쪽 7'] },
  { name: '셋째 묶음', pages: ['쪽 8', '쪽 9'] },
];
const sample = (p: { names?: string }) => (
  <LayoutSteps names={p.names as 'all' | 'current' | undefined} groups={groups} at={[1, 1]} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // The registry draws the bar on a sample page (div.layout-stage > section.layout-page), so its root is that
  // stage; every variant is compared from the bar's own root in the next test.
  const all = registryVariants('steps').map(
    (v) =>
      Object.entries(v.changed)
        .map(([k, x]) => `${k}=${x}`)
        .join(',') || 'defaults',
  );
  expect(matchRegistry('steps', sample, { skip: all })).toEqual([]);
});

test('every variant is the registry step bar, root and inner markup', () => {
  // `frame` and `mode` are written on the page, not the bar: it takes neither; `names` is its own.
  for (const v of registryVariants('steps')) {
    const got = renderToStaticMarkup(sample(v.changed));
    expect(rootOf(got)).toEqual(rootOf(own(v.html)));
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(own(v.html)));
  }
});

test("a page's own props go to its dot; the bar keeps its state", () => {
  const html = renderToStaticMarkup(
    <LayoutSteps
      groups={[
        {
          name: '묶음',
          pages: [
            { name: '첫 쪽', 'data-go': 'one', 'data-state': 'x', className: 'mine' },
            '둘째 쪽',
          ],
        },
      ]}
      at={[0, 1]}
    />,
  );
  expect(html).toContain(
    '<button type="button" data-go="one" data-state="done" class="layout-steps__item mine"><i></i><span>첫 쪽</span></button>',
  );
  expect(html).toContain(
    '<button type="button" class="layout-steps__item" data-state="current"><i></i><span>둘째 쪽</span></button>',
  );
});
