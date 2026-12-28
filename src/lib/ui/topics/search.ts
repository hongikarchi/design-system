/* Topic: 검색 (Search). Registry and behaviour; the look is in search.css.
   Every sample searches the same six drawings, so the parts can be compared.
   Parts named search-… belong to a sample only. */
import { UI, type Topic, type El, type Props } from '../ui';
import { suggestionRows, wireAutocomplete } from '../behaviours/search/autocomplete';
import { commandRows, wireCommandPalette } from '../behaviours/search/command-palette';
import { wireFilterChips } from '../behaviours/search/filter-chips';
import { markMatches } from '../behaviours/search/match';
import { wireRecentSearches } from '../behaviours/search/recent-searches';
import { wireSearchBar } from '../behaviours/search/search-bar';
import { wireSearchRow } from '../behaviours/search/search-row';
import { wireSearchScope } from '../behaviours/search/search-scope';
import { wireSortControl } from '../behaviours/search/sort-control';

const { icon, attrs, esc, $, $$, on } = UI;

const sheets = [
  { name: '배치도', code: 'A-001', kind: '배치', day: '12. 03.' },
  { name: '1층 평면도', code: 'A-101', kind: '평면', day: '12. 09.' },
  { name: '2층 평면도', code: 'A-102', kind: '평면', day: '12. 08.' },
  { name: '단면도', code: 'A-201', kind: '단면', day: '12. 10.' },
  { name: '입면도', code: 'A-301', kind: '입면', day: '12. 05.' },
  { name: '상세도', code: 'A-401', kind: '상세', day: '12. 01.' },
];
const places: Record<string, string[]> = {
  도면: sheets.map((s) => s.name),
  사진: ['모형 정면', '모형 평면', '현장 전경', '현장 북측', '재료 견본'],
  문서: ['설명서', '면적표'],
};
const scopes = ['전체', '도면', '사진', '문서'];
const recents = ['단면도', '1층 평면', 'A-301'];
const suggested: [string, string][] = [
  ['평면도', 'up'],
  ['단면', 'same'],
  ['1층', 'new'],
  ['상세', 'up'],
  ['입면', 'same'],
];
const sorts: [string, string][] = [
  ['recent', '최신순'],
  ['name', '이름순'],
  ['code', '번호순'],
];
const lines = ['1층 평면도를 고쳤습니다', '지붕 평면을 새로 올렸습니다', '단면과 평면 치수를 맞춤'];
const commands = [
  {
    group: '도면',
    label: '새 도면 만들기',
    glyph: 'plus',
    keys: 'Ctrl N',
    said: '새 도면을 만듭니다',
  },
  {
    group: '도면',
    label: '도면 내보내기',
    glyph: 'download',
    keys: 'Ctrl E',
    said: 'PDF로 내보냅니다',
  },
  { group: '도면', label: '도면 공유하기', glyph: 'share', keys: '', said: '공유 창을 엽니다' },
  { group: '이동', label: '설정 열기', glyph: 'settings', keys: 'Ctrl ,', said: '설정을 엽니다' },
  { group: '이동', label: '휴지통 보기', glyph: 'trash', keys: '', said: '휴지통을 엽니다' },
];

/* two of the same name, one in each project: only the id tells which is run */
const sameNames = [
  ['north', '증축 설계'],
  ['south', '주택 신축'],
].map(([id, group]) => ({
  id: id!,
  group: group!,
  label: '1층 평면도',
  glyph: 'file-text',
  keys: '',
  said: `${group}의 1층 평면도를 엽니다`,
}));

const has = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase());
const find = (q: string) => sheets.filter((s) => has(s.name + ' ' + s.code, q));
const typed = (input: El) => input.dispatchEvent(new Event('input', { bubbles: true }));

/* the search bar; every other part of this topic is built on it */
const bar = (o: Props = {}) => {
  const {
    state = 'default',
    shape = 'box',
    value = '',
    placeholder = '도면 찾기',
    label = placeholder,
    type = 'search',
    more = '',
    landmark = false,
  } = o;
  return `<div ${attrs('search-bar', { state, shape })} data-ui="search-bar"${landmark ? ' role="search"' : ''}>${icon('search')}<input class="ui-input" type="${type}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}" value="${esc(value)}" autocomplete="off" spellcheck="false"${state === 'disabled' ? ' disabled' : ''}${more ? ' ' + more : ''}><output class="ui-search-bar__count"></output><button type="button" class="ui-search-bar__clear" aria-label="지우기"${value && state !== 'disabled' ? '' : ' hidden'}>${icon('close', 's')}</button></div>`;
};
const rows = (list: Props[], key = 'code') =>
  list
    .map(
      (s) =>
        `<li><span>${esc(s.name)}</span><i${key === 'code' ? ' class="ui-mono"' : ''}>${s[key]}</i></li>`,
    )
    .join('');

const suggestions = (q: string) => find(q).map((s) => ({ name: s.name, meta: s.code }));
const noSheet = '맞는 도면이 없습니다';
const autocomplete = (p: Props, o: Props = {}) => {
  const id = UI.uid('ac'),
    open = p.expanded === 'true';
  const value = o.value !== undefined ? o.value : p.state === 'empty' ? '창호' : open ? '면' : '';
  return `<div ${attrs('autocomplete', p)} data-ui="autocomplete">${bar({ value, type: 'text', placeholder: '도면 이름', more: `role="combobox" aria-expanded="${open}" aria-controls="${id}" aria-autocomplete="list"` })}<ul class="ui-float" id="${id}" role="listbox" aria-label="맞는 도면"${open ? ' data-static' : ' hidden'}>${suggestionRows(suggestions(value), value, id, noSheet)}</ul></div>`;
};

const recent = (p: Props, terms = recents) => {
  const none = p.state === 'empty';
  const item = (t: string) =>
    p.type === 'chips'
      ? `<li><span class="ui-chip" data-type="input"><button type="button" class="ui-recent-searches__term" data-term>${esc(t)}</button><button type="button" class="ui-chip__remove" data-remove aria-label="${esc(t)} 지우기">${icon('close', 's')}</button></span></li>`
      : `<li><button type="button" class="ui-recent-searches__term" data-term>${icon('history', 's')}<span>${esc(t)}</span></button><button type="button" class="ui-recent-searches__remove" data-remove aria-label="${esc(t)} 지우기">${icon('close', 's')}</button></li>`;
  return `<div ${attrs('recent-searches', p)} data-ui="recent-searches"><div class="ui-recent-searches__head"><span class="ui-label">최근 검색어</span><button type="button" class="ui-recent-searches__clear"${none ? ' hidden' : ''}>전체 삭제</button></div><ul class="ui-recent-searches__list">${none ? '' : terms.map(item).join('')}</ul><p class="ui-recent-searches__none"${none ? '' : ' hidden'}>최근 검색어가 없습니다</p></div>`;
};

const suggest = (p: Props, label = true) =>
  `<div ${attrs('suggested-searches', p)}>${label ? '<span class="ui-label">추천 검색어</span>' : ''}${
    p.type === 'ranked'
      ? `<ol class="ui-suggested-searches__list">${suggested.map(([t, trend], i) => `<li><button type="button" class="ui-suggested-searches__term" data-term="${t}"><i>${i + 1}</i><span>${t}</span>${trend === 'up' ? icon('arrow-up', 's') : trend === 'new' ? '<em>새로</em>' : icon('minus', 's')}</button></li>`).join('')}</ol>`
      : `<ul class="ui-suggested-searches__list" aria-label="추천 검색어">${suggested.map(([t]) => `<li><button type="button" class="ui-chip ui-suggested-searches__term" data-term="${t}">${t}</button></li>`).join('')}</ul>`
  }</div>`;

const filterChips = (
  p: Props,
  kinds = ['평면', '단면', '입면', '배치', '상세'],
  picked = ['평면'],
) =>
  `<div ${attrs('filter-chips', p)} role="group" aria-label="도면 종류" data-ui="filter-chips">${kinds.map((k) => `<button type="button" class="ui-chip" data-type="filter" data-value="${k}" aria-pressed="${picked.includes(k)}">${k}</button>`).join('')}<button type="button" class="ui-filter-chips__clear"${picked.length ? '' : ' hidden'}>지우기</button></div>`;

/* the filters and the search in one row; the search is a button until it is pressed */
const searchRow = (p: Props, kinds?: string[], picked?: string[]) =>
  `<div ${attrs('search-row', p)} data-ui="search-row"><div class="ui-search-row__filters">${filterChips({ selection: 'multi', overflow: 'scroll' }, kinds, picked)}</div><span class="ui-tooltip-anchor"><button type="button" class="ui-button ui-search-row__open" data-variant="ghost" data-size="m" data-icon="only" aria-label="도면 찾기">${icon('search')}</button><span class="ui-tooltip" data-side="left" aria-hidden="true">도면 찾기</span></span>${bar({ value: p.expanded === 'true' ? '평면' : '', landmark: true })}</div>`;

/* overflow columns: status counts, and before them a chip that carries a number of its own, all in the small size.
   Where the place is narrow each is a tile: the sign and the number over the name (search.css) */
const statusColumns = (p: Props) =>
  `<div ${attrs('filter-chips', p)} role="group" aria-label="상태로 거르기" data-ui="filter-chips"><button type="button" ${attrs('chip', { type: 'filter', selected: 'false', state: 'default', size: 's' })} data-value="all" aria-pressed="false"><span class="ui-chip__label">전체</span><span class="ui-chip__count">${UI.countWords(28)}</span></button>${(
    [
      ['doing', 12],
      ['review', 3],
      ['blocked', 1],
      ['closed', 12],
    ] as const
  )
    .map(([status, n]) =>
      UI.statusCount(status, n, { size: 's', selected: String(status === 'doing') }),
    )
    .join('')}</div>`;

const sortControl = (p: Props, o: Props = {}) => {
  const open = p.expanded === 'true',
    cur = o.value || 'recent';
  return `<div ${attrs('sort-control', p)}${open ? '' : ' data-ui="menu sort-control"'} data-value="${cur}"><button type="button" class="ui-button ui-sort-control__button" data-variant="secondary" data-size="${p.size || 'm'}" aria-haspopup="menu" aria-expanded="${open}">${icon('arrow-up-down')}<span class="ui-sort-control__value">${sorts.find((s) => s[0] === cur)![1]}</span>${icon('chevron-down', 's')}</button><div class="ui-float" role="menu" aria-label="정렬 기준"${o.align ? ` data-align="${o.align}"` : ''}${open ? ' data-static' : ' hidden'}>${sorts.map(([v, t]) => `<button type="button" class="ui-opt" role="menuitemradio" aria-checked="${v === cur}" data-value="${v}">${t}</button>`).join('')}</div></div>`;
};
const sorted = (by: string) =>
  [...sheets].sort((a, b) =>
    by === 'recent'
      ? b.day.localeCompare(a.day)
      : by === 'name'
        ? a.name.localeCompare(b.name, 'ko')
        : a.code.localeCompare(b.code),
  );

/* the rows of the large size: a sign, a category's tag, two lines and what ends them */
const foundLarge = (id: string, q: string) => {
  const row = (n: number, lead: string, label: string, note: string, end: string) =>
    `<div class="ui-opt" role="option" id="${id}-${n}" aria-selected="${n === 0}" data-active="${n === 0}">${lead}<span class="ui-command-palette__text"><b>${markMatches(label, q)}</b>${note ? `<span class="ui-command-palette__note">${markMatches(note, q)}</span>` : ''}</span><span class="ui-command-palette__end">${end}</span></div>`;
  const group = (label: string, rows: string[]) =>
    `<div role="group" aria-label="${label}"><p class="ui-command-palette__group" role="presentation">${label}<span class="ui-command-palette__count">${UI.countWords(rows.length)}</span></p>${rows.join('')}</div>`;
  const lead = (status: string, category: string, word: string) =>
    UI.statusTag(status, '', 'sign', 'pie') +
    UI.tag('neutral', word, 'auto', 'quiet', { category, width: 'even' });
  return (
    group('작업', [
      row(
        0,
        lead('doing', '1', '설계'),
        '1층 창호 도면',
        '창호 상세를 도면에 옮기기',
        '2026.12.18',
      ),
      row(1, lead('ask', '5', '시공'), '창호 견적 비교', '세 곳 가운데 하나 고르기', '2026.12.22'),
    ]) + group('자료', [row(2, icon('file-text'), '창호 일람표', '', 'PDF')])
  );
};
const findCommands = (q: string) => commands.filter((c) => has(c.label + ' ' + c.group, q));
const findSame = (q: string) => sameNames.filter((c) => has(c.label + ' ' + c.group, q));
/* what the program has itself is there at once; the files come later, and the mail is not to be had */
const slowRows = (q: string, id: string, come: boolean) =>
  commandRows(
    [
      ...findCommands(q),
      ...(come && has('도면 목록 자료', q)
        ? [
            {
              id: 'list',
              group: '자료',
              label: '도면 목록',
              glyph: 'file-text',
              keys: '',
              said: '도면 목록을 엽니다',
            },
          ]
        : []),
    ],
    q,
    id,
    [
      ...(come ? [] : [{ group: '자료', status: 'searching' as const }]),
      { group: '메일', status: 'failed' },
    ],
  );
/* the mail could not be had, and can be asked for again: it comes then */
const retryRows = (q: string, id: string, mail: 'failed' | 'searching' | 'come') =>
  commandRows(
    [
      ...findCommands(q),
      ...(mail === 'come' && has('도면 보냅니다 메일', q)
        ? [
            {
              id: 'mail',
              group: '메일',
              label: '도면 보냅니다',
              glyph: 'mail',
              keys: '',
              said: '메일을 엽니다',
            },
          ]
        : []),
    ],
    q,
    id,
    mail === 'come' ? [] : [{ group: '메일', status: mail, retry: true }],
  );
const palette = ({ size, ...p }: Props, dialogId?: string) => {
  const id = UI.uid('cmd'),
    q =
      p.state === 'filtered' || p.state === 'searching' || p.state === 'retry'
        ? '도면'
        : p.state === 'empty'
          ? '인쇄'
          : p.state === 'same-name'
            ? '평면'
            : '';
  const found =
    p.state === 'searching'
      ? slowRows(q, id, false)
      : p.state === 'retry'
        ? retryRows(q, id, 'failed')
        : commandRows((p.state === 'same-name' ? findSame : findCommands)(q), q, id);
  const inner = `<div class="ui-command-palette__field">${icon('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="${id}" aria-autocomplete="list" aria-label="명령 찾기" placeholder="할 일 찾기" value="${q}" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="ui-command-palette__list" id="${id}" role="listbox" aria-label="명령">${found}</div><div class="ui-command-palette__foot"><span><kbd>↑</kbd><kbd>↓</kbd>이동</span><span><kbd>Enter</kbd>실행</span></div><p class="ui-vh" role="status">${p.state === 'searching' ? '자료: 찾는 중, 메일: 찾지 못했습니다' : p.state === 'retry' ? '메일: 찾지 못했습니다' : ''}</p>`;
  if (size === 'l')
    return `<div ${attrs('command-palette', { ...p, size }, 'ui-layer')} data-static role="dialog" aria-label="찾기" data-ui="command-palette"><div class="ui-command-palette__field">${icon('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="${id}" aria-autocomplete="list" aria-label="찾기" placeholder="작업, 자료" value="창호" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="ui-command-palette__list" id="${id}" role="listbox" aria-label="찾은 것">${foundLarge(id, '창호')}</div><p class="ui-vh" role="status"></p></div>`;
  return dialogId
    ? `<dialog class="ui-layer ui-command-palette" id="${dialogId}" aria-label="명령 찾기" data-ui="command-palette">${inner}</dialog>`
    : `<div ${attrs('command-palette', p, 'ui-layer')} data-static role="dialog" aria-label="명령 찾기" data-ui="command-palette">${inner}</div>`;
};

const count = (scope: string, q: string) =>
  (scope === '전체' ? Object.values(places).flat() : places[scope]!).filter((t) => has(t, q))
    .length;
const scopeTabs = (cur: string) =>
  `<div class="ui-search-scope__tabs" role="radiogroup" aria-label="찾을 곳" data-ui="radios">${scopes.map((s) => `<button type="button" role="radio" aria-checked="${s === cur}" tabindex="${s === cur ? 0 : -1}" data-value="${s}">${s}<i>${count(s, '')}</i></button>`).join('')}</div>`;
const searchScope = (p: Props, both?: boolean) => {
  const cur = '도면';
  const menu = `<div class="ui-search-scope__menu" data-ui="menu"><button type="button" class="ui-search-scope__button" aria-haspopup="menu" aria-expanded="false" aria-label="찾을 곳: ${cur}"><span>${cur}</span>${icon('chevron-down', 's')}</button><div class="ui-float" role="menu" aria-label="찾을 곳" hidden>${scopes.map((s) => `<button type="button" class="ui-opt" role="menuitemradio" aria-checked="${s === cur}" data-value="${s}">${s}</button>`).join('')}</div></div>`;
  const field = bar({ placeholder: `${cur}에서 찾기`, label: '찾을 말' });
  return `<div ${attrs('search-scope', p)} data-ui="search-scope" data-scope="${cur}">${p.type === 'tabs' && !both ? field + scopeTabs(cur) : `<div class="ui-search-scope__row">${menu}${field}</div>${both ? scopeTabs(cur) : ''}`}</div>`;
};

export const search: Topic = {
  id: 'search',
  ko: '검색',
  en: 'Search',
  group: 'parts',
  note: '찾고, 거르고, 순서를 바꾸는 것',
  items: [
    {
      id: 'search-bar',
      ko: '검색창',
      en: 'Search bar',
      also: ['서치바', '검색 필드', '검색 상자'],
      keywords: [
        '돋보기가 있는 입력 칸',
        '찾는 칸',
        '엑스로 지우는 칸',
        '글자를 치면 목록이 걸러짐',
      ],
      use: '이름을 쳐서 목록에서 찾을 때.',
      diff: { autocomplete: '후보 목록 없이 칸만 있다', 'text-field': '돋보기와 지우기가 붙는다' },
      props: { state: ['default', 'hover', 'focus', 'filled', 'disabled'], shape: ['box', 'pill'] },
      labels: { filled: '글자 있음', box: '네모', pill: '알약' },
      parts: {
        돋보기: 'search-icon',
        입력: 'input',
        '결과 수': 'result-count',
        지우기: 'clear-button',
      },
      slots: { props: ['result-count'] },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'type/small',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        bar({
          state: p.state,
          shape: p.shape,
          value: p.state === 'filled' ? '평면' : '',
          landmark: true,
        }),
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-filter">${bar({ landmark: true })}<ul class="demo-search-rows">${rows(sheets)}</ul></div>`,
    },
    {
      id: 'autocomplete',
      ko: '자동완성',
      en: 'Autocomplete',
      also: ['서제스트', '타입어헤드', '검색어 자동완성', '콤보박스'],
      keywords: [
        '치는 동안 아래에 뜨는 목록',
        '글자를 치면 후보가 나옴',
        '친 글자가 굵게 보임',
        '화살표로 고르는 후보',
      ],
      use: '치는 동안 맞는 후보를 보여 줄 때.',
      diff: {
        'search-bar': '치는 동안 후보 목록이 뜬다',
        select: '글자를 쳐서 후보를 좁힌다',
        'suggested-searches': '친 글자에 맞춰 바뀐다',
      },
      props: { expanded: ['false', 'true'], state: ['default', 'empty'] },
      labels: { empty: '맞는 것 없음' },
      parts: { 입력: 'input', '후보 목록': 'listbox', 후보: 'option', '친 글자': 'typed-part' },
      tokens: [
        'color/hover',
        'color/ink-2',
        'color/ink-3',
        'type/body',
        'type/small',
        'font/mono',
        'space/1',
        'space/4',
      ],
      wide: true,
      render: (p) => autocomplete(p),
      stage: () =>
        `<div class="demo-search-peek" data-ui="search-peek">${autocomplete({ expanded: 'false', state: 'default' }, { value: '면' })}</div>`,
    },
    {
      id: 'recent-searches',
      ko: '최근 검색어',
      en: 'Recent searches',
      also: ['검색 기록', '최근 검색'],
      keywords: [
        '시계 아이콘이 붙은 지난 검색어',
        '전에 찾은 말 목록',
        '엑스로 하나씩 지움',
        '전체 삭제',
      ],
      use: '전에 찾은 말을 다시 누르게 할 때.',
      diff: { 'suggested-searches': '내가 전에 찾은 말이다' },
      props: { type: ['list', 'chips'], state: ['default', 'empty'] },
      labels: { list: '줄', chips: '칩', empty: '기록 없음' },
      parts: { 머리: 'header', 검색어: 'term', 지우기: 'remove', '전체 삭제': 'clear-all' },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'type/body',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/4',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      wide: true,
      render: (p) => recent(p),
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-recent">${recent({ type: 'list', state: 'default' }, recents.slice(0, 2))}</div>`,
    },
    {
      id: 'suggested-searches',
      ko: '추천 검색어',
      en: 'Suggested searches',
      also: ['인기 검색어', '연관 검색어', '검색어 제안'],
      keywords: ['칩으로 늘어선 추천 말', '많이 찾는 말', '누르면 바로 검색', '순위가 붙은 검색어'],
      use: '무엇을 찾을지 모를 때 먼저 권할 때.',
      diff: {
        'recent-searches': '내 기록이 아니라 권하는 말',
        autocomplete: '치기 전에 미리 보인다',
      },
      props: { type: ['chips', 'ranked'] },
      labels: { chips: '칩', ranked: '순위' },
      parts: { 제목: 'title', 검색어: 'term', 순위: 'rank', 오르내림: 'trend' },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink-2',
        'color/ink-3',
        'type/body',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      wide: true,
      render: (p) => suggest(p),
      stage: () =>
        `<div class="demo-search-stack" style="gap:var(--space-2)" data-ui="search-suggest">${bar()}${suggest({ type: 'chips' }, false)}</div>`,
    },
    {
      id: 'filter-chips',
      ko: '필터 칩',
      en: 'Filter chips',
      also: ['칩 필터', '필터 바', '퀵 필터'],
      keywords: [
        '목록 위에 늘어선 알약 단추',
        '누르면 조건이 켜짐',
        '결과 수가 바뀜',
        '여러 개 켜고 끄기',
      ],
      use: '조건을 눌러 목록을 바로 거를 때. 좁은 자리에서는 같은 너비 칸으로 세울 수 있다.',
      diff: {
        chip: '칩 여러 개로 목록을 거른다',
        tag: '눌러서 조건을 켜고 끈다',
        badge: '수가 아니라 조건',
        'sort-control': '순서가 아니라 수를 줄인다',
        'status-count': '상태별 개수가 붙은 칸, 상태만 거른다',
      },
      props: { selection: ['multi', 'single'], overflow: ['wrap', 'scroll', 'columns'] },
      labels: {
        selection: '고르기',
        multi: '여러 개',
        single: '하나만',
        overflow: '넘칠 때',
        wrap: '줄바꿈',
        scroll: '옆으로 밀기',
        columns: '좁으면 같은 너비 칸',
      },
      parts: { 칩: 'chip', 지우기: 'clear-all', '결과 수': 'result-count' },
      slots: { children: 'chip' },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'motion/fast',
      ],
      wide: true,
      render: (p) => (p.overflow === 'columns' ? statusColumns(p) : filterChips(p)),
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-facets"><div class="demo-search-bar">${filterChips({ selection: 'multi', overflow: 'wrap' }, ['평면', '단면', '입면'], [])}<output class="demo-search-count">6건</output></div><ul class="demo-search-rows">${rows(sheets)}</ul></div>`,
    },
    {
      id: 'sort-control',
      ko: '정렬',
      en: 'Sort control',
      also: ['정렬 메뉴', '소트', '정렬 기준'],
      keywords: [
        '최신순 이름순 고르는 단추',
        '위아래 화살표 단추',
        '순서 바꾸기',
        '목록 오른쪽 위 작은 메뉴',
      ],
      use: '같은 목록의 순서만 바꿀 때.',
      diff: {
        'filter-chips': '줄이지 않고 순서만 바꾼다',
        select: '값이 아니라 목록 순서를 정한다',
        'sort-indicator': '표 머리줄 밖에 따로 있다',
      },
      props: { expanded: ['false', 'true'], size: ['m', 's'] },
      parts: { 단추: 'button', '지금 기준': 'current-value', 메뉴: 'menu', 기준: 'option' },
      slots: {},
      tokens: ['color/hover', 'color/ink-3', 'type/body', 'space/1', 'motion/fast'],
      render: (p) => sortControl(p),
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-sort"><div class="demo-search-bar"><span class="ui-label">도면 6장</span>${sortControl({ expanded: 'false', size: 's' }, { align: 'end' })}</div><ul class="demo-search-rows">${rows(sorted('recent'), 'day')}</ul></div>`,
    },
    {
      id: 'search-row',
      ko: '검색 줄',
      en: 'Search row',
      also: ['펼치는 검색', '접히는 검색', '필터와 검색 줄', 'expandable search'],
      keywords: [
        '돋보기 단추를 누르면 칸이 됨',
        '줄 전체를 차지하는 검색',
        '필터 옆 돋보기',
        '휴대폰에서 필터와 검색을 한 줄에',
      ],
      use: '목록 위 한 줄에 필터와 검색을 함께 둘 때. 검색은 돋보기 단추로 있다가 누르면 줄을 차지한다. 닫힌 줄의 칸은 보이지 않아 초점을 받지 않으므로 React의 autoFocus와 ref.focus()로는 열리지 않는다: 돋보기 단추를 click()으로 누른다. 줄을 닫는 Esc는 React의 onKeyDown에 오지 않는다.',
      diff: {
        'search-bar': '평소에는 단추이고, 누르면 칸이 된다',
        'filter-chips': '검색이 같은 줄에 함께 있다',
      },
      props: { expanded: ['false', 'true'] },
      parts: { 필터: 'filters', 돋보기: 'search-button', 검색창: 'search-bar' },
      slots: { children: 'filter-chips' },
      needs: ['feedback'],
      tokens: ['space/2', 'size/control', 'size/hit-touch', 'motion/fast', 'motion/ease'],
      wide: true,
      render: (p) => searchRow(p),
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-line">${searchRow({ expanded: 'false' }, undefined, [])}<ul class="demo-search-rows">${rows(sheets)}</ul></div>`,
    },
    {
      id: 'match-highlight',
      ko: '검색어 강조',
      en: 'Match highlight',
      also: ['검색어 하이라이트', '키워드 강조', '매치 하이라이트'],
      keywords: [
        '찾은 글자에 형광펜',
        '맞는 부분만 굵게',
        '결과에서 색칠된 글자',
        '찾은 말에 밑줄',
      ],
      use: '찾은 말이 어디 있는지 보일 때.',
      diff: { highlight: '찾은 말에만 저절로 칠해진다' },
      props: { type: ['mark', 'bold', 'underline'] },
      labels: { mark: '형광펜', bold: '굵게', underline: '밑줄' },
      tokens: ['color/pen', 'color/ink', 'weight/title', 'radius/s'],
      render: (p) => `<span>${markMatches('1층 평면도', '평면', p.type)}</span>`,
      stage: () =>
        `<div class="demo-search-stack" data-ui="search-mark">${bar({ value: '평면', placeholder: '찾을 말' })}<ul class="demo-search-rows">${lines.map((t) => `<li><span>${markMatches(t, '평면')}</span></li>`).join('')}</ul></div>`,
    },
    {
      id: 'command-palette',
      ko: '커맨드 팔레트',
      en: 'Command palette',
      also: ['명령 팔레트', '커맨드 K', '빠른 실행', '스포트라이트'],
      keywords: [
        '화면 가운데 뜨는 명령 목록',
        '글자를 쳐서 기능 실행',
        '단축키가 옆에 적힌 목록',
        'Ctrl K로 뜨는 검색 창',
      ],
      use: '키보드로 기능을 찾아 실행할 때.',
      diff: {
        'search-bar': '내용이 아니라 할 일을 찾는다',
        modal: '찾는 칸과 명령 목록만 있다',
        autocomplete: '화면 가운데 창으로 뜬다',
      },
      props: {
        size: ['m', 'l'],
        state: ['default', 'filtered', 'empty', 'searching', 'retry', 'same-name'],
      },
      labels: {
        searching: '한 묶음은 찾는 중, 한 묶음은 찾지 못함',
        retry: '찾지 못한 묶음을 다시 시도',
        'same-name': '이름이 같은 둘, 번호로 고름',
        size: '크기',
        m: '명령 찾기',
        l: '전체에서 찾기, 두 줄짜리 줄',
        filtered: '거른 뒤',
        empty: '맞는 것 없음',
      },
      parts: {
        '찾는 칸': 'input',
        '묶음 이름': 'group-label',
        명령: 'command',
        단축키: 'shortcut',
        '둘째 줄': 'note',
        '줄 끝': 'end',
        '찾는 중, 찾지 못함': 'status',
        발: 'footer-hint',
      },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/input-touch',
        'type/label',
        'type/small',
        'type/heading',
        'weight/control',
        'font/sans',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'space/5',
        'size/control',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'radius/l',
        'line/hair',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) => palette(p),
      stage: () => {
        const id = UI.uid('palette'),
          c = commands;
        return `<button type="button" class="demo-search-palette" data-open="#${id}" aria-haspopup="dialog" aria-label="커맨드 팔레트 열기"><span class="ui-layer ui-command-palette" data-static aria-hidden="true"><span class="ui-command-palette__field">${icon('search')}<span class="ui-command-palette__hint">할 일 찾기</span><kbd>Esc</kbd></span><span class="ui-command-palette__list">${[c[0]!, c[1]!].map((x, i) => `<span class="ui-opt"${i === 0 ? ' data-active="true"' : ''}>${icon(x.glyph)}<span>${x.label}</span></span>`).join('')}</span></span></button>${palette({ state: 'default' }, id)}`;
      },
    },
    {
      id: 'search-scope',
      ko: '검색 범위',
      en: 'Search scope',
      also: ['스코프', '범위 선택', '검색 대상', '검색 탭'],
      keywords: [
        '어디에서 찾을지 고르는 단추',
        '검색창 앞에 붙은 작은 메뉴',
        '전체 도면 사진 가운데 고르기',
        '찾는 곳 바꾸기',
      ],
      use: '어디에서 찾을지 먼저 고르게 할 때.',
      diff: {
        'filter-chips': '결과가 아니라 찾을 곳을 고른다',
        'top-tabs': '화면이 아니라 찾을 곳을 바꾼다',
      },
      props: { type: ['prefix', 'tabs'] },
      labels: { prefix: '칸 앞 메뉴', tabs: '칸 아래 탭' },
      parts: {
        '범위 단추': 'scope-button',
        '범위 메뉴': 'scope-menu',
        입력: 'input',
        '범위 탭': 'scope-tabs',
        건수: 'count',
      },
      tokens: [
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'type/body',
        'type/small',
        'weight/body',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/control',
        'size/hit-touch',
        'radius/s',
        'line/hair',
        'line/edge',
        'line/strong',
        'motion/fast',
      ],
      wide: true,
      render: (p) => searchScope(p),
      stage: () => searchScope({ type: 'prefix' }, true),
    },
  ],
};

UI.part('search-bar', wireSearchBar);

/* the rows and the numbers in the HTML stay until something is typed */
const keep = (el: El, wire: () => void) => {
  const own = $$('[role=listbox], .ui-search-scope__tabs i', el).map(
    (x) => [x, [...x.childNodes]] as const,
  );
  wire();
  own.forEach(([x, was]) => x.replaceChildren(...was));
};

UI.part('autocomplete', (el) =>
  keep(el, () => wireAutocomplete(el, { find: suggestions, none: noSheet })),
);

UI.part('recent-searches', (el) =>
  wireRecentSearches(el, { say: (text, opt) => UI.snackbar(text, opt) }),
);

UI.part('filter-chips', wireFilterChips);

UI.part('sort-control', wireSortControl);

/* a command says what it did */
const ranCommand = (row: El) => row.dataset.said && UI.toast(row.dataset.said);
UI.part('command-palette', (el) => {
  const state = el.dataset.state;
  if (state !== 'searching' && state !== 'retry')
    return keep(el, () =>
      wireCommandPalette(el, {
        find: state === 'same-name' ? findSame : findCommands,
        onRun: ranCommand,
      }),
    );
  /* a page that asks elsewhere: it writes the rows itself, and again when the rest has come */
  const input = $('input', el),
    list = $('[role=listbox]', el);
  let rest: ReturnType<typeof setTimeout>;
  if (state === 'retry') {
    const show = (mail: 'failed' | 'searching' | 'come') =>
      (list.innerHTML = retryRows(input.value, list.id, mail));
    on(input, 'input', () => {
      clearTimeout(rest);
      show('failed');
    });
    return wireCommandPalette(el, {
      onRun: ranCommand,
      onRetry: () => {
        show('searching');
        rest = setTimeout(show, 1500, 'come');
      },
    });
  }
  const write = (come: boolean) => (list.innerHTML = slowRows(input.value, list.id, come));
  on(input, 'input', () => {
    write(false);
    clearTimeout(rest);
    rest = setTimeout(write, 1500, true);
  });
  wireCommandPalette(el, { onRun: ranCommand });
});

UI.part('search-row', wireSearchRow);

UI.part('search-scope', (el) => keep(el, () => wireSearchScope(el, { count })));

/* ---------- sample-only parts ---------- */

/* search-filter: the rows under the search bar follow what is typed */
UI.part('search-filter', (el) => {
  const input = $('input', el),
    list = $('.demo-search-rows', el),
    out = $('.ui-search-bar__count', el);
  on(input, 'input', () => {
    const q = input.value.trim(),
      found = find(q);
    list.innerHTML = found.length ? rows(found) : '<li data-none>맞는 도면이 없습니다</li>';
    out.textContent = q ? `${found.length}건` : '';
  });
});

/* search-peek: while the list is closed the cell shows its top as a still piece */
UI.part('search-peek', (el) => {
  const list = $('[role=listbox]', el),
    input = $('input', el);
  const sync = () => {
    list.inert = list.hidden as boolean;
    el.dataset.expanded = String(!list.hidden);
  };
  new MutationObserver(sync).observe(list, { attributes: true, attributeFilter: ['hidden'] });
  on(el, 'click', (e) => {
    if (list.hidden && !e.target.closest('.ui-search-bar')) {
      input.focus();
      input.click();
    }
  });
  sync();
});

/* search-recent: says what a pressed term would do */
UI.part('search-recent', (el) =>
  on(el, 'ui-pick', (e) => UI.toast(`'${e.detail}'(으)로 다시 찾습니다`)),
);

/* search-suggest: a pressed term goes into the field and the field shows how many it finds */
UI.part('search-suggest', (el) => {
  const input = $('input', el),
    out = $('.ui-search-bar__count', el);
  on(input, 'input', () => {
    const q = input.value.trim();
    out.textContent = q ? `${find(q).length}건` : '';
  });
  on(el, 'click', (e) => {
    const t = e.target.closest('[data-term]');
    if (!t) return;
    input.value = t.dataset.term;
    typed(input);
    input.focus();
  });
});

/* search-facets: the chips cut the rows down and the count follows */
UI.part('search-facets', (el) => {
  const list = $('.demo-search-rows', el),
    out = $('.demo-search-count', el);
  on(el, 'ui-filter', (e) => {
    const found = e.detail.length ? sheets.filter((s) => e.detail.includes(s.kind)) : sheets;
    list.innerHTML = rows(found);
    out.textContent = `${found.length}건`;
  });
});

/* search-line: the rows follow the chips and the word together */
UI.part('search-line', (el) => {
  const input = $('input', el);
  let kinds: string[] = [];
  const draw = () => {
    const q = input.value.trim(),
      found = find(q).filter((s) => !kinds.length || kinds.includes(s.kind));
    $('.demo-search-rows', el).innerHTML = found.length
      ? rows(found)
      : '<li data-none>맞는 도면이 없습니다</li>';
    $('.ui-search-bar__count', el).textContent = q ? `${found.length}건` : '';
  };
  on(input, 'input', draw);
  on(el, 'ui-filter', (e) => {
    kinds = e.detail;
    draw();
  });
});

/* search-sort: the same rows in the chosen order */
UI.part('search-sort', (el) =>
  on(el, 'ui-sort', (e) => {
    $('.demo-search-rows', el).innerHTML = rows(
      sorted(e.detail),
      e.detail === 'recent' ? 'day' : 'code',
    );
  }),
);

/* search-mark: the highlight moves as the query changes; lines without it go quiet */
UI.part('search-mark', (el) => {
  const input = $('input', el),
    list = $('.demo-search-rows', el),
    out = $('.ui-search-bar__count', el);
  const draw = () => {
    const q = input.value.trim();
    list.innerHTML = lines
      .map((t) => `<li data-dim="${!!q && !has(t, q)}"><span>${markMatches(t, q)}</span></li>`)
      .join('');
    out.textContent = q ? `${$$('mark', list).length}곳` : '';
  };
  on(input, 'input', draw);
  draw();
});
