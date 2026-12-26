import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Logo } from './Logo';

const picture = registryVariants('logo')
  .map((v) => /src="([^"]+)"/.exec(v.html)?.[1])
  .find(Boolean);
const sample = ({ type, ...p }: Record<string, any>) => (
  <Logo name="한빛 설계" src={type === 'picture' ? picture : undefined} {...p} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('logo', sample)).toEqual([]);
});

test('the markup is the registry render of every variant, its hook aside', () => {
  for (const v of registryVariants('logo'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="avatar-picture"', '')),
    );
});

test('it is passed over beside a name, and named where it stands alone', () => {
  expect(renderToStaticMarkup(<Logo name=" lab one" />)).toMatch(/aria-hidden="true">L</);
  const alone = renderToStaticMarkup(<Logo name="한빛 설계" alt="한빛 설계" />);
  expect(alone).toContain('role="img" aria-label="한빛 설계"');
  expect(alone).not.toContain('aria-hidden');
});
