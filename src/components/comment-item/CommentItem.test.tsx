import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { CommentItem } from './CommentItem';

/** The registry's sample comment, given to the component as its texts, photos and file. */
const sample = (media?: string) => ({
  author: '김설계',
  time: '2시간 전',
  dateTime: '2026-12-14T09:20',
  html:
    media === 'file'
      ? '<p>검토 자료를 올립니다. 고칠 곳은 <a href="#">회의 기록</a>에 적었습니다.</p>'
      : media === 'photos'
        ? '<p>현장 사진 세 장입니다. 둘째 사진의 <strong>창 위치</strong>를 봐 주세요.</p>'
        : '<p>내일 회의는 <strong>오후 두 시</strong>로 옮깁니다.</p>',
  photos: [1, 2, 3].map(() => ({
    node: (
      <svg className="ui-pic" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true" />
    ),
  })),
  file: { name: '검토 자료.pdf', size: '2.4MB', href: '#' },
});

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('comment-item', (p) => <CommentItem {...sample(p.media)} {...p} />)).toEqual(
    [],
  );
});

test('each variant is the registry comment: avatar, head, text, then the photos or the file', () => {
  for (const v of registryVariants('comment-item'))
    expect(
      // React writes the time's attribute as dateTime; HTML attribute names are not case-sensitive.
      renderToStaticMarkup(<CommentItem {...sample(v.changed.media)} {...v.changed} />).replace(
        ' dateTime=',
        ' datetime=',
      ),
    ).toBe(
      v.html
        // data-ui is the registry's hook for UI.part; data-toast opens the sample photo in the catalogue, where a
        // React host gives onPhotoOpen.
        .replace(/ data-ui="markdown-view"/g, '')
        .replace(/ data-toast="[^"]*"/g, ''),
    );
});

test('a photo is opened by its place', () => {
  const html = renderToStaticMarkup(
    <CommentItem media="photos" author="이" photos={[{ src: 'a.webp', alt: '창' }]} />,
  );
  expect(html).toContain('aria-label="창 크게 보기"');
  expect(html).toContain('<img src="a.webp" alt="창"/>');
  expect(
    renderToStaticMarkup(<CommentItem media="photos" photos={[{ src: 'b.webp' }]} />),
  ).toContain('aria-label="사진 1 크게 보기"');
});

test('a file without an address is shown, not linked', () => {
  const html = renderToStaticMarkup(<CommentItem media="file" file={{ name: '검토 자료.pdf' }} />);
  expect(html).toContain('<span class="ui-comment-item__file">');
  expect(html).not.toContain('<a ');
});
