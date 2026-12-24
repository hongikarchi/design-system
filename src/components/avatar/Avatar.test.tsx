import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { Avatar, AvatarGroup, AvatarPicture } from './Avatar';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('avatar', (p) => <Avatar {...p}>김</Avatar>)).toEqual([]);
});

test('every variant is the registry markup, the letter, the person icon or the picture inside', () => {
  for (const v of registryVariants('avatar')) {
    const src = /src="([^"]+)"/.exec(v.html)?.[1];
    expect(
      renderToStaticMarkup(
        <Avatar {...v.changed} src={src} alt={src && '김설계'}>
          김
        </Avatar>,
      ).replace(/(<img[^>]*)\/>/, '$1>'),
    ).toBe(v.html);
  }
});

test('a picture is nothing to a screen reader beside a name, and its alt where it stands alone', () => {
  const html = renderToStaticMarkup(
    <Avatar src="a.jpg" tone="solid" faded="true">
      김
    </Avatar>,
  );
  expect(html).toContain('data-type="picture"');
  expect(html).toContain('data-tone="solid" data-faded="true"');
  expect(html).toMatch(/<img class="ui-avatar__picture" src="a.jpg" alt=""\/>/);
  expect(renderToStaticMarkup(<AvatarPicture src="a.jpg" alt="김설계" />)).toContain(
    'alt="김설계"',
  );
  // someone without a picture is read the same
  expect(renderToStaticMarkup(<Avatar alt="김설계">김</Avatar>)).toContain(
    '<span role="img" aria-label="김설계">김</span>',
  );
});

test('a group draws the first faces, says how many more, and is named by everyone', () => {
  const html = renderToStaticMarkup(
    <AvatarGroup names={['김설계', '이구조', '박시공']} max={2}>
      <Avatar size="s">김</Avatar>
      <Avatar size="s">이</Avatar>
      <Avatar size="s">박</Avatar>
    </AvatarGroup>,
  );
  expect(html).toContain('role="img" aria-label="김설계, 이구조, 박시공"');
  expect(html.match(/ui-avatar"/g)).toHaveLength(2);
  expect(html).toContain('>+1<');
});
