import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { CommentBox } from './CommentBox';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(
    matchRegistry('comment-box', (p) => <CommentBox {...p} />, { ignoreData: ['ui'] }),
  ).toEqual([]);
});

test('a text not sent yet keeps the box open; an empty one cannot be sent', () => {
  const full = renderToStaticMarkup(<CommentBox defaultValue="문을 옮겨 주세요" />);
  expect(full).toContain('data-state="open"');
  expect(full).not.toContain('disabled');
  const empty = renderToStaticMarkup(<CommentBox />);
  expect(empty).toContain('data-state="rest"');
  expect(empty).toContain('disabled');
});

test('a photo or a file attached without text keeps the box open and can be sent', () => {
  const photo = renderToStaticMarkup(<CommentBox attached />);
  expect(photo).toContain('data-state="open"');
  expect(photo).not.toContain('disabled');
  expect(renderToStaticMarkup(<CommentBox attached={false} />)).toContain('disabled');
});

test('blocked, the text stays, the reason is said and the send button is described by it', () => {
  const html = renderToStaticMarkup(
    <CommentBox defaultValue="문을 옮겨 주세요" blockedReason="연결이 끊겼습니다" />,
  );
  expect(html).toContain('data-state="blocked"');
  expect(html).toContain('문을 옮겨 주세요</textarea>');
  const id = /ui-comment-box__reason" id="([^"]+)" role="status"/.exec(html)![1];
  expect(html).toContain(`aria-disabled="true" aria-describedby="${id}"`);
  expect(html).not.toContain(' disabled');
  // nobody writes in it: the one line, as ever
  expect(renderToStaticMarkup(<CommentBox blockedReason="연결이 끊겼습니다" />)).toContain(
    'data-state="rest"',
  );
  for (const none of [false, null, ''])
    expect(renderToStaticMarkup(<CommentBox blockedReason={none} />)).toBe(
      renderToStaticMarkup(<CommentBox />),
    );
});

test('a reply can be given up; the field says an @ brings a list only when there are names', () => {
  expect(renderToStaticMarkup(<CommentBox onCancel={() => {}} />)).toContain('취소');
  expect(renderToStaticMarkup(<CommentBox />)).not.toContain('취소');
  expect(renderToStaticMarkup(<CommentBox names={[{ name: '김설계' }]} />)).toContain(
    'aria-autocomplete="list"',
  );
  expect(renderToStaticMarkup(<CommentBox />)).not.toContain('aria-autocomplete');
});
