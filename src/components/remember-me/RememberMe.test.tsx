import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { RememberMe } from './RememberMe';

const sample = (p: Record<string, any>) => (
  <RememberMe
    {...p}
    note={p.checked ? '이 기기에서 30일 동안 유지됩니다' : '창을 닫으면 로그아웃됩니다'}
  />
);
const props = (changed: Record<string, string>) => ({
  ...changed,
  ...(changed.checked ? { checked: changed.checked === 'true', onChange: () => {} } : {}),
});

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="remember-me" is the hook of UI.init; the checkbox is React state here.
  expect(
    matchRegistry('remember-me', sample, { booleans: ['checked'], ignoreData: ['ui'] }),
  ).toEqual([]);
});

test('the markup is the registry render of every variant, its hook and the generated id aside', () => {
  const bare = (html: string) =>
    normalizeMarkup(html.replace(/ (data-ui|id|aria-describedby)="[^"]*"/g, ''));
  for (const v of registryVariants('remember-me'))
    expect(bare(renderToStaticMarkup(sample(props(v.changed))))).toBe(bare(v.html));
});

test('the note is what the caller says, read with the box; without one there is none', () => {
  const html = renderToStaticMarkup(<RememberMe name="keep" note="일주일 동안 유지됩니다" />);
  expect(html).toMatch(/<input [^>]*aria-describedby="([^"]+)"[^]*id="\1"[^>]*>일주일 동안/);
  expect(html).toMatch(/<input [^>]*name="keep"/);
  const plain = renderToStaticMarkup(<RememberMe />);
  expect(plain).not.toContain('aria-describedby');
  expect(plain).not.toContain('ui-remember-me__note');
});
