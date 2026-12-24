import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { PasswordStrength } from './PasswordStrength';

/** The registry's sample password of each level. */
const SAMPLES: Record<string, string> = {
  empty: '',
  weak: 'plan26',
  fair: 'planplan',
  good: 'plan2026',
  strong: 'plan-2026!',
};

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="password-strength" is the hook of UI.init; here the caller gives the password.
  expect(
    matchRegistry('password-strength', (p) => <PasswordStrength value="" {...p} />, {
      ignoreData: ['ui'],
    }),
  ).toEqual([]);
});

test('each level is worked out from the password, with the registry markup', () => {
  for (const v of registryVariants('password-strength'))
    expect(
      normalizeMarkup(
        renderToStaticMarkup(<PasswordStrength value={SAMPLES[v.changed.level ?? 'empty']!} />),
      ),
    ).toBe(normalizeMarkup(v.html.replace(' data-ui="password-strength"', '')));
});
