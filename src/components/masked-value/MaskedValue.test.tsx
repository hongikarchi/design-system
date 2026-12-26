import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { MaskedValue, MaskedValueGroup } from './MaskedValue';

const sample = (p: Record<string, any>) => (
  <MaskedValue name="출입문 번호" onAsk={() => '0427'} {...p} />
);
/** What is shown is never a prop: the behaviour writes it (scripts/check/plain-page.ts presses the buttons). */
const own = (changed: Record<string, string>) => 'state' in changed;

test('the root matches the registry for the defaults and every single-prop variant', () => {
  const skip = registryVariants('masked-value')
    .filter((v) => own(v.changed))
    .map((v) => `state=${v.changed.state}`);
  // data-ui="masked-value" is the hook of UI.init
  expect(matchRegistry('masked-value', sample, { ignoreData: ['ui'], skip })).toEqual([]);
});

test('the markup is the registry render, its hook aside', () => {
  for (const v of registryVariants('masked-value').filter((x) => !own(x.changed)))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="masked-value"', '')),
    );
});

test('the value is not in the page, and is not asked for before a press', () => {
  let asked = 0;
  const html = renderToStaticMarkup(
    <MaskedValueGroup>
      <MaskedValue
        name="출입문 번호"
        onAsk={() => {
          asked++;
          return '0427';
        }}
      />
    </MaskedValueGroup>,
  );
  expect(asked).toBe(0);
  expect(html).not.toContain('0427');
  expect(html).toContain('가려짐');
});
