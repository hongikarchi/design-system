import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Button } from '../button/Button';
import { BiometricPrompt } from './BiometricPrompt';

const sample = (p: Record<string, any>) => (
  <BiometricPrompt
    open
    {...p}
    fallbackAction={<Button variant="secondary">비밀번호 사용</Button>}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-static: the registry draws a still specimen in place; the live prompt is fixed over its scrim.
  expect(matchRegistry('biometric-prompt', sample, { ignoreData: ['static'] })).toEqual([]);
});

test('title, sensor, words and answers are the registry render of every variant', () => {
  // the sensor of the specimen is named as something to try; a Button writes its own data-* values
  const inner = (html: string) =>
    normalizeMarkup(
      html
        .replace(/<div class="ui-biometric-prompt__scrim"[^]*$/, '')
        .replace(/^<div[^>]*>/, '')
        .replace(/>\s+</g, '><')
        .replace(/ id="[^"]*"/g, '')
        .replace(/ (aria-label="[^"]*)인식(?:해 보기)?"/, ' $1"')
        .replace(/ data-(size|icon|state)="[^"]*"/g, ''),
    );
  for (const v of registryVariants('biometric-prompt'))
    expect(inner(renderToStaticMarkup(sample(v.changed)))).toBe(inner(v.html));
});

test('closed it draws nothing; open it is a dialog named by its title, with the scrim after it', () => {
  expect(renderToStaticMarkup(<BiometricPrompt />)).toBe('');
  const html = renderToStaticMarkup(<BiometricPrompt open type="face" />);
  expect(html).toMatch(
    /role="dialog" aria-modal="true" aria-labelledby="([^"]+)"[^]*id="\1">얼굴로 로그인/,
  );
  expect(html).toMatch(/<div class="ui-biometric-prompt__scrim" aria-hidden="true"><\/div>$/);
});
