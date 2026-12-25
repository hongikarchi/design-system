import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { Chip } from '../chip/Chip';
import { StatusCount } from '../status-count/StatusCount';
import { FilterChips } from './FilterChips';

const kinds = ['평면', '단면', '입면', '배치', '상세'];

/** The markup with each element's attributes in one order. */
const sorted = (html: string) =>
  html.replace(/<([a-z]+)((?: [\w-]+(?:="[^"]*")?)+)/g, (_, tag: string, attrs: string) =>
    [`<${tag}`, ...attrs.match(/[\w-]+(?:="[^"]*")?/g)!.sort()].join(' '),
  );

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui is the hook of UI.init; which chips are on is React state here.
  expect(
    matchRegistry(
      'filter-chips',
      (p) => <FilterChips {...p} aria-label="도면 종류" options={kinds} defaultValue={['평면']} />,
      { ignoreData: ['ui'] },
    ),
  ).toEqual([]);
});

test('a chip that is on is pressed, and the clear button shows only then', () => {
  const none = renderToStaticMarkup(<FilterChips aria-label="종류" options={kinds} />);
  expect(none).toMatch(/class="ui-filter-chips__clear" hidden=""/);
  const one = renderToStaticMarkup(
    <FilterChips aria-label="종류" options={kinds} value={['단면']} />,
  );
  expect(one).toMatch(
    /data-value="단면"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-value="단면"/,
  );
  expect(one).not.toContain('hidden=""');
});

test('overflow columns with status counts and a chip in it is the registry row, and has no clear button', () => {
  const row = registryVariants('filter-chips').find((v) => v.changed.overflow === 'columns')!;
  const html = renderToStaticMarkup(
    <FilterChips overflow="columns" aria-label="상태로 거르기" data-ui="filter-chips">
      <Chip size="s" count={28} data-value="all">
        전체
      </Chip>
      <StatusCount size="s" status="doing" count={12} selected="true" />
      <StatusCount size="s" status="review" count={3} />
      <StatusCount size="s" status="blocked" count={1} />
      <StatusCount size="s" status="closed" count={12} />
    </FilterChips>,
  );
  expect(sorted(html)).toBe(sorted(row.html));
});
