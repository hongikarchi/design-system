import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Checklist, type ChecklistItem } from './Checklist';

const items: ChecklistItem[] = [
  { id: 'no', label: '도면 번호 맞추기', done: true },
  { id: 'scale', label: '축척 표시', done: true },
  { id: 'spec', label: '설명서 1부' },
];
const sample = (p: Record<string, any>) => <Checklist header="제출 준비" items={items} {...p} />;

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="checklist" is the hook of UI.init; the count and the bar follow the ticks as React state here.
  expect(matchRegistry('checklist', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry list: head, count, bar and the boxes', () => {
  // The registry's markup has a line break before the list; React writes the ticks as the inputs' `checked`.
  for (const v of registryVariants('checklist')) {
    const got = renderToStaticMarkup(sample(v.changed)).replace(/ checked=""/g, ' checked');
    const want = v.html.replace(' data-ui="checklist"', '').replace(/>\s+</g, '><');
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(want));
  }
});

test('all ticked, the count gives way to the sign', () => {
  const html = renderToStaticMarkup(
    <Checklist header="제출 준비" items={items} value={['no', 'scale', 'spec']} />,
  );
  expect(html).toContain('<span class="ui-checklist__count" hidden="">');
  expect(html).toMatch(/<span class="ui-checklist__done">/);
});
