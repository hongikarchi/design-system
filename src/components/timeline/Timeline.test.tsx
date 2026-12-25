import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  matchRegistry,
  normalizeMarkup,
  propName,
  registryVariants,
} from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { Timeline, type TimelineEntry } from './Timeline';

const items: TimelineEntry[] = [
  { id: 'up', time: '12.10', content: '도면 3장 올림', who: '김' },
  { id: 'meet', time: '12.08', content: '중간 회의', who: '이' },
  { id: 'start', time: '12.03', content: '착수', who: '박' },
];
const icons = ['upload', 'users', 'flag'];
const withIcons = items.map((e, i) => ({ ...e, icon: uiIcon(icons[i]!) }));

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="pick" and data-current are the registry's hooks for UI.init's pick; in React the component keeps the
  // current entry itself
  expect(
    matchRegistry('timeline', (p) => <Timeline items={items} {...p} />, {
      ignoreData: ['ui', 'current'],
    }),
  ).toEqual([]);
});

test('the entries are the registry entries: on either line, pressed, with icons', () => {
  for (const v of registryVariants('timeline')) {
    const props = Object.fromEntries(Object.entries(v.changed).map(([k, x]) => [propName(k), x]));
    const got = renderToStaticMarkup(
      <Timeline
        items={props.hasIcon === 'true' ? withIcons : items}
        defaultSelected="meet"
        {...props}
      />,
    );
    const html = v.html.replace(/ data-pick| data-ui="pick" data-current="true"/g, '');
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(html));
  }
});

test('the selection is the caller’s when given, and only a pressed entry has one', () => {
  const at = (el: React.ReactElement) =>
    renderToStaticMarkup(el).match(/<button[^>]*aria-current="true".*?<\/button>/)?.[0];
  const current = at(<Timeline items={items} row="button" selected="start" defaultSelected="up" />);
  expect(current).toContain('착수');
  expect(at(<Timeline items={items} selected="start" />)).toBeUndefined();
});

test('a day’s schedule marks no entry as the latest', () => {
  const marked = (el: React.ReactElement) => renderToStaticMarkup(el).includes('data-latest');
  for (const orientation of ['vertical', 'horizontal'] as const) {
    expect(marked(<Timeline items={items} orientation={orientation} />)).toBe(true);
    expect(marked(<Timeline items={items} orientation={orientation} latest={false} />)).toBe(false);
  }
});
