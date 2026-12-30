import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { InfiniteScroll } from './InfiniteScroll';

const sample = (p: Record<string, any>) => (
  <InfiniteScroll aria-label="책" {...p}>
    <ul>
      <li>가을 산책</li>
    </ul>
  </InfiniteScroll>
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui is the hook of UI.init; reading on is React's here.
  expect(matchRegistry('infinite-scroll', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('the last line says the state alone: loading, a failure with its button, the end in the words given', () => {
  const html = (p: Record<string, any>) => renderToStaticMarkup(sample({ frame: 'none', ...p }));
  expect(html({ state: 'loading' })).toContain('불러오는 중');
  expect(html({ state: 'loading' })).not.toContain('<button');
  expect(html({ state: 'failed' })).toMatch(/더 불러오지 못했습니다\..*<button.*다시 시도/);
  expect(html({ state: 'end', endText: '10권을 모두 보았습니다' })).toContain(
    '<span data-when="end">10권을 모두 보았습니다</span>',
  );
});

test('a list on the page is not a stop of Tab; one in its own frame is, and goes back to its start', () => {
  expect(renderToStaticMarkup(sample({ frame: 'none', state: 'end' }))).not.toContain('처음으로');
  expect(renderToStaticMarkup(sample({ frame: 'none' }))).toContain('tabindex="-1"');
  expect(renderToStaticMarkup(sample({ state: 'end' }))).toContain('처음으로');
});
