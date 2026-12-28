import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Radio } from './Radio';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="radio" is the hook of UI.init; the arrows are the input's own handler here
  expect(
    matchRegistry(
      'radio',
      (p) => (
        <Radio {...p} name="direction" onChange={() => {}}>
          가로
        </Radio>
      ),
      { booleans: ['checked'], ignoreData: ['ui'] },
    ),
  ).toEqual([]);
});

test('a disabled state disables the input', () => {
  const html = renderToStaticMarkup(
    <Radio state="disabled" name="d">
      세로
    </Radio>,
  );
  expect(html).toMatch(/<input type="radio"[^>]*disabled=""/);
});
