import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { OtpInput, putDigits } from './OtpInput';

/** The registry's sample digits of each state. */
const sample = (p: Record<string, any>) => (
  <OtpInput
    {...p}
    defaultValue={
      p.state === 'focus' ? '412' : ['filled', 'error'].includes(p.state) ? '412907' : ''
    }
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="otp-input" is the hook of UI.init; moving from box to box is React state here.
  expect(matchRegistry('otp-input', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('the markup is the registry render of every variant, its hook aside', () => {
  for (const v of registryVariants('otp-input'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="otp-input"', '')),
    );
});

test('six digits fill the row, anything else in the value is left out, and the group can be named', () => {
  const html = renderToStaticMarkup(<OtpInput value="412-907" aria-label="문자로 온 번호" />);
  expect(html).toContain('data-state="filled"');
  expect([...html.matchAll(/value="(\d)"/g)].map((m) => m[1]).join('')).toBe('412907');
  expect(html).toContain('role="group" aria-label="문자로 온 번호"');
});

test('a digit goes into its box and moves on; a whole code fills the row from any box', () => {
  const row = ['4', '1', '', '', '', ''];
  expect(putDigits(row, 2, '2')).toEqual({ boxes: ['4', '1', '2', '', '', ''], next: 3 });
  expect(putDigits(row, 5, '7')).toEqual({ boxes: ['4', '1', '', '', '', '7'], next: 5 });
  expect(putDigits(row, 1, '290')).toEqual({ boxes: ['4', '2', '9', '0', '', ''], next: 4 });
  expect(putDigits(row, 4, '412907')).toEqual({ boxes: [...'412907'], next: 5 });
});
