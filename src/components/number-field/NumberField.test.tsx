import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { NumberField } from './NumberField';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui is the hook of UI.init; the component's behaviour is React's, so it leaves it out.
  expect(
    matchRegistry(
      'number-field',
      (p) => (
        <NumberField
          {...p}
          label="연면적"
          unit="㎡"
          max={1000000}
          defaultValue={12480}
          helperText="건축물대장에 적힌 연면적"
        />
      ),
      { ignoreData: ['ui'] },
    ),
  ).toEqual([]);
});

test('the number is grouped by threes, with its unit and the plain number', () => {
  const html = renderToStaticMarkup(
    <NumberField label="연면적" unit="㎡" defaultValue={1250000} />,
  );
  expect(html).toContain('value="1,250,000"');
  expect(html).toContain('data-value="1250000"');
  expect(html).toContain('<span class="ui-number-field__unit">㎡</span>');
  expect(html).toContain('inputMode="numeric"');
});

test('a start value past the limit is marked, with the limit below it', () => {
  const html = renderToStaticMarkup(<NumberField max={1000000} defaultValue={1250000} />);
  expect(html).toContain('aria-invalid="true"');
  expect(html).toContain('data-tone="error"');
  expect(html).toContain('1,000,000보다 클 수 없습니다');
});

test('className and handlers go to the input, not the label', () => {
  const html = renderToStaticMarkup(<NumberField className="wide" name="area" />);
  expect(html).toMatch(
    /<label class="ui-number-field"[^>]*><span class="ui-number-field__box"><input[^>]*class="ui-input wide"[^>]*name="area"/,
  );
});
