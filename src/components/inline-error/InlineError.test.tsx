import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { InlineError } from './InlineError';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(
    matchRegistry('inline-error', (p) => (
      <InlineError action="로그인" hasAction="false" {...p}>
        주소에 @가 빠졌습니다
      </InlineError>
    )),
  ).toEqual([]);
});

test('an error carries its small sign; a hint has none', () => {
  expect(renderToStaticMarkup(<InlineError>틀림</InlineError>)).toContain('data-size="s"');
  expect(renderToStaticMarkup(<InlineError type="hint">도움말</InlineError>)).not.toContain(
    'ui-icon',
  );
});

test('an action is a button after the words; without one there is none', () => {
  const html = renderToStaticMarkup(<InlineError action="로그인">먼저 로그인하세요</InlineError>);
  expect(html).toContain('data-has-action="true"');
  expect(html).toMatch(
    /<span class="ui-inline-error__message"><svg.*<\/svg>먼저 로그인하세요<\/span><button type="button" class="ui-inline-error__action">로그인<\/button><\/span>$/,
  );
  expect(renderToStaticMarkup(<InlineError>틀림</InlineError>)).not.toMatch(/button|has-action/);
});
