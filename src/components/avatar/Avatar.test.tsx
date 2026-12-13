import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { Avatar } from './Avatar';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('avatar', (p) => <Avatar {...p}>김</Avatar>)).toEqual([]);
});

test('every variant is the registry markup, the letter or the person icon inside', () => {
  for (const v of registryVariants('avatar'))
    expect(renderToStaticMarkup(<Avatar {...v.changed}>김</Avatar>)).toBe(v.html);
});
