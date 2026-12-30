/* Topic: 목록 보기 (List views). Registry and behaviour; the look is in list-views.css.
   Ways to lay out many things of one kind: rows, tiles, columns by state, a line in time, a tree.
   The rows, the table head and the tree are drawn the way the office's desktop tool draws its file
   list, its tables and its layer tree. Every sample is a piece of a screen and works when pressed. */
import { UI, type Topic, type El, type Props } from '../ui';
import { wireCarousel } from '../behaviours/list-views/carousel';
import { wireChecklist } from '../behaviours/list-views/checklist';
import { wireConsentList } from '../behaviours/list-views/consent-list';
import { wireDependencyMap } from '../behaviours/list-views/dependency-map';
import { wireGroupedList } from '../behaviours/list-views/grouped-list';
import { wireTreeView } from '../behaviours/list-views/tree-view';
import { after, before, chainOf, corner, mapOf, type DependencyLink } from '../dependency';
import { numberDay } from '../days';

const { icon, attrs, pic, $, $$, on } = UI;

const files: [string, string, string, string][] = [
  ['배치도', 'A-001', '12.03', 'site'],
  ['1층 평면도', 'A-101', '12.05', 'plan'],
  ['종단면도', 'A-201', '12.08', 'section'],
  ['2층 평면도', 'A-102', '12.09', 'plan'],
  ['정면도', 'A-301', '12.10', 'section'],
  ['현장 사진', 'P-014', '12.10', 'site'],
];
const forced = (i: number, p: Props) =>
  i === 1 && p.state && p.state !== 'default' ? ` data-state="${p.state}"` : '';

/* list view: a head of column names, then one row per thing */
const listView = (
  p: Props,
  n = 3,
) => `<div ${attrs('list-view', p)} data-ui="pick" data-current="true">
    <div class="ui-list-view__head" aria-hidden="true"><span>이름</span><span>번호</span><span>고친 날</span></div>
    ${files
      .slice(0, n)
      .map(
        (f, i) =>
          `<button type="button" class="ui-list-view__row" data-pick${forced(i, p)}>${icon('file')}<span class="ui-list-view__name">${f[0]}</span><span class="ui-list-view__no">${f[1]}</span><span class="ui-list-view__date">${f[2]}</span></button>`,
      )
      .join('')}</div>`;

/* grid view: the same things as tiles of one size. menu=true and edge=picture are written on the root only then. With
   menus each tile stands in a cell with its menu's button beside it, over the picture; the menu opens in the top layer
   (mi-pop, menu-icons.ts) */
const tileMenu = (t: string, id = UI.uid('tile-menu')) =>
  `<span class="ui-grid-view__menu" data-ui="mi-pop"><button type="button" ${attrs('kebab', { size: 's', state: 'default' })} aria-label="${t} 메뉴" popovertarget="${id}" aria-haspopup="menu" aria-expanded="false">${icon('more-vertical')}</button><div class="ui-float demo-mi-pop" id="${id}" popover role="menu" aria-label="${t}" data-align="end"><button type="button" class="ui-opt" role="menuitem">${icon('edit')}이름 바꾸기</button><button type="button" class="ui-opt" role="menuitem">${icon('download')}내려받기</button></div></span>`;
const gridView = ({ menu, edge, ...p }: Props, n = 6) => {
  const more = menu === 'true';
  const asked = { menu: more ? menu : undefined, edge: edge === 'picture' ? edge : undefined };
  return `<div ${attrs('grid-view', { ...p, ...asked })} data-ui="pick" data-current="true">${files
    .slice(0, n)
    .map((f, i) => {
      const tile = `<button type="button" class="ui-grid-view__tile" data-pick${forced(i, p)}><span class="ui-grid-view__pic">${pic(f[3])}</span><span class="ui-grid-view__name">${f[0]}</span></button>`;
      return more ? `<div class="ui-grid-view__cell">${tile}${tileMenu(f[0])}</div>` : tile;
    })
    .join('')}</div>`;
};

/* masonry: tiles of their own height in columns; a new tile goes to the shortest column */
const heights = [3, 1.75, 2.5, 2, 3.25, 1.5];
const brick = (i: number, extra = '') =>
  `<span class="ui-masonry__tile"${extra} style="--_h:${heights[i % heights.length]}rem">${pic(files[i % files.length]![3])}</span>`;
const masonry = (p: Props) => {
  const cols = Number(p.columns);
  return `<div ${attrs('masonry', p)}>${Array.from(
    { length: cols },
    (_, c) =>
      `<div class="ui-masonry__col">${[0, 1, 2].map((r) => brick(r * cols + c)).join('')}</div>`,
  ).join('')}</div>`;
};

/* carousel: a strip of cards that turns one card at a time */
const carousel = (
  p: Props,
) => `<div ${attrs('carousel', p)} data-ui="carousel" role="region" aria-roledescription="carousel" aria-label="도면 넘겨 보기">
    <div class="ui-carousel__track" tabindex="0">${files
      .slice(0, 5)
      .map(
        (f, i) =>
          `<figure class="ui-carousel__card" aria-label="${i + 1} / 5"><span class="ui-carousel__pic">${pic(f[3])}</span><figcaption>${f[0]}</figcaption></figure>`,
      )
      .join('')}</div>
    ${p.controls === 'arrows' ? `<button type="button" class="ui-carousel__step" data-step="-1" aria-label="이전">${icon('chevron-left')}</button><button type="button" class="ui-carousel__step" data-step="1" aria-label="다음">${icon('chevron-right')}</button>` : ''}
    <div class="ui-carousel__dots" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i${i === 0 ? ' data-on' : ''}></i>`).join('')}</div></div>`;

/* kanban board: one column per state, all in one row whatever their number (on a narrow board one lane wide, scrolled
   sideways lane by lane). A card is a box (div, draggable) holding its open control, a button or a link
   stretched over the box, and beside it, never inside it, its action corner: here a kebab whose menu moves the card to
   a lane. A press opens the card; Shift with the left or right arrow on it moves it a lane (the hint each card is
   described by says so), and the move is read out in the polite line at the end. */
const lanes: [string, [string][]][] = [
  ['할 일', [['배치 수정'], ['모형 사진']]],
  ['하는 중', [['단면 상세']]],
  ['끝', [['1층 평면도']]],
];
/* the menu opens in the top layer (mi-pop, menu-icons.ts), so the cell it stands in does not cut it */
const kanbanMenu = (t: string, c: number, id = UI.uid('kanban-menu')) =>
  `<span data-ui="mi-pop"><button type="button" ${attrs('kebab', { size: 's', state: 'default' })} aria-label="${t}: 칸 옮기기" popovertarget="${id}" aria-haspopup="menu" aria-expanded="false">${icon('more-vertical')}</button><div class="ui-float demo-mi-pop" id="${id}" popover role="menu" aria-label="칸" data-align="end">${lanes
    .map(
      ([name], i) =>
        `<button type="button" class="ui-opt" role="menuitemradio" aria-checked="${i === c}" data-lane="${i}">${name}</button>`,
    )
    .join('')}</div></span>`;
const laneStatus = ['todo', 'doing', 'closed'];
/* the tabs over a narrow board: one for each lane, in order */
const kanbanTabs = (id: string, counted: boolean) =>
  `<div ${attrs('top-tabs', { type: 'underline', state: 'default', panel: 'none', badge: counted ? 'true' : undefined, place: 'sticky' })} data-ui="tabs tabs-row"><div class="ui-top-tabs__list" role="tablist" aria-label="칸">${lanes
    .map(
      ([name, cards], i) =>
        `<button type="button" role="tab" id="${id}-t${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${name}${counted ? `<span class="ui-top-tabs__count">${UI.countWords(cards.length)}</span>` : ''}</button>`,
    )
    .join('')}</div></div>`;
const kanban = ({ look, header, narrow, 'lane-width': laneWidth, ...p }: Props) => {
  const framed = look === 'framed',
    least = laneWidth === 'least',
    tabs = narrow === 'tabs',
    id = UI.uid('kanban-tabs');
  const hint = UI.uid('kanban-hint');
  return `<div ${attrs('kanban-board', { ...p, look: framed ? look : undefined, header: header === 'sticky' ? header : undefined, 'lane-width': least ? laneWidth : undefined, narrow: tabs ? narrow : undefined })} data-ui="kanban">${tabs ? kanbanTabs(id, p.count !== 'false') : ''}<div class="ui-kanban-board__lanes"${least ? ` style="--_lanes:${lanes.length}"` : ''}>${lanes
    .map(
      ([name, cards], c) =>
        `<section class="ui-kanban-board__lane" aria-label="${name}"${framed ? ` data-status="${laneStatus[c]}"` : ''}${tabs && !c ? ' data-shown=""' : ''}><h3 class="ui-kanban-board__head">${name}${p.count === 'false' ? '' : `<span class="ui-kanban-board__count">${cards.length}</span>`}</h3><div class="ui-kanban-board__cards">${cards
          .map(
            ([t], k) =>
              `<div class="ui-kanban-board__card" draggable="true"${p.state === 'dragging' && c === 0 && k === 0 ? ' data-state="dragging"' : ''}><button type="button" class="ui-kanban-board__open" draggable="false" aria-describedby="${hint}" aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight">${t}</button><span class="ui-kanban-board__action">${kanbanMenu(t, c)}</span></div>`,
          )
          .join('')}</div></section>`,
    )
    .join(
      '',
    )}</div><p class="ui-vh" id="${hint}">Shift와 왼쪽, 오른쪽 화살표로 칸을 옮깁니다.</p><p class="ui-vh" aria-live="polite"></p></div>`;
};

/* task card: what the card of a board says of one task, of words and signs only: the card's own control is around it */
type Task = {
  no: string;
  title: string;
  category: string;
  comments: number;
  next: string;
  by: [string, string];
  of: [number, number];
  due: string;
};
/* the categories of the samples, by their number */
const taskFields: Record<string, string> = { '1': '설계', '2': '구조', '5': '시공' };
const tasks: Task[] = [
  {
    no: '#42',
    title: '계단실 방화문 위치를 소방 의견에 맞춰 옮기기',
    category: '1',
    comments: 3,
    next: '옮길 자리 두 곳 가운데 고르기',
    by: ['user', '담당'],
    of: [2, 4],
    due: '2026-12-29',
  },
  {
    no: '#45',
    title: '지하 옹벽 두께 확인',
    category: '2',
    comments: 0,
    next: '구조 사무소의 회신 받기',
    by: ['users', '협력사'],
    of: [1, 3],
    due: '',
  },
  {
    no: '#51',
    title: '외장재 견본 주문',
    category: '5',
    comments: 1,
    next: '',
    by: ['user', '담당'],
    of: [0, 2],
    due: '2027-01-08',
  },
];
const taskTag = (c: string) => UI.tag('neutral', taskFields[c], 'auto', 'quiet', { category: c });
const taskCard = (p: Props, t: Task = tasks[0]!) => {
  const own = p.category === 'none' ? undefined : (p.category ?? t.category);
  return `<span ${attrs('task-card', { category: own })}><span class="ui-task-card__head">${own ? UI.tag('neutral', taskFields[own] ?? '설계', 'auto', 'quiet', { category: own }) : ''}<span class="ui-task-card__number">${t.no}</span>${t.comments ? `<span class="ui-task-card__comments">${icon('message')}${UI.countWords(t.comments, `댓글 ${t.comments}개`)}</span>` : ''}</span><span class="ui-task-card__title">${t.title}</span>${t.next ? `<span class="ui-task-card__next">${icon(t.by[0])}<span class="ui-task-card__words"><span class="ui-vh">${t.by[1]}: </span>${t.next}</span></span>` : ''}<span class="ui-task-card__foot"><span class="ui-task-card__steps"><i class="ui-task-card__bar" aria-hidden="true"${t.of[0] ? ' data-done=""' : ''} style="--_at:${(t.of[0] / t.of[1]) * 100}%"></i><span class="ui-vh">끝난 단계 </span>${t.of[0]} / ${t.of[1]}</span>${t.due ? `<time class="ui-due-date" data-when="later" data-align="end" data-dates="numbers" datetime="${t.due}" title="${numberDay(t.due)}">${numberDay(t.due)}</time>` : ''}</span></span>`;
};
/* the board the card stands in: framed lanes, each with its status's sign */
const taskBoard = () =>
  `<div ${attrs('kanban-board', { state: 'default', look: 'framed', count: 'true', action: 'shown', height: 'content' })}><div class="ui-kanban-board__lanes">${(
    [
      ['doing', [0]],
      ['waiting', [1]],
      ['todo', [2]],
    ] as const
  )
    .map(
      ([status, list]) =>
        `<section class="ui-kanban-board__lane" data-status="${status}"><h3 class="ui-kanban-board__head">${UI.statusTag(status, '', 'quiet', 'pie')}<span class="ui-kanban-board__count">${list.length}</span></h3><div class="ui-kanban-board__cards">${list.map((n) => `<div class="ui-kanban-board__card"><button type="button" class="ui-kanban-board__open" aria-label="${tasks[n]!.title}">${taskCard({}, tasks[n])}</button></div>`).join('')}</div></section>`,
    )
    .join('')}</div></div>`;

/* dependency map: what has to be done before what; the places and the lines are worked out in ../dependency.ts, a press
   keeps the chain of one (behaviours/list-views/dependency-map.ts) */
const mapNodes: [id: string, title: string, category: string, status: string][] = [
  ['a', '지반 조사 결과 받기', '2', 'waiting'],
  ['b', '평면 확정', '1', 'ask'],
  ['c', '기초 도면', '2', 'todo'],
  ['d', '창호 도면', '1', 'doing'],
  ['e', '허가 도서 묶기', '1', 'todo'],
  ['f', '견적 요청', '5', 'todo'],
];
const mapLinks: DependencyLink[] = [
  { from: 'a', to: 'c' },
  { from: 'b', to: 'c' },
  { from: 'b', to: 'd' },
  { from: 'c', to: 'e' },
  { from: 'd', to: 'e' },
  { from: 'd', to: 'f' },
];
const dependencyMap = (p: Props) => {
  const circles = p.circles === 'true';
  const { places, lines, rings, side, w, h } = mapOf(
    mapNodes.map((n) => n[0]),
    circles ? [...mapLinks, { from: 'f', to: 'd' }] : mapLinks,
    { circles },
  );
  const chosen = p.selected === 'one' ? 'd' : undefined;
  const chain = chosen ? chainOf(lines, chosen) : undefined;
  const look = (on: boolean) => (chain ? ` data-chain="${on ? 'in' : 'out'}"` : '');
  return `<div ${attrs('dependency-map', {})} data-ui="dependency-map"><div class="ui-dependency-map__field" style="width:${w / 16}rem;height:${h / 16}rem"><svg class="ui-dependency-map__lines" viewBox="${-side} 0 ${w} ${h}" aria-hidden="true">${lines
    .map(
      (l) =>
        `<g data-from="${l.from}" data-to="${l.to}"${l.circle ? ' data-circle=""' : ''}${look(!!chain?.has(l.from) && chain.has(l.to))}><path class="ui-dependency-map__line" d="${l.line}"/><path class="ui-dependency-map__arrow" d="${l.arrow}"/></g>`,
    )
    .join('')}</svg>${mapNodes
    .map(([id, title, category, status]) => {
      const c = corner(places.get(id)!),
        waits = p.waits === 'given' && id === 'b' ? 1 : before(lines, id).length,
        next = after(lines, id).length,
        ring = mapNodes.filter((n) => rings.get(id)!.includes(n[0])).map((n) => n[1]);
      return `<button type="button" class="ui-dependency-map__node" data-id="${id}" data-category="${category}"${waits ? '' : ' data-ready=""'}${look(!!chain?.has(id))} aria-pressed="${id === chosen}" tabindex="${id === (chosen ?? mapNodes[0]![0]) ? 0 : -1}" style="left:${(c.x + side) / 16}rem;top:${c.y / 16}rem"><span class="ui-dependency-map__head">${UI.statusTag(status, '', 'sign', 'pie')}${taskTag(category)}${waits && ring.length ? `<span class="ui-dependency-map__waits">${icon('refresh')}서로 기다림<span class="ui-vh">: ${ring.join(', ')}. 앞 작업 ${waits}건. </span></span>` : waits ? `<span class="ui-dependency-map__waits">${icon('hourglass')}앞 작업 ${waits}건</span>` : next ? `<span class="ui-dependency-map__waits">뒤 작업 ${next}건</span>` : ''}</span><span class="ui-dependency-map__title">${title}</span></button>`;
    })
    .join('')}</div></div>`;
};

/* timeline: what happened, newest first, on one line. An entry may lead with an icon (what kind of thing it was), in
   its node on the line; with row=button it is pressed, and the chosen one is aria-current */
type TimelineEvent = [string, string, string, string];
const events: TimelineEvent[] = [
  ['12.10', '도면 3장 올림', '김', 'upload'],
  ['12.08', '중간 회의', '이', 'users'],
  ['12.03', '착수', '박', 'flag'],
];
const timelineEntry = (p: Props, [d, t, who, glyph]: TimelineEvent, li = '', at = '') => {
  const across = p.orientation === 'horizontal';
  const time = `<span class="ui-timeline__time">${d}</span>`;
  const dot = `<i class="ui-timeline__dot">${p['has-icon'] === 'true' ? icon(glyph) : ''}</i>`;
  const text = `<span class="ui-timeline__text">${t}${across ? '' : `<span class="ui-timeline__who">${who}</span>`}</span>`;
  const inner = (across ? dot + time : time + dot) + text;
  return `<li${li}>${p.row === 'button' ? `<button type="button" class="ui-timeline__row" data-pick${at}>${inner}</button>` : inner}</li>`;
};
const timeline = (p: Props) => {
  const list = events.map((e, i) =>
    timelineEntry(p, e, i === 0 ? ' data-latest' : '', i === 1 ? ' aria-current="true"' : ''),
  );
  if (p.orientation === 'horizontal') list.reverse();
  return `<ol ${attrs('timeline', p)}${p.row === 'button' ? ' data-ui="pick" data-current="true"' : ''}>${list.join('')}</ol>`;
};

/* change entry: one change of one thing, when and by whom, then per field the value before and after.
   Before sits on the danger ground and is struck, after on the ok ground; an arrow (inline) or a sign (stacked)
   says which is which, so the grounds never speak alone. A field that was empty before, or is empty after,
   shows a dash. The head is a <summary>: the fields fold away under it. */
type Change = [string, string, string, boolean?];
const changes: Change[] = [
  ['축척', '1:100', '1:200', true],
  ['상태', '진행 중', '완료'],
  ['검토 의견', '', '배치 다시 볼 것'],
];
const changeEntry = (
  p: Props,
  {
    who = '김',
    name = '김설계',
    time = '12.14 15:20',
    at = '2026-12-14T15:20',
    rows = changes,
  } = {},
) => {
  const v = { layout: 'inline', expanded: 'true', state: 'default', ...p };
  const val = (cls: string, t: string, mono?: boolean) =>
    `<span class="ui-vh">${cls === 'before' ? '전' : '후'} </span><${cls === 'before' ? 'del' : 'ins'} class="ui-change-entry__${cls}${mono ? ' ui-mono' : ''}">${t}</${cls === 'before' ? 'del' : 'ins'}>`;
  const field = ([k, a, b, mono]: Change) =>
    `<div class="ui-change-entry__field"><dt>${k}</dt><dd>${
      v.layout === 'stacked'
        ? `<span class="ui-change-entry__line"><i aria-hidden="true">−</i>${val('before', a, mono)}</span><span class="ui-change-entry__line"><i aria-hidden="true">+</i>${val('after', b, mono)}</span>`
        : `${val('before', a, mono)}${icon('arrow-right', 's')}${val('after', b, mono)}`
    }</dd></div>`;
  return `<details ${attrs('change-entry', v)}${v.expanded === 'true' ? ' open' : ''}><summary class="ui-change-entry__head"${v.state === 'hover' ? ' data-state="hover"' : ''}><span class="ui-change-entry__who" aria-hidden="true">${who}</span><b>${name}</b><span class="ui-change-entry__count">필드 ${rows.length}개</span><time class="ui-change-entry__time" datetime="${at}">${time}</time>${icon('chevron-down', 's')}</summary><dl class="ui-change-entry__fields">${rows.map(field).join('')}</dl></details>`;
};

/* tree view: rows that open the rows under them, indented one step per level. Each row is a treeitem (a button with
   its aria-level; a branch says aria-expanded and is followed by its role="group"); the li around it is no list item.
   One row is the tree's Tab stop (tabindex 0, the first at the start); the arrow keys move among the rows, and a
   letter goes to the next row whose name starts with it. A tree is named (aria-label). It navigates rather than
   selects: the picked leaf is aria-current. Each row says its place among its siblings (aria-posinset of
   aria-setsize), so a screen reader is not left to count, and the behaviour makes the group after a row the row's own
   (aria-owns). */
const node = (
  name: string,
  depth: number,
  [pos, size]: [number, number],
  kids?: string | null,
  open?: boolean | number,
  count?: number,
  sel?: string,
  tab?: boolean,
) =>
  kids
    ? `<li role="none"><button type="button" class="ui-tree-view__row" role="treeitem" aria-level="${depth + 1}" aria-setsize="${size}" aria-posinset="${pos}" tabindex="${tab ? 0 : -1}" style="--_depth:${depth}" aria-expanded="${open}"${sel || ''}><span class="ui-tree-view__chev">${icon('chevron-right')}</span>${icon('folder')}<span class="ui-tree-view__name">${name}</span><span class="ui-tree-view__count">${UI.countWords(count!)}</span></button><ul role="group"${open ? '' : ' hidden'}>${kids}</ul></li>`
    : `<li role="none"><button type="button" class="ui-tree-view__row" role="treeitem" aria-level="${depth + 1}" aria-setsize="${size}" aria-posinset="${pos}" tabindex="-1" data-leaf style="--_depth:${depth}"${sel || ''}><span class="ui-tree-view__chev"></span>${icon('file')}<span class="ui-tree-view__name">${name}</span></button></li>`;
/* a tree's rows as data; each row's place among its siblings is worked out from its list */
type TreeRow = {
  name: string;
  kids?: TreeRow[];
  open?: boolean;
  count?: number;
  sel?: string;
  tab?: boolean;
};
const nodes = (list: TreeRow[], depth: number): string =>
  list
    .map((t, i) =>
      node(
        t.name,
        depth,
        [i + 1, list.length],
        t.kids ? nodes(t.kids, depth + 1) : null,
        t.open,
        t.count,
        t.sel,
        t.tab,
      ),
    )
    .join('');
const treeView = (p: Props) => {
  const s = p.state !== 'default' ? ` data-state="${p.state}"` : '';
  const open = p.expanded === 'true';
  return `<ul ${attrs('tree-view', p)} role="tree" aria-label="파일" data-ui="tree-view">${nodes(
    [
      {
        name: '도면',
        open: true,
        count: 3,
        tab: true,
        kids: [
          {
            name: '평면도',
            open,
            count: 2,
            kids: [{ name: '1층 평면도', sel: s }, { name: '2층 평면도' }],
          },
          { name: '단면도', open: false, count: 1, kids: [{ name: '종단면도' }] },
        ],
      },
      { name: '모형', open: false, count: 1, kids: [{ name: '1:200 모형' }] },
    ],
    0,
  )}</ul>`;
};

/* grouped list: rows under headings that stay on top while their rows scroll */
const groups: [string, [string, string][]][] = [
  [
    '오늘',
    [
      ['1층 평면도', '14:20'],
      ['배치도', '11:05'],
    ],
  ],
  [
    '어제',
    [
      ['종단면도', '17:40'],
      ['정면도', '09:12'],
    ],
  ],
  [
    '지난주',
    [
      ['현장 사진', '12.03'],
      ['모형 사진', '12.02'],
    ],
  ],
];
/* what each group's note says, under its head (has-note=true) */
const groupNotes: Record<string, string> = {
  오늘: '12월 14일에 연 것',
  어제: '12월 13일에 연 것',
  지난주: '12월 1일부터 7일까지',
};
/* the longer meta of a two-line row: which team last changed it */
const groupWho = ['구조팀이 고침', '설계팀이 고침'];
/* the value at each row's end (has-value=true): the file's size */
const groupValues: Record<string, string> = {
  '1층 평면도': '18.2 MB',
  배치도: '4.6 MB',
  종단면도: '12.9 MB',
  정면도: '7.3 MB',
  '현장 사진': '126.4 MB',
  '모형 사진': '88.0 MB',
};
/* the mark at a row's end (has-trailing=true), read with its words */
const groupMarks: Record<string, string> = {
  배치도: `<span class="ui-vh"> 붙임 있음</span>${icon('paperclip')}`,
};
/* the line of a group with no rows (has-empty=true) */
const groupEmpty: Record<string, string> = { 어제: '이날 연 도면이 없습니다' };
/* the day at each row's right edge (has-date=true) */
const groupDates: Record<string, string> = {
  '1층 평면도': '12.18',
  배치도: '12.18',
  종단면도: '12.20',
  정면도: '12.22',
  '현장 사진': '12.28',
  '모형 사진': '12.28',
};
/* a title too long for one line (title-lines=two) */
const groupLong: Record<string, string> = {
  배치도: '배치도: 주차장 입구를 북쪽 길로 옮기고 나무 심는 자리를 넓힌 검토용 도면',
};
/* what the opened row holds (has-card=true) */
const groupCard = '<p>계단 폭을 1.2m로 넓혔습니다. 기둥 위치는 그대로입니다.</p>';
/* what came after the others: written on the root only when it is on */
const groupLate = [
  'check',
  'date',
  'card',
  'action',
  'new-window',
  'plain',
  'drop',
  'untitled',
].map((k) => `has-${k}`);
/* row=button: each row is a button (it opens the thing; a row the caller gives a place to is an <a> instead, drawn by
   the React component). row=plain: the row is a div, and what is pressed is the button part in __action at its end,
   so no button sits inside another. fold names what the head can do (expanded is the state of one group): with
   fold=false the head is a plain heading that does not close its group. A note sits under its head and stays when its
   group is closed; a fold button is described by it. The count shows its digits and is read with its words (3개), so a
   heading is not read as a bare number; the words come first, with their space, and the digits are left out of a
   copy. lines=two: the meta goes under the title, in the text face, up to
   two lines (the title stays one line, cut with an ellipsis). has-value: a value at the row's end, after the title
   and its meta and before the action (an amount, a size), right-aligned in tabular figures (ui-tabular) as the
   numbers of a table are, so the values of stacked rows line up. has-trailing: a mark that is not pressed, last in the
   row. has-empty: a group with no rows says so in one line. scroll=own: the list scrolls in the height its page gives
   it, so it is a stop for Tab (not every browser lets the keyboard into a scroller whose rows are not pressed);
   scroll=page: what it stands in scrolls, and it is no stop. The data-has-* and data-fold are for pictures: what is
   drawn decides them, and no rule reads them. ground=recessed is drawn with its first row chosen, the small sheet.
   has-check: a round check before each row, a button of its own beside the row's; both stand in __item. It says ui-check
   with { done } and changes nothing itself: the page writes aria-busy and aria-disabled while it waits, and
   aria-pressed when it is done, as the second row is drawn. A page that takes the finished row out of the list moves the
   focus, to the check of the next row or to the list, or it falls to the top of the page. has-date: a quiet date at the right edge. has-card: the
   first row is opened, with what it holds under it; its button folds the card. A row that is closed says
   aria-expanded="false", with the card hidden beside it or, where the page brings it, none.
   title-lines=two: a title takes up to two lines, and on a phone every row is 3.5rem high. count=beside: the number
   stands beside the title. The heading is an h2, h3 or h4, one below the heading the list stands under. has-action: a
   button at the end of a row that is pressed as a whole; it stands beside the row in __item, never inside it.
   has-new-window: a row that opens in a new window, a link with target="_blank" and rel="noopener", the arrow in
   __trailing and hidden words in its title; without data-pick, since the list stays as it is. has-plain: a row that is
   only read among those that are pressed, a div. has-drop: rows that take files, data-drop="true" on the __item, or on
   the row where there is none; the list writes "over" while files are over it and says ui-files with { files }.
   has-untitled: a group with no title is its rows alone, with no heading element at all; the list then has its name from
   aria-label. density=compact: lower rows, a finger high under a finger.
   These from has-check on, title-lines and density, are written only when they are not the first value, so a list drawn before
   them keeps its markup. */
const groupedList = (
  p: Props,
  data = groups,
  opt: {
    notes?: Record<string, string>;
    heads?: Record<string, string>;
    who?: string[];
    values?: Record<string, string>;
    action?: (t: string) => string;
  } = {},
) => {
  const plain = p.row === 'plain';
  const two = p.lines === 'two';
  const fold = p.fold !== 'false';
  const notes = opt.notes || (p['has-note'] === 'true' ? groupNotes : {});
  const who = opt.who || groupWho;
  const values = opt.values || (p['has-value'] === 'true' ? groupValues : {});
  const marks = p['has-trailing'] === 'true' ? groupMarks : {};
  const empty = p['has-empty'] === 'true' ? groupEmpty : {};
  const [check, date, card, beside, away, still, drop, untitled] = groupLate.map(
    (k) => p[k] === 'true',
  );
  if (untitled) data = [['', data.flatMap(([, rows]) => rows)]];
  const first = data[0]?.[1][0]?.[0];
  const row = (t: string, m: string, k: number) => {
    const at = p.ground === 'recessed' && t === first ? ' aria-current="true"' : '';
    const held = card && t === first ? UI.uid('grouped-card') : '';
    const opens = held ? ` aria-expanded="true" aria-controls="${held}"` : '';
    const meta = `<span class="ui-grouped-list__meta">${two ? `${m} · ${who[k % who.length]}` : m}</span>`;
    const leaves = away && t === '배치도';
    const name = `${(p['title-lines'] === 'two' && groupLong[t]) || t}${leaves ? '<span class="ui-vh"> 새 창에서 열림</span>' : ''}`;
    const text = two
      ? `<span class="ui-grouped-list__text"><span class="ui-grouped-list__title">${name}</span>${meta}</span>`
      : `<span class="ui-grouped-list__title">${name}</span>${meta}`;
    const value = values[t]
      ? `<span class="ui-grouped-list__value ui-tabular">${values[t]}</span>`
      : '';
    const mark =
      marks[t] || leaves
        ? `<span class="ui-grouped-list__trailing">${marks[t] || ''}${leaves ? icon('arrow-up-right') : ''}</span>`
        : '';
    const day = date ? `<span class="ui-grouped-list__date">${groupDates[t]}</span>` : '';
    const action = `<span class="ui-grouped-list__action">${opt.action ? opt.action(t) : UI.button({ variant: 'ghost', size: 's', icon: 'only', glyph: 'more-vertical', label: `${t} 더 보기` })}</span>`;
    const item = check || held || beside;
    const takes = drop ? ` data-drop="${t === '배치도' ? 'over' : 'true'}"` : '';
    const root = item ? '' : takes;
    const drawn = plain
      ? `<div class="ui-grouped-list__row"${at}>${text}${value}${day}${action}${mark}</div>`
      : still && t === '배치도'
        ? `<div class="ui-grouped-list__row"${at}${root}>${text}${value}${day}${mark}</div>`
        : leaves
          ? `<a class="ui-grouped-list__row" href="#" target="_blank" rel="noopener"${at}${root}>${text}${value}${day}${mark}</a>`
          : `<button type="button" class="ui-grouped-list__row" data-pick${at}${opens}${root}>${text}${value}${day}${mark}</button>`;
    return item
      ? `<div class="ui-grouped-list__item"${takes}>${check ? `<button type="button" class="ui-grouped-list__check" aria-pressed="${t === '배치도'}" aria-label="${t} 완료">${icon('check')}</button>` : ''}${drawn}${beside ? action : ''}${held ? `<div class="ui-grouped-list__card" id="${held}">${groupCard}</div>` : ''}</div>`
      : drawn;
  };
  const head = (h: string, n: number, note: string) => {
    const count =
      p.count === 'false' ? '' : `<span class="ui-grouped-list__count">${UI.countWords(n)}</span>`;
    const inner = `${h}${opt.heads?.[h] || ''}${count}`;
    return fold
      ? `<button type="button" class="ui-grouped-list__head" aria-expanded="true"${note ? ` aria-describedby="${note}"` : ''}>${inner}</button>`
      : `<span class="ui-grouped-list__head">${inner}</span>`;
  };
  const drawn: Props = {
    ...p,
    fold: fold ? 'true' : 'false',
    'has-note': data.some(([h]) => notes[h]) ? 'true' : 'false',
    'has-value': data.some(([, rows]) => rows.some(([t]) => values[t])) ? 'true' : 'false',
  };
  for (const k of groupLate) if (p[k] !== 'true') delete drawn[k];
  if (p['title-lines'] !== 'two') delete drawn['title-lines'];
  if (p.density !== 'compact') delete drawn.density;
  const own = p.scroll !== 'page';
  return `<div ${attrs('grouped-list', drawn)} data-ui="grouped-list${plain ? '' : ' pick'}"${plain ? '' : ' data-current="true"'}${own ? ' tabindex="0"' : ''} role="region" aria-label="최근 연 도면">${data
    .map(([h, all]) => {
      const rows = empty[h] ? [] : all;
      const note = notes[h] ? UI.uid('grouped-note') : '';
      return `<section class="ui-grouped-list__group">${h ? `<h3>${head(h, rows.length, note)}</h3>` : ''}${note ? `<p class="ui-grouped-list__note" id="${note}">${notes[h]}</p>` : ''}<div class="ui-grouped-list__rows">${empty[h] ? `<p class="ui-grouped-list__empty">${empty[h]}</p>` : rows.map(([t, m], k) => row(t, m, k)).join('')}</div></section>`;
    })
    .join('')}</div>`;
};

/* checklist: things to tick off, and how many are done. emphasis=remaining makes the lines not yet ticked lead. */
const todo = [
  ['도면 번호 맞추기', true],
  ['축척 표시', true],
  ['설명서 1부', false],
];
const checklist = (
  p: Props,
) => `<div ${attrs('checklist', p)} data-ui="checklist">${p.progress === 'true' ? `<p class="ui-checklist__head"><b>제출 준비</b><span class="ui-checklist__count"><span data-count>2/3</span><i class="ui-checklist__bar"><i style="width:67%"></i></i></span><span class="ui-checklist__done" hidden>${icon('check')}다 했습니다</span></p>` : ''}
    <ul class="ui-checklist__items">${todo.map(([t, d]) => `<li><label class="ui-checkbox"><input type="checkbox"${d ? ' checked' : ''}><span class="ui-checkbox__box"></span><span class="ui-checklist__text">${t}</span></label></li>`).join('')}</ul></div>`;

/* consent list: what a person allows, one row each: the form's checkbox, a name and one line of why.
   With all="true" a first row stands for the rest (the form's check-all). Nothing is ticked at the start. */
const consents: [string, string][] = [
  ['사진과 파일', '도면과 사진을 올릴 때 씁니다'],
  ['알림', '검토가 끝나면 알려 드립니다'],
  ['위치', '현장 사진에 찍은 곳을 적습니다'],
];
/* the cell sample leaves the head out to fit its cell (a frame that scrolls); the group keeps its name as aria-label */
const consentRow = ([t, d]: [string, string], need = false) =>
  `<li><label class="ui-checkbox ui-consent-list__item"${need ? ' data-required="true"' : ''}><input type="checkbox"${need ? ' checked aria-disabled="true"' : ''}><span class="ui-checkbox__box"></span><span class="ui-consent-list__text"><span class="ui-consent-list__title">${t}${need ? '<span class="ui-required-mark" data-type="word">필수</span>' : ''}</span><span class="ui-consent-list__desc">${d}</span></span></label></li>`;
const consentList = (p: Props, rows = consents, head = true) =>
  `<fieldset ${attrs('consent-list', p)} data-ui="consent-list${p.all === 'true' ? ' check-all' : ''}"${head ? '><legend class="ui-consent-list__head">권한 허용</legend>' : ' aria-label="권한 허용">'}${p.all === 'true' ? `<label class="ui-checkbox ui-consent-list__all"><input type="checkbox"><span class="ui-checkbox__box"></span><span>모두 허용</span></label>` : ''}<ul class="ui-consent-list__items">${rows.map((r, k) => consentRow(r, k === 0 && p.required === 'true')).join('')}</ul></fieldset>`;

export const listViews: Topic = {
  id: 'list-views',
  ko: '목록 보기',
  en: 'List views',
  group: 'parts',
  note: '같은 종류 여럿을 늘어놓는 방법',
  items: [
    {
      id: 'list-view',
      ko: '리스트 뷰',
      en: 'List view',
      also: ['목록형 보기', '자세히 보기', '디테일 뷰'],
      keywords: [
        '한 줄에 하나씩 늘어선 파일',
        '이름 번호 날짜가 줄마다',
        '탐색기 자세히 보기',
        '머리줄이 있는 목록',
      ],
      use: '여럿을 이름과 정보로 훑어볼 때.',
      diff: {
        list: '열이 있는 여러 줄 보기',
        'grid-view': '그림 대신 글줄',
        table: '줄 하나가 곧 하나의 물건',
      },
      props: { density: ['regular', 'compact'], state: ['default', 'hover', 'selected'] },
      labels: { regular: '보통', compact: '촘촘히' },
      parts: { 머리줄: 'header', 줄: 'row', 아이콘: 'icon', 이름: 'name', 곁글: 'meta' },
      tokens: [
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/label',
        'weight/control',
        'font/mono',
        'space/2',
        'space/3',
        'size/control-s',
        'size/row',
        'size/hit-touch',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) => listView(p),
      stage: (p) =>
        `<div class="demo-list-views-frame">${listView({ ...p, density: 'compact' }, 2)}</div>`,
    },
    {
      id: 'grid-view',
      ko: '그리드 뷰',
      en: 'Grid view',
      also: ['격자 보기', '썸네일 보기', '갤러리 보기'],
      keywords: ['같은 크기 그림 칸이 줄 맞춰', '썸네일 바둑판', '사진첩 모양', '그림 아래 이름'],
      use: '그림으로 알아보는 것을 고를 때.',
      rules: [
        '칸마다 할 일이 있으면 그림 오른쪽 위에 메뉴 단추를 얹는다. 칸 단추 안에 넣지 않고 옆에 둔다: 메뉴를 눌러도 칸이 열리지 않는다.',
        '제목 아래에 사진을 놓는 화면에서는 줄을 사진에 맞춘다(edge=picture): 사진의 왼쪽 끝이 제목과 한 선에 선다. 가리킨 칸의 바탕은 그만큼 본문 밖으로 나간다.',
      ],
      diff: {
        masonry: '칸 높이가 모두 같다',
        'bento-grid': '칸 크기가 모두 같다',
        'list-view': '글줄 대신 그림 칸',
      },
      props: {
        size: ['m', 's'],
        state: ['default', 'hover', 'selected'],
        menu: ['false', 'true'],
        edge: ['tile', 'picture'],
      },
      labels: {
        m: '보통',
        s: '작게',
        menu: '칸마다 메뉴',
        edge: '본문 선에 맞추는 것',
        tile: '칸',
        picture: '사진',
      },
      parts: { 칸: 'tile', 그림: 'thumbnail', 이름: 'name', 메뉴: 'menu' },
      /* the tiles are the main content; each tile is given its thumbnail, its name and its menu */
      slots: { children: 'tile' },
      /* the sample's menus: a kebab whose menu opens in the top layer (mi-pop) */
      needs: ['menu-icons'],
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-2',
        'color/line',
        'color/focus',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) => gridView(p),
      stage: (p) => `<div class="demo-list-views-frame" data-pad>${gridView(p)}</div>`,
    },
    {
      id: 'masonry',
      ko: '메이슨리',
      en: 'Masonry',
      also: ['벽돌 쌓기', '핀터레스트 레이아웃', '워터폴'],
      keywords: [
        '높이가 제각각인 그림이 빈틈없이',
        '벽돌처럼 쌓인 사진',
        '세로로 엇갈린 칸',
        '핀터레스트 모양',
      ],
      use: '비율이 제각각인 그림을 자르지 않고 보일 때.',
      diff: { 'grid-view': '칸 높이가 그림마다 다르다', 'bento-grid': '정해 둔 틀 없이 쌓인다' },
      props: { columns: ['3', '2'] },
      labels: { columns: '기둥 수', 3: '셋', 2: '둘' },
      parts: { 기둥: 'column', 칸: 'tile' },
      tokens: ['color/line', 'space/2', 'radius/m', 'line/edge', 'motion/slow', 'motion/ease'],
      wide: true,
      render: (p) => `<div class="demo-list-views-frame">${masonry(p)}</div>`,
      stage: (p) =>
        `<div class="demo-list-views-frame" data-ui="list-views-masonry">${masonry(p)}<button type="button" class="ui-button demo-list-views-add" data-size="s">${icon('plus')}그림</button></div>`,
    },
    {
      id: 'carousel',
      ko: '캐러셀',
      en: 'Carousel',
      also: ['슬라이더', '회전목마', '카드 슬라이드'],
      keywords: [
        '옆으로 넘기는 카드 줄',
        '양옆 화살표로 넘김',
        '아래 점이 있는 슬라이드',
        '다음 카드가 살짝 보임',
      ],
      use: '같은 무게의 몇 장을 한 자리에서 넘겨 볼 때.',
      diff: { 'page-dots': '점이 아니라 넘기는 판 전체', 'grid-view': '한 번에 한두 장만 보인다' },
      props: { controls: ['arrows', 'dots'] },
      labels: { controls: '넘기는 법', arrows: '화살표', dots: '점만' },
      parts: { 판: 'track', 카드: 'slide', 화살표: 'arrows', 점: 'page-dots' },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/line',
        'color/line-control',
        'type/label',
        'weight/control',
        'space/2',
        'space/3',
        'size/control-s',
        'radius/m',
        'radius/pill',
        'line/hair',
        'line/edge',
        'motion/fast',
      ],
      wide: true,
      render: (p) => carousel(p),
    },
    {
      id: 'kanban-board',
      ko: '칸반 보드',
      en: 'Kanban board',
      also: ['칸반', '보드 뷰', '작업 보드'],
      keywords: [
        '할 일 하는 중 끝 세 기둥',
        '카드를 끌어 옆 기둥으로 옮김',
        '카드를 누르면 열림',
        '상태별 세로 줄',
        '포스트잇 보드',
      ],
      use: '일의 상태를 기둥으로 나눠 옮겨 가며 볼 때. 카드를 누르면 그 일이 열리고, 옮기기는 끌기, 키보드(Shift와 왼쪽, 오른쪽 화살표), 카드 끝 메뉴로 한다.',
      rules: [
        '카드를 누르면 연다. 누르기로 옮기지 않는다.',
        '카드 끝 버튼은 카드의 주 버튼 옆에 둔다. 버튼 안에 버튼을 넣지 않는다.',
        '옮길 수 없는 카드(data-fixed)는 집히지 않고, 옮기는 키도 안내하지 않는다.',
        '카드를 받지 않는 기둥(data-refuses)에는 끌기, 키, 메뉴 어느 것으로도 카드가 들어가지 않는다. 그 기둥의 카드는 나갈 수 있다.',
        '카드를 일부만 보일 때 "더 보기"는 기둥의 카드 아래(ui-kanban-board__foot)에 둔다.',
      ],
      diff: {
        'list-view': '상태마다 기둥이 따로',
        checklist: '끝남만이 아니라 여러 상태',
        'status-tag': '항목 하나에 붙는 상태 표가 아니라 상태별 기둥',
      },
      props: {
        state: ['default', 'dragging'],
        look: ['plain', 'framed'],
        count: ['true', 'false'],
        header: ['plain', 'sticky'],
        action: ['shown', 'hover'],
        height: ['content', 'fill'],
        'lane-width': ['share', 'least'],
        narrow: ['row', 'tabs'],
      },
      labels: {
        dragging: '끄는 중',
        look: '모양',
        plain: '기본',
        framed: '테 있는 기둥, 상태 색 머리',
        count: '머리의 수',
        header: '기둥 머리',
        sticky: '내려도 위에 남음',
        action: '카드 끝 버튼',
        shown: '늘 보이기',
        hover: '가리키거나 초점이 갈 때만',
        height: '높이',
        content: '내용만큼',
        fill: '놓인 칸의 남은 높이만큼',
        'lane-width': '기둥의 너비',
        share: '너비를 똑같이 나눔',
        least: '읽을 수 있는 너비를 지키고, 넘치면 옆으로 넘김',
        narrow: '좁은 자리(휴대폰)에서',
        row: '한 기둥씩 옆으로 넘김',
        tabs: '탭으로 한 기둥씩 고름',
      },
      parts: {
        탭: 'tabs',
        기둥: 'lane',
        머리: 'lane-header',
        수: 'count',
        카드: 'card',
        '카드 제목': 'title',
        '카드 끝 버튼': 'action',
      },
      /* slots: none on the board; the lanes come from a data prop, each card with its title and its action */
      slots: {},
      /* the sample's action corner: a kebab whose menu opens in the top layer (mi-pop); the tabs of a narrow board */
      needs: ['menu-icons', 'navigation'],
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/focus',
        'color/info-face',
        'color/review-face',
        'color/ask-face',
        'color/danger-face',
        'color/ok-face',
        'type/body',
        'type/label',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'radius/m',
        'radius/l',
        'line/hair',
        'line/edge',
        'shadow/control',
        'motion/fast',
        'motion/slow',
        'motion/ease',
        'screen/pad',
        'screen/pad-top',
      ],
      wide: true,
      render: (p) => kanban(p),
    },
    {
      id: 'task-card',
      ko: '작업 카드',
      en: 'Task card',
      also: ['업무 카드', '이슈 카드', '티켓'],
      keywords: [
        '보드 칸 속의 카드 내용',
        '분류, 번호, 제목, 다음 할 일이 한 카드에',
        '작은 막대와 2 / 4',
        '카드 아래에 기한',
      ],
      use: '보드의 카드에 제목만으로 모자랄 때. 카드의 제목 자리에 넣고, 카드에는 aria-label로 이름을 준다.',
      diff: {
        card: '누르는 것은 보드의 카드이고 이것은 그 내용이다',
        'kanban-board': '칸이 아니라 칸 속 카드 하나의 내용',
      },
      rules: ['없는 것은 줄째 비운다. 댓글 0개, 기한 없음은 적지 않는다.'],
      props: { category: ['none', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] },
      labels: { category: '분류', none: '없음' },
      parts: {
        머리: 'head',
        분류: 'tag',
        번호: 'number',
        댓글: 'comments',
        제목: 'title',
        '다음 할 일': 'next',
        '끝난 단계': 'steps',
        기한: 'due',
      },
      slots: { children: 'title', props: ['tag', 'number', 'next', 'due'] },
      needs: ['basics', 'date'],
      tokens: [
        'color/track',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'type/body',
        'type/label',
        'weight/body',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'line/hair',
        'line/mark',
      ],
      render: (p) => taskCard(p),
      stage: () => `<div class="demo-list-views-frame" data-scroll>${taskBoard()}</div>`,
    },
    {
      id: 'dependency-map',
      ko: '관계도',
      en: 'Dependency map',
      also: ['선행 작업도', '작업 흐름도', '네트워크 공정표'],
      keywords: [
        '상자들이 화살표로 이어짐',
        '왼쪽부터 먼저 할 일',
        '앞 작업을 기다리는 일',
        '누르면 이어진 것만 진하게',
        '서로를 기다리는 일',
      ],
      use: '무엇을 먼저 끝내야 무엇을 할 수 있는지 볼 때. 지금 시작할 수 있는 일은 분류 색으로, 앞 일을 기다리는 일은 흰 바탕으로 선다.',
      diff: {
        'tree-view': '한 줄기가 아니라 앞이 여럿일 수 있다',
        'git-graph': '갈라지고 합쳐진 기록이 아니라 할 차례',
        'schedule-bars': '날짜가 아니라 차례',
      },
      props: {
        selected: ['none', 'one'],
        waits: ['counted', 'given'],
        circles: ['false', 'true'],
      },
      labels: {
        selected: '고른 일',
        none: '없음',
        one: '하나, 이어진 것만 진하게',
        waits: '앞 일의 수',
        counted: '선을 세어서',
        given: '화면이 정함: 앞 일이 숨은 평면 확정',
        circles: '서로를 기다리는 일',
        'circles.false': '그리지 않음',
        'circles.true': '끊어진 선과 글로 알림',
      },
      parts: {
        일: 'node',
        머리: 'head',
        제목: 'title',
        '앞뒤 수': 'waits',
        선: 'line',
        화살표: 'arrow',
      },
      /* the things and the links are data props */
      slots: {},
      needs: ['basics'],
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'type/label',
        'weight/control',
        'space/1',
        'radius/s',
        'line/edge',
        'shadow/control',
        'motion/fast',
      ],
      wide: true,
      render: (p) => dependencyMap(p),
      stage: (p) => `<div class="demo-list-views-frame" data-scroll>${dependencyMap(p)}</div>`,
    },
    {
      id: 'timeline',
      ko: '타임라인',
      en: 'Timeline',
      also: ['연혁', '활동 기록', '히스토리'],
      keywords: [
        '세로 선에 점이 이어짐',
        '선 위 동그라미 속 아이콘',
        '날짜 순으로 쌓인 기록',
        '언제 무엇을 했나',
        '연혁 표',
      ],
      use: '일어난 일을 시간 순으로 보일 때. 일의 종류가 여럿이면 점 자리에 아이콘을 두고, 일을 눌러 자세히 볼 수 있으면 누르는 줄로 쓴다. 하루 일정처럼 가장 최근인 일이 없는 목록에서는 data-latest를 빼서(React에서는 latest={false}) 어느 점도 채우지 않는다. 일 아래에 펼치는 내용은 그 일의 글이나 누르는 줄 바로 뒤에 ui-timeline__detail로 둔다(React에서는 detail). 점을 잇는 선이 그 옆으로 이어진다.',
      diff: {
        'step-indicator': '앞으로 할 단계가 아니라 지난 일',
        'list-view': '시간이 줄을 잇는다',
      },
      props: {
        orientation: ['vertical', 'horizontal'],
        row: ['plain', 'button'],
        'has-icon': ['false', 'true'],
      },
      labels: {
        vertical: '세로',
        horizontal: '가로',
        row: '줄',
        plain: '누르지 않는 줄',
        button: '누르는 줄',
        'has-icon': '점 자리 아이콘',
      },
      parts: { 줄: 'row', 선: 'line', 점: 'dot', 아이콘: 'icon', 때: 'time', 내용: 'content' },
      /* slots: none; the entries come from a data prop, each with its time and content */
      slots: {},
      tokens: [
        'color/ground',
        'color/surface',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/label',
        'type/small',
        'weight/control',
        'space/1',
        'space/2',
        'space/3',
        'size/row',
        'size/hit-touch',
        'radius/s',
        'radius/pill',
        'line/hair',
        'line/edge',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      wide: true,
      render: (p) => timeline(p),
      stage: (p) =>
        `<div class="demo-list-views-frame" data-ui="list-views-timeline"><div class="demo-list-views-bar"><b>기록</b><button type="button" class="ui-button" data-size="s">${icon('plus')}남기기</button></div>${timeline(p)}</div>`,
    },
    {
      id: 'change-entry',
      ko: '변경 기록 한 줄',
      en: 'Change entry',
      also: ['변경 이력', '수정 기록', '감사 기록'],
      keywords: [
        '바뀌기 전과 후가 화살표로',
        '지운 값에 줄 긋고 새 값',
        '이름과 시각 아래 접히는 줄들',
        '필드마다 전후',
      ],
      use: '한 가지를 한 번 고친 내용을 필드마다 전후로 보일 때.',
      diff: {
        timeline: '일이 아니라 값이 어떻게 바뀌었나',
        'key-value-list': '지금 값이 아니라 전과 후',
      },
      props: {
        layout: ['inline', 'stacked'],
        expanded: ['true', 'false'],
        state: ['default', 'hover'],
      },
      labels: { inline: '한 줄', stacked: '위아래' },
      parts: { 머리: 'head', 누가: 'who', 때: 'time', 필드: 'field', 전: 'before', 후: 'after' },
      /* the head's author name and the fields come from data props; who and time are the caller's to fill */
      slots: { props: ['who', 'time'] },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/ok-subtle',
        'color/danger-subtle',
        'type/body',
        'type/label',
        'type/small',
        'weight/control',
        'font/mono',
        'space/1',
        'space/2',
        'space/4',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      wide: true,
      render: (p) => changeEntry(p),
      stage: () =>
        `<div class="demo-list-views-changes">${changeEntry({ expanded: 'true' }, { rows: changes.slice(1, 2) })}${changeEntry({ expanded: 'false' }, { who: '이', name: '이구조', time: '12.12 10:05', at: '2026-12-12T10:05', rows: [['축척', '1:50', '1:100', true]] })}</div>`,
    },
    {
      id: 'tree-view',
      ko: '트리 뷰',
      en: 'Tree view',
      also: ['트리', '폴더 트리', '계층 목록'],
      keywords: [
        '폴더 안에 폴더',
        '꺾쇠를 누르면 아래가 펼쳐짐',
        '들여 쓴 계층 줄',
        '탐색기 왼쪽 판',
      ],
      use: '안에 안이 있는 것을 펼쳐 가며 찾을 때.',
      diff: { accordion: '여러 층으로 들어간다', 'grouped-list': '묶음 안에 또 묶음' },
      props: { expanded: ['true', 'false'], state: ['default', 'hover', 'selected'] },
      labels: { expanded: '펼침' },
      parts: { 줄: 'row', 꺾쇠: 'chevron', 들여쓰기: 'indent', 수: 'count' },
      /* slots: none; the rows come from a data prop, nested, each with its name and count */
      slots: {},
      tokens: [
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'type/body',
        'type/small',
        'space/1',
        'space/2',
        'size/control-s',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      wide: true,
      render: (p) => treeView(p),
      stage: (p) =>
        `<div class="demo-list-views-frame" data-scroll>${treeView({ ...p, expanded: 'false' })}</div>`,
    },
    {
      id: 'grouped-list',
      ko: '그룹 리스트',
      en: 'Grouped list',
      also: ['섹션 리스트', '묶음 목록', '스티키 헤더 목록'],
      keywords: [
        '오늘 어제로 나뉜 목록',
        '묶음 머리가 위에 붙어 있음',
        '내려도 제목이 남는 목록',
        '날짜별 묶음',
      ],
      /* which property each rule below is: a row that is not pressed row=plain (its button a ghost button of size s),
         a head that does not fold fold=false, the meta under the title lines=two, the note has-note, the value at
         the row's end has-value, the mark after it has-trailing, the line of an empty group has-empty, what scrolls
         scroll, the longer title title-lines, the button beside a pressed row has-action, the row that leaves
         has-new-window, the row that is only read has-plain, the row that takes files has-drop, the group with no
         heading has-untitled, the lower rows density */
      use: '긴 목록을 날짜나 종류로 묶어 보일 때. 묶음마다 머리 아래에 짧은 설명을 둘 수 있다.',
      rules: [
        '줄 끝에 따로 누를 단추는 작은 아이콘 단추나 글자 단추로 둔다. 누르는 줄에서는 줄 안이 아니라 줄 옆에 놓여, 줄과 단추가 따로 눌린다.',
        '접을 까닭이 없는 묶음의 머리는 접지 않는 제목으로 둔다.',
        '화면 제목 아래 목록이 하나뿐이면 묶음 제목 없이 줄만 둔다.',
        '훑어보는 긴 목록은 줄을 촘촘히 둔다: 손가락으로 누르는 기기에서는 누를 만큼 높아진다.',
        '제목이나 곁글이 길거나 폭이 좁으면 곁글을 제목 아래 둘째 줄로 내린다.',
        '휴대폰에서 비슷한 이름을 구별해야 하면 제목을 두 줄까지 보인다.',
        '다른 창으로 나가는 줄은 새 창 줄로 둔다: 끝에 화살표가 붙고 새 창에서 열린다고 읽힌다.',
        '누르는 줄 사이에 누를 것이 없는 줄이 있으면 읽기만 하는 줄로 둔다: 눌릴 것처럼 보이지 않는다.',
        '파일을 끌어다 놓는 줄에는 같은 일을 눌러서 하는 길도 둔다: 끌지 못하는 사람이 있고, 휴대폰에는 끌 것이 없다.',
        '금액이나 크기처럼 줄마다 견줄 값은 곁글에 섞지 않고 줄 끝 값으로 둔다: 오른쪽 맞춤에 숫자 폭이 같다.',
        '아이콘 단추와 표시는 일부 줄에만 있어도 모든 줄이 그 자리를 비워 두어 값의 끝이 맞는다. 글자 단추는 폭이 글자마다 달라, 값이 있는 목록에서는 줄마다 같은 단추로 끝낸다.',
        '새 내용이 있다는 점처럼 누르지 않는 표시는 줄의 맨 끝에 둔다.',
        '줄이 없는 묶음을 남겨 둘 때는 비어 있다는 한 줄을 적는다.',
        '줄에서 곧바로 끝낼 일이면 줄 앞에 동그란 체크를 둔다. 줄과 따로 눌리는 단추이고, 부품은 눌렸다고 알리기만 한다: 끝내는 동안은 기다림, 끝나면 끝남으로 바꾸는 것은 화면이 한다.',
        '줄 앞의 얼굴은 작은 크기로 둔다: 체크와 크기가 같아 제목이 한 줄로 선다.',
        '휴대폰에서 줄 하나를 줄 사이에 펼칠 때는 한 번에 하나만 펼친다.',
        '목록이 놓인 화면이 스크롤되면 스크롤을 화면으로 둔다: Tab이 목록 전체에 멈추지 않는다. 목록이 스스로 스크롤되면 그대로 둔다: 키보드로 스크롤할 자리가 있어야 한다.',
      ],
      diff: { 'list-view': '묶음 머리로 나뉜다', 'tree-view': '한 층만 묶는다' },
      props: {
        header: ['sticky', 'plain'],
        row: ['button', 'plain'],
        fold: ['true', 'false'],
        count: ['true', 'false', 'beside'],
        lines: ['one', 'two'],
        'has-note': ['false', 'true'],
        'has-value': ['false', 'true'],
        'has-trailing': ['false', 'true'],
        'has-empty': ['false', 'true'],
        ground: ['quiet', 'page', 'recessed'],
        gap: ['s', 'm'],
        scroll: ['own', 'page'],
        'has-check': ['false', 'true'],
        'has-date': ['false', 'true'],
        'has-card': ['false', 'true'],
        'title-lines': ['one', 'two'],
        'has-action': ['false', 'true'],
        'has-new-window': ['false', 'true'],
        'has-plain': ['false', 'true'],
        'has-drop': ['false', 'true'],
        'has-untitled': ['false', 'true'],
        density: ['regular', 'compact'],
      },
      needs: ['basics'],
      labels: {
        header: '묶음 머리',
        sticky: '위에 붙음',
        'header.plain': '같이 흘러감',
        row: '줄',
        button: '누르는 줄',
        'row.plain': '누르지 않는 줄',
        fold: '머리로 접기',
        'fold.true': '접음',
        'fold.false': '접지 않음',
        count: '머리의 수',
        beside: '제목 바로 옆',
        lines: '곁글 자리',
        'title-lines': '긴 제목',
        'title-lines.one': '한 줄',
        'title-lines.two': '두 줄까지',
        'has-action': '누르는 줄 옆 단추',
        'has-new-window': '새 창으로 나가는 줄',
        'has-plain': '읽기만 하는 줄',
        'has-drop': '파일을 놓는 줄',
        'has-untitled': '제목 없는 묶음',
        density: '줄 높이',
        regular: '보통',
        compact: '촘촘히',
        one: '제목 옆',
        two: '제목 아래',
        'has-note': '묶음 설명',
        'has-value': '줄 끝 값',
        'has-trailing': '줄 끝 표시',
        'has-empty': '빈 묶음 안내',
        ground: '머리 바탕',
        quiet: '옅은 띠',
        'ground.page': '화면 바탕',
        recessed: '회색 바탕 (고른 줄은 흰 종이)',
        'has-check': '줄 앞 체크',
        'has-date': '오른쪽 끝 날짜',
        'has-card': '펼친 줄',
        gap: '묶음 사이',
        scroll: '스크롤',
        own: '목록',
        'scroll.page': '화면',
      },
      parts: {
        '묶음 머리': 'section-header',
        수: 'count',
        '묶음 설명': 'note',
        줄: 'row',
        '글 묶음': 'text',
        제목: 'title',
        곁글: 'meta',
        값: 'value',
        동작: 'action',
        '끝 표시': 'trailing',
        '줄과 체크': 'item',
        체크: 'check',
        날짜: 'date',
        '펼친 내용': 'card',
        '빈 묶음 안내': 'empty',
      },
      /* slots: none; the groups come from a data prop, each with its title (which may hold a tag), note, the line it shows with
         no rows, data-* and rows (a row's title, meta, link, action, trailing mark and data-*) */
      slots: {},
      tokens: [
        'color/ground',
        'color/surface',
        'color/ground-2',
        'color/recessed',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/line-control',
        'color/accent',
        'color/accent-subtle',
        'type/title',
        'type/body',
        'type/small',
        'weight/body',
        'weight/control',
        'weight/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/control-s',
        'size/row',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'radius/m',
        'radius/pill',
        'line/hair',
        'line/strong',
        'motion/fast',
        'screen/pad',
        'screen/pad-top',
      ],
      wide: true,
      render: (p) =>
        `<div class="demo-list-views-frame"${p['has-check'] === 'true' ? ' data-ui="list-views-check"' : ''}>${groupedList(p)}</div>`,
      /* the cell: a head that does not fold, with a tag and a note; two-line plain rows ending with a value and a text
         button */
      stage: () =>
        `<div class="demo-list-views-frame" data-scroll>${groupedList(
          {
            header: 'sticky',
            row: 'plain',
            fold: 'false',
            count: 'true',
            lines: 'two',
            'has-note': 'true',
            'has-value': 'true',
            'has-trailing': 'false',
            'has-empty': 'false',
            ground: 'quiet',
            gap: 's',
            scroll: 'own',
          },
          [
            [
              '평면도',
              [
                ['1층 평면도', 'A-101'],
                ['2층 평면도', 'A-102'],
              ],
            ],
          ],
          {
            heads: { 평면도: UI.tag('ok', '승인') },
            notes: { 평면도: '구조 검토를 마친 버전' },
            who: ['구조팀이 3일 전 고침, 기둥 위치를 옮기고 계단 폭을 넓힘', '설계팀이 오늘 고침'],
            values: { '1층 평면도': '24.6 MB', '2층 평면도': '8.1 MB' },
            action: (t) =>
              UI.button({ variant: 'ghost', size: 's', label: '열기' }).replace(
                '<button',
                `<button aria-label="${t} 열기" data-toast="도면을 엽니다"`,
              ),
          },
        )}</div>`,
    },
    {
      id: 'checklist',
      ko: '체크리스트',
      en: 'Checklist',
      also: ['할 일 목록', '투두 리스트', '점검표'],
      keywords: ['네모에 체크하는 줄', '한 일은 줄이 그어짐', '몇 개 했나 막대', '할 일 목록'],
      use: '해야 할 일을 하나씩 지워 갈 때. 남은 일이 눈에 먼저 들어와야 하면 안 한 줄을 굵게(emphasis=remaining).',
      diff: {
        checkbox: '체크 칸이 모인 일의 목록',
        'setup-checklist': '처음 설정이 아니라 아무 일이나',
        'kanban-board': '했다 안 했다 둘뿐',
        'consent-list': '허용할 것이 아니라 할 일',
      },
      props: { progress: ['true', 'false'], emphasis: ['default', 'remaining'] },
      needs: ['form'],
      labels: {
        progress: '진행 표시',
        emphasis: '강조',
        'emphasis.default': '없음',
        remaining: '남은 일',
      },
      parts: { 머리: 'header', 진행: 'progress', 줄: 'item', '체크 칸': 'checkbox' },
      slots: { props: ['header'] },
      tokens: [
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/ok',
        'type/body',
        'type/small',
        'weight/title',
        'space/1',
        'space/2',
        'radius/pill',
        'line/hair',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      wide: true,
      render: (p) => checklist(p),
    },
    {
      id: 'consent-list',
      ko: '동의 목록',
      en: 'Consent list',
      also: ['권한 동의', '권한 요청 목록', '허용 목록'],
      keywords: [
        '줄마다 체크 칸과 설명',
        '무엇을 허용할지 고르기',
        '모두 허용',
        '권한마다 왜 쓰는지',
      ],
      /* a nice-to-have row ticked beforehand is the pattern pre-checked-consent (dark patterns) */
      use: '무엇을 허용할지 하나씩 고르게 할 때. 줄마다 왜 쓰는지 한 줄로 적고, 처음엔 비워 둔다.',
      rules: [
        '그것 없이는 서비스가 돌지 않는 것만 필수 줄로 둔다: 늘 켜져 있고 끌 수 없다.',
        '있으면 좋은 정도의 허용을 미리 켜 두지 않는다.',
      ],
      diff: {
        checkbox: '체크 칸마다 이름과 까닭 한 줄',
        checklist: '한 일이 아니라 허용할 것',
        'pre-checked-consent': '미리 체크하지 않는다',
        'terms-consent': '약관이 아니라 권한, 줄마다 까닭',
        'permission-priming': '권한 여럿을 한 번에',
      },
      needs: ['form', 'indicators'],
      /* the rows come from a data prop, each with its name and why; the caller names the group and may word the
         allow-all row (allContent, since all is also a property) */
      slots: { props: ['head', 'all', 'required-mark'] },
      props: { all: ['true', 'false'], required: ['false', 'true'] },
      labels: { all: '모두 허용 줄', required: '필수 줄' },
      parts: {
        머리: 'head',
        '모두 허용': 'all',
        줄: 'item',
        '체크 칸': 'checkbox',
        이름: 'title',
        '필수 표시': 'required-mark',
        설명: 'desc',
      },
      tokens: [
        'color/ink',
        'color/ink-3',
        'color/line',
        'type/body',
        'type/label',
        'weight/control',
        'weight/title',
        'space/1',
        'size/control-s',
        'size/hit-touch',
        'line/hair',
      ],
      wide: true,
      render: (p) => consentList(p),
      /* a piece of a screen that scrolls: the allow-all row and the first rows under it */
      stage: () =>
        `<div class="demo-list-views-frame" data-pad>${consentList({ all: 'true', required: 'true' }, consents.slice(0, 2), false)}</div>`,
    },
  ],
};

UI.part('carousel', wireCarousel);

/* kanban: a press on a card opens it (here a toast says so); Shift with the left or right arrow moves it a lane, as
   does its menu; a card can also be dragged onto a lane. The moved card's control keeps the focus, and the move is
   read out. */
UI.part('kanban', (el) => {
  const lanes = $$('.ui-kanban-board__lane', el);
  const refuses = (lane: El) => 'refuses' in lane.dataset;
  const said = $(':scope > [aria-live]', el);
  const tabs = $$(':scope > .ui-top-tabs [role=tab]', el);
  const count = () =>
    lanes.forEach((l, i) => {
      const n = $('.ui-kanban-board__count', l),
        many = $$('.ui-kanban-board__card', l).length,
        t = tabs[i] && $('.ui-top-tabs__count', tabs[i]);
      if (n) n.textContent = String(many);
      if (t) t.innerHTML = UI.countWords(many);
    });
  /* the lane a narrow board shows under its tabs */
  on(el, 'ui-pick', (e) => {
    const at = tabs.indexOf(e.detail);
    if (at >= 0) lanes.forEach((l, i) => l.toggleAttribute('data-shown', i === at));
  });
  /* a card's menu has no lane that takes no card, but the one the card is in */
  const offer = (card: El) =>
    $$('[data-lane]', card).forEach((x) => {
      const lane = lanes[Number(x.dataset.lane)];
      if (lane && refuses(lane)) x.hidden = !lane.contains(card);
    });
  $$('.ui-kanban-board__card', el).forEach(offer);
  const move = (card: El, lane: El) => {
    if (refuses(lane)) return;
    $('.ui-kanban-board__cards', lane).append(card);
    card.classList.remove('is-moved');
    void card.offsetWidth;
    card.classList.add('is-moved');
    count();
    const to = String(lanes.indexOf(lane));
    $$('[role=menuitemradio]', card).forEach((x) =>
      x.setAttribute('aria-checked', String(x.dataset.lane === to)),
    );
    offer(card);
    tabs[lanes.indexOf(lane)]?.click();
    const open = $('.ui-kanban-board__open', card);
    if (said)
      said.textContent = `${open.textContent}: ${lane.getAttribute('aria-label')}(으)로 옮김`;
    open.focus();
    lane.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    }); /* a narrow board's lane at the edge */
  };
  let dragged: El | null = null;
  on(el, 'click', (e) => {
    const open = e.target.closest('.ui-kanban-board__open');
    if (open) UI.toast(`${open.textContent} 열기`);
  });
  on(el, 'keydown', (e) => {
    const open = e.target.closest('.ui-kanban-board__open');
    if (!open || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
    if (!step) return;
    const card = open.closest('.ui-kanban-board__card:not([data-fixed])');
    if (!card) return;
    e.preventDefault();
    let to = lanes.indexOf(card.closest('.ui-kanban-board__lane')) + step;
    while (lanes[to] && refuses(lanes[to]!)) to += step;
    if (lanes[to]) move(card, lanes[to]!);
  });
  /* mi-pick does not bubble: it is heard on each card's menu */
  $$('[data-ui~="mi-pop"]', el).forEach((m) =>
    on(m, 'mi-pick', (e) => {
      const to = lanes[Number(e.detail.item.dataset.lane)];
      const card = e.detail.button.closest('.ui-kanban-board__card:not([data-fixed])');
      if (to && card && to !== card.closest('.ui-kanban-board__lane')) move(card, to);
    }),
  );
  on(el, 'dragstart', (e) => {
    /* selected words that are dragged may be a text node */
    const from = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    if (from.closest('.ui-kanban-board__card[data-fixed]')) return e.preventDefault();
    dragged = from.closest('.ui-kanban-board__card');
    if (dragged) {
      dragged.dataset.state = 'dragging';
      e.dataTransfer.effectAllowed = 'move';
    }
  });
  on(el, 'dragend', () => {
    if (dragged) delete dragged.dataset.state;
    dragged = null;
    lanes.forEach((l) => delete l.dataset.over);
  });
  lanes.forEach((l) => {
    on(l, 'dragover', (e) => {
      if (dragged && !refuses(l)) {
        e.preventDefault();
        l.dataset.over = 'true';
      }
    });
    on(l, 'dragleave', () => delete l.dataset.over);
    on(l, 'drop', (e) => {
      if (!dragged) return; /* files, or what else the page takes: the drop is the page's */
      e.preventDefault();
      delete l.dataset.over;
      if (dragged.closest('.ui-kanban-board__lane') !== l) move(dragged, l);
    });
  });
});

UI.part('tree-view', wireTreeView);

UI.part('grouped-list', wireGroupedList);

/* sample: a thing that takes a moment to finish */
UI.part('list-views-check', (el) =>
  on(el, 'ui-check', (e) => {
    const check = e.target;
    const { done } = e.detail;
    check.setAttribute('aria-busy', 'true');
    check.setAttribute('aria-disabled', 'true');
    setTimeout(() => {
      check.removeAttribute('aria-busy');
      check.removeAttribute('aria-disabled');
      check.setAttribute('aria-pressed', String(done));
    }, 700);
  }),
);

UI.part('checklist', wireChecklist);

/* sample: a new picture lands in whichever column is shortest; after a few the wall starts over */
UI.part('list-views-masonry', (el) => {
  let n = 0;
  const wall = $('.ui-masonry', el);
  const first = wall.innerHTML;
  on($('.demo-list-views-add', el), 'click', () => {
    if (++n > 6) {
      wall.innerHTML = first;
      n = 0;
      return;
    }
    const cols = $$('.ui-masonry__col', wall);
    const low = cols.reduce((a, c) => (c.scrollHeight < a.scrollHeight ? c : a));
    low.insertAdjacentHTML('beforeend', brick(n + 2, ' data-new'));
    low.lastElementChild!.scrollIntoView({ block: 'nearest' });
  });
});

/* sample: a new entry goes on top of the line, marked as the latest */
UI.part('list-views-timeline', (el) => {
  const said = [
    ['방금', '모형 사진 올림', '최', 'image'],
    ['방금', '평면도 고침', '김', 'edit'],
    ['방금', '회의록 남김', '이', 'file'],
  ] satisfies TimelineEvent[];
  let k = 0;
  on($('.ui-button', el), 'click', () => {
    const ol = $('.ui-timeline', el),
      { row, hasIcon } = ol.dataset;
    $$('li', ol).forEach((li) => li.removeAttribute('data-latest'));
    ol.insertAdjacentHTML(
      'afterbegin',
      timelineEntry(
        { row, 'has-icon': hasIcon },
        said[k++ % said.length]!,
        ' data-latest data-new',
      ),
    );
    if ($$('li', ol).length > 6) ol.lastElementChild!.remove();
  });
});

UI.part('consent-list', wireConsentList);
UI.part('dependency-map', wireDependencyMap);
