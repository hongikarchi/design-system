import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants, normalizeMarkup } from '../../lib/catalog/markup';
import { Switch } from './Switch';

/** Markup with each tag's attributes lowercased and sorted, `x=""` as `x` and no self-closing slash, so React's
    writing and the registry's compare by content. */
test('the root matches the registry for the defaults and every single-prop variant', () => {
  // `checked` is the input's own boolean, so 'true' and 'false' are passed as booleans.
  expect(
    matchRegistry(
      'switch',
      (p) => (
        <Switch {...p} onChange={() => {}}>
          알림
        </Switch>
      ),
      {
        booleans: ['checked'],
      },
    ),
  ).toEqual([]);
});

test('the markup is the registry switch: the input, the track and the label', () => {
  const want = registryVariants('switch')[0]!.html;
  expect(normalizeMarkup(renderToStaticMarkup(<Switch>알림</Switch>))).toBe(normalizeMarkup(want));
});

test('className and aria-* go to the input; disabled disables it', () => {
  const html = renderToStaticMarkup(
    <Switch className="pick" aria-describedby="note" state="disabled" defaultChecked>
      자동 저장
    </Switch>,
  );
  expect(html).toMatch(/<label class="ui-switch" data-checked="true" data-state="disabled"/);
  expect(html).toMatch(/<input type="checkbox" role="switch"[^>]*disabled=""[^>]*class="pick"/);
  expect(html).toContain('aria-describedby="note"');
});
