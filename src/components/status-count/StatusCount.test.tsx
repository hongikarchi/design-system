import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { StatusCount } from './StatusCount';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('status-count', (p) => <StatusCount count={3} {...p} />)).toEqual([]);
});

test('each variant is the registry button: sign, word, count, pressed and disabled', () => {
  for (const v of registryVariants('status-count'))
    expect(
      renderToStaticMarkup(<StatusCount count={3} {...v.changed} />).replace(
        'disabled=""',
        'disabled',
      ),
    ).toBe(v.html);
});
