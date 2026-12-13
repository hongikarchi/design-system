/* Topic: 글과 사진 (Text and photos). Registry and behaviour; the look is in content.css.
   Parts that show what people wrote and the pictures they put up: a markdown text, a comment, a file path,
   a photo being attached, a photo opened large. Follows the model topics: render(p) draws the component
   alone, stage() draws it in a small piece of a screen and it works when pressed.

   markdown-view styles the plain HTML a markdown renderer writes (h1 to h6, p, a, ul, ol, li, a task
   checkbox, img, code, pre, blockquote, hr, table), so a project puts its renderer's output inside
   <div class="ui-markdown-view"> and adds nothing else. Inside a screen that has its own title, the host
   tells its renderer to start headings at h2 (most renderers have such an option), as the samples do.
   Tasks: read-only ones are the renderer's disabled checkboxes; checkable ones are enabled, and the host
   listens for their "change" event to write the source back. A checkbox needs a name: best the task's
   text in a <label> around it (the samples); the part markdown-view below names a bare one (GitHub's
   "<input> text") from its item's text, and a React host does the same. */
import { UI, type Topic, type Props } from '../ui';

const { attrs, icon, pic, $$ } = UI;

/* one task of a task list: the checkbox inside its label, as a markdown renderer can be told to write it.
   The forced state goes on the first box only, and only on a box that can be pressed. */
const task = (text: string, checked: boolean, p: Props, first: boolean) => {
  const ro = p.tasks === 'read-only';
  const st = first && !ro && p.state && p.state !== 'default' ? ` data-state="${p.state}"` : '';
  return `<li><label><input type="checkbox"${checked ? ' checked' : ''}${ro ? ' disabled' : ''}${st}> ${text}</label></li>`;
};

/* the body of a short note; the comment item (below) shows a smaller one */
const noteBody = (p: Props) =>
  `<h2>회의 정리</h2>
<p>다음 검토 전에 <a href="#">공유 폴더</a>의 자료를 확인해 주세요. 파일 이름은 <code>2026-12-검토</code>로 맞춥니다.</p>
<h3>할 일</h3>
<ul>${task('자료 모으기', true, p, true)}${task('사진 고르기', false, p, false)}${task('설명 쓰기', false, p, false)}</ul>
<h3>순서</h3>
<ol><li>초안을 올린다</li><li>의견을 받는다<ul><li>사진</li><li>도면</li></ul></li></ol>
<blockquote><p>사진은 원본으로 올려 주세요.</p></blockquote>
<table><thead><tr><th>자료</th><th>수량</th></tr></thead><tbody><tr><td>사진</td><td>12</td></tr><tr><td>도면</td><td>3</td></tr></tbody></table>
<p>${pic()}</p>`;

/** A markdown text. `body` is the renderer's HTML; without it the sample note is shown. */
const markdownView = (p: Props, body?: string) =>
  `<div ${attrs('markdown-view', { density: p.density, tasks: p.tasks })} data-ui="markdown-view">${body ?? noteBody(p)}</div>`;
UI.markdownView =
  markdownView; /* the comment item and other topics call UI.markdownView(p, html) */

/* comment-item: the avatar (hidden from screen readers, the name follows it), the author and the time, the
   body as a compact markdown view, then the photos (each opens large) or the files */
const commentPhotos = (n: number) =>
  `<div class="ui-comment-item__photos">${Array.from({ length: n }, (_, i) => `<button type="button" class="ui-comment-item__photo" aria-label="사진 ${i + 1} 크게 보기" data-toast="사진 ${i + 1} 크게 보기">${pic()}</button>`).join('')}</div>`;
const commentFile = (name: string, size: string) =>
  `<a href="#" class="ui-comment-item__file">${icon('file')}<span class="ui-comment-item__file-name">${name}</span><i class="ui-mono">${size}</i></a>`;
const commentItem = (
  p: Props,
  c: { who?: string; time?: string; at?: string; body?: string } = {},
) => {
  const who = c.who ?? '김설계';
  const body =
    c.body ??
    (p.media === 'file'
      ? '<p>검토 자료를 올립니다. 고칠 곳은 <a href="#">회의 기록</a>에 적었습니다.</p>'
      : p.media === 'photos'
        ? '<p>현장 사진 세 장입니다. 둘째 사진의 <strong>창 위치</strong>를 봐 주세요.</p>'
        : '<p>내일 회의는 <strong>오후 두 시</strong>로 옮깁니다.</p>');
  const media =
    p.media === 'photos'
      ? commentPhotos(3)
      : p.media === 'file'
        ? commentFile('검토 자료.pdf', '2.4MB')
        : '';
  return `<article ${attrs('comment-item', p)}><span class="ui-avatar" data-size="m" aria-hidden="true">${who[0]}</span><div class="ui-comment-item__main"><header class="ui-comment-item__head"><b class="ui-comment-item__author">${who}</b><time class="ui-comment-item__time" datetime="${c.at ?? '2026-12-14T09:20'}">${c.time ?? '2시간 전'}</time></header>${markdownView({ density: 'compact', tasks: 'read-only' }, body)}${media}</div></article>`;
};
UI.commentItem = commentItem;

export const content: Topic = {
  id: 'content',
  ko: '글과 사진',
  en: 'Text and photos',
  group: 'parts',
  note: '사람이 쓴 글과 올린 사진을 보여 주는 것',
  items: [
    {
      id: 'markdown-view',
      ko: '마크다운 보기',
      en: 'Markdown view',
      also: ['마크다운', '본문 보기', '서식 있는 글'],
      keywords: ['제목과 목록이 있는 글', '체크박스 할 일 목록', '글 속 링크와 그림', '메모 본문'],
      use: '사람이 마크다운으로 쓴 글을 제목, 목록, 할 일, 링크, 그림까지 그대로 보여 줄 때.',
      diff: {
        checkbox: '글 속 할 일 줄이다',
        'streaming-response': '사람이 쓴 글을 다 된 채로 보인다',
      },
      props: {
        density: ['regular', 'compact'],
        tasks: ['checkable', 'read-only'],
        state: ['default', 'hover', 'focus'],
      },
      labels: {
        density: '크기',
        tasks: '할 일',
        state: '할 일 상태',
        regular: '보통',
        compact: '작게',
        checkable: '누를 수 있음',
        'read-only': '보기만',
      },
      parts: {
        제목: 'heading',
        문단: 'paragraph',
        링크: 'link',
        목록: 'list',
        '할 일': 'task',
        그림: 'image',
        코드: 'code',
        인용: 'quote',
        표: 'table',
      },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-2',
        'color/info',
        'color/cta',
        'color/on-cta',
        'font/mono',
        'type/display',
        'type/title',
        'type/body',
        'type/label',
        'space/1',
        'space/2',
        'space/3',
        'space/5',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) => markdownView(p),
      stage: () =>
        markdownView(
          { density: 'compact', tasks: 'checkable' },
          `<h3>할 일</h3><ul>${task('자료 모으기', true, {}, false)}${task('사진 고르기', false, {}, false)}</ul><p>자세한 것은 <a href="#">회의 기록</a>에 있습니다.</p>`,
        ),
    },
    {
      id: 'comment-item',
      ko: '댓글 한 개',
      en: 'Comment item',
      also: ['댓글', '코멘트', '답글'],
      keywords: ['프로필과 이름과 시간', '댓글 본문', '사진이 붙은 댓글', '파일이 붙은 댓글'],
      use: '한 사람이 남긴 글 하나를 쓴 사람, 때, 본문, 사진이나 파일과 함께 보일 때.',
      diff: {
        timeline: '일어난 일이 아니라 사람이 쓴 글',
        'markdown-view': '글만이 아니라 쓴 사람과 때까지',
        'file-attachment': '보낼 파일이 아니라 이미 붙은 파일',
        list: '줄이 아니라 본문까지 다 보인다',
      },
      props: {
        media: ['none', 'photos', 'file'],
        state: ['default', 'selected'],
      },
      labels: {
        media: '붙은 것',
        none: '글만',
        photos: '사진',
        file: '파일',
        selected: '가리킨 댓글',
      },
      parts: {
        프로필: 'avatar',
        '쓴 사람': 'author',
        시간: 'time',
        본문: 'body',
        사진: 'photo',
        파일: 'file',
      },
      tokens: [
        'color/surface',
        'color/hover',
        'color/selected',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-2',
        'type/body',
        'type/label',
        'type/small',
        'font/mono',
        'space/1',
        'space/2',
        'size/control-s',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) => commentItem(p),
      stage: () =>
        commentItem(
          { media: 'file', state: 'default' },
          { body: '<p>검토 자료를 올립니다. <a href="#">회의 기록</a>도 봐 주세요.</p>' },
        ),
    },
  ],
};

/* markdown-view: a bare task checkbox (GitHub writes "<input> text" with no label) takes its item's text as its
   name, so a screen reader says what is ticked */
UI.part('markdown-view', (el) => {
  $$('li > input[type="checkbox"], li > p > input[type="checkbox"]', el).forEach((box) => {
    if (box.closest('label') || box.hasAttribute('aria-label')) return;
    /* the item's own text, without its sub-list */
    let text = '';
    for (const n of Array.from(box.parentElement!.childNodes)) {
      if (n instanceof Element && /^(UL|OL)$/.test(n.tagName)) break;
      text += n.textContent || '';
    }
    text = text.trim();
    if (text) box.setAttribute('aria-label', text);
  });
});
