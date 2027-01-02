/* Topic: 기본 부품 (Basics). Registry and behaviour; the look is in basics.css.
   This file is one of the model topics: every other topic follows its shape.

   An item
     id        kebab-case English term, stable. The class is "ui-" + id.
     ko, en    the name people say, and the industry term
     also      other names people use (the first is shown beside the name)
     kind      "component" (default) or "term" (vocabulary, not a part to reuse)
     keywords  how it looks or what it does, in plain Korean, for search by appearance
     use       one short line: when to use it
     diff      { otherId: "the difference in a few words" }
     props     { property: [values] }, first value is the default. In Figma: "Property=Value".
               In HTML: data-property="value" on the root, written by UI.attrs(id, p).
     labels    Korean for values the page does not already know; "prop.value" when two props share a value
     parts     { "한글": "english" } names of the pieces
     needs     other topics whose stylesheet the markup needs besides its own (["form"] for a form's checkbox),
               in the order the catalogue page loads them
     tokens    semantic roles the component uses
     render(p) the component alone, for one combination of props (used for the variants)
     stage(p)  the cell sample: the component in a small context, working when pressed */
import { UI, type Topic, type El, type Props } from '../ui';
import { clearNames } from '../pinned-names';
import { wireStickyHead } from '../sticky-head';
import { miniChart } from './charts';

const { icon, attrs, pic, $, $$, on } = UI;

/* more: attributes written as they are after the label (aria-pressed="false" data-toggle) */
const button = (p = {}) => {
  const {
    label = '저장',
    glyph = 'plus',
    more = '',
    ...v
  } = { variant: 'secondary', size: 'm', icon: 'none', state: 'default', flush: 'none', ...p };
  return `<button type="button" ${attrs('button', { ...v, flush: v.flush === 'none' ? undefined : v.flush })}${v.state === 'disabled' ? ' disabled' : ''}${v.icon === 'only' ? ` aria-label="${label}"` : ''}${more ? ' ' + more : ''}>${v.icon !== 'none' && v.icon !== 'end' ? icon(glyph) : ''}${v.icon !== 'only' ? label : ''}${v.icon === 'end' ? icon(glyph) : ''}</button>`;
};
UI.button = button; /* other topics may call UI.button({ variant: 'primary', label: '...' }) */

/* a state colour never comes alone: each tone carries its sign */
const tagSigns: Record<string, string> = {
  ok: 'check',
  warn: 'alert',
  danger: 'x-circle',
  info: 'info',
  accent: 'user',
};
/* sample words that are not a work item's status: those belong to status-tag alone */
const tagWords: Record<string, string> = {
  neutral: '초안',
  ok: '승인',
  warn: '주의',
  danger: '반려',
  info: '안내',
  accent: '내 차례',
};
/* sign: the tone's own (auto, not written on the root), none, or another icon by its name */
/* ground: quiet (not written on the root) or tinted, the tone's palest colour under the pill */
const tag = (
  tone: string,
  word?: string,
  sign = 'auto',
  ground = 'quiet',
  { category, width }: { category?: string; width?: string } = {},
) => {
  const own = category && category !== 'none' ? category : undefined;
  const drawn = own ? '' : sign === 'auto' ? tagSigns[tone] : sign === 'none' ? '' : sign;
  return `<span ${attrs('tag', { tone, sign: sign === 'auto' ? undefined : sign, ground: ground === 'quiet' ? undefined : ground, category: own, width: width === 'even' ? width : undefined })}>${drawn ? icon(drawn) : ''}${word || tagWords[tone]}</span>`;
};
UI.tag = tag;

/* status tag: the status of a work item, seven open and closed. The hue follows what the item asks of a person:
   nothing yet or on hold (neutral), it is moving (info), someone must look (warn), it is stuck (danger), it is done (ok).
   These are the state roles of tag, with a sign of their own per status, so the word, the sign and the hue
   always come together. */
const statusSigns: Record<string, string> = {
  todo: 'circle',
  doing: 'clock',
  review: 'eye',
  ask: 'help',
  waiting: 'hourglass',
  blocked: 'x-circle',
  hold: 'pause',
  closed: 'check-circle',
};
const statusWords: Record<string, string> = {
  todo: '할 일',
  doing: '진행 중',
  review: '검토 중',
  ask: '확인 필요',
  waiting: '외부 대기',
  blocked: '막힘',
  hold: '보류',
  closed: '닫힘',
};
/* the signs as pies that fill as the work goes on; a status that is no step of it keeps its own */
const statusPies: Record<string, string> = {
  todo: 'pie-empty',
  doing: 'pie-quarter',
  review: 'pie-half',
  waiting: 'pie-three-quarters',
  ask: 'pie-dot',
};
/* look: the pill (which writes no attribute), quiet, the heading of a group, or sign, whose word is only read */
const statusTag = (status: string, word?: string, look?: string, sign?: string) => {
  const pie = sign === 'pie';
  const label = word || statusWords[status];
  return `<span ${attrs('status-tag', { status, look: look === 'default' ? undefined : look, sign: pie ? sign : undefined })}>${icon((pie && statusPies[status]) || (statusSigns[status] ?? 'circle'))}${look === 'sign' ? `<span class="ui-vh">${label}</span>` : label}</span>`;
};
UI.statusTag = statusTag;

/* status count: a status with the number of items in it; pressing it filters the list to that status.
   A filter chip of the basics with the status tag's sign and hue on the sign only, and the count in tabular figures.
   A row of them is a filter-chips group (data-ui="filter-chips", data-selection="single"), which does the pressing:
   selected is the starting value and the picture; aria-pressed is the live state. The count shows its digits and is
   read with its words (할 일 3개): the hidden words come first, with their space, as in grouped-list's head. */
const statusCount = (status: string, n: number, p: Record<string, string> = {}) => {
  const v = {
    status,
    selected: 'false',
    state: 'default',
    ...p,
    size: p.size === 's' ? 's' : undefined,
    look: p.look === 'quiet' ? 'quiet' : undefined,
  };
  const word = statusWords[status] ?? status;
  return `<button type="button" ${attrs('status-count', v)} data-value="${status}" aria-pressed="${v.selected}"${v.state === 'disabled' ? ' disabled' : ''}>${icon(statusSigns[status] ?? 'circle')}<span class="ui-status-count__label">${word}</span><span class="ui-status-count__count">${UI.countWords(n)}</span></button>`;
};
UI.statusCount = statusCount;

/* a box: what holds rows or a short text. The sample rows are plain rows of a list, each with its own button */
const boxRows = (n = 3, lines = 'two') =>
  `<ul class="ui-list" data-density="regular" data-leading="none" data-row="plain" data-lines="${lines}">${[
    ['이름', '증축 설계'],
    ['마감', '12월 18일'],
    ['알림', '마감 하루 전'],
  ]
    .slice(0, n)
    .map(
      ([t, m]) =>
        `<li><div class="ui-list__row">${lines === 'two' ? '<span class="ui-list__text">' : ''}<span class="ui-list__title">${t}</span><span class="ui-list__meta">${m}</span>${lines === 'two' ? '</span>' : ''}<span class="ui-list__action">${button({ size: 's', label: '고치기' })}</span></div></li>`,
    )
    .join('')}</ul>`;
const box = (p: Props, { head = true, rows = 3, lines = 'two' } = {}) => {
  const id = UI.uid('box'),
    words = p.content === 'text';
  const own = p.category && p.category !== 'none';
  const v = {
    content: p.content,
    ground: p.ground,
    tone: p.tone === 'highlight' ? p.tone : undefined,
    category: own ? p.category : undefined,
    face: own && p.face === 'head' ? p.face : undefined,
    rule: p.rule === 'none' ? p.rule : undefined,
    caption: p.caption === 'true' ? 'true' : undefined,
  };
  return `<section ${attrs('box', v)}${head ? ` aria-labelledby="${id}"` : ''}>${head ? `<div class="ui-box__head"><h2 class="ui-box__title" id="${id}">${words ? '정한 것' : '프로젝트 설정'}</h2>${v.caption ? '<p class="ui-box__caption">지난주 회의 · 세 가지</p>' : ''}</div>` : ''}<div class="ui-box__content">${words ? '<p>계단 폭을 1.2m로 정했습니다. 도면은 12월 16일까지 고칩니다.</p>' : boxRows(rows, lines)}</div></section>`;
};

/* a stat tile: one figure with its name and when it was counted; the change, when shown, carries
   its sign (an arrow, or a dash when flat), and colour only when the caller says the direction is good or bad.
   An icon before the name stands in the name's own element; the root says that there is one, for the name's second
   line */
const deltaSigns: Record<string, string> = { up: 'arrow-up', down: 'arrow-down', flat: 'minus' };
const deltaWords: Record<string, string> = { up: '+12', down: '−12', flat: '0' };
const statTile = (
  { icon: sign, chart, ...p }: Props,
  {
    label = '진행 중인 일',
    figure = '128',
    unit = '건',
    by = '',
    since = '지난주보다',
    time = '12.14 기준',
  } = {},
) => {
  const v = {
    delta: 'up',
    tone: 'neutral',
    size: 'm',
    state: 'default',
    frame: 'box',
    ...p,
    icon: sign === 'true' ? 'true' : undefined,
    chart: chart && chart !== 'false' ? 'true' : undefined,
  };
  const empty = v.state === 'empty';
  const delta =
    v.delta !== 'none' && !empty
      ? `<span class="ui-stat-tile__delta">${icon(deltaSigns[v.delta]!)}<b class="ui-tabular">${by || deltaWords[v.delta]}</b> <span class="ui-stat-tile__since">${since}</span></span>`
      : '';
  return `<div ${attrs('stat-tile', v)}><span class="ui-stat-tile__label">${sign === 'true' ? icon(statusSigns.doing!) : ''}${label}</span><span class="ui-stat-tile__value"><b class="ui-stat-tile__figure">${empty ? '–' : figure}</b>${empty ? '' : `<span class="ui-stat-tile__unit">${unit}</span>`}</span>${delta}<span class="ui-stat-tile__time">${empty ? '아직 센 값 없음' : time}</span>${v.chart ? `<div class="ui-stat-tile__chart">${miniChart(chart === 'fill' ? { height: 'fill' } : {})}</div>` : ''}</div>`;
};

/* a stat row: stat tiles on one grid. Separate tiles (the figures at the head of a screen), or one outlined strip
   parted by hairlines (the figures of one opened thing), whose tiles are written without a frame of their own. */
type StatWords = Parameters<typeof statTile>[1];
const rowStats: [Props, StatWords][] = [
  [{ delta: 'up' }, { label: '진행 중인 일', figure: '15', by: '+3', time: '' }],
  [{ delta: 'none' }, { label: '이번 주 마감', figure: '5', time: '12.18까지' }],
  [
    { delta: 'up', tone: 'danger' },
    { label: '마감 지난 일', figure: '2', by: '+1', since: '어제보다', time: '' },
  ],
  [{ delta: 'none' }, { label: '닫힌 일', figure: '38', unit: '%', time: '24건 가운데 9건' }],
];
const stripStats: [Props, StatWords][] = [
  [{ delta: 'none' }, { label: '고칠 도면', figure: '6', unit: '장', time: '' }],
  [{ delta: 'none' }, { label: '반영한 요청', figure: '3', unit: '/ 4 건', time: '' }],
  [{ delta: 'none' }, { label: '남은 날', figure: '3', unit: '일', time: '' }],
];
const statRow = (p: Props, count?: number) => {
  const v = { type: 'tiles', columns: 'auto', ...p };
  const strip = v.type === 'strip';
  const all = strip ? stripStats : rowStats;
  const n = count ?? (v.columns === '3' ? 3 : all.length);
  return `<div ${attrs('stat-row', v)}>${all
    .slice(0, n)
    .map(([q, words]) =>
      /* a tile that names no time has no foot line */
      statTile({ size: 's', ...q, ...(strip ? { frame: 'none' } : {}) }, words).replace(
        '<span class="ui-stat-tile__time"></span>',
        '',
      ),
    )
    .join('')}</div>`;
};

/* a person: the avatar with the name and, where it is shown, the role. Beside the name the avatar is a picture, so
   it is hidden from screen readers. The face follows the form: small beside a name on one line, the regular one
   where the name stands over the role. */
const people: [string, string][] = [
  ['김설계', '건축가'],
  ['이모형', '모형 담당'],
  ['박도면', '도면 담당'],
];
const person = (p: Props, [name, role] = people[0]!) => {
  const v = { size: 'm', role: 'shown', layout: 'inline', ...p };
  const face = v.layout === 'stack' && v.size === 'm' ? 'm' : 's';
  return `<span ${attrs('person', v)}><span class="ui-avatar" data-size="${face}" aria-hidden="true">${name[0]}</span><span class="ui-person__text"><span class="ui-person__name">${name}</span>${v.role === 'shown' ? `<span class="ui-person__role">${role}</span>` : ''}</span></span>`;
};
UI.person = person; /* other topics may call UI.person({ layout: 'stack' }, ['김설계', '건축가']) */

/* a key-value list: the fields of one thing, a name and a value per row, the values lined up in one
   column. A value left empty is written as a dash, so a missing field reads as missing, not as forgotten. Only a
   code (the drawing's number) is set in mono; a scale and a date are figures, in the text face. */
const kvRows: [string, string, boolean?][] = [
  ['도면 번호', 'A-101', true],
  ['축척', '1:200'],
  ['고친 날', '2026.12.14'],
  ['검토 의견', ''],
];
/* has-icon=true: what stands before each name */
const kvIcons = ['file-text', 'maximize', 'calendar', 'message'];
/* columns=2: the later half of the rows is the second column's, marked in the markup; folded, the order is the same */
const keyValueList = (p: Props, rows = kvRows) =>
  `<dl ${attrs('key-value-list', { align: 'start', rules: 'hair', density: 'regular', columns: '1', ...p, layout: p.layout === 'strip' ? p.layout : undefined, 'has-icon': p['has-icon'] === 'true' ? 'true' : undefined })}>${rows
    .map(
      ([k, v, mono], i) =>
        `<div class="ui-key-value-list__row"${p.columns === '2' && i >= Math.ceil(rows.length / 2) ? ' data-column="2"' : ''}><dt class="ui-key-value-list__key">${p['has-icon'] === 'true' ? `${icon(kvIcons[i]!)}<span>${k}</span>` : k}</dt><dd class="ui-key-value-list__value${mono && v ? ' ui-mono' : ''}"${v ? '' : ' data-empty'}>${v || '–'}</dd></div>`,
    )
    .join('')}</dl>`;

/* the strip's: a value that can be changed, a face, a date */
const strip = (count = 3): string => {
  const facts: [string, string][] = [
    [
      '상태',
      `<button type="button" class="ui-key-value-list__button"><span class="ui-vh">상태 바꾸기 </span>진행 중${icon('chevron-down', 's')}</button>`,
    ],
    ['담당자', `${avatar({ type: 'name', size: 's', tone: 'tint-1' })}김도윤`],
    ['마감일', '12월 18일'],
  ];
  return keyValueList({ layout: 'strip' }, facts.slice(0, count));
};

const listRows: [string, string][] = [
  ['배치도', 'A-001'],
  ['1층 평면도', 'A-101'],
  ['단면도', 'A-201'],
];
/* the title that takes two lines (title-lines=two) */
const longTitle = '1층 평면도와 천장 평면도, 방화 구획과 피난 거리를 함께 적은 도면';
/* the longer meta of a two-line list: who last changed the drawing, and when */
const listWho = [
  '설계팀이 오늘 고침',
  '구조팀이 3일 전 고침, 기둥 위치를 옮기고 계단 폭을 넓힘',
  '설계팀이 지난주 고침',
];
/* the rows of a list of fields: a drawing's own facts, each written in its row */
const listFields: [string, string][] = [
  ['이름', '1층 평면도'],
  ['번호', 'A-101'],
  ['축척', '1:100'],
];
const tableRows = [
  ['도면', 12, '완료'],
  ['모형', 3, '진행'],
  ['사진', 48, '대기'],
];

/* the same rows with the columns a phone cannot hold */
const tableWide = [
  ['도면 1차 묶음', 12, '완료', '설계팀', '12월 20일'],
  ['모형', 3, '진행', '모형팀', '12월 22일'],
  ['현장 사진', 48, '대기', '감리팀', '12월 27일'],
];

/* avatar: tone and faded are written on the root only when they are not the default. picture: a plain generated sample
   (a gable against the sky), of no person; it stands alone here, so its alternative text is the name. The letter after
   it is for when it cannot be opened (the part avatar-picture). name: the short name people call each other by; letters=3
   is for three Hangul letters. empty: nobody yet, said in words where the face stands alone */
const face = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><path fill="#d4d4d8" d="M0 0h80v80H0z"/><path fill="#71717b" d="M16 80V42l24-20 24 20v38z"/><path fill="#e4e4e7" d="M34 54h12v26H34z"/></svg>')}`;
const avatar = ({ tone, faded, letters, ...p }: Props, name = '도윤') =>
  `<span ${attrs('avatar', { ...p, tone: tone === 'neutral' ? undefined : tone, faded: faded === 'true' ? faded : undefined, letters: letters === '3' ? letters : undefined })}>${
    p.type === 'empty'
      ? '<span role="img" aria-label="담당자 없음"></span>'
      : p.type === 'name'
        ? name
        : letters === '3'
          ? '빛나라'
          : p.type === 'icon'
            ? icon('user')
            : p.type === 'picture'
              ? `<img class="ui-avatar__picture" src="${face}" alt="김설계" data-ui="avatar-picture"><span hidden>김</span>`
              : '김'
  }</span>`;

/* logo: the picture is a plain generated one (two blocks on a clear ground), of no company */
const mark = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><path fill="#27272a" d="M18 18h18v44H18z"/><path fill="#71717b" d="M44 36h18v26H44z"/></svg>')}`;
const logo = (p: Props, name = '한빛 설계') =>
  `<span ${attrs('logo', p)} aria-hidden="true">${p.type === 'picture' ? `<img class="ui-logo__picture" src="${mark}" alt="" data-ui="avatar-picture"><span hidden>${name[0]}</span>` : name[0]}</span>`;

/* a list of drawings; the second row carries the shown state. row=field: plain rows whose field fills them after its
   name; name-width=longest lets the names take the width of the longest one. has-match: what a search for 평면 matched in a title is a <mark>. */
const listAmounts = ['1,240,000원', '860,000원', '415,000원'];
const list = (p: Props, rows = p.row === 'field' ? listFields : listRows) => {
  const field = p.row === 'field';
  const plain = p.row === 'plain' || field;
  return `<ul ${attrs('list', { ...p, 'title-lines': p['title-lines'] === 'two' ? 'two' : undefined, flush: p.flush === 'true' ? 'true' : undefined })}${plain ? '' : ' data-ui="pick" data-current="true"'}>${rows
    .map(([t, m], i) => {
      const off = i === 1 && p.state === 'disabled';
      const words =
        p['has-match'] === 'true'
          ? t.replace('평면', '<mark>평면</mark>')
          : i === 1 && p['title-lines'] === 'two'
            ? longTitle
            : t;
      const lead =
        p.leading === 'icon' || p.leading === 'square'
          ? icon('file')
          : p.leading === 'avatar'
            ? `<span class="ui-avatar" data-size="s">${t[0]}</span>`
            : '';
      const two = p.lines === 'two';
      const code = `<span class="ui-mono">${m}</span>`;
      const meta = `<span class="ui-list__meta">${two ? `${code} · ${listWho[i]}` : code}</span>`;
      const why = off && plain ? UI.uid('list-why') : '';
      const reason = off
        ? `<span class="ui-list__reason"${why ? ` id="${why}"` : ''}>다른 사람이 고치는 중</span>`
        : '';
      const under = (two ? meta : '') + reason;
      const text = under
        ? `<span class="ui-list__text"><span class="ui-list__title">${words}</span>${under}</span>`
        : `<span class="ui-list__title">${words}</span>`;
      const inner = field
        ? `${lead}<span class="ui-list__title">${t}</span><span class="ui-list__field"><label class="ui-text-field" data-state="${off ? 'disabled' : 'default'}"><input class="ui-input" type="text" value="${m}" aria-label="${t}"${off ? ' disabled' : ''}></label>${reason}</span>`
        : `${lead}${text}${two ? '' : meta}${p.lines === 'after' ? `<span class="ui-list__amount">${listAmounts[i]}</span>` : ''}`;
      const act = field ? '저장' : '연결';
      const st = i === 1 && p.state !== 'default' ? ` data-state="${p.state}"` : '';
      return plain
        ? `<li><div class="ui-list__row"${st}>${inner}<span class="ui-list__action">${button({ variant: 'ghost', size: 's', label: act }).replace('<button', `<button aria-label="${t} ${act}"${why ? ` aria-disabled="true" aria-describedby="${why}"` : ''}`)}</span></div></li>`
        : `<li><button type="button" class="ui-list__row" data-pick${st}${off ? ` aria-disabled="true"` : ''}>${inner}${icon(off ? 'lock' : 'chevron-right', 's')}</button></li>`;
    })
    .join('')}</ul>`;
};

/* tabular: a short list of counts, right-aligned, with or without the class */
const tabularList = (on: boolean) =>
  `<ul ${on ? attrs('tabular', {}, 'demo-basics-counts') : 'class="demo-basics-counts"'}>${[
    ['사진', '1,111'],
    ['도면', '8,808'],
    ['문서', '4,170'],
    ['합계', '14,089'],
  ]
    .map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`)
    .join('')}</ul>`;

/* the header of an accordion that shows what is set in it */
const folded = (name: string, value: string) =>
  `<span class="ui-accordion__name">${name}</span> <span class="ui-accordion__value">${value}</span>`;

export const basics: Topic = {
  id: 'basics',
  ko: '기본 부품',
  en: 'Basics',
  group: 'parts',
  note: '어느 화면에나 들어가는 것',
  items: [
    {
      id: 'button',
      ko: '버튼',
      en: 'Button',
      also: ['CTA', '단추'],
      keywords: ['누르는 네모', '검은 단추', '확인 취소', '실행하는 것', '저장 버튼'],
      /* the line a person reads beside the part: no property or variant names in it. Which variant is which
         (danger, the quiet delete button; danger-filled, the filled one of a final confirmation) is said in
         basics.css, the React component and docs/ui.md */
      use: '일을 실행할 때 쓰고, 지우는 버튼은 마지막 확인 전까지 조용한 모양으로 둔다.',
      rules: [
        '주 버튼은 한 화면에 하나만 둔다.',
        '빨갛게 채운 버튼은 지우기를 실행하는 마지막 확인에서만 쓴다.',
        '상자 없는 버튼(ghost)이 글과 한 줄 끝에 서면 글자를 그 끝에 맞춘다(flush).',
      ],
      diff: { link: '옮겨 가지 않고 일을 한다' },
      props: {
        variant: ['primary', 'secondary', 'ghost', 'danger', 'danger-filled'],
        size: ['m', 's'],
        icon: ['none', 'start', 'end', 'only'],
        state: ['default', 'hover', 'pressed', 'focus', 'disabled'],
        flush: ['none', 'start', 'end'],
      },
      labels: {
        start: '앞에',
        end: '뒤에',
        only: '아이콘만',
        'danger-filled': '위험 (채움)',
        flush: '글 끝에 맞춤',
        'flush.none': '안 맞춤',
        'flush.start': '앞쪽',
        'flush.end': '뒤쪽',
      },
      parts: { 글: 'label', 아이콘: 'icon' },
      slots: { children: 'label', props: ['icon'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/line',
        'color/line-filled',
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'color/danger',
        'type/body',
        'weight/control',
        'space/2',
        'space/3',
        'space/4',
        'size/control',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'line/edge',
        'shadow/control',
        'motion/fast',
      ],
      render: (p) =>
        button({
          ...p,
          /* only a button without a box can stand on the text's line */
          variant: p.flush === 'none' ? p.variant! : 'ghost',
          label: (
            {
              primary: '저장',
              secondary: '취소',
              ghost: '건너뛰기',
              danger: '지우기',
              'danger-filled': '지우기',
            } as Record<string, string>
          )[p.variant],
        }),
      stage: () =>
        button({ variant: 'primary', label: '저장' }) +
        button({ label: '취소' }) +
        button({ icon: 'only', label: '더하기' }),
    },
    {
      id: 'link',
      ko: '링크',
      en: 'Link',
      also: ['텍스트 링크', '하이퍼링크'],
      keywords: ['밑줄 친 글자', '누르면 다른 곳으로', '바로가기'],
      use: '다른 곳으로 옮겨 갈 때.',
      diff: { button: '일을 하지 않고 옮겨 간다' },
      props: {
        type: ['inline', 'external', 'standalone'],
        state: ['default', 'hover', 'visited', 'focus'],
      },
      labels: { inline: '글 속', external: '바깥으로', standalone: '홀로', visited: '가 본 곳' },
      tokens: [
        'color/ink',
        'color/ink-3',
        'weight/control',
        'space/1',
        'size/hit-touch',
        'line/hair',
        'line/strong',
      ],
      render: (p) =>
        `<a href="#" ${attrs('link', p)}>${({ inline: '제출 안내', external: '원문 보기', standalone: '전체 보기' } as Record<string, string>)[p.type]}${p.type === 'external' ? icon('arrow-up-right', 's') : p.type === 'standalone' ? icon('arrow-right', 's') : ''}</a>`,
      stage: () =>
        `<p style="text-align:center">자세한 기준은 <a href="#" class="ui-link" data-type="inline">제출 안내</a>에 있습니다.<br><a href="#" class="ui-link" data-type="external">원문 보기${icon('arrow-up-right', 's')}</a></p>`,
    },
    {
      id: 'card',
      ko: '카드',
      en: 'Card',
      also: ['카드 UI', '타일'],
      keywords: ['그림과 글이 든 네모 상자', '누르는 상자', '썸네일과 제목'],
      use: '그림과 글을 한 덩어리로 묶어 누르게 할 때. 사람이 지은 긴 이름은 끝까지 보이게(title-lines=all) 한다. 누르면 열린다는 표시는 동작 자리에 화살표 아이콘만 둔다.',
      props: {
        layout: ['horizontal', 'vertical'],
        state: ['default', 'hover', 'selected'],
        'title-lines': ['one', 'all'],
      },
      labels: {
        'title-lines': '제목 줄',
        'title-lines.one': '한 줄',
        'title-lines.all': '끝까지',
      },
      parts: { 그림: 'media', 제목: 'title', 곁글: 'meta', 동작: 'action' },
      /* action: a corner that holds a button part (an icon-only ghost button, a kebab), never a button itself; or an
         icon alone (chevron-right), which says that the card opens */
      slots: { children: 'title', props: ['media', 'meta', 'action'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/focus',
        'type/label',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/l',
        'line/hair',
        'line/edge',
        'shadow/raised',
        'motion/fast',
      ],
      render: (p) =>
        `<article ${attrs('card', p)}><span class="ui-card__pic">${pic('plan')}</span><span class="ui-card__body"><a href="#" class="ui-card__title">${p['title-lines'] === 'all' ? '1층 평면도와 천장 평면도, 방화 구획과 피난 거리를 함께 적은 도면' : '1층 평면도'}</a><span class="ui-card__meta">A-101 / 1:200</span></span><span class="ui-card__action">${button({ variant: 'ghost', size: 's', icon: 'only', glyph: 'bookmark', label: '담아 두기', more: 'aria-pressed="false" data-toggle' })}</span></article>`,
    },
    {
      id: 'box',
      ko: '상자',
      en: 'Box',
      also: ['묶음 상자', '설정 상자', '패널'],
      keywords: [
        '줄 여러 개를 담은 네모',
        '설정이 한 줄씩 있는 상자',
        '본문 위 요약 상자',
        '테두리 있는 틀',
      ],
      use: '따로 누르는 줄이나 표, 짧은 글을 테두리 하나로 묶을 때. 상자 자체는 누르지 않는다. 표는 상자 안에서 자기 테두리를 내려놓는다.',
      diff: {
        card: '상자는 누르지 않고 안의 것을 누른다. 카드는 전체가 하나의 링크',
        banner: '알림이 아니라 내용을 담는 틀',
        'detail-panel': '화면의 한 칸이 아니라 글 사이의 상자',
      },
      props: {
        content: ['rows', 'text'],
        ground: ['surface', 'quiet'],
        tone: ['default', 'highlight'],
        category: ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        face: ['box', 'head'],
        rule: ['hair', 'none'],
        caption: ['false', 'true'],
      },
      rules: [
        '새로 나온 것(tone=highlight)은 한 화면에 하나만 둔다.',
        '제목이 그림에서 알아낸 것을 말하는 문장이면 무엇을, 언제, 어떤 단위로 셌는지를 제목 밑 줄(caption)에 적는다. 개수나 차례 같은 짧은 말은 제목 옆 글(note)에 둔다.',
        '분류 색 상자는 그 분류의 이름을 글로도 적는다(분류 태그).',
      ],
      labels: {
        content: '담는 것',
        rows: '줄',
        text: '글',
        ground: '바탕',
        surface: '흰 바탕',
        quiet: '옅은 바탕',
        tone: '뜻',
        highlight: '새로 나온 것',
        category: '분류',
        face: '분류 색 자리',
        box: '상자 전체',
        head: '머리만',
        rule: '머리 아래 선',
        hair: '있음',
        none: '없음',
        caption: '제목 밑 줄',
      },
      parts: {
        머리: 'head',
        제목: 'heading',
        '제목 옆 글': 'note',
        '제목 밑 줄': 'caption',
        동작: 'action',
        속: 'body',
        발: 'foot',
      },
      slots: { children: 'body', props: ['heading', 'note', 'caption', 'action', 'foot'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/highlight',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/label',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/l',
        'line/hair',
        'line/edge',
        'shadow/raised',
      ],
      wide: true,
      render: (p) => box(p),
      stage: (p) => box(p, { head: false, rows: 2, lines: 'one' }),
    },
    {
      id: 'stat-tile',
      ko: '큰 숫자 칸',
      en: 'Stat tile',
      also: ['KPI 카드', '지표 칸', '통계 카드'],
      keywords: [
        '큰 숫자 하나와 이름',
        '지난주보다 몇 늘었나',
        '현황판 맨 위 숫자 칸',
        '숫자 요약 상자',
      ],
      use: '한 화면의 핵심 수치를 크게 보일 때. 여럿을 나란히 둘 때는 숫자 줄(stat-row)에 담는다. 테두리 없는 모양(frame=none)은 숫자 줄의 띠 안이나 이미 테두리가 있는 칸 안에서 쓴다. 직접 쓴 페이지는 이름, 숫자, 변화, 기준의 차례로 적는다: 숫자와 단위는 ui-stat-tile__value 안에, 이름 앞 기호는 ui-stat-tile__label 안의 글 앞에 둔다. 띠에서는 글 뒤에 적은 기호도 이름 앞에 놓인다. 칸을 다 채우는 숫자는 단위가 그 아래로 내려가고, 칸보다 긴 숫자는 쉼표 뒤에서 줄이 바뀐다. 직접 쓴 페이지는 숫자의 쉼표 뒤마다 <wbr>를 넣는다.',
      diff: {
        card: '그림 대신 숫자가 주인',
        gauge: '한도 없이 수와 변화',
        number: '문서 쪽이 아니라 앱 화면의 숫자',
      },
      props: {
        delta: ['up', 'down', 'flat', 'none'],
        tone: ['neutral', 'ok', 'danger'],
        size: ['m', 's', 'l'],
        state: ['default', 'empty'],
        frame: ['box', 'none', 'flush'],
        icon: ['false', 'true'],
        chart: ['false', 'true', 'fill'],
      },
      labels: {
        delta: '변화',
        up: '늘어남',
        down: '줄어듦',
        flat: '그대로',
        ok: '좋음',
        tone: '변화의 뜻',
        danger: '나쁨',
        frame: '테두리',
        box: '상자',
        'frame.none': '없음',
        flush: '없음, 안쪽 여백도 없음 (상자 안의 숫자)',
        icon: '이름 앞 기호',
        chart: '발의 작은 그래프',
        fill: '칸의 가장자리까지 채움',
      },
      parts: {
        이름: 'label',
        기호: 'icon',
        숫자: 'figure',
        단위: 'unit',
        변화: 'delta',
        '비교 대상': 'since',
        기준: 'time',
        '작은 그래프': 'chart',
      },
      slots: {
        children: 'figure',
        props: ['label', 'icon', 'unit', 'delta', 'since', 'time', 'chart'],
      },
      needs: ['feedback', 'charts'],
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/ok',
        'color/danger',
        'type/display',
        'type/body',
        'type/label',
        'type/small',
        'type/figure',
        'type/tracking-display',
        'weight/control',
        'weight/display',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/l',
        'line/edge',
        'shadow/raised',
      ],
      render: (p) => statTile(p),
      stage: () =>
        `<div class="demo-basics-stats">${statTile({ size: 's', delta: 'up', tone: 'neutral' })}${statTile({ size: 's', delta: 'up', tone: 'danger' }, { label: '마감 지난 일', figure: '3', by: '+2', since: '어제보다', time: '오늘 09:00' })}</div>`,
    },
    {
      id: 'stat-row',
      ko: '숫자 줄',
      en: 'Stat row',
      also: ['지표 줄', 'KPI 줄', '숫자 띠', '통계 줄'],
      keywords: [
        '큰 숫자 칸이 나란히',
        '현황판 맨 위 숫자 네 칸',
        '가는 선으로 나뉜 숫자 띠',
        '좁으면 두 칸씩',
      ],
      use: '큰 숫자 칸 여럿을 한 줄에 나란히 둘 때. 자리가 넉넉하면 한 줄, 좁으면 두 칸씩 놓이고 셋은 셋 그대로다. 좁은 상자에서도 넷을 한 줄에 두려면 한 줄에 넷(columns=4)으로 정한다. 화면 머리의 숫자는 따로 선 칸(tiles), 연 것 하나에 딸린 숫자는 테두리 하나에 가는 선으로 나뉜 띠(strip)로.',
      diff: {
        'stat-tile': '칸 하나가 아니라 여러 칸의 자리',
        'key-value-list': '필드가 아니라 견주는 숫자',
        table: '줄과 열이 아니라 숫자 몇 개',
      },
      props: { type: ['tiles', 'strip'], columns: ['auto', '2', '3', '4'] },
      labels: {
        type: '모양',
        tiles: '따로 선 칸',
        strip: '한 띠',
        columns: '한 줄에',
        auto: '자리에 맞게',
        '2': '둘',
        '3': '셋',
        '4': '넷',
      },
      parts: { 칸: 'tile' },
      slots: { children: 'tile' },
      tokens: [
        'color/surface',
        'color/line',
        'space/1',
        'space/3',
        'space/4',
        'radius/m',
        'line/hair',
        'line/edge',
      ],
      wide: true,
      render: (p) => statRow(p),
      /* the cell shows a piece: the strip of three figures */
      stage: () => statRow({ type: 'strip' }),
    },
    {
      id: 'list',
      ko: '리스트',
      en: 'List',
      also: ['목록', '리스트 아이템'],
      keywords: ['한 줄씩 쌓인 것', '줄 목록', '오른쪽 화살표가 있는 줄'],
      use: '같은 종류를 한 줄씩 세워 보여 줄 때. 줄 끝에 따로 누를 단추가 있으면 줄은 누르지 않는 줄(row=plain)로. 곁글이 길면 제목 아래 둘째 줄(lines=two)로, 짧은 곁글 뒤에 금액이 오면 제목 바로 뒤(lines=after)로. 줄에서 바로 고쳐 쓰는 값은 이름 뒤에 입력 칸을 둔 줄(row=field)로 두고, 이름이 짧으면 이름 칸을 가장 긴 이름만큼(name-width=longest) 좁힌다. 고를 수 없는 줄은 aria-disabled로 두고 그 까닭을 제목 아래 한 줄로 붙인다.',
      rules: [
        '휴대폰처럼 좁은 곳에서 긴 제목은 두 줄까지 보이고(title-lines=two), 그 아래 둘째 줄(lines=two)에는 꼭 필요한 사실만 적는다. 링크인 제목은 한 줄로 남는다.',
        '여럿 가운데 얼마나 끝났는지가 있는 줄은 그 사실 뒤에 완료 비율을 둔다. 같은 수를 글로 또 적지 않는다.',
        '상자 밖에 바로 놓인 목록은 줄의 글을 화면의 글과 같은 끝에 맞춘다(flush=true). 양옆에 여백(space/3 이상)이 있는 곳에 둔다.',
      ],
      props: {
        leading: ['none', 'icon', 'avatar', 'square'],
        density: ['regular', 'compact'],
        state: ['default', 'hover', 'selected', 'disabled'],
        row: ['button', 'plain', 'field'],
        lines: ['one', 'two', 'after'],
        'has-match': ['false', 'true'],
        'name-width': ['fixed', 'longest'],
        'title-lines': ['one', 'two'],
        flush: ['false', 'true'],
      },
      needs: ['form'],
      labels: {
        leading: '앞머리',
        regular: '보통',
        compact: '촘촘히',
        avatar: '아바타',
        square: '작은 네모 안의 아이콘',
        disabled: '고를 수 없음',
        row: '줄',
        button: '누르는 줄',
        plain: '누르지 않는 줄',
        field: '입력 칸이 있는 줄',
        lines: '곁글 자리',
        one: '제목 옆',
        two: '제목 아래',
        after: '제목 바로 뒤, 금액은 줄 끝에',
        'has-match': '검색어와 맞는 곳',
        'name-width': '이름 칸 너비',
        fixed: '정해진 너비',
        longest: '가장 긴 이름만큼',
        'title-lines': '제목 줄',
        'title-lines.one': '한 줄',
        'title-lines.two': '두 줄까지',
        flush: '글 끝에 맞춤',
        'flush.false': '안 맞춤',
        'flush.true': '맞춤',
      },
      parts: {
        앞머리: 'leading',
        '글 묶음': 'text',
        제목: 'title',
        '맞는 말': 'match',
        까닭: 'reason',
        곁글: 'meta',
        금액: 'amount',
        '입력 칸': 'field',
        꼬리: 'trailing',
        동작: 'action',
      },
      slots: {
        children: 'title',
        props: ['leading', 'reason', 'meta', 'amount', 'field', 'trailing', 'action'],
      },
      tokens: [
        'color/hover',
        'color/press',
        'color/selected',
        'color/pen',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/ink-4',
        'color/line',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/control-s',
        'size/row',
        'size/hit-touch',
        'radius/s',
        'line/mark',
        'motion/fast',
      ],
      wide: true,
      /* a row that cannot be chosen stays focusable (aria-disabled, not disabled); its reason is inside the row, so it
         is read with it. A plain row is not a button, so the action at its end is a button of its own, never one
         inside another; when that row cannot be chosen, its action is what says so (aria-disabled, described by the
         reason), since a div is not something that can be unavailable. With two lines the meta goes under the title,
         inside the text with the reason, and may be long (who changed it, when). The meta is in the text face; the
         drawing's code in it carries ui-mono. A field's row is a plain one: its title is the field's name, before it,
         the field carries the same words as its own name (aria-label), and a reason stands under the field. The part of a title a search matched is a
         bare <mark>. */
      render: (p) => list(p),
      /* the cell shows the rows set close, so three fit it */
      stage: (p) => list({ ...p, density: 'compact' }),
    },
    {
      id: 'table',
      ko: '테이블',
      en: 'Table',
      also: ['표', '데이터 그리드'],
      keywords: ['가로세로 칸', '엑셀 같은 표', '머리줄을 누르면 정렬'],
      /* in the markup: the total row is the table's tfoot, a row's name a th scope="row" (basics.css says how each
         is drawn) */
      use: '여러 값을 가로세로로 견줄 때.',
      rules: [
        '금액 표의 마지막 합계는 합계 줄로 둔다.',
        '줄을 눌러 그 줄의 것을 열 수 있으면 줄 이름을 링크나 버튼으로 두어 키보드로도 열게 한다.',
        '줄마다의 메뉴는 맨 위 층에 띄워 표 틀에 잘리지 않게 한다.',
        '의견이나 비고처럼 긴 글이 드는 칸은 줄을 바꾸는 칸(data-wrap)으로 둔다. 글이 끝까지 보이고 표가 옆으로 밀리지 않는다. 이름, 날짜, 수처럼 짧은 칸은 한 줄로 둔다.',
        '화면보다 긴 표는 열 제목이 위에 남게 한다. 화면이 스크롤되면 아래로 스크롤을 화면(scroll=page)으로 두고, 표가 스스로 스크롤되면 틀에 높이를 준다. Safari와 Firefox, 예전 Chrome과 Edge는 옆으로도 밀리는 표의 제목을 화면 위에 남기지 못하니, 그런 표는 틀에 높이를 준다.',
        '휴대폰처럼 좁아 옆으로 밀리는 표는 첫 열(줄 이름)을 고정한다. 옆으로 더 있는 쪽 끝에는 표시가 선다.',
        '고정한 줄 이름이 잘리거나 여러 줄로 접히면 이름 칸을 가장 긴 이름만큼(name-width=longest) 넓힌다. 표 틀의 절반까지만 넓어져 나머지 열을 읽을 자리가 남는다. 이때 표는 너비가 정해진 자리에 둔다. 내용만큼 줄어드는 상자에서는 너비가 없어져 보이지 않는다.',
        '빽빽한 표(density=compact)의 줄에 두는 버튼은 PC에서는 테두리를 지키고 줄보다 낮아 위아래가 닿지 않는다. 휴대폰에서는 테두리 없이 글자와 아이콘만 두고 줄을 44로 높인다.',
      ],
      props: {
        density: ['regular', 'compact'],
        state: ['default', 'hover', 'selected'],
        total: ['false', 'true'],
        pin: ['none', 'first'],
        'name-width': ['fixed', 'longest'],
        scroll: ['own', 'page'],
        frame: ['box', 'none'],
      },
      labels: {
        regular: '보통',
        compact: '촘촘히',
        total: '합계 줄',
        pin: '고정 열',
        first: '첫 열',
        'name-width': '이름 칸 너비',
        fixed: '정해진 너비',
        longest: '가장 긴 이름만큼',
        scroll: '아래로 스크롤',
        own: '표 틀',
        page: '화면',
        frame: '테두리',
        box: '있음',
        'frame.none': '없음 (흰 종이나 판 위)',
      },
      parts: {
        머리줄: 'header-row',
        줄: 'row',
        칸: 'cell',
        '정렬 표시': 'sort-indicator',
        '합계 줄': 'total-row',
        '더 있음 표시': 'more-cue',
      },
      slots: { children: 'row', props: ['header-row', 'total-row'] },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/label',
        'weight/control',
        'space/1',
        'space/3',
        'size/control-s',
        'size/row',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'line/hair',
        'line/edge',
        'motion/fast',
        'screen/pad',
        'screen/pad-top',
      ],
      wide: true,
      render: (p) =>
        `<div class="ui-table-wrap"${p.pin === 'first' ? ' data-pin="first"' : ''} data-ui="table-scroll"><table ${attrs('table', p)} data-ui="table-sort"><thead><tr><th><button type="button">항목</button></th><th data-type="num"><button type="button">수량</button></th><th><button type="button">상태</button></th></tr></thead><tbody>${tableRows
          .map(
            ([a, b, c], i) =>
              `<tr${i === 1 && p.state !== 'default' ? ` data-state="${p.state}"` : ''}><td>${a}</td><td data-type="num">${b}</td><td>${c}</td></tr>`,
          )
          .join(
            '',
          )}</tbody>${p.total === 'true' ? `<tfoot><tr><th scope="row">합계</th><td data-type="num">${tableRows.reduce((n, r) => n + (r[1] as number), 0)}</td><td></td></tr></tfoot>` : ''}</table></div>`,
      /* on a phone: the first column stays while the rest scroll under it, and the edge that has more shows it. The
         cell shows a piece: two rows, set close */
      stage: () =>
        `<div class="demo-basics-narrow"><div class="ui-table-wrap" data-pin="first" data-ui="table-scroll"><table ${attrs('table', { pin: 'first', density: 'compact' })} data-ui="table-sort"><thead><tr>${['항목', '수량', '상태', '담당', '마감'].map((h, i) => `<th${i === 1 ? ' data-type="num"' : ''}><button type="button">${h}</button></th>`).join('')}</tr></thead><tbody>${tableWide
          .slice(0, 2)
          .map(
            (r) =>
              `<tr>${r.map((v, i) => `<td${i === 1 ? ' data-type="num"' : ''}>${v}</td>`).join('')}</tr>`,
          )
          .join('')}</tbody></table></div></div>`,
    },
    {
      id: 'key-value-list',
      ko: '이름-값 목록',
      en: 'Key-value list',
      also: ['속성 목록', '설명 목록', '정보 표'],
      keywords: [
        '왼쪽 이름 오른쪽 값',
        '한 가지의 정보를 줄마다',
        '값이 한 줄로 맞춰진 목록',
        '빈 값은 줄표',
        '작은 이름 아래 굵은 값이 옆으로',
      ],
      use: '한 가지의 여러 필드를 이름과 값으로 보일 때. 필드가 많고 자리가 넓으면 두 단으로(columns=2): 첫 단을 위에서 아래로 읽고 다음 단으로 넘어가며, 목록이 좁아지면 같은 순서의 한 단이 된다. 서로 이어지는 필드(사람끼리, 사실끼리)를 순서대로 두면 한 단에 모인다. 화면 제목 아래 서너 가지는 이름 아래 값이 오게 옆으로 늘어놓는다(layout=strip).',
      rules: [
        '옆으로 늘어놓을 때는 상자나 선을 긋지 않고 사이를 넓게 둔다. 네 가지를 넘으면 줄마다 하나씩 보인다.',
        '바꿀 수 있는 값은 버튼(ui-key-value-list__button)으로 둔다. 올리거나 초점이 가면 드러난다.',
        '긴 설명은 아이콘과 이름이 있는 짧은 목록으로 바꾸면 빨리 읽힌다. 아이콘은 모든 이름 앞에 두거나 아무 데도 두지 않는다.',
      ],
      diff: {
        table: '여러 가지가 아니라 한 가지의 필드',
        list: '누르는 줄이 아니라 읽는 값',
        'stat-tile': '숫자 하나가 아니라 여러 필드',
      },
      props: {
        align: ['start', 'end'],
        rules: ['hair', 'none'],
        density: ['regular', 'compact'],
        columns: ['1', '2'],
        layout: ['rows', 'strip'],
        'has-icon': ['false', 'true'],
      },
      labels: {
        layout: '놓임',
        rows: '줄마다 하나',
        strip: '옆으로 나란히',
        'has-icon': '이름 앞 아이콘',
        rules: '구분선',
        hair: '가는 선',
        regular: '보통',
        compact: '촘촘히',
        columns: '단',
        '1': '한 단',
        '2': '두 단',
      },
      parts: { 줄: 'row', 아이콘: 'icon', 이름: 'key', 값: 'value', '바꾸는 값': 'button' },
      /* slots: none; the rows come from a data prop, each with its name and value */
      slots: {},
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/small',
        'weight/title',
        'space/2',
        'space/3',
        'space/4',
        'size/control-s',
        'radius/s',
        'line/hair',
        'motion/fast',
        'motion/ease',
      ],
      render: (p) => keyValueList(p),
      /* the cell shows a piece: a strip of two, then a row */
      stage: () =>
        `<div class="demo-basics-stack">${strip(2)}${keyValueList({}, [kvRows[0]!])}</div>`,
    },
    {
      id: 'accordion',
      ko: '아코디언',
      en: 'Accordion',
      also: ['접기 펼치기', '디스클로저', 'FAQ'],
      keywords: [
        '누르면 펼쳐지는 줄',
        '접었다 폈다',
        '화살표가 돌아가는 줄',
        '접힌 줄에 지금 값이 보임',
      ],
      use: '긴 내용을 접어 두고 하나씩 펼칠 때. 대개 그대로 두는 설정이면 접힌 줄에 지금 값을 함께 보인다(value).',
      props: {
        expanded: ['false', 'true'],
        state: ['default', 'hover'],
        'has-value': ['false', 'true'],
      },
      labels: { 'has-value': '지금 값' },
      parts: { 머리: 'header', 이름: 'name', 값: 'value', 화살표: 'chevron', 속: 'panel' },
      slots: { children: 'panel', props: ['header', 'value'] },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/body',
        'weight/control',
        'space/2',
        'space/3',
        'size/row',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        `<div ${attrs('accordion', { ...p, 'has-value': p['has-value'] === 'true' ? 'true' : undefined })}><details${p.expanded === 'true' ? ' open' : ''}><summary${p.state === 'hover' ? ' data-state="hover"' : ''}>${p['has-value'] === 'true' ? folded('제출물', '패널 2장') : '제출물'}</summary><p class="ui-accordion__panel">패널 2장, 설명서 1부.</p></details></div>`,
      stage: () => {
        const n = UI.uid('acc');
        return `<div class="ui-accordion" data-has-value="true"><details name="${n}" open><summary>${folded('장소', '작은 회의실')}</summary><p class="ui-accordion__panel">1층 작은 회의실, 여섯 자리.</p></details><details name="${n}"><summary>${folded('알림', '30분 전')}</summary><p class="ui-accordion__panel">시작하기 30분 전에 알립니다.</p></details></div>`;
      },
    },
    {
      id: 'chip',
      ko: '칩',
      en: 'Chip',
      also: ['필터 칩', '인풋 칩', '필'],
      keywords: ['알약 모양 단추', '둥근 꼬리표를 누름', '조건 고르기', '엑스로 지우는 알약'],
      use: '조건을 켜고 끄거나, 고른 것을 지울 때.',
      diff: {
        tag: '누를 수 있다',
        badge: '수가 아니라 조건이나 고른 것',
        'status-count': '아무 조건이나, 상태 표지 없이',
      },
      props: {
        type: ['filter', 'input'],
        selected: ['false', 'true'],
        state: ['default', 'hover', 'focus', 'disabled'],
        size: ['m', 's'],
      },
      labels: { filter: '거르기', input: '고른 것' },
      parts: { 글: 'label', 체크: 'check', 지우기: 'remove', 아이콘: 'icon', 개수: 'count' },
      slots: { children: 'label', props: ['icon', 'count'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/chosen',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-filled',
        'type/label',
        'type/small',
        'weight/body',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'radius/chip',
        'line/edge',
        'shadow/control',
        'motion/fast',
      ],
      /* size is written on the root only when it is small */
      render: ({ size, ...v }, p: Props = { ...v, size: size === 's' ? 's' : undefined }) =>
        p.type === 'input'
          ? `<span ${attrs('chip', p)}>2026<button type="button" class="ui-chip__remove" aria-label="2026 지우기"${p.state === 'disabled' ? ' disabled' : ''}>${icon('close', 's')}</button></span>`
          : `<button type="button" ${attrs('chip', p)} data-toggle aria-pressed="${p.selected}"${p.state === 'disabled' ? ' disabled' : ''}>평면</button>`,
      stage: () =>
        `<div class="demo-basics-row" style="flex-wrap:wrap" data-ui="chips">${['평면', '단면', '배치'].map((t, i) => `<button type="button" class="ui-chip" data-type="filter" data-toggle aria-pressed="${i === 0}">${t}</button>`).join('')}<span class="ui-chip" data-type="input">2026<button type="button" class="ui-chip__remove" aria-label="2026 지우기">${icon('close', 's')}</button></span><button type="button" class="ui-chip" data-type="add" hidden>${icon('plus', 's')}연도</button></div>`,
    },
    {
      id: 'tag',
      ko: '태그',
      en: 'Tag',
      also: ['라벨', '상태 표시'],
      keywords: ['작은 네모 꼬리표', '상태 글자', '분류 딱지', '표지가 붙은 색 글자'],
      use: '분류나 상태를 붙여 보여 줄 때.',
      diff: {
        chip: '누르지 않는다',
        badge: '수가 아니라 글',
        'status-tag': '상태를 마음대로 고른다',
      },
      rules: [
        '강조(accent)는 보는 사람이 할 일이 남았다는 뜻으로만 쓴다: 부름(at-sign), 검토(eye), 담당(user).',
        '상태 색은 표지에만 들어가므로, 표지를 빼면(none) 색도 없다.',
        '분류(category)는 표지 없이 분류 색을 바탕에 깔고 이름을 적는다. 같은 분류는 어디서나 같은 번호를 쓴다.',
        '옅은 바탕(tinted)은 보는 사람이 할 일이 남은 태그에만 깐다. 휴대폰에서 다른 태그 사이에서 바로 보인다.',
      ],
      props: {
        tone: ['neutral', 'ok', 'warn', 'danger', 'info', 'accent'],
        /* a React caller may name any other shared icon */
        sign: ['auto', 'none', 'at-sign', 'eye', 'user', 'alert'],
        ground: ['quiet', 'tinted'],
        category: ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        width: ['content', 'even'],
      },
      labels: {
        ok: '끝남',
        warn: '주의',
        danger: '오류',
        info: '정보',
        accent: '내 차례',
        sign: '표지',
        auto: '색에 맞게',
        none: '없음',
        'at-sign': '부름',
        eye: '검토',
        user: '담당',
        alert: '경고',
        ground: '바탕',
        quiet: '조용하게',
        tinted: '옅은 색',
        category: '분류',
        width: '너비',
        content: '글자만큼',
        even: '한 폭으로 (줄 맞춤)',
      },
      parts: { 표지: 'sign', 글: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/hover',
        'color/tag-accent',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-filled',
        'color/accent-muted',
        'color/ok',
        'color/warn',
        'color/danger',
        'color/info',
        'color/ok-subtle',
        'color/warn-subtle',
        'color/danger-subtle',
        'color/info-subtle',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'radius/tag',
        'line/edge',
      ],
      render: (p) => tag(p.tone, undefined, p.sign, p.ground, p),
      stage: () =>
        tag('neutral') +
        tag('ok') +
        tag('danger', '12.08', 'alert') +
        tag('accent', '검토 부탁', 'eye', 'tinted'),
    },
    {
      id: 'status-tag',
      ko: '작업 상태 태그',
      en: 'Status tag',
      also: ['작업 상태', '이슈 상태', '진행 상태'],
      keywords: ['할 일 진행 중 닫힘', '작업 상태 꼬리표', '열림 닫힘 표시', '일감 상태 글자'],
      use: '작업 항목 하나가 어느 상태인지 붙여 보여 줄 때. 열린 상태 다섯과, 끝내고 닫은 닫힘. 막힘은 누가 풀어 주기를 기다리는 것이고, 보류는 일부러 쉬어 두는 것이다. 빽빽한 화면에서 상태별 묶음의 제목이 될 때는 조용한 모양으로, 줄의 글자 사이에서 같은 굵기로 읽힐 때는 글자 모양(text)으로 둔다.',
      diff: {
        tag: '여덟 상태가 정해져 있고 상태마다 표지가 다르다',
        'status-dot': '작업 항목의 상태, 테 안의 표지와 낱말',
        'status-count': '누르지 않는다, 항목 하나의 상태',
      },
      props: {
        status: ['todo', 'doing', 'review', 'ask', 'waiting', 'blocked', 'hold', 'closed'],
        look: ['default', 'quiet', 'text', 'sign'],
        sign: ['icon', 'pie'],
      },
      labels: {
        status: '상태',
        look: '모양',
        'look.default': '테 있는 알약',
        quiet: '조용히, 테 없는 제목 글',
        'look.text': '줄의 글자 그대로, 테 없이',
        'look.sign': '표지만, 빽빽한 줄에',
        sign: '표지',
        icon: '상태마다 다른 그림',
        pie: '일이 갈수록 차는 동그라미',
        todo: '할 일',
        doing: '진행 중',
        review: '검토 중',
        ask: '확인 필요',
        waiting: '외부 대기',
        blocked: '막힘',
        hold: '보류',
        closed: '닫힘',
      },
      parts: { 표지: 'sign', 글: 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/ok',
        'color/warn',
        'color/danger',
        'color/info',
        'color/review',
        'color/ask',
        'type/body',
        'type/small',
        'weight/title',
        'space/1',
        'space/2',
        'radius/tag',
        'line/edge',
      ],
      render: (p) => statusTag(p.status!, undefined, p.look, p.sign),
      stage: () =>
        `<ul class="demo-basics-work">${[
          ['배치 수정', 'doing'],
          ['모형 사진', 'review'],
          ['1층 평면도', 'closed'],
        ]
          .map(([t, st]) => `<li><span>${t}</span>${statusTag(st!)}</li>`)
          .join('')}</ul>`,
    },
    {
      id: 'status-count',
      ko: '상태별 개수',
      en: 'Status count',
      also: ['상태 필터', '상태 칩', '개수 칩'],
      keywords: ['상태 이름 옆 숫자', '진행 중 3 닫힘 12', '누르면 그 상태만', '상태별로 거르기'],
      use: '작업 목록 위에서 상태마다 몇 개인지 보이고, 눌러 그 상태만 거를 때. 빽빽한 화면에서는 조용한 모양으로 둔다.',
      diff: {
        chip: '상태 하나와 그 개수를 함께 보인다',
        'status-tag': '눌러서 거른다, 개수가 붙는다',
        'filter-chips': '조건이 아니라 상태별 개수',
        badge: '수만이 아니라 상태와 함께',
      },
      props: {
        status: ['todo', 'doing', 'review', 'blocked', 'hold', 'closed'],
        selected: ['false', 'true'],
        state: ['default', 'hover', 'focus', 'disabled'],
        size: ['m', 's'],
        look: ['default', 'quiet'],
      },
      labels: {
        status: '상태',
        look: '모양',
        'look.default': '테 있는 알약',
        quiet: '조용히, 테 없이 옅은 바탕',
        todo: '할 일',
        doing: '진행 중',
        review: '검토 중',
        blocked: '막힘',
        hold: '보류',
        closed: '닫힘',
      },
      parts: { 표지: 'sign', 글: 'label', 개수: 'count' },
      slots: { children: 'label', props: ['count'] },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/chosen',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-filled',
        'color/ok',
        'color/warn',
        'color/danger',
        'color/info',
        'type/label',
        'type/small',
        'weight/body',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/control-s',
        'size/hit-touch',
        'radius/chip',
        'line/edge',
        'shadow/control',
        'motion/fast',
      ],
      render: (p) => statusCount(p.status!, 3, p),
      stage: () =>
        `<div class="ui-filter-chips" data-ui="filter-chips" data-selection="single" role="group" aria-label="상태로 거르기" style="justify-content:center">${(
          [
            ['doing', 3],
            ['review', 1],
            ['blocked', 1],
            ['closed', 12],
          ] as [string, number][]
        )
          .map(([st, n], i) => statusCount(st, n, { selected: i === 0 ? 'true' : 'false' }))
          .join('')}</div>`,
    },
    {
      id: 'avatar',
      ko: '아바타',
      en: 'Avatar',
      also: ['프로필 사진', '프로필 이미지'],
      keywords: [
        '동그란 얼굴',
        '이름 첫 글자 동그라미',
        '이름이 적힌 동그라미',
        '사람마다 다른 옅은 색',
        '점선 동그라미',
        '사람 표시',
      ],
      use: '사람을 작은 원으로 나타낼 때. 여럿이 일을 나눠 맡는 화면에서는 부르는 이름 두세 글자를 적는다.',
      rules: [
        '진한 바탕은 "나"에게만 쓴다.',
        '옅은 색 여섯 가지는 사람을 빨리 찾게 도울 뿐이다. 누가 어느 색인지는 화면이 정하고, 이름은 늘 함께 적는다.',
        '회사 밖의 사람은 회색 바탕에 외부라고 적고, 아직 정하지 않은 사람은 빈 점선 동그라미로 둔다.',
        '두세 명은 겹치지 않게 나란히 둔다(ui-avatar-group의 data-overlap=false).',
        '흐린 상태는 참여하지 않거나 이제 없는 사람에게 쓰고, 그 뜻을 곁의 글이나 대체 글에 말로 적는다.',
        '사진 곁에 이름이 있으면 대체 글을 비우고, 사진만 있으면 이름을 대체 글로 적는다. 사진이 열리지 않을 때 보일 첫 글자도 함께 준다.',
      ],
      props: {
        type: ['initial', 'icon', 'picture', 'name', 'empty'],
        size: ['m', 's', 'l'],
        status: ['none', 'online'],
        tone: ['neutral', 'solid', 'tint-1', 'tint-2', 'tint-3', 'tint-4', 'tint-5', 'tint-6'],
        faded: ['false', 'true'],
        letters: ['2', '3'],
      },
      labels: {
        initial: '첫 글자',
        picture: '사진',
        name: '부르는 이름',
        empty: '아직 없음',
        online: '접속 중',
        tone: '바탕',
        solid: '진하게 (나)',
        'tint-1': '파랑',
        'tint-2': '보라',
        'tint-3': '청록',
        'tint-4': '초록',
        'tint-5': '연두',
        'tint-6': '노랑',
        faded: '흐린 상태',
        letters: '한글 글자 수',
        '2': '둘까지',
        '3': '셋',
      },
      parts: { 글자: 'initial', 사진: 'picture' },
      slots: { children: 'initial' },
      tokens: [
        'color/ground',
        'color/surface',
        'color/hover',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/cta',
        'color/on-cta',
        'color/ok',
        'color/category-1',
        'color/category-3',
        'color/category-4',
        'color/category-5',
        'color/category-6',
        'type/title',
        'type/body',
        'type/small',
        'weight/control',
        'space/1',
        'radius/pill',
        'line/edge',
      ],
      render: (p) => avatar(p),
      stage: () =>
        `<div class="demo-basics-stack"><span class="demo-basics-row"><span class="demo-basics-person"><span class="ui-avatar" data-status="online">김</span><span><b>김설계</b><span>건축가</span></span></span><span class="ui-avatar-group"><span class="ui-avatar" data-tone="solid">이</span><span class="ui-avatar">박</span><span class="ui-avatar ui-tabular">+3</span></span></span><span class="demo-basics-row">${(
          [
            ['solid', '나'],
            ['tint-1', '도윤'],
            ['tint-4', '하은'],
            ['neutral', '외부'],
          ] as [string, string][]
        )
          .map(([tone, name]) => avatar({ type: 'name', size: 'm', tone }, name))
          .join('')}${avatar({ type: 'empty', size: 'm' })}</span></div>`,
    },
    {
      id: 'person',
      ko: '사람',
      en: 'Person',
      also: ['담당자', '사용자 칩', '이름표', '프로필 줄'],
      keywords: [
        '동그란 얼굴 옆에 이름',
        '이름 아래 역할',
        '담당자 표시',
        '여러 사람이 이름과 함께 나란히',
      ],
      use: '사람을 얼굴과 이름으로 보일 때. 자리가 있으면 역할도 붙인다. 표의 칸이나 한 줄 안에서는 옆으로(inline), 옆 메뉴의 발이나 댓글 머리에서는 이름 아래 역할로(stack). 여러 사람은 얼굴을 겹치지 않고 저마다 이름과 함께 나란히 둔다(ui-person-group).',
      diff: {
        avatar: '얼굴만이 아니라 이름이 함께',
        'collaborator-avatars': '겹친 얼굴 묶음이 아니라 이름이 다 보인다',
        chip: '누르는 것이 아니라 사람 표시',
      },
      props: { size: ['m', 's'], role: ['shown', 'hidden'], layout: ['inline', 'stack'] },
      labels: {
        role: '역할',
        shown: '보이기',
        hidden: '숨기기',
        layout: '놓임',
        inline: '옆으로',
        stack: '이름 아래 역할',
      },
      parts: {
        얼굴: 'avatar',
        '글 묶음': 'text',
        이름: 'name',
        역할: 'role',
        '여러 사람': 'group',
      },
      slots: { children: 'name', props: ['avatar', 'role'] },
      tokens: [
        'color/ink',
        'color/ink-3',
        'type/body',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
      ],
      render: (p) => person(p),
      /* one person with the role under the name, then two side by side, each with the name */
      stage: () =>
        `<div class="demo-basics-stack">${person({ layout: 'stack' })}<span class="ui-person-group">${person({ role: 'hidden' }, people[1])}${person({ role: 'hidden' }, people[2])}</span></div>`,
    },
    {
      id: 'logo',
      ko: '로고',
      en: 'Logo',
      also: ['회사 표시', '브랜드 마크', '파비콘'],
      keywords: ['모서리가 둥근 작은 네모 그림', '이름 첫 글자가 적힌 네모', '회사 이름 옆 그림'],
      use: '회사나 프로젝트를 작은 네모로 나타낼 때. 옆 메뉴의 아이콘 자리, 이름 옆, 화면 제목 옆에 크기만 바꿔 쓴다.',
      rules: [
        '사람은 동그라미(avatar), 회사와 프로젝트는 네모다.',
        '이름이 곁에 있으면 화면 읽기 프로그램이 건너뛰게 두고, 로고만 있으면 이름을 대체 글로 적는다.',
      ],
      diff: {
        avatar: '사람이 아니라 회사나 프로젝트',
        'logo-strip': '줄지어 보이는 것이 아니라 하나',
      },
      props: { type: ['letter', 'picture'], size: ['m', 's', 'l'] },
      labels: { letter: '첫 글자', picture: '그림' },
      parts: { 그림: 'picture' },
      slots: {},
      tokens: [
        'color/surface',
        'color/hover',
        'color/ink-2',
        'color/line',
        'type/title',
        'type/label',
        'type/small',
        'weight/title',
        'radius/s',
        'radius/m',
        'line/edge',
      ],
      render: (p) => logo(p),
      stage: () =>
        `<div class="demo-basics-stack">${(
          [
            ['l', 'picture', '한빛 설계'],
            ['m', 'letter', '나루 구조'],
            ['s', 'letter', '온뜰 조경'],
          ] as [string, string, string][]
        )
          .map(
            ([size, type, name]) =>
              `<span class="demo-basics-row" style="justify-content:flex-start">${logo({ size, type }, name)}${name}</span>`,
          )
          .join('')}</div>`,
    },
    {
      id: 'divider',
      ko: '디바이더',
      en: 'Divider',
      also: ['구분선', '세퍼레이터'],
      keywords: ['가르는 선', '가는 줄', '또는 이라고 적힌 선'],
      use: '덩어리 사이를 선으로 가를 때.',
      props: { orientation: ['horizontal', 'vertical'], type: ['plain', 'label'] },
      labels: { plain: '선만', label: '글과 함께' },
      tokens: ['color/ink-3', 'color/line', 'type/small', 'space/2', 'line/hair'],
      wide: true,
      render: (p) =>
        p.orientation === 'vertical'
          ? `<span class="demo-basics-row">평면<i ${attrs('divider', p)}></i>단면<i ${attrs('divider', p)}></i>입면</span>`
          : p.type === 'label'
            ? `<div ${attrs('divider', p)} role="separator">또는</div>`
            : `<hr ${attrs('divider', p)}>`,
      stage: () =>
        `<div class="demo-basics-stack"><span>위 묶음</span><hr class="ui-divider" data-orientation="horizontal"><span class="demo-basics-row" style="justify-content:flex-start">평면<i class="ui-divider" data-orientation="vertical"></i>단면<i class="ui-divider" data-orientation="vertical"></i>입면</span><div class="ui-divider" data-orientation="horizontal" data-type="label" role="separator">또는</div></div>`,
    },
    {
      id: 'icon',
      ko: '아이콘',
      en: 'Icon',
      also: ['선 아이콘', '픽토그램', '심볼'],
      keywords: [
        '작은 선 그림',
        '이름으로 찾는 그림',
        '돋보기 화살표 같은 표시',
        '글 옆 작은 그림',
      ],
      /* the drawing is chosen by its name; the names, with their Figma names, are the `icons` of catalog.json */
      use: '글이나 단추 옆에서 뜻을 더하는 작은 선 그림이 필요할 때.',
      diff: { avatar: '사람이 아니라 뜻', 'status-dot': '상태가 아니라 뜻, 색 없이' },
      props: { size: ['m', 's', 'l'] },
      labels: { size: '크기', m: '보통', s: '작게', l: '크게' },
      /* slots: none; the drawing is chosen by its name (UI.icon(name, size); the React Icon's `name`), one of the
         `icons` of catalog.json */
      slots: {},
      tokens: ['size/icon'],
      wide: true,
      render: (p) => icon('file', p.size),
      /* every icon with its name, in a frame that scrolls */
      stage: () =>
        `<ul class="demo-basics-icons" tabindex="0" aria-label="아이콘 ${Object.keys(UI.icons({})).length}개">${Object.keys(
          UI.icons({}),
        )
          .map((n) => `<li title="${n}">${icon(n)}<span>${n}</span></li>`)
          .join('')}</ul>`,
    },
    {
      id: 'tabular',
      ko: '숫자 폭 맞춤',
      en: 'Tabular figures',
      also: ['고정폭 숫자 클래스', 'tabular-nums', 'tnum'],
      keywords: [
        '숫자 줄 맞춤',
        '자릿수가 세로로 맞음',
        '목록이나 부가 정보의 숫자',
        '바뀌어도 흔들리지 않는 숫자',
      ],
      use: '표 밖에서도 숫자를 세로로 견주거나 바뀌는 수가 흔들리지 않게 할 때. 숫자를 담은 어느 요소에나 ui-tabular를 붙인다(React는 className). 오른쪽 맞춤 같은 자리는 배치가 정한다.',
      diff: {
        'tabular-numbers': '견본이 아니라 어느 요소에나 붙이는 클래스',
        table: '표가 아닌 곳의 숫자에도',
      },
      /* a usage, not a drawn part: a class any element carries, with no component of its own (React:
         className="ui-tabular"), and no role of its own to list */
      kind: 'term',
      tokens: [],
      /* the same figures without the class and with it, right-aligned, so the columns of digits can be compared */
      stage: () =>
        `<div class="demo-basics-figures"><figure><figcaption>그대로</figcaption>${tabularList(false)}</figure><figure><figcaption>ui-tabular</figcaption>${tabularList(true)}</figure></div>`,
    },
  ],
};

/* table-sort: a press on a header button sorts by that column; a second press reverses */
UI.part('table-sort', (el) => {
  const body = el.tBodies[0];
  on(el.tHead, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const th = b.closest('th'),
      i = th.cellIndex,
      dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    $$('th', el.tHead).forEach((x) => x.removeAttribute('aria-sort'));
    th.setAttribute('aria-sort', dir);
    const num = th.dataset.type === 'num';
    const rows = $$('tr', body).sort((a, c) => {
      const x = a.cells[i].textContent.trim(),
        y = c.cells[i].textContent.trim();
      const d = num ? x - y : x.localeCompare(y, 'ko');
      return dir === 'ascending' ? d : -d;
    });
    body.append(...rows);
  });
});

/* table-scroll: the frame says on which sides it has more to scroll to (data-scrolls="start end", empty for a
   table that fits), for the cue and for the heads that stay (scroll=page); it is read again as the frame scrolls and
   as it or its table changes size. What the keys reach comes out from behind names as wide as the longest */
UI.part('table-scroll', (el) => {
  const read = () => {
    const more = [
      el.scrollLeft > 1 ? 'start' : '',
      el.scrollLeft + el.clientWidth < el.scrollWidth - 1 ? 'end' : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (el.dataset.scrolls !== more) el.dataset.scrolls = more;
  };
  on(el, 'scroll', read, { passive: true });
  on(el, 'focusin', (e) => clearNames(el, e.target));
  wireStickyHead($('thead', el));
  if (typeof ResizeObserver !== 'undefined') {
    const seen = new ResizeObserver(read);
    seen.observe(el);
    if (el.firstElementChild) seen.observe(el.firstElementChild);
  }
  read();
});

/* avatar-picture: while the picture cannot be opened, the letter written after it stands in its place, read as the
   picture is */
UI.part('avatar-picture', (img) => {
  const letter = img.nextElementSibling as El | null;
  if (!letter) return;
  const show = (broken: boolean) => {
    img.hidden = broken;
    letter.hidden = !broken;
    letter.setAttribute('role', 'img');
    letter.setAttribute('aria-label', img.alt);
    letter.setAttribute('aria-hidden', String(!img.alt));
  };
  on(img, 'error', () => show(true));
  on(img, 'load', () => show(false));
  /* one that failed before this ran told nobody: it is opened again */
  if (img.complete && !img.naturalWidth) img.src = img.src;
});

/* chips: the cross removes an input chip; the dashed chip puts it back */
UI.part('chips', (el) => {
  const add = $('[data-type="add"]', el);
  let removed: El | null = null;
  on(el, 'click', (e) => {
    const x = e.target.closest('.ui-chip__remove');
    if (x) {
      removed = x.closest('.ui-chip') as El;
      removed.hidden = true;
      if (add) {
        add.hidden = false;
        add.focus();
      }
    }
    if (add && e.target.closest('[data-type="add"]') && removed) {
      removed.hidden = false;
      add.hidden = true;
      $('button', removed).focus();
    }
  });
});
