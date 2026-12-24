import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { ForgotPasswordLink } from './ForgotPasswordLink';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('forgot-password-link', (p) => <ForgotPasswordLink {...p} />)).toEqual([]);
});

test('the markup is the registry render of every variant', () => {
  for (const v of registryVariants('forgot-password-link'))
    expect(
      normalizeMarkup(renderToStaticMarkup(<ForgotPasswordLink href="#" {...v.changed} />)),
    ).toBe(normalizeMarkup(v.html));
});
