import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { Avatar, AvatarGroup, AvatarPicture } from './Avatar';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('avatar', (p) => <Avatar {...p}>김</Avatar>)).toEqual([]);
});

test('every variant is the registry markup, the letter, the person icon or the picture inside', () => {
  // data-ui="avatar-picture" is the hook of UI.init; that the picture does not open is React state here.
  for (const v of registryVariants('avatar')) {
    const src = /src="([^"]+)"/.exec(v.html)?.[1];
    const empty = v.changed.type === 'empty';
    const words = v.changed.type === 'name' ? '도윤' : v.changed.letters === '3' ? '빛나라' : '김';
    expect(
      normalizeMarkup(
        renderToStaticMarkup(
          <Avatar {...v.changed} src={src} alt={src ? '김설계' : empty ? '담당자 없음' : undefined}>
            {empty ? undefined : words}
          </Avatar>,
        ),
      ),
    ).toBe(normalizeMarkup(v.html.replace(' data-ui="avatar-picture"', '')));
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
  // the letter waits beside it, hidden from everyone
  expect(html).toContain(
    '<img class="ui-avatar__picture" src="a.jpg" alt=""/><span hidden="">김</span>',
  );
  expect(renderToStaticMarkup(<AvatarPicture src="a.jpg" alt="김설계" />)).toContain(
    'alt="김설계"',
  );
  // someone without a picture is read the same
  expect(renderToStaticMarkup(<Avatar alt="김설계">김</Avatar>)).toContain(
    '<span role="img" aria-label="김설계">김</span>',
  );
});

test('a short name of three Hangul letters makes its own room', () => {
  const html = (name: string) => renderToStaticMarkup(<Avatar type="name">{name}</Avatar>);
  expect(html('빛나라')).toContain('data-letters="3"');
  expect(html('도윤')).not.toContain('data-letters');
  expect(html('Lee')).not.toContain('data-letters');
  // the first letter alone never asks for it
  expect(renderToStaticMarkup(<Avatar>빛나라</Avatar>)).not.toContain('data-letters');
});

test('a group keeps its faces apart when it is told to', () => {
  const html = (overlap?: 'false') =>
    renderToStaticMarkup(<AvatarGroup names={['김도윤']} overlap={overlap} />);
  expect(html('false')).toContain('data-overlap="false"');
  expect(html()).not.toContain('data-overlap');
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
