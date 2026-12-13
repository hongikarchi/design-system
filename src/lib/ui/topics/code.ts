/* Topic: 코드 보기 (Code). Registry and behaviour; the look is in code.css.
   How text that is code is shown: a change, file by file and line by line, before it is kept. The diff is drawn
   the way the office's desktop tool shows a change: a head per file, line numbers in mono, a removed line on the
   danger ground with a minus and an added one on the ok ground with a plus, so the sign says it without the colour.
   The sample works when pressed: a file's head folds and opens its lines. */
import { UI, type Topic, type Props } from '../ui';

const { icon, attrs, esc, on } = UI;

/** One line of a change: added, removed, kept, or a run of kept lines left out (its text says how many). */
type Line = { kind: 'add' | 'del' | 'same' | 'gap'; old?: number; new?: number; text: string };
type File = { path: string; uncommitted?: boolean; lines: Line[] };

const change: File[] = [
  {
    path: 'tokens/color.json',
    uncommitted: true,
    lines: [
      { kind: 'same', old: 11, new: 11, text: '  "ink": "#1f1e1c",' },
      { kind: 'del', old: 12, text: '  "line": "#e4e2dd",' },
      { kind: 'add', new: 12, text: '  "line": "#dcd9d3",' },
      { kind: 'same', old: 13, new: 13, text: '  "ground": "#faf9f7"' },
    ],
  },
  {
    path: 'ui/button.css',
    lines: [
      { kind: 'gap', text: '39줄 같음' },
      { kind: 'same', old: 40, new: 40, text: '.ui-button {' },
      { kind: 'del', old: 41, text: '  border-radius: 6px;' },
      { kind: 'add', new: 41, text: '  border-radius: var(--radius-s);' },
      { kind: 'add', new: 42, text: '  gap: var(--space-1);' },
      { kind: 'same', old: 42, new: 43, text: '}' },
    ],
  },
];

const signs: Record<string, string> = { add: '+', del: '-', same: '', gap: '' };
const n = (v?: number) => `<span class="ui-diff-view__no">${v ?? ''}</span>`;
const sign = (k: string) =>
  `<span class="ui-diff-view__sign" aria-hidden="true">${signs[k]}</span>`;
const text = (t: string) => `<span class="ui-diff-view__text">${esc(t)}</span>`;
const gap = (l: Line) => `<div class="ui-diff-view__row" data-kind="gap">${text(l.text)}</div>`;

/* unified: one column of lines, the old and the new number side by side */
const unified = (lines: Line[]) =>
  lines
    .map((l) =>
      l.kind === 'gap'
        ? gap(l)
        : `<div class="ui-diff-view__row" data-kind="${l.kind}">${n(l.old)}${n(l.new)}${sign(l.kind)}${text(l.text)}</div>`,
    )
    .join('');

/* split: the old file on the left and the new on the right. A run of removed lines faces the run of added lines
   that follows it; a kept line faces itself. The React component (src/components/diff-view) pairs them the same way. */
const splitRows = (lines: Line[]): ([Line | null, Line | null] | Line)[] => {
  const rows: ([Line | null, Line | null] | Line)[] = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i]!;
    if (l.kind === 'gap') {
      rows.push(l);
      i++;
    } else if (l.kind === 'same') {
      rows.push([l, l]);
      i++;
    } else {
      const del: Line[] = [],
        add: Line[] = [];
      while (lines[i]?.kind === 'del') del.push(lines[i++]!);
      while (lines[i]?.kind === 'add') add.push(lines[i++]!);
      for (let k = 0; k < Math.max(del.length, add.length); k++)
        rows.push([del[k] ?? null, add[k] ?? null]);
    }
  }
  return rows;
};
const half = (l: Line | null, side: 'old' | 'new') =>
  l
    ? `<span class="ui-diff-view__half" data-kind="${l.kind}">${n(l[side])}${sign(l.kind)}${text(l.text)}</span>`
    : `<span class="ui-diff-view__half" data-kind="none"></span>`;
const split = (lines: Line[]) =>
  splitRows(lines)
    .map((r) =>
      Array.isArray(r)
        ? `<div class="ui-diff-view__row">${half(r[0], 'old')}${half(r[1], 'new')}</div>`
        : gap(r),
    )
    .join('');

const diffView = (p: Props, files = change) =>
  `<div ${attrs('diff-view', p)}>${files
    .map((f) => {
      const open = p.state !== 'collapsed';
      return `<section class="ui-diff-view__file"><button type="button" class="ui-diff-view__head" aria-expanded="${open}">${icon('chevron-right')}<span class="ui-diff-view__path">${esc(f.path)}</span>${f.uncommitted ? UI.tag('warn', '커밋 안 됨') : ''}</button><div class="ui-diff-view__lines"${open ? '' : ' hidden'}>${p.layout === 'split' ? split(f.lines) : unified(f.lines)}</div></section>`;
    })
    .join('')}</div>`;

export const code: Topic = {
  id: 'code',
  ko: '코드 보기',
  en: 'Code',
  group: 'parts',
  note: '코드로 된 글을 보이는 것',
  items: [
    {
      id: 'diff-view',
      ko: '바뀐 내용',
      en: 'Diff view',
      also: ['디프', '변경 사항', '비교 보기'],
      keywords: ['빨간 줄 초록 줄', '지운 줄과 더한 줄', '파일별 바뀐 곳', '줄 번호와 더하기 빼기'],
      use: '파일에 쓰기 전에 무엇이 바뀌는지 줄마다 보일 때.',
      diff: {
        'list-view': '파일 안의 줄까지 보인다',
        timeline: '언제가 아니라 무엇이 바뀌었나',
        accordion: '파일 머리로 접지만 안은 바뀐 줄',
      },
      props: { layout: ['unified', 'split'], state: ['default', 'collapsed'] },
      labels: {
        layout: '보기',
        unified: '한 줄로',
        split: '나란히',
        collapsed: '접힘',
      },
      parts: {
        파일: 'file',
        '파일 머리': 'file-header',
        경로: 'path',
        '커밋 안 됨': 'uncommitted',
        줄: 'line',
        '줄 번호': 'line-number',
        표시: 'sign',
        '생략된 줄': 'gap',
      },
      /* the files and their lines come from a data prop */
      slots: {},
      tokens: [
        'font/mono',
        'type/label',
        'color/ok-subtle',
        'color/danger-subtle',
        'color/hover',
        'color/ink-3',
        'color/line',
        'line/hair',
        'space/1',
        'space/2',
        'motion/fast',
      ],
      wide: true,
      render: (p) => diffView(p),
      stage: (p) => `<div class="demo-code-frame" data-ui="diff-view">${diffView(p)}</div>`,
    },
  ],
};

/* diff view: a file's head folds and opens its lines */
UI.part('diff-view', (el) =>
  on(el, 'click', (e) => {
    const h = e.target.closest('.ui-diff-view__head');
    if (!h) return;
    const open = h.getAttribute('aria-expanded') !== 'true';
    h.setAttribute('aria-expanded', String(open));
    h.nextElementSibling.hidden = !open;
  }),
);
