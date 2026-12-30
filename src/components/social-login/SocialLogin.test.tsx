import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { SocialLogin } from './SocialLogin';

const accounts = ['A', 'B', 'C'].map((name) => ({ value: name.toLowerCase(), name }));
/** The registry draws one long button, or three marks. */
const sample = (p: Record<string, any>) => (
  <SocialLogin {...p} accounts={p.layout === 'icons' ? accounts : accounts.slice(0, 1)} />
);

test('the markup is the registry render of every variant, its hook aside', () => {
  for (const v of registryVariants('social-login'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="social-login"', '')),
    );
});

test('while one account answers its button says so and the others stand by', () => {
  const html = renderToStaticMarkup(<SocialLogin accounts={accounts} connecting="b" />);
  const [a, b, c] = html.match(/<button[^]*?<\/button>/g)!;
  expect(b).toContain('data-state="connecting"');
  expect(b).toContain('aria-busy="true"');
  expect(b).toContain('연결하는 중');
  expect(b).not.toContain('disabled');
  for (const other of [a, c]) expect(other).toContain('disabled=""');
});
