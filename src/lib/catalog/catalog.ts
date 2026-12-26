/* catalog.ts: the catalogue page as a tool, drawn from the registry (UI.topics, UI.tokenGroups).
   Left: the tree (group > topic > element) with search, or the list of changed values.
   Middle: the canvas of cells: a live sample and a name, nothing else.
   Right: the pressed element: its properties, the values it follows, and every variant of it.
   Left bottom: the theme. The whole set of values is edited under "색, 글자, 간격" in the canvas.
   The page says each thing once; what explains an element sits on the right, not in the cell.
   With a project open (address parameter project=<id>; ADR-008) the same page is the program: each card says whether
   the project has the part, the values are the project's, the right side adds the project's facts and its writes go
   through the change dialog. What it shows of the project is project-view.ts; with none open nothing below differs.
   Nothing here is needed to use a component elsewhere.
   Address parameters, after "?" or "#":
     project=<id>  screen=<from-code | map | figma | activity>  topic=<id>  q=<words>  open=<item id>  theme=<id>  view=list  side=changes  print=1  big=<template item id>[/<frame>]
   A layout item is a real page in a .layout-stage (src/lib/catalog/layout/sample.ts); UI.lay.watch fits every
   stage once it has a size. A page template opens large in the dialog #big, with its frame, grid and slots. */

import {
  UI,
  type El,
  type Item,
  type Props,
  type System,
  type Topic,
  type TokenGroup,
} from '../ui/ui';
import { Layout, type Frame } from '../layout/layout';
import { treeMove } from '../ui/tree-keys';
import { api, type Value } from '../program/api';
import {
  follow,
  getSession,
  groups as valueGroups,
  openProject as readProject,
  partOf,
  presetUpdates,
  refOf,
  seen,
  startSession,
  subscribe,
  valueOf,
  type OpenProject,
} from '../program/session';
import {
  cardTag,
  footHTML,
  headHTML,
  outsideTag,
  overviewHTML,
  ownHTML,
  ownPartHTML,
  ownParts,
  partHTML,
  screens,
  steps,
  undoAsk,
  usedByHTML,
  valueHTML,
  type Ask,
  type CatalogControl,
  type CatalogHost,
  type ScreenId,
} from './project-view';

type Token = TokenGroup['items'][number];
interface Group {
  id: string;
  ko: string;
}
let started = false;

/** Fills the catalogue page's regions (#app, #rail, #side, #bar, #canvas, #sheet, #dict, #insp, which
    src/pages/Catalog.tsx renders) from the registry and wires them. Runs once; a second call does nothing. `host`
    shows the dialogs and the screens of an open project; what comes back is how those lead the catalogue on. */
export function startCatalog(host: CatalogHost): CatalogControl | null {
  if (started) return null;
  started = true;
  const { $, $$, on, esc, icon } = UI;
  const root = document.documentElement;
  const byId = (id: string) => document.getElementById(id) as El;
  const app = byId('app'),
    rail = byId('rail'),
    side = byId('side'),
    bar = byId('bar'),
    canvas = byId('canvas');
  const sheet = byId('sheet'),
    dict = byId('dict'),
    insp = byId('insp');
  const params = new URLSearchParams(location.search.slice(1) + '&' + location.hash.slice(1));
  const state = {
    topic: params.get('topic') || 'all',
    q: params.get('q') || '',
    view: params.get('view') === 'list' ? 'list' : 'cells',
    used: params.get('used') === '1',
    /* the open project; null is the catalogue alone */
    project: params.get('project') || null,
    /* the screen in the middle in place of the cards */
    screen: ((params.get('project') || params.get('screen') === 'settings'
      ? screens.find((x) => x.id === params.get('screen'))?.id
      : null) ?? null) as ScreenId | null,
    sel: null as string | null,
    /* in an open project: the chosen value, or the chosen part that only the project has */
    val: null as string | null,
    own: null as string | null,
    p: {} as Props,
    pvZoom: 'fit',
    side: params.get('side') === 'changes' ? 'changes' : 'tree',
  };
  if (params.get('print')) root.dataset.print = 'true';

  /* a system shows only the groups it has topics in, in this order (layout: 틀, 부품, 템플릿) */
  const GROUPS = [
    { id: 'frame', ko: '틀' },
    { id: 'parts', ko: '부품' },
    { id: 'screens', ko: '화면' },
    { id: 'terms', ko: '용어' },
    { id: 'templates', ko: '템플릿' },
  ];
  /* the themes a person chooses between. A theme is a file under src/tokens/ui/themes/, imported by
     src/pages/catalog.css; `sample` is one more, for the checks of the re-skin, and is not offered */
  const THEMES = [
    { id: 'default', ko: '밝게', glyph: 'sun' },
    { id: 'dark', ko: '어둡게', glyph: 'moon' },
  ];

  /* how wide the two columns can be made, in pixels, and what always stays for the cards between them: one whole card
     and the bar over it */
  const WIDTHS = { side: { min: 200, max: 480 }, insp: { min: 280, max: 640 } };
  const MIDDLE = 340;

  /* how a property and its values are said in Korean; an item can add its own in item.labels */
  const PROPS: Record<string, string> = {
    state: '상태',
    type: '종류',
    variant: '종류',
    size: '크기',
    tone: '색조',
    selected: '선택',
    checked: '체크',
    expanded: '펼침',
    'has-action': '버튼',
    open: '열림',
    side: '쪽',
    align: '정렬',
    icon: '아이콘',
    shape: '모양',
    layout: '배치',
    density: '촘촘함',
    orientation: '방향',
    value: '값',
    step: '단계',
    count: '개수',
    position: '자리',
    mode: '방식',
    level: '단계',
    status: '상태',
  };
  const VALUES: Record<string, string> = {
    default: '기본',
    hover: '올림',
    pressed: '누름',
    focus: '초점',
    disabled: '끔',
    selected: '선택',
    loading: '기다림',
    error: '오류',
    success: '성공',
    warning: '주의',
    info: '정보',
    neutral: '보통',
    danger: '위험',
    on: '켬',
    off: '끔',
    true: '있음',
    false: '없음',
    primary: '주',
    secondary: '보조',
    ghost: '글자만',
    s: '작게',
    m: '보통',
    l: '크게',
    open: '열림',
    closed: '닫힘',
    checked: '체크',
    unchecked: '빈 칸',
    indeterminate: '일부',
    filled: '채움',
    empty: '빔',
    readonly: '읽기 전용',
    top: '위',
    bottom: '아래',
    left: '왼쪽',
    right: '오른쪽',
    start: '앞',
    end: '뒤',
    center: '가운데',
    horizontal: '가로',
    vertical: '세로',
    icon: '아이콘',
    text: '글자',
    current: '지금',
    done: '끝남',
    todo: '남음',
    none: '없음',
    solid: '채움',
    outline: '테두리',
    active: '켜짐',
    inactive: '꺼짐',
  };
  const propKo = (it: Item, k: string): string =>
    (it.labels && it.labels[k]) || PROPS[k] || UI.figmaWord(k);
  /* drawing items share their property words (draw.ts) */
  if (UI.draw) {
    Object.assign(PROPS, UI.draw.labels);
    Object.assign(VALUES, UI.draw.labels);
  }
  /* an item's label for one property's value ("row.plain") wins over its label for the value alone */
  const valKo = (it: Item, v: string, k = ''): string =>
    (it.labels && (it.labels[`${k}.${v}`] || it.labels[v])) || VALUES[v] || UI.figmaWord(v);

  const allTokens = UI.tokenGroups.flatMap((g) => g.items);
  const open = (): OpenProject | null => (state.project ? getSession().open : null);
  const ready = () => open()?.state === 'ready';
  /* an open project shows the values its own files declare, under the catalogue's names where it has one. A value the
     catalogue does not know is called by its CSS name, and its form says how it is edited */
  const byCss = new Map(allTokens.map((t) => [UI.cssVar(t.path), t]));
  const literal = (text: string): string => {
    const ref = refOf(text);
    return (ref && valueOf(ref)?.resolved) || text;
  };
  const tokenOf = (v: Value): Token => {
    const known = byCss.get(v.name);
    if (known) return known;
    const text = v.resolved ?? Object.values(v.themes)[0]?.resolved ?? '';
    return {
      path: v.name.slice(2).replace('-', '/'),
      ko: v.name,
      type:
        v.group === 'color'
          ? 'color'
          : /^-?[\d.]+(px|rem)$/.test(text)
            ? 'size'
            : /^[\d.]+m?s$/.test(text)
              ? 'time'
              : 'text',
      /* worked out from another value: it follows that one */
      ...(/\(.*var\(/.test(v.value ?? '') ? { edit: false } : {}),
    } as Token;
  };
  let projectTokens: Token[] = [];
  const shownTokens = () => (state.project ? projectTokens : allTokens);
  const token = (path: string): Token | undefined => shownTokens().find((t) => t.path === path);
  const pathOf = (css: string) => projectTokens.find((t) => UI.cssVar(t.path) === css)?.path;
  const topicOf = (it: Item) => UI.topics.find((t) => t.id === it.topic)!;
  const groupOf = (t: { group?: string }) =>
    GROUPS.find((g) => g.id === (t.group || 'parts')) || GROUPS[0]!;

  /* ---------- drawing an item ---------- */

  /* a drawing item fits its cell whole, and the right panel's preview too at rest; the preview
     scrolls at the item's zoom ("크게", item.zoom, chosen so its smallest paper text reads) or at
     1 ("실제 크기") only when asked */
  const draw = (it: Item, fn: (p: Props) => string, p: Props, inPreview = false): string => {
    if (UI.draw)
      UI.draw.zoomNow =
        it.system === 'drawing' && inPreview
          ? state.pvZoom === 'actual'
            ? 1
            : state.pvZoom === 'big'
              ? it.zoom || 2
              : 0
          : 0;
    try {
      return fn(p) || '';
    } catch (err: any) {
      console.error(`UI: "${it.id}" failed to draw`, err);
      return `<p class="cell__err">${esc(it.id)}: ${esc(err.message)}</p>`;
    }
  };
  const stage = (it: Item): string => {
    const d = UI.defaults(it);
    return it.stage ? draw(it, it.stage, d) : it.render ? draw(it, it.render, d) : '';
  };
  const bigBtn = (it: Item) =>
    it.template
      ? `<button type="button" class="tb cell__big" data-big="${it.id}" title="크게 보기">${icon('maximize')}<span class="ui-vh">크게 보기</span></button>`
      : '';
  const mark = (it: Item) =>
    it.avoid
      ? '<span class="mark" data-tone="avoid">피할 것</span>'
      : it.kind === 'term'
        ? '<span class="mark">용어</span>'
        : it.firm
          ? '<span class="mark" title="사무소 CAD 블록을 따른 기호">CAD 블록</span>'
          : '';

  /* ---------- the chrome ---------- */

  const seg = (id: string, label: string, items: [string, string][], current: string) =>
    `<div class="ui-segmented-control" data-size="s" role="radiogroup" aria-label="${label}" data-ui="radios" id="${id}">${items
      .map(
        ([v, html]) =>
          `<button type="button" role="radio" data-value="${v}" aria-checked="${v === current}" tabindex="${v === current ? 0 : -1}">${html}</button>`,
      )
      .join('')}</div>`;
  const setSeg = (id: string, v: string) =>
    $$(`#${id} [role=radio]`).forEach((b) => {
      const s = b.dataset.value === v;
      b.setAttribute('aria-checked', String(s));
      b.tabIndex = s ? 0 : -1;
    });

  const buildChrome = () => {
    rail.innerHTML = `<span class="rail__logo" aria-hidden="true">UI</span>
      <button type="button" class="rail__b" data-pane-go="tree" aria-pressed="true" title="탐색: 주제와 요소">${icon('folder')}<span class="ui-vh">탐색</span></button>
      <button type="button" class="rail__b" data-pane-go="changes" aria-pressed="false" title="변경: 고친 값">${icon('branch')}<span class="ui-vh">변경</span><b class="count" id="railCount"></b></button>
      ${screens
        .filter((x) => x.id !== 'settings')
        .map(
          (x) =>
            `<button type="button" class="rail__b" data-screen-go="${x.id}" aria-pressed="false" title="${x.ko}" hidden>${icon(x.glyph)}<span class="ui-vh">${x.ko}</span></button>`,
        )
        .join('')}
      <span class="rail__gap"></span>
      <button type="button" class="rail__b" data-screen-go="settings" aria-pressed="false" title="설정">${icon('settings')}<span class="ui-vh">설정</span></button>
      <span class="themes" id="themes" data-ui="menu" data-part="dropdown-menu"><button type="button" class="rail__b" id="themeBtn" aria-haspopup="menu" aria-expanded="false" title="테마"></button>
        <div class="ui-float" role="menu" aria-label="테마" data-side="top" hidden>${THEMES.map((t) => `<button type="button" class="ui-opt" role="menuitemradio" aria-checked="false" data-value="${t.id}">${icon(t.glyph)}${t.ko}</button>`).join('')}</div></span>`;

    const topicRow = (t: Topic) => `<div class="tree__node" data-node="${t.id}">
        <button type="button" class="tree__row" role="treeitem" aria-level="3" aria-expanded="false" tabindex="-1" data-topic="${t.id}">${icon('chevron-right', 's')}${icon('folder')}${icon('folder-open')}<span class="tree__n">${esc(t.ko)}</span><i>${UI.countWords(t.items.length)}</i></button>
        <div class="tree__kids" role="group" hidden>${t.items.map((it) => `<button type="button" class="tree__row" role="treeitem" aria-level="4" tabindex="-1" data-leaf="${it.id}" title="${esc(it.en)}"><span class="tree__n">${esc(it.ko)}</span></button>`).join('')}</div>
      </div>`;
    /* the top level is the systems; the UI system is split into its groups, a system without
       topics yet says so and where its work is tracked */
    const systemHTML = (s: System) => {
      const ts = UI.topics.filter((t) => (t.system || 'ui') === s.id),
        n = ts.reduce((a, t) => a + t.items.length, 0);
      if (!n)
        return `<div class="tree__s" data-system="${s.id}"><div class="tree__sys"><span>${esc(s.ko)}</span><em>준비 중${s.issue ? ` · #${s.issue}` : ''}</em></div></div>`;
      return `<div class="tree__s" data-system="${s.id}" data-open="false">
          <button type="button" class="tree__row tree__sys" role="treeitem" aria-level="1" aria-expanded="false" tabindex="-1" data-sys-toggle="${s.id}" data-view="sys:${s.id}">${icon('chevron-right', 's')}<span>${esc(s.ko)}</span><i>${UI.countWords(n)}</i></button>
          <div class="tree__sin" role="group" hidden>${GROUPS.map((g) => groupHTML(g, ts, s.id)).join('')}</div>
        </div>`;
    };
    /* every branch starts closed; opening a topic, a search or a link opens only the path to it */
    const groupHTML = (g: Group, ts: Topic[] = UI.topics, sid = 'ui'): string => {
      const list = ts.filter((t) => groupOf(t) === g);
      return list.length
        ? `<div class="tree__g" data-group="${g.id}" data-open="false">
          <button type="button" class="tree__row tree__head" role="treeitem" aria-level="2" aria-expanded="false" tabindex="-1" data-group-toggle="${g.id}" data-view="grp:${sid}:${g.id}">${icon('chevron-right', 's')}<span class="tree__n">${g.ko}</span><i>${UI.countWords(list.length)}</i></button>
          <div class="tree__in" role="group">${list.map(topicRow).join('')}</div>
        </div>`
        : '';
    };
    side.innerHTML = `<div class="pane" data-pane="tree">
        <div class="pane__head" id="projHead">${headHTML()}</div>
        <label class="find" data-tour="search" data-part="search-bar">${icon('search')}<input type="search" id="q" placeholder="이름이나 생김새로 찾기" aria-label="이름이나 생김새로 찾기" autocomplete="off"><output id="hits" for="q"></output><kbd>/</kbd></label>
        <div class="tree" id="tree" data-part="tree-view" role="tree" aria-label="주제" data-tour="tree">
          <button type="button" class="tree__row tree__row--top" role="treeitem" aria-level="1" tabindex="0" data-topic="all">${icon('grid')}<span class="tree__n">전체</span><i>${UI.countWords(UI.items.size)}</i></button>
          ${UI.systems.map(systemHTML).join('')}
          <button type="button" class="tree__row tree__row--top tree__row--last" role="treeitem" aria-level="1" tabindex="-1" data-topic="values">${icon('sliders')}<span class="tree__n">색, 글자, 간격</span><i>${UI.countWords(allTokens.length)}</i></button>
        </div>
      </div>
      <div class="pane" data-pane="changes" hidden>
        <div class="pane__head"><b>변경</b><span class="ui-mono" id="chCount"></span></div>
        <div class="changes" id="changes"></div>
        <div class="pane__foot" id="themeFoot">
          <label class="ui-label" for="themeName">테마 이름</label>
          <input class="ui-input" id="themeName" data-part="text-field" value="my-project" spellcheck="false">
          ${UI.button({ variant: 'primary', label: '테마 파일로 받기', icon: 'start', glyph: 'download' }).replace('<button', '<button data-export="css"')}
          <div class="pane__pair">${UI.button({ label: '전부 되돌리기', size: 's', variant: 'ghost' }).replace('<button', '<button data-reset')}</div>
        </div>
        <div class="pane__foot" id="projFoot" hidden>${footHTML()}</div>
      </div>`;

    bar.innerHTML = `<button type="button" class="tb" id="sideBtn" aria-pressed="true" title="왼쪽 판">${icon('panel-left')}<span class="ui-vh">왼쪽 판</span></button>
      <span class="bar__proj" id="barProj"></span>
      <nav class="crumb" id="crumb" data-part="breadcrumb" aria-label="지금 보는 곳"></nav>
      <span class="bar__gap"></span>
      <label class="ui-switch bar__used" title="이 사전 화면이 실제로 쓰는 부품만 보기"><input type="checkbox" role="switch" id="usedSw"${state.used ? ' checked' : ''}><span class="ui-switch__track"></span><span id="usedKo">쓰는 것만</span></label>
      ${seg(
        'views',
        '보기',
        [
          ['cells', icon('grid', 's') + '<span class="ui-vh">칸으로 보기</span>'],
          ['list', icon('list', 's') + '<span class="ui-vh">목록으로 보기</span>'],
        ],
        state.view,
      )}
      <button type="button" class="tb" id="inspBtn" aria-pressed="true" title="오른쪽 판">${icon('panel-right')}<span class="ui-vh">오른쪽 판</span></button>`;

    app.insertAdjacentHTML(
      'beforeend',
      (['side', 'insp'] as const)
        .map(
          (w) =>
            `<span class="ui-split-view__divider edge" data-edge="${w}" role="separator" tabindex="0" aria-orientation="vertical" aria-controls="${w}" aria-label="${w === 'side' ? '왼쪽' : '오른쪽'} 판 너비" aria-valuemin="${WIDTHS[w].min}" aria-valuemax="${WIDTHS[w].max}"></span>`,
        )
        .join(''),
    );
    insp.innerHTML = `<div class="insp__head"><b>속성</b></div><div class="insp__body" id="props"></div>`;
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog class="ui-layer big" id="big" aria-label="크게 보기"></dialog>',
    );
  };

  /* ---------- canvas: frames of cells ---------- */

  /* A drawing cell shows its part alone on its paper, at its true size (1 mm = 3.7795 px) and centred: the sheet's
     view is widened to the cell, so only paper is added round it. A view larger than the cell is fitted whole.
     The preview's note says how large its fitted sheet really is. Both run again when the size changes. */
  const zoomNotes = (scope: ParentNode = document) => {
    $$<SVGSVGElement>('.cell[data-system="drawing"] .cell__stage > svg.draw-sheet', scope).forEach(
      (svg) => {
        /* with nothing under the part, it is centred on what is drawn; else on the view, which holds the lines under it */
        const own = svg.dataset.view || svg.getAttribute('viewBox')!,
          b = svg.querySelector(':scope > svg.draw-ground') ? null : svg.getBBox(),
          [x, y, w, h] = (
            b && b.width
              ? [b.x - 2, b.y - 2, b.width + 4, b.height + 4]
              : own.split(' ').map(Number)
          ) as [number, number, number, number],
          r = svg.getBoundingClientRect(),
          [cw, ch] = [r.width / 3.7795, r.height / 3.7795];
        svg.setAttribute(
          'viewBox',
          !r.width || w > cw || h > ch
            ? own
            : `${x - (cw - w) / 2} ${y - (ch - h) / 2} ${cw} ${ch}`,
        );
      },
    );
    $$('[data-zoom-note]', scope).forEach((n) => {
      const svg = n.parentElement!.querySelector<SVGSVGElement>('svg.draw-sheet'),
        r = svg && svg.getBoundingClientRect(),
        vb = svg && svg.viewBox.baseVal;
      if (!r || !r.width || !vb || !vb.width) return;
      const z = Math.min(r.width / vb.width, r.height / vb.height) / 3.7795;
      n.textContent = '×' + Math.round(z * 10) / 10;
      n.title = `화면에서 실제 크기의 ${Math.round(z * 10) / 10}배`;
    });
  };
  UI.zoomNotes = zoomNotes;
  const cellHTML = (
    it: Item,
  ) => `<article class="cell" id="${it.id}" data-id="${it.id}" data-topic="${it.topic}" data-kind="${it.kind}" data-system="${it.system || 'ui'}"${it.wide && it.system === 'drawing' ? ' data-wide' : ''}>
      <div class="cell__stage"></div>
      <div class="cell__cap"><button type="button" class="cell__pick"><b class="cell__name">${esc(it.ko)}</b><span class="cell__en">${esc(it.en)}</span></button>${mark(it)}${bigBtn(it)}</div>
    </article>`;
  const frameHTML = (t: Topic) => `<section class="frame" data-frame="${t.id}">
      <h2 class="frame__label"><button type="button" data-topic="${t.id}"><b>${esc(t.ko)}</b></button><i class="ui-mono">${UI.countWords(t.items.length)}</i></h2>
      <div class="frame__grid">${t.items.map(cellHTML).join('')}</div>
    </section>`;
  /* the values as they are grouped: the catalogue's own groups, then, of an open project, the rest by kind */
  const valueSections = (): { group: string; items: Token[] }[] => {
    if (!state.project) return UI.tokenGroups;
    const left = new Set(projectTokens);
    const known = UI.tokenGroups.map((g) => ({
      group: g.group,
      items: g.items.filter((t) => left.delete(t)),
    }));
    const rest = valueGroups.map((g) => ({
      group: g.ko,
      items: projectTokens.filter((t) => left.has(t) && valueOf(UI.cssVar(t.path))?.group === g.id),
    }));
    return [...known, ...rest].filter((g) => g.items.length);
  };
  const sectionsHTML = () =>
    valueSections()
      .map(
        (g) =>
          `<section class="val__g"><h3>${esc(g.group)}</h3>${g.items.map(valueRow).join('')}</section>`,
      )
      .join('');
  const valuesHTML = () => `<section class="frame" data-frame="values">
      <h2 class="frame__label"><button type="button" data-topic="values"><b>색, 글자, 간격</b></button><i class="ui-mono">${UI.countWords(allTokens.length)}</i><span class="frame__act" id="valueAct"></span></h2>
      <div class="val" id="values">${sectionsHTML()}</div>
    </section>`;

  /* Out of sight an endless movement stands still: one of them, wherever it is, has the browser go through every layer
     of this page in every frame (#509). It goes on where it stood when its card comes into sight. A movement that ends
     by itself is left alone, or a card would come into sight half drawn. All cards in one go: asking a card for its own
     goes through those of the whole page. */
  const rest = () =>
    document.getAnimations().forEach((a) => {
      if (a.effect?.getTiming().iterations !== Infinity) return;
      const cell = (a.effect as KeyframeEffect).target?.closest('#sheet .cell');
      if (cell?.hasAttribute('data-away')) a.pause();
      else if (cell && a.playState === 'paused') a.play();
    });
  /* While one moves in sight, in a card or beside them, catalog.css leaves the cards out of sight out of the frame
     (#528); at rest none, since that keeps WebKit at work by itself. Looked at once a scroll has come to rest, and each
     second while one moves: a sample that is taken away does not say that its movement ended. */
  let look: ReturnType<typeof setTimeout> | undefined;
  const lookSoon = (wait = 300) => {
    clearTimeout(look);
    look = setTimeout(() => {
      const moves = document.getAnimations().some((a) => {
        const { target } = (a.effect as KeyframeEffect | null) ?? {};
        const endless = a.effect?.getTiming().iterations === Infinity;
        return endless && a.playState === 'running' && !target?.closest('.cell[data-away]');
      });
      sheet.toggleAttribute('data-moving', moves);
      if (moves) lookSoon(1000);
    }, wait);
  };
  const sight = new IntersectionObserver((cards) => {
    cards.forEach((c) => c.target.toggleAttribute('data-away', !c.isIntersecting));
    rest();
    lookSoon();
  });
  /* one that starts later: a card shown again by a search, a sample that begins to wait */
  on(document, 'animationstart', (e) => {
    if ((e.target as El).closest('.cell[data-away]')) rest();
    else lookSoon();
  });

  /* A card gets its sample when it comes near, one screen ahead: the samples of all cards are most of the page's
     elements, and so of its memory and of the time it takes to open (#541). The card's own size does not depend on it,
     but for the frames `due` names. All that come are written first and started then, so the page is laid out once for
     them. */
  const fill = (cells: El[]) => {
    const bare = cells.filter((c) => !$('.cell__stage', c)!.firstChild);
    bare.forEach((c) => {
      near.unobserve(c);
      $('.cell__stage', c)!.innerHTML = stage(UI.items.get(c.dataset.id!)!);
    });
    bare.forEach((c) => UI.init(c));
    UI.lay?.watch(...bare); /* all together (#493) */
    bare.forEach((c) => zoomNotes(c));
  };
  /* Where the page has one column for them, the cards of a frame with a wide drawing are as wide as their samples make
     them (#535): such a frame is filled whole, or they would change under the reader. */
  const due = (card: El): El[] => {
    const frame = card.closest<HTMLElement>('.frame')!;
    return $('.cell[data-wide]', frame) ? $$('.cell', frame) : [card];
  };
  const near = new IntersectionObserver(
    (cards) => {
      const come = cards.filter((c) => c.isIntersecting).flatMap((c) => due(c.target as El));
      fill([...new Set(come)]);
    },
    { root: canvas, rootMargin: '100% 0px' },
  );
  const fillAll = () => fill($$('.cell[data-id]', sheet));
  UI.fillAll = fillAll; /* for the checks that go through all cards */
  /* on paper a sample stands as its movement ends: one drawn just now would be printed at its start, often unseen */
  on(window, 'beforeprint', () => {
    fillAll();
    sheet.getAnimations({ subtree: true }).forEach((a) => {
      if (a.effect?.getTiming().iterations !== Infinity) a.finish();
    });
  });

  const hay = new Map<string, string>();
  const buildSheet = () => {
    sheet.innerHTML =
      UI.topics.map(frameHTML).join('') +
      valuesHTML() +
      `<div class="none" id="none" hidden><b>맞는 것이 없습니다</b><p>생김새나 하는 일을 적어도 찾습니다.</p>${UI.button({ label: '찾기 지우기' }).replace('<button', '<button data-clear')}</div>`;
    UI.items.forEach((it) =>
      hay.set(
        it.id,
        [it.ko, it.en, it.id, ...(it.also || []), ...(it.keywords || []), it.use, topicOf(it).ko]
          .join(' ')
          .toLowerCase(),
      ),
    );
    UI.init(sheet);
    $$('.cell', sheet).forEach((c) => {
      sight.observe(c);
      near.observe(c);
    });
    if (root.dataset.print) fillAll();
  };

  /* the same elements as a dense dictionary */
  const buildDict = (ids: string[]) => {
    let last = '';
    dict.innerHTML = `<table class="dict__t"><thead><tr><th>이름</th><th>용어</th><th>언제 쓰나</th></tr></thead><tbody>${ids
      .map((id) => {
        const it = UI.items.get(id)!,
          t = topicOf(it);
        const head =
          t.id !== last ? `<tr class="dict__g"><th colspan="3">${esc(t.ko)}</th></tr>` : '';
        last = t.id;
        return `${head}<tr data-row="${it.id}" tabindex="0"${state.sel === it.id ? ' class="is-sel"' : ''}><td><b>${esc(it.ko)}</b>${mark(it)}</td><td class="ui-mono">${esc(it.en)}</td><td>${esc(it.use || '')}</td></tr>`;
      })
      .join('')}</tbody></table>`;
  };

  /* ---------- what is in use ----------
     A part counts as used when a page is built from it. For now the page is this catalogue: its rail,
     tree, bar, panels and values frame are scanned for ui-<id> classes, and for data-part="<id>" on
     pieces built by hand (the samples and previews are not). A project page can be scanned the same
     way, and its list put here instead. */
  const used = new Set<string>();
  const isPart = (id: string) => UI.items.has(id) && UI.items.get(id)!.kind === 'component';
  const collectUsed = () => {
    [rail, side, bar, insp, byId('values')].filter(Boolean).forEach((r) =>
      $$('[class*="ui-"], [data-part]', r).forEach((el) => {
        if (el.closest('#pv, .cell')) return;
        el.classList.forEach((c) =>
          UI.systems.forEach((s) => {
            if (c.startsWith(s.prefix) && !c.includes('__') && isPart(c.slice(s.prefix.length)))
              used.add(c.slice(s.prefix.length));
          }),
        );
        if (el.dataset.part && isPart(el.dataset.part)) used.add(el.dataset.part);
      }),
    );
  };
  UI.usedHere = () => [...used].sort();
  /* what the switch in the bar keeps: the parts in use here, or with a project open the ones it has */
  const inside = new Set<string>();
  const kept = () => (state.project ? inside : used);

  /* ---------- filter and search ---------- */

  let shown = 0;
  /* every level of the tree is a view: "all", "sys:<system>", "grp:<system>:<group>", a topic id */
  const sysOfTopic = (id: string | undefined) =>
    (UI.topics.find((t) => t.id === id) || {}).system || 'ui';
  const inView = (topic: string | undefined, view = state.topic) => {
    if (view === 'all') return true;
    if (view.startsWith('sys:')) return sysOfTopic(topic) === view.slice(4);
    if (view.startsWith('grp:')) {
      const [, sid, gid] = view.split(':');
      const t = UI.topics.find((x) => x.id === topic);
      return !!t && sysOfTopic(topic) === sid && groupOf(t).id === gid;
    }
    return topic === view;
  };
  const viewName = (v: string): (string | undefined)[] => {
    if (v.startsWith('sys:')) return [(UI.systems.find((x) => x.id === v.slice(4)) || {}).ko];
    if (v.startsWith('grp:')) {
      const [, sid, gid] = v.split(':');
      return [
        (UI.systems.find((x) => x.id === sid) || {}).ko,
        (GROUPS.find((g) => g.id === gid) || {}).ko,
      ];
    }
    return [];
  };
  /* the tree's rows say their place among the siblings shown (a row's group is beside it, not inside it, so a screen
     reader is not left to count), and one shown row stays the Tab stop when a close, a search or the used-only filter
     hides the one that was: the current row, else the first */
  const treePlaces = () => {
    const tree = byId('tree');
    if (!tree) return;
    const rows = $$('button.tree__row', tree);
    // hidden on its own way up to its list (a filtered row), not merely inside a closed branch
    const filtered = (r: El, list: El) => {
      for (let x: El | null = r; x && x !== list; x = x.parentElement) if (x.hidden) return true;
      return false;
    };
    const lists = new Map<El, El[]>();
    rows.forEach((r) => {
      const list = (r.parentElement!.closest('[role=group]') ?? tree) as El;
      if (filtered(r, list)) return;
      lists.set(list, [...(lists.get(list) ?? []), r]);
    });
    lists.forEach((sib) =>
      sib.forEach((r, i) => {
        r.setAttribute('aria-setsize', String(sib.length));
        r.setAttribute('aria-posinset', String(i + 1));
      }),
    );
    const shown = rows.filter((r) => !r.closest('[hidden]'));
    if (!shown.some((r) => r.tabIndex === 0)) {
      const to = shown.find((r) => r.hasAttribute('aria-current')) ?? shown[0];
      rows.forEach((x) => {
        x.tabIndex = x === to ? 0 : -1;
      });
    }
  };
  const apply = () => {
    const words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;
    let match = (id: string) => words.every((w) => hay.get(id)!.includes(w));
    if (searching && ![...hay.keys()].some(match))
      match = (id: string) => words.some((w) => w.length > 1 && hay.get(id)!.includes(w));
    const ids: string[] = [];
    $$('.cell[data-id]', sheet).forEach((c) => {
      const id = c.dataset.id!,
        ok = (!state.used || kept().has(id)) && (searching ? match(id) : inView(c.dataset.topic));
      c.hidden = !ok;
      if (ok) ids.push(id);
    });
    shown = ids.length;
    /* with a project open a search finds its values too */
    const named = (t: Token) => {
      const text = `${t.ko} ${UI.cssVar(t.path)}`.toLowerCase();
      return words.every((w) => text.includes(w));
    };
    let rows = 0;
    $$('#values .trow', sheet).forEach((r) => {
      const t = token(r.dataset.path!)!;
      r.hidden = searching && !!state.project && !named(t);
      if (!r.hidden) rows += 1;
    });
    $$('#values .val__g', sheet).forEach((g) => {
      g.hidden = !$('.trow:not([hidden])', g);
    });
    const valuesFound = searching && !!state.project && rows > 0;
    if (valuesFound) shown += rows;
    /* the parts only the project has stand first, and are found by their names */
    $$('.cell[data-own]', sheet).forEach((c) => {
      const name = c.dataset.own!.toLowerCase();
      c.hidden = searching ? !words.every((w) => name.includes(w)) : state.topic !== 'all';
      if (searching && !c.hidden) shown += 1;
    });
    $$('.frame', sheet).forEach((f) => {
      f.hidden =
        f.dataset.frame === 'values'
          ? searching
            ? !valuesFound
            : !(state.topic === 'all' || state.topic === 'values')
          : !$('.cell:not([hidden])', f);
    });
    $('[data-frame="values"] .frame__label', sheet)!.classList.toggle(
      'is-said',
      state.topic === 'values' && !searching,
    );
    /* with "쓰는 것만" on, every count says how many are in use */
    $$('.frame[data-frame]', sheet).forEach((f) => {
      const n = $('.frame__label > i', f),
        all = $$('.cell', f);
      if (n && all.length)
        n.innerHTML = UI.countWords(
          state.used
            ? all.filter((c) => c.dataset.own || kept().has(c.dataset.id!)).length
            : all.length,
        );
    });
    // a tree row's count is shown as digits and read with its words (UI.countWords)
    $$('.tree__row[data-topic]', side).forEach((r) => {
      const t = UI.topics.find((x) => x.id === r.dataset.topic),
        n = $('i', r);
      if (t && n)
        n.innerHTML = UI.countWords(
          state.used ? t.items.filter((i) => kept().has(i.id)).length : t.items.length,
        );
    });
    // a system row counts the parts of its topics, in use or all
    $$('.tree__sys[data-sys-toggle]', side).forEach((r) => {
      const items = UI.topics
          .filter((t) => (t.system || 'ui') === r.dataset.sysToggle)
          .flatMap((t) => t.items),
        n = $('i', r);
      if (n)
        n.innerHTML = UI.countWords(
          state.used ? items.filter((i) => kept().has(i.id)).length : items.length,
        );
    });
    const allN = $('.tree__row[data-topic="all"] > i', side);
    if (allN) allN.innerHTML = UI.countWords(state.used ? kept().size : UI.items.size);
    $$('.tree__g', side).forEach((g) => {
      const n = $('.tree__head > i', g),
        topicsIn = $$('.tree__node', g);
      if (n)
        n.innerHTML = UI.countWords(
          state.used
            ? topicsIn.filter((t) => $$('[data-leaf]', t).some((l) => kept().has(l.dataset.leaf!)))
                .length
            : topicsIn.length,
        );
    });
    byId('none').hidden = !(shown === 0 && state.topic !== 'values');
    sheet.hidden = covered() || state.view === 'list';
    dict.hidden = covered() || state.view !== 'list';
    if (state.view === 'list') buildDict(ids);

    /* the tree follows: the current topic is marked and open, a search leaves only what matches */
    const keep = new Set(ids);
    $$('.tree__node', side).forEach((n) => {
      const row = $('.tree__row', n),
        kids = $('.tree__kids', n);
      let any = false;
      $$('[data-leaf]', n).forEach((l) => {
        l.hidden =
          (searching && !keep.has(l.dataset.leaf!)) || (state.used && !kept().has(l.dataset.leaf!));
        if (!l.hidden) any = true;
      });
      n.hidden = (searching || state.used) && !any;
      const openNow = searching ? any : n.dataset.node === state.topic || n.dataset.open === 'true';
      kids.hidden = !openNow;
      row.setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__g', side).forEach((g) => {
      const any = !!$('.tree__node:not([hidden])', g),
        openNow = searching ? any : g.dataset.open === 'true';
      g.hidden = (searching || state.used) && !any;
      $('.tree__in', g).hidden = !openNow;
      $('.tree__head', g).setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__s[data-open]', side).forEach((s) => {
      const any = !!$('.tree__g:not([hidden])', s),
        openNow = searching ? any : s.dataset.open === 'true';
      s.hidden = (searching || state.used) && !any;
      $('.tree__sin', s).hidden = !openNow;
      $('[data-sys-toggle]', s).setAttribute('aria-expanded', String(openNow));
    });
    $$('.tree__row[data-topic], .tree__row[data-view]', side).forEach((r) =>
      !searching && !state.screen && (r.dataset.topic || r.dataset.view) === state.topic
        ? r.setAttribute('aria-current', 'true')
        : r.removeAttribute('aria-current'),
    );
    byId('hits').textContent = searching ? `${shown}건` : '';
    treePlaces();

    const t = UI.topics.find((x) => x.id === state.topic);
    byId('sampleNote').hidden =
      !ready() || !!state.screen || state.used || searching || state.topic !== 'all';
    byId('templateLink').hidden =
      !!state.screen ||
      (!!state.project && !ready()) ||
      searching ||
      !(
        state.topic === 'sys:layout' ||
        state.topic.startsWith('grp:layout:') ||
        t?.system === 'layout'
      );
    /* the switch keeps parts: over a project's values alone it has nothing to do */
    byId('usedSw').closest<HTMLElement>('.bar__used')!.hidden =
      !!state.project && state.topic === 'values' && !searching;
    byId('crumb').innerHTML =
      state.screen || (state.project && !ready())
        ? state.screen
          ? `<b>${screens.find((x) => x.id === state.screen)!.ko}</b>`
          : ''
        : searching
          ? `<span>찾기</span><b>${esc(state.q)}</b><i class="ui-mono">${shown}</i>`
          : state.topic === 'values'
            ? `<button type="button" data-topic="all">전체</button><b>색, 글자, 간격</b><i class="ui-mono">${shownTokens().length}</i>`
            : t
              ? `<button type="button" data-topic="all">전체</button><button type="button" data-topic="sys:${t.system || 'ui'}">${esc(viewName('sys:' + (t.system || 'ui'))[0])}</button><button type="button" data-topic="grp:${t.system || 'ui'}:${groupOf(t).id}">${groupOf(t).ko}</button><b>${esc(t.ko)}</b><i class="ui-mono">${shown}</i>`
              : state.topic.startsWith('sys:')
                ? `<button type="button" data-topic="all">전체</button><b>${esc(viewName(state.topic)[0])}</b><i class="ui-mono">${shown}</i>`
                : state.topic.startsWith('grp:')
                  ? `<button type="button" data-topic="all">전체</button><button type="button" data-topic="sys:${state.topic.split(':')[1]}">${esc(viewName(state.topic)[0])}</button><b>${esc(viewName(state.topic)[1])}</b><i class="ui-mono">${shown}</i>`
                  : `<b>전체</b><i class="ui-mono">${shown}</i>`;

    const n = state.project && !ready() ? '' : UI.countWords(shownTokens().length);
    $$('.tree__row[data-topic="values"] > i, [data-frame="values"] .frame__label > i').forEach(
      (x) => {
        x.innerHTML = n;
      },
    );

    const p = new URLSearchParams();
    if (state.project) p.set('project', state.project);
    if (state.screen) p.set('screen', state.screen);
    if (state.topic !== 'all') p.set('topic', state.topic);
    if (state.q) p.set('q', state.q);
    if (state.view === 'list') p.set('view', 'list');
    if (state.used) p.set('used', '1');
    if (root.dataset.theme && root.dataset.theme !== 'default') p.set('theme', root.dataset.theme);
    history.replaceState(
      null,
      '',
      location.pathname + location.search + (p.toString() ? '#' + p : ''),
    );
    requestAnimationFrame(() => zoomNotes(sheet));
  };
  on(window, 'resize', () => zoomNotes(sheet));
  /* open the system, group and topic that hold a topic (or an element's topic), nothing else */
  const openPath = (id: string) => {
    if (/^(sys|grp):/.test(id)) {
      const [, sid, gid] = id.split(':'),
        s = $(`.tree__s[data-system="${sid}"]`, side);
      if (s) s.dataset.open = 'true';
      const g = gid && s && $(`.tree__g[data-group="${gid}"]`, s);
      if (g) g.dataset.open = 'true';
      return;
    }
    const it = UI.items.get(id),
      node = $(`.tree__node[data-node="${it ? it.topic : id}"]`, side);
    if (!node) return;
    if (it) node.dataset.open = 'true';
    const g = node.closest<HTMLElement>('.tree__g'),
      s = node.closest<HTMLElement>('.tree__s');
    if (g) g.dataset.open = 'true';
    if (s) s.dataset.open = 'true';
  };
  const setTopic = (id: string) => {
    const q = byId('q');
    seen();
    showScreen(null);
    state.topic = id;
    state.q = '';
    q.value = '';
    $$('.tree__node', side).forEach((n) => {
      n.dataset.open = String(n.dataset.node === id);
    });
    openPath(id);
    apply();
    canvas.scrollTop = 0;
    /* the panel never keeps an element from outside the new view */
    const sel = state.sel ? UI.items.get(state.sel) : undefined;
    /* with a project open, 전체 with nothing chosen is its 개요 */
    if (!sel || !inView(sel.topic, id) || (state.project && id === 'all')) select(null);
  };
  const setQuery = (text: string) => {
    state.q = text;
    if (text) showScreen(null);
    if (text) state.topic = 'all';
    apply();
    canvas.scrollTop = 0;
  };
  const setView = (v: string) => {
    state.view = v;
    setSeg('views', v);
    apply();
  };

  /* ---------- selection and the inspector ---------- */

  const preview = (it: Item): string =>
    (it.render ? draw(it, it.render, state.p, true) : stage(it)) +
    (it.system === 'drawing'
      ? state.pvZoom === 'fit'
        ? '<i class="zoom-note ui-mono" data-zoom-note></i>'
        : `<i class="zoom-note ui-mono">${state.pvZoom === 'actual' ? '실제 크기' : '×' + (it.zoom || 2)}</i>`
      : '');
  const control = (it: Item, k: string, vals: string[]) => {
    const short = vals.length <= 3 && vals.map((v) => valKo(it, v, k)).join('').length <= 11;
    return short
      ? `<div class="ui-segmented-control" data-size="s" role="radiogroup" aria-label="${esc(propKo(it, k))}" data-ui="radios" data-prop="${k}">${vals.map((v) => `<button type="button" role="radio" data-value="${v}" aria-checked="${state.p[k] === v}" tabindex="${state.p[k] === v ? 0 : -1}">${esc(valKo(it, v, k))}</button>`).join('')}</div>`
      : `<span class="psel" data-part="select"><select class="ui-input" data-prop="${k}" aria-label="${esc(propKo(it, k))}">${vals.map((v) => `<option value="${v}"${state.p[k] === v ? ' selected' : ''}>${esc(valKo(it, v, k))} · ${esc(UI.figmaWord(v))}</option>`).join('')}</select></span>`;
  };
  const sec = (ko: string, body: string, open = true, id = '') =>
    body
      ? `<details class="sec" data-part="accordion"${id ? ` id="${id}"` : ''}${open ? ' open' : ''}><summary><b>${ko}</b>${icon('chevron-down', 's')}</summary><div class="sec__in">${body}</div></details>`
      : '';

  /* a value as one row: its name, a slider to drag, the number to type (the model: a property
     panel where every row is label | track | value). Colours get a swatch and a code. */
  const RANGES: [RegExp, number, number, number][] = [
    [/^draw\/weight/, 0, 1, 0.01],
    [/^draw\/text/, 0.5, 8, 0.1],
    [/^draw\/size-(leader-max|bar-m)/, 5, 40, 0.1],
    [/^draw\/size-deck-k/, 1, 2, 0.05],
    [/^draw\//, 0, 15, 0.01],
    [/^type\/tracking/, -1, 1, 0.1],
    [/^type\//, 9, 32, 1],
    [/^space\//, 0, 64, 1],
    [/^size\/icon/, 12, 28, 1],
    [/^size\/hit/, 24, 56, 1],
    [/^size\/logo/, 24, 96, 1],
    [/^size\//, 20, 48, 1],
    [/^radius\/pill/, 0, 40, 1],
    [/^radius\//, 0, 24, 1],
    [/^line\/hair/, 0.5, 2, 0.5],
    [/^line\//, 0.5, 4, 0.5],
    [/^motion\//, 0, 600, 10],
    [/^screen\/rail/, 40, 72, 1],
    [/^screen\/status/, 20, 40, 1],
    [/^screen\/phone/, 320, 480, 1],
    [/^screen\/pc-from/, 600, 1440, 1],
    [/^screen\/pc/, 1024, 1920, 1],
    [/^screen\//, 200, 480, 2],
    [/^layout\/type/, 8, 100, 0.1],
    [/^layout\/page/, 800, 2400, 1],
    [/^layout\/lead-w/, 400, 1800, 1],
    [/^layout\/motion/, 0, 2, 0.05],
    [/^layout\//, 0, 400, 0.1],
  ];
  const rangeOf = (path: string) =>
    (RANGES.find((r) => r[0].test(path)) || [0, 0, 100, 1]).slice(1) as number[];
  const valueRow = (t: Token) => {
    const off = t.edit === false ? ' disabled' : '',
      name = `<span class="trow__n" title="${esc(t.path)}">${esc(t.ko)}</span>`;
    if (t.type === 'color')
      return `<div class="trow" data-path="${t.path}" data-type="color">${name}<input type="color" aria-label="${esc(t.ko)} 색"${off}><input class="trow__v" data-kind="hex" spellcheck="false" aria-label="${esc(t.ko)} 값"${off}></div>`;
    if (t.type === 'size' || t.type === 'time')
      return `<div class="trow scrub" data-part="slider" data-path="${t.path}" data-type="${t.type}">${name}<input type="range" aria-label="${esc(t.ko)}"${off}><input class="trow__v" data-kind="num" inputmode="decimal" spellcheck="false" aria-label="${esc(t.ko)} 숫자"${off}><i></i></div>`;
    return `<div class="trow" data-path="${t.path}" data-type="text">${name}<input class="trow__v" data-kind="text" spellcheck="false" aria-label="${esc(t.ko)}"${off}></div>`;
  };

  /* the figures of a vocabulary item (a motion's distance, time, easing): kept out of the cell,
     shown here. item.spec is a list of [name, value] or a function of the current properties. */
  const spec = (it: Item) => {
    const rows: [string, string][] | undefined =
      typeof it.spec === 'function' ? it.spec(state.p) : it.spec;
    return rows && rows.length
      ? `<dl class="spec">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="ui-mono">${esc(v)}</dd>`).join('')}</dl>`
      : '';
  };
  /* the part's CAD records (src/lib/drawing/cad-records.ts) for the form shown: what it is in the office's DWG */
  const CAD_OBJECT: Record<string, string> = {
    block: '블록',
    dimension: '치수 객체',
    leader: '지시선 객체 (LEADER)',
    hatch: '해치',
  };
  const CAD_MATERIAL: Record<string, string> = {
    earth: '흙',
    concrete: '콘크리트',
    steel: '철',
    insulation: '단열재',
  };
  const CAD_MISSING: Record<string, string> = {
    block: '블록 이름',
    source: '사무소 블록인지',
    layer: '레이어',
    attributes: '속성',
    'attributes.tag': '속성 이름',
    insert: '놓는 방법',
  };
  const cadHTML = (it: Item) =>
    ((it.cad || []) as any[])
      .flatMap((r) => (r.sameAs ? UI.items.get(r.sameAs)?.cad || [] : [r]))
      .filter((r) => Object.entries(r.when || {}).every(([k, v]) => state.p[k] === v))
      .map((r) => {
        const rows: [string, string][] = [['종류', CAD_OBJECT[r.object] || r.object]];
        if (r.block)
          rows.push([
            '블록',
            `${r.block} (${r.source === 'office' ? '사무소 블록' : '우리가 만든 블록'})`,
          ]);
        if (r.layer) rows.push(['레이어', r.layer]);
        if (r.layers)
          rows.push([
            '재료별 레이어',
            Object.entries(r.layers)
              .map(([k, v]) => `${k} ${v}`)
              .join(', '),
          ]);
        for (const a of r.attributes || [])
          rows.push([
            '속성 ' + (a.tag || '(이름 모름)'),
            a.from.startsWith('value:') ? a.from.slice(6) : (it.parts || {})[a.from] || a.from,
          ]);
        if (r.text) rows.push(['글자', `${r.text.style}, ${r.text.layer}, 높이 ${r.text.height}`]);
        for (const [k, l] of Object.entries<any>(r.lines || {}))
          rows.push([
            (it.parts || {})[k] || k,
            l.layer + (l.linetype ? `, ${l.linetype.replace('{s}', '<축척>')}` : ''),
          ]);
        for (const [k, bands] of Object.entries<any>(r.patterns || {}))
          rows.push([
            `${CAD_MATERIAL[k] || k} 무늬`,
            bands
              .map(
                (b: any) =>
                  `${b.min ? (b.max ? `1/${b.min}~1/${b.max}` : `1/${b.min} 이하`) : `1/${b.max} 이상`} ${[...b.hatch.map((h: any) => h.pattern), ...(b.line ? [b.line] : [])].join(' + ') || '테두리만'}`,
              )
              .join(', '),
          ]);
        if (r.dimstyle) rows.push(['치수 스타일', r.dimstyle.replace('{s}', '<축척>')]);
        if (r.leader) rows.push(['화살표, 점', `${r.leader.arrow}, ${r.leader.dot}`]);
        if (r.insert) rows.push(['삽입 축척', String(r.insert.scale)]);
        if ((r.none || []).length)
          rows.push([
            '사무소 파일에 없는 것',
            r.none.map((m: string) => CAD_MISSING[m] || m).join(', '),
          ]);
        if ((r.missing || []).length)
          rows.push(['받지 못한 값', r.missing.map((m: string) => CAD_MISSING[m] || m).join(', ')]);
        return `<dl class="spec" data-cad>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="ui-mono">${esc(v)}</dd>`).join('')}</dl>`;
      })
      .join('');
  const renderProps = (): void => {
    const box = byId('props'),
      it = state.sel ? UI.items.get(state.sel) : undefined;
    if (state.project && !ready()) {
      box.innerHTML = '';
      return;
    }
    const inProject = !!state.project;
    if (inProject && state.val) return renderValue();
    const own = inProject && state.own ? open()!.parts.get(state.own) : undefined;
    if (own) {
      box.innerHTML = ownPartHTML(own, new Set(open()!.values.map((v) => v.name)));
      return;
    }
    if (inProject && !it && state.topic === 'all') {
      box.innerHTML = overviewHTML();
      return;
    }
    if (!it) {
      /* nothing selected: the panel names the level in view and its count, nothing more */
      const v = state.topic,
        t = UI.topics.find((x) => x.id === v);
      const name =
        v === 'all'
          ? '전체'
          : v === 'values'
            ? '색, 글자, 간격'
            : t
              ? t.ko
              : viewName(v).filter(Boolean).join(' · ');
      const n =
        v === 'values'
          ? shownTokens().length
          : [...UI.items.values()].filter((x) => inView(x.topic, v)).length;
      box.innerHTML = `<div class="insp__empty" data-level="${esc(v)}"><h2 class="insp__level">${esc(name)} <i class="ui-mono">${n}</i></h2>${icon('hand')}<p>${inProject && v === 'values' ? '값을 누르면 여기에 선언된 곳과 같이 바뀌는 것이 보입니다.' : '칸을 누르면 여기서 종류와 값을 바꿉니다.'}</p></div>`;
      return;
    }
    const props = it.render
      ? Object.entries(it.props || {})
          .map(
            ([k, vals]) =>
              `<div class="prop"><span class="prop__n">${esc(propKo(it, k))}</span>${control(it, k, vals)}</div>`,
          )
          .join('')
      : '';
    /* a page sets the shared roles to its medium, so of a layout element only its own layout/* sizes are edited here */
    const used = (it.tokens || [])
      .map(token)
      .filter((t): t is Token => !!t)
      .filter((t) => it.system !== 'layout' || (/^layout\//.test(t.path) && t.type !== 'color'));
    const sizes = used.filter((t) => (t.type === 'size' || t.type === 'time') && t.edit !== false);
    const colors = used.filter((t) => t.type === 'color');
    /* colours are edited here, in place, like the sizes: no jump to the values page */
    const values = sizes.map(valueRow).join('') + colors.map(valueRow).join('');
    box.innerHTML = `<header class="insp__id">
        <h2>${esc(it.ko)}${mark(it)}</h2>
        <p class="insp__en"><span class="ui-mono">${esc(it.en)}</span>${(it.also || []).length ? `<span>${esc(it.also!.join(', '))}</span>` : ''}</p>
        <p class="insp__use">${esc(it.use || '')}${it.more ? ' ' + esc(it.more) : ''}</p>
        ${inProject ? partHTML(it) : ''}
      </header>
      <div class="insp__view" data-wide="${!!it.wide}"><div class="insp__box" id="pv">${preview(it)}</div></div>
      ${it.template ? `<div class="insp__actual">${UI.button({ label: '크게 보기', size: 's', icon: 'start', glyph: 'maximize' }).replace('<button', `<button data-big="${it.id}"`)}</div>` : ''}
      ${
        it.system === 'drawing'
          ? `<div class="insp__actual">${seg(
              'pvZoom',
              '미리보기 크기',
              [
                ['fit', '맞춤'],
                ['big', '크게 ×' + (it.zoom || 2)],
                ['actual', '실제 크기'],
              ],
              state.pvZoom,
            )}</div>`
          : ''
      }
      ${inProject && props ? '<p class="screen__note">속성은 모양을 시험하는 곳입니다. 부품을 추가해도 화면에 자동으로 배치되지는 않습니다.</p>' : ''}
      ${sec('속성', props)}
      ${sec('수치', spec(it))}
      ${sec('값', values)}
      ${inProject ? usedByHTML(it) : ''}
      <div id="cadBox">${sec('CAD', cadHTML(it))}</div>
      ${sec('규칙', (it.rules || []).length ? '<ul class="rules">' + it.rules.map((r: string) => '<li>' + esc(r) + '</li>').join('') + '</ul>' : '', false)}`;
    UI.init(box);
    if (UI.lay) UI.lay.watch(box);
    refresh();
    requestAnimationFrame(() => zoomNotes(box));
  };
  const setProp = (k: string, v: string) => {
    const it = state.sel ? UI.items.get(state.sel) : undefined;
    if (!it) return;
    state.p[k] = v;
    const pv = byId('pv');
    pv.innerHTML = preview(it);
    UI.init(pv);
    if (UI.lay) UI.lay.watch(pv);
    requestAnimationFrame(() => zoomNotes(pv));
    const sp = byId('props').querySelector('.spec:not([data-cad])');
    if (sp && typeof it.spec === 'function') sp.outerHTML = spec(it);
    const cb = byId('cadBox');
    if (cb && it.cad) cb.innerHTML = sec('CAD', cadHTML(it));
  };

  const select = (id: string | null | undefined) => {
    const it = id ? UI.items.get(id) : undefined;
    state.sel = it ? id! : null;
    state.val = null;
    state.own = null;
    state.p = it ? UI.defaults(it) : {};
    $$('.is-sel', canvas).forEach((c) => c.classList.remove('is-sel'));
    $$('[data-leaf][aria-current]', side).forEach((l) => l.removeAttribute('aria-current'));
    if (it) {
      const c = byId(id!),
        row = $(`[data-row="${id}"]`, dict),
        leaf = $(`[data-leaf="${id}"]`, side);
      if (c) c.classList.add('is-sel');
      if (row) row.classList.add('is-sel');
      if (leaf) leaf.setAttribute('aria-current', 'true');
    }
    renderProps();
  };
  const goto = (id: string) => {
    const c = byId(id);
    if (!c || !c.classList.contains('cell')) return;
    showScreen(null);
    if (c.hidden) {
      state.topic = 'all';
      state.q = '';
      byId('q').value = '';
    }
    openPath(id);
    apply();
    select(id);
    if (state.view === 'list') {
      const row = $(`[data-row="${id}"]`, dict);
      if (row) row.scrollIntoView({ block: 'center' });
      return;
    }
    c.scrollIntoView({ block: 'center' });
  };
  UI.goto = goto;

  /* ---------- a page template, large ----------
     The dialog fills the window but a margin: a bar (name, frame, grid, slots, previous and next template, close)
     over a live page fitted to the rest. Escape and the backdrop close it (behaviours.ts); G, S, F and the arrows as in the
     template viewer. The grid and the slot boxes are Layout.overlay (src/lib/layout/overlay.ts). */
  const big: {
    id: string | null;
    frame: string | null;
    grid: boolean;
    slots: boolean;
    [k: string]: any;
  } = { id: null, frame: null, grid: false, slots: false };
  const bigPage = () => $('#big .layout-page');
  const overlay = () => {
    const pg = bigPage();
    if (pg && Layout.overlay) Layout.overlay(pg, { grid: big.grid, slots: big.slots });
  };
  const bigList = () =>
    UI.topics
      .filter((t) => t.system === 'layout')
      .flatMap((t) => t.items)
      .filter((i) => i.template);
  const renderBig = () => {
    const dlg = byId('big'),
      it = UI.items.get(big.id!)!,
      t = Layout.templates[it.template]!,
      L = UI.lay.labels;
    const chip = (k: string, ko: string, key: string) =>
      `<button type="button" class="ui-chip" data-type="filter" data-toggle data-big-show="${k}" aria-pressed="${big[k]}" title="${ko} (${key})">${ko}</button>`;
    dlg.innerHTML = `<header class="big__bar">
        <b class="big__name">${esc(it.ko)}</b><span class="big__en ui-mono">${esc(it.en)}</span>
        ${
          t.frames.length > 1
            ? seg(
                'bigFrame',
                '틀',
                t.frames.map((f) => [f, L[f]] as [string, string]),
                big.frame!,
              )
            : `<span class="big__only ui-mono">${L[t.frames[0]!]}</span>`
        }
        <span class="big__gap"></span>
        ${chip('grid', '그리드', 'G')}${chip('slots', '슬롯', 'S')}
        <span class="bar__sep"></span>
        <button type="button" class="tb" data-big-step="-1" title="앞 템플릿 (←)">${icon('chevron-left')}<span class="ui-vh">앞 템플릿</span></button>
        <button type="button" class="tb" data-big-step="1" title="다음 템플릿 (→)">${icon('chevron-right')}<span class="ui-vh">다음 템플릿</span></button>
        <button type="button" class="tb" data-close title="닫기 (Esc)">${icon('close')}<span class="ui-vh">닫기</span></button>
      </header>
      <div class="big__view">${UI.lay.stage(Layout.page(t.id, { frame: big.frame as Frame }), { live: true })}</div>`;
    UI.init(dlg);
    UI.lay.watch(dlg);
    overlay();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(overlay);
    const p = new URLSearchParams(location.hash.slice(1));
    p.set('big', big.id + (big.frame !== t.frames[0] ? '/' + big.frame : ''));
    history.replaceState(null, '', location.pathname + location.search + '#' + p);
  };
  const openBig = (id: string, frame?: string) => {
    const it = UI.items.get(id),
      t = it && it.template && Layout.templates[it.template];
    if (!t) return;
    big.id = id;
    big.frame =
      frame && t.frames.includes(frame as Frame)
        ? frame
        : state.sel === id && t.frames.includes(state.p.frame)
          ? state.p.frame
          : t.frames[0]!;
    const dlg = byId('big') as HTMLDialogElement;
    if (!dlg.open) UI.open(dlg);
    renderBig();
    if (state.sel !== id && byId(id)) select(id);
  };
  UI.openBig = openBig;
  const stepBig = (d: number) => {
    const ids = bigList().map((i) => i.id),
      i = ids.indexOf(big.id!) + d;
    if (i >= 0 && i < ids.length) openBig(ids[i]!);
  };

  /* ---------- values: read, edit, export ---------- */

  /* the changes made on the page; an open project collects its own, until they are written */
  const key = () => 'ui-system.overrides' + (state.project ? '.' + state.project : '');
  const stored = (): Record<string, string> => {
    try {
      return JSON.parse(localStorage.getItem(key()) || '{}');
    } catch (e) {
      return {};
    }
  };
  let overrides = stored();
  const probe = document.createElement('i');
  /* No transition: with reduced motion ui.css gives every element one of 1 ms, and what is read right after a change
     would still be what it was before (#510) */
  probe.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;transition:none!important';
  /* what the values are read from: it wears an open project's, as its samples do */
  probe.className = 'is-worn';
  probe.dataset.roleHost = '';
  document.body.append(probe);
  /* and one for the program's own roles */
  const own = document.createElement('i');
  own.style.cssText = probe.style.cssText;
  document.body.append(own);

  const hex2 = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n)))
      .toString(16)
      .padStart(2, '0');
  /* the value as it comes to, every reference followed: the same text is the same colour, so it is worked out once */
  const readColor = (path: string): { hex: string; text: string } =>
    colourOf(rawValue(path) || `var(${UI.cssVar(path)})`);
  const colours = new Map<string, { hex: string; text: string }>();
  const colourOf = (css: string): { hex: string; text: string } => {
    /* a text that reads the place it stands in is asked each time */
    if (/var\(|current|light-dark|inherit/i.test(css)) return workOut(css);
    const known = colours.get(css) ?? workOut(css);
    colours.set(css, known);
    return known;
  };
  const workOut = (css: string): { hex: string; text: string } => {
    probe.style.color = '';
    probe.style.color = css;
    const c = getComputedStyle(probe).color;
    let m = c.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/),
      r: number,
      g: number,
      b: number,
      a = 1;
    if (m) {
      [r, g, b] = [+m[1]!, +m[2]!, +m[3]!];
      if (m[4] !== undefined) a = +m[4];
    } else if ((m = c.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)/))) {
      [r, g, b] = [+m[1]! * 255, +m[2]! * 255, +m[3]! * 255];
      if (m[4] !== undefined) a = +m[4];
    } else return { hex: '#000000', text: c };
    const hex = '#' + hex2(r) + hex2(g) + hex2(b);
    return { hex, text: a < 1 ? `${hex} ${Math.round(a * 100)}%` : hex };
  };
  const rawValue = (path: string) =>
    getComputedStyle(probe).getPropertyValue(UI.cssVar(path)).trim();
  /* a size as { n, unit }: the unit the value was written in, or rem when it is computed */
  const readSize = (path: string): { n: number; unit: string } => {
    const raw = rawValue(path),
      m = raw.match(/^(-?[\d.]+)(rem|px|ms|s)?$/);
    if (m)
      return {
        n: +m[1]!,
        unit: m[2] || (/^draw\/size-deck-k/.test(path) ? 'x' : /^draw\//.test(path) ? 'mm' : 'rem'),
      };
    probe.style.width = `var(${UI.cssVar(path)})`;
    const px = parseFloat(getComputedStyle(probe).width) || 0;
    probe.style.width = '';
    return {
      n: Math.round((px / parseFloat(getComputedStyle(root).fontSize)) * 1000) / 1000,
      unit: 'rem',
    };
  };
  const display = (t: Token): string => {
    if (t.type === 'color') return readColor(t.path).text;
    if (t.type === 'size' || t.type === 'time') {
      const s = readSize(t.path);
      return s.unit === 'rem' ? `${s.n}rem` : `${s.n}${s.unit}`;
    }
    return rawValue(t.path);
  };
  const snapshot = () => Object.fromEntries(shownTokens().map((t) => [t.path, display(t)]));
  /* Where a change made now is kept. With a theme shown that gives the value one of its own, it is that one that is
     changed (`<path>@<theme>`); otherwise the value's `:root` one */
  const theme = () => (root.dataset.theme === 'default' ? '' : root.dataset.theme!);
  const slot = (t: Token): string =>
    state.project && theme() && valueOf(UI.cssVar(t.path))?.themes[theme()] !== undefined
      ? `${t.path}@${theme()}`
      : t.path;

  const base: Record<string, string> = {}; /* the default theme, read once */
  let clean: Record<string, string> =
    {}; /* the current theme without the changes made on the page */

  let painted: string[] = [];
  const paint = (css: string, text: string) => {
    root.style.setProperty(css, text);
    painted.push(css);
  };
  /* An open project's values are worn by what shows the project: the samples of the cards, the preview at the right,
     the large view, and whatever a sample puts elsewhere on the page. The program around them keeps its own, so that no
     project can make it unreadable (docs/SPEC.md, "The frame"). */
  const WORN = ':where(.cell__stage, .insp__view, .big__view, .is-worn)';
  const worn = document.createElement('style');
  document.head.append(worn);
  /* what the catalogue's own stylesheets declare on the root, under a theme: a value that is worked out from another
     has to be said again where the other one changes */
  const declared = new Map<string, [string, string][]>();
  const declaredIn = (id: string): [string, string][] => {
    const known = declared.get(id);
    if (known) return known;
    const found: [string, string][] = [];
    const wanted = id ? `:root[data-theme="${id}"]` : ':root';
    for (const sheet of document.styleSheets)
      for (const rule of sheet.cssRules)
        if (
          rule instanceof CSSStyleRule &&
          rule.selectorText.split(',').some((one) => one.trim() === wanted)
        )
          for (const name of rule.style)
            if (name.startsWith('--')) found.push([name, rule.style.getPropertyValue(name)]);
    declared.set(id, found);
    return found;
  };
  let changes = 0;
  const wear = (edits: [string, string][]) => {
    const { values } = open()!;
    /* the program's dark switch asks for the project's dark values; a project that has none stays as it is, whole */
    const id = theme() && values.some((v) => v.themes[theme()]) ? theme() : '';
    const all = new Map([...declaredIn(''), ...(id ? declaredIn(id) : [])]);
    for (const v of values) all.set(v.name, v.themes[id]?.value ?? v.value ?? '');
    for (const [css, text] of edits) all.set(css, text);
    /* set one by one, so that a text that is no value is left out and cannot reach past its own */
    const { style } = document.createElement('i');
    all.forEach((text, css) => style.setProperty(css, text));
    const text = `${WORN} {
      ${style.cssText}
      color-scheme: ${id === 'dark' ? 'dark' : 'light'};
      color: var(--color-ink);
      font-family: var(--font-sans);
      font-size: var(--type-body);
      letter-spacing: var(--type-tracking);
    }`;
    /* dressing anew costs the whole page's styles: not for the same values */
    if (text === worn.textContent) return;
    worn.textContent = text;
    root.dataset.roles = String((changes += 1));
  };
  const undress = () => {
    if (!worn.textContent) return;
    worn.textContent = '';
    root.dataset.roles = String((changes += 1));
  };

  /* which values `clean` was read from: it is read again when the project's are, or the theme */
  let cleanOf: { values: Value[] | null; theme: string } = { values: null, theme: '' };
  /* With reduced motion a change of the theme or of a value would start the 1 ms transition of ui.css on thousands of
     elements, and each value read after it goes through them all: the dark page stood still for 20 seconds (#510). So
     none starts while the values change. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = document.createElement('style');
  still.textContent = '*, ::before, ::after { transition-property: none !important; }';
  const applyOverrides = () => {
    if (calm.matches) document.head.append(still);
    painted.forEach((css) => root.style.removeProperty(css));
    allTokens.forEach((t) => root.style.removeProperty(UI.cssVar(t.path)));
    painted = [];
    if (!ready()) undress();
    const of = ready() ? open()!.values : null;
    if (!of || of !== cleanOf.values || theme() !== cleanOf.theme) {
      if (of) wear([]);
      clean = snapshot();
      cleanOf = { values: of, theme: theme() };
    }
    const edits = Object.entries(overrides).flatMap(([k, v]): [string, string][] => {
      const [path = '', of] = k.split('@');
      const t = token(path);
      const shown = t && (!state.project || (of ? of === theme() : slot(t) === path));
      return shown ? [[UI.cssVar(path), v]] : [];
    });
    if (!state.project) edits.forEach(([css, text]) => paint(css, text));
    else if (ready()) wear(edits);
    try {
      localStorage.setItem(key(), JSON.stringify(overrides));
    } catch (e) {
      /* private mode */
    }
    refresh();
    fitColumns(); /* the columns' roles are values too */
    if (UI.lay) UI.lay.refit();
    still.remove();
  };
  /* a message a sample gives is the sample's, though it stands at the page's edge with the program's own */
  let inSample = false;
  for (const ev of ['pointerdown', 'keydown'])
    on(
      document,
      ev,
      (e) => {
        inSample = !!(e.target as Element).closest?.(
          '.cell__stage, .insp__view, .big__view, .is-worn',
        );
      },
      true,
    );
  const ofSample = (el: HTMLElement) => {
    if (inSample) el.classList.add('is-worn');
    return el;
  };
  const { toast, snackbar } = UI;
  UI.toast = (text, opt) => ofSample(toast(text, opt));
  UI.snackbar = (text, opt) => ofSample(snackbar(text, opt));

  const swatch = (text: string | undefined) =>
    text && /^#/.test(text) ? `<i class="sw" style="background:${text.split(' ')[0]}"></i>` : '';
  const renderChanges = () => {
    const keys = Object.keys(overrides).filter((k) => token(k.split('@')[0]!));
    byId('chCount').innerHTML = keys.length ? UI.countWords(keys.length) : '';
    byId('changes').innerHTML = keys.length
      ? keys
          .map((k) => {
            const [path = '', of] = k.split('@'),
              t = token(path)!,
              v = state.project ? valueOf(UI.cssVar(path)) : undefined;
            /* a change of the theme not shown is said from its text */
            const said = (text: string) =>
              t.type === 'color' ? colourOf(text).text : literal(text);
            const here = !v || k === slot(t);
            const was = here ? clean[path]! : said((of && v.themes[of]?.value) || (v.value ?? '')),
              now = here ? display(t) : said(overrides[k]!);
            return `<div class="chg"><div class="chg__n"><b>${esc(t.ko)}</b><span class="ui-mono">${v ? v.name : path}${of ? ' · ' + (THEMES.find((x) => x.id === of)?.ko ?? of) : ''}</span></div>
        <button type="button" class="tb" data-revert="${k}" title="이 값 되돌리기">${icon('undo')}<span class="ui-vh">되돌리기</span></button>
        <p class="chg__v ui-mono"><s>${swatch(was)}${esc(was)}</s>${icon('arrow-right', 's')}<b>${swatch(now)}${esc(now)}</b></p></div>`;
          })
          .join('')
      : `<div class="pane__empty">${icon('branch')}<b>바뀐 값이 없습니다</b><p>"색, 글자, 간격"에서 값을 고치면 여기에 쌓입니다.</p></div>`;
  };
  const refresh = () => {
    $$('[data-value]').forEach((el) => {
      const t = token(el.dataset.value!);
      if (t) el.textContent = display(t);
    });
    const n = Object.keys(overrides).length;
    byId('refused').textContent = '';
    // shown as digits, read with its words after the button's name (변경 3개); empty, it is hidden
    byId('railCount').innerHTML = n ? UI.countWords(n) : '';
    renderChanges();
    const preview = $('[data-preview]', side) as HTMLButtonElement | null;
    if (preview) preview.disabled = !n;
    if (ready() && state.val) renderValue();
    $$('.trow').forEach((row) => {
      const t = token(row.dataset.path!);
      if (!t) return;
      row.dataset.changed = String(slot(t) in overrides);
      const busy = row.contains(document.activeElement) ? document.activeElement : null;
      if (t.type === 'color') {
        const c = readColor(t.path);
        $('[type=color]', row).value = c.hex;
        if (busy !== $('[data-kind=hex]', row)) $('[data-kind=hex]', row).value = c.text;
      } else if (t.type === 'size' || t.type === 'time') {
        const s = readSize(t.path),
          k = s.unit === 'rem' ? 1 / 16 : 1,
          [min, max, step] = rangeOf(t.path),
          r = $('[type=range]', row);
        r.min = String(min! * k);
        r.max = String(max! * k);
        r.step = String(step! * k);
        r.value = String(s.n);
        row.style.setProperty(
          '--_pct',
          `${Math.max(0, Math.min(100, ((s.n - min! * k) / ((max! - min!) * k)) * 100))}%`,
        );
        if (busy !== $('[data-kind=num]', row)) $('[data-kind=num]', row).value = s.n;
        row.dataset.unit = s.unit;
        /* a paper length also says its size on screen at 100 % */
        $('i', row).textContent =
          s.unit === 'mm' ? `mm · ${Math.round(s.n * 3.7795 * 100) / 100}px` : s.unit;
      } else if (busy !== $('[data-kind=text]', row))
        $('[data-kind=text]', row).value = rawValue(t.path);
    });
  };

  const editValue = (path: string) => {
    setTopic('values');
    const row = $(`.trow[data-path="${path}"]`, sheet);
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('is-hit');
    setTimeout(() => row.classList.remove('is-hit'), 1200);
    const i = $('.trow__v:not(:disabled)', row);
    if (i) i.focus({ preventScroll: true });
  };
  on(document, 'input', (e) => {
    const row = e.target.closest && e.target.closest('.trow');
    if (!row) return;
    const t = token(row.dataset.path);
    if (!t) return;
    let v = e.target.value.trim();
    if (t.type === 'color') {
      if (
        e.target.type !== 'color' &&
        !/^#[0-9a-f]{6}$/i.test(v) &&
        (!window.CSS || !CSS.supports('color', v))
      )
        return;
    } else if (t.type === 'size' || t.type === 'time') {
      if (v === '' || isNaN(+v)) return;
      v = v + (row.dataset.unit === 'mm' || row.dataset.unit === 'x' ? '' : row.dataset.unit);
    } else if (!v) return;
    overrides[slot(t)] = v;
    applyOverrides();
    /* typed back to what the project has: nothing to write */
    if (state.project && display(t) === clean[t.path]) {
      delete overrides[slot(t)];
      applyOverrides();
    }
  });

  /* ---------- an open project ---------- */

  function renderValue(): void {
    const t = token(state.val!);
    if (!t) {
      state.val = null;
      return renderProps();
    }
    byId('props').innerHTML = valueHTML({
      pending: Object.keys(overrides).length,
      ko: t.ko,
      css: UI.cssVar(t.path),
      now: display(t),
      was: slot(t) in overrides ? clean[t.path]! : null,
      swatch,
      colour: (css) => colourOf(css).text,
    });
  }
  const selectValue = (path: string) => {
    if (state.val === path) return;
    select(null);
    state.val = path;
    $(`#values .trow[data-path="${path}"]`, sheet)?.classList.add('is-sel');
    renderProps();
  };
  const openValue = (css: string) => {
    const path = pathOf(css);
    if (!path) return;
    editValue(path);
    selectValue(path);
    closeDrawers();
  };
  const selectOwn = (id: string) => {
    select(null);
    state.own = id;
    $$('.cell[data-own]', sheet)
      .find((c) => c.dataset.own === id)
      ?.classList.add('is-sel');
    renderProps();
  };
  const openPart = (id: string) => {
    closeDrawers();
    if (UI.items.has(id)) return goto(id);
    setTopic('all');
    selectOwn(id);
    $('.cell.is-sel', sheet)?.scrollIntoView({ block: 'center' });
  };

  /* the middle holds a screen in place of the cards: the one chosen in the rail, or what stands for the whole project
     while it is read, cannot be read, or has no design system */
  function covered() {
    return !!state.screen || (!!state.project && !ready());
  }
  function showScreen(id: ScreenId | null) {
    if (id !== state.screen) seen();
    state.screen = state.project || id === 'settings' ? id : null;
    dressScreen();
  }
  function dressScreen() {
    const shut = !!state.project && !ready();
    host.show(state.screen);
    byId('screen').hidden = !covered();
    app.dataset.screen = state.screen ?? (shut ? 'project' : '');
    app.classList.toggle('is-shut', shut && open()?.state !== 'loading');
    app.classList.toggle(
      'no-aside',
      covered() && !((ready() || open()?.state === 'locked') && asides.includes(state.screen!)),
    );
    $$('[data-screen-go]', rail).forEach((b) => {
      b.hidden = !state.project && b.dataset.screenGo !== 'settings';
      b.setAttribute('aria-pressed', String(b.dataset.screenGo === state.screen));
    });
    $$('.rail__b[data-pane-go]', rail).forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        String(b.dataset.paneGo === state.side && !(state.screen && state.side === 'tree')),
      ),
    );
    fitColumns();
  }
  /* the screens with something to say of what is chosen on them, in the right column */
  const asides: ScreenId[] = ['from-code', 'activity'];
  const openScreen = (id: ScreenId | null) => {
    showScreen(id);
    apply();
    renderProps();
    canvas.scrollTop = 0;
    closeDrawers();
  };

  /* the cards say what the project has; with none open they say nothing of it */
  const markCards = () => {
    inside.clear();
    $$('.cell[data-id] .proj__card', sheet).forEach((x) => x.remove());
    $$('.frame[data-frame="own"]', sheet).forEach((x) => x.remove());
    const on = ready() && !open()!.reading;
    (byId('usedSw') as unknown as HTMLInputElement).disabled = !!open()?.reading;
    $$('.cell[data-id]', sheet).forEach((c) => {
      delete c.dataset.inside;
      if (!on) return;
      const tag = cardTag(UI.items.get(c.dataset.id!)!);
      if (tag.inside) inside.add(c.dataset.id!);
      c.dataset.inside = String(tag.inside);
      $('.cell__pick', c).insertAdjacentHTML(
        'afterend',
        `<span class="proj__card">${tag.html}</span>`,
      );
    });
    const own = ownParts();
    if (on && own.length) sheet.insertAdjacentHTML('afterbegin', ownHTML(own));
  };
  /* the rows are drawn again only when there are others: a row being typed in is left alone */
  let drawn = '';
  const drawValues = () => {
    projectTokens = (open()?.values ?? []).map(tokenOf);
    const names = state.project + ' ' + shownTokens().map((t) => t.path);
    if (names !== drawn) byId('values').innerHTML = sectionsHTML();
    drawn = names;
    $$('#values .trow__n .ui-tag', sheet).forEach((x) => x.remove());
    open()?.outside.forEach((css) =>
      $(`#values .trow[data-path="${pathOf(css)}"] .trow__n`, sheet)?.insertAdjacentHTML(
        'beforeend',
        ' ' + outsideTag(),
      ),
    );
    byId('valueAct').innerHTML = ready()
      ? UI.button({ label: '값 추가', size: 's', variant: 'secondary' }).replace(
          '<button',
          '<button data-value-add',
        )
      : '';
  };
  const dressHead = () => {
    const head = byId('projHead'),
      html = headHTML();
    if (head.dataset.html === html) return;
    const focused = head.contains(document.activeElement);
    /* an open list stays open when what it lists arrives or changes */
    const listed = head.querySelector('#projMenu [aria-expanded="true"]');
    head.dataset.html = html;
    head.innerHTML = html;
    UI.init(head);
    const trigger = $<HTMLElement>('#projMenu > button');
    if (focused) trigger.focus();
    if (listed && trigger.hasAttribute('aria-haspopup')) trigger.click();
  };
  const dressProject = () => {
    const on = !!state.project;
    dressHead();
    byId('projFoot').hidden = !on;
    byId('themeFoot').hidden = on;
    byId('usedKo').textContent = on ? '이 프로젝트 것만' : '쓰는 것만';
    byId('usedKo').parentElement!.title = on
      ? '이 프로젝트에 있는 부품만 보기'
      : '이 사전 화면이 실제로 쓰는 부품만 보기';
    byId('barProj').textContent = open()?.project.name ?? '';
    drawValues();
    markCards();
    dressScreen();
  };
  /* the program's data came or changed (session.ts) */
  let held: OpenProject | null = null;
  let arriving = params.get('open');
  const onSession = () => {
    const now = open();
    if (now === held) return dressHead();
    const read = (p: OpenProject | null) => p?.state === 'ready' && !p.reading;
    const first = read(now) && !read(held);
    held = now;
    dressProject();
    if (state.val && !token(state.val)) state.val = null;
    if (state.own && !now?.reading && !now?.parts.has(state.own)) state.own = null;
    applyOverrides();
    apply();
    if (first && arriving) {
      openPart(arriving);
      arriving = null;
    } else renderProps();
  };
  const openProject = (id: string | null) => {
    seen();
    state.project = id || null;
    state.screen = null;
    state.used = false;
    (byId('usedSw') as unknown as HTMLInputElement).checked = false;
    overrides = stored();
    arriving = null;
    void readProject(state.project);
    if (!state.project) onSession();
    setTopic('all');
    if (!state.project) select(UI.topics[0]!.items[0]!.id);
    closeDrawers();
    $<HTMLElement>('#projMenu > button').focus();
  };

  /* a dialog over the page: every write is shown in one first, and 프로젝트에 저장 in it writes */
  let asking = false;
  const ask = async (
    what: Ask,
    focus?: string,
    refused = (say: string) => void toast(say, { type: 'danger' }),
  ): Promise<boolean> => {
    if (asking) return false;
    asking = true;
    try {
      const done = await host.ask(what);
      /* the pressed button may be gone: the focus goes to what stands in its place */
      if (done && focus) requestAnimationFrame(() => $<HTMLElement>(focus)?.focus());
      return done;
    } catch (e) {
      refused(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      asking = false;
    }
  };
  const askValues = async () => {
    const changes = Object.entries(overrides)
      .map(([k, value]) => [...k.split('@'), value])
      .map((x) => ({
        name: UI.cssVar(x[0]!),
        value: x.at(-1)!,
        ...(x.length > 2 ? { theme: x[1]! } : {}),
      }))
      .filter((c) => valueOf(c.name));
    const names = new Set(changes.map((c) => c.name)).size;
    const call = steps(api.update_value, { project: state.project!, changes });
    await ask(
      {
        kind: 'write',
        title: `값 ${names}개 바꾸기`,
        action: 'save',
        ...call,
        /* what is written no longer waits, before the project is read again */
        write: async (id) => {
          const done = await call.write(id);
          overrides = {};
          return done;
        },
      },
      '.rail__b[data-pane-go="changes"]',
      /* a value that does not fit is said over the button that asked */
      (say) => {
        byId('refused').textContent = say;
      },
    );
  };
  const askUpdate = async (): Promise<boolean> => {
    const preset = open()?.details?.preset;
    if (!preset?.id) return false;
    return ask(
      {
        kind: 'write',
        action: 'update',
        title: `프리셋 새 버전 받기${preset.name ? ': ' + preset.name : ''}`,
        takesFile: true,
        ...steps(api.update_design_system, { project: state.project!, preset: preset.id }),
      },
      '[data-preset-undo]',
    );
  };
  const askPart = (add: boolean): Promise<boolean> | undefined => {
    const it = state.sel ? UI.items.get(state.sel)! : null,
      part = it ? partOf(it) : { id: state.own!, ko: state.own!, whole: false };
    if (!part) return;
    const name = part.ko + (part.whole ? ' 전체' : ''),
      project = state.project!;
    return ask(
      {
        kind: 'write',
        title: `${name} ${add ? '추가' : '지우기'}`,
        action: add ? 'part' : undefined,
        danger: !add,
        takesFile: add,
        /* once the dialog is closed; with the new version in, the part is asked for again */
        update: () => void setTimeout(() => void askUpdate().then((did) => did && askPart(true))),
        ...(add
          ? steps(api.create_part, { project, preset: getSession().preset!.id, part: part.id })
          : steps(api.delete_part, { project, part: part.id })),
      },
      '#props [data-part-add], #props [data-part-delete]',
    );
  };
  const askDeleteValue = () => {
    const name = UI.cssVar(state.val!);
    return ask(
      {
        kind: 'write',
        title: `${name} 지우기`,
        danger: true,
        ...steps(api.delete_value, { project: state.project!, name }),
      },
      '#valueAct button',
    );
  };
  const askAddValue = async () => {
    const was = new Set(open()!.values.map((v) => v.name));
    const group = state.val ? valueOf(UI.cssVar(state.val))?.group : undefined;
    if (!(await ask({ kind: 'add-value', group: group ?? 'color' }))) return;
    const added = open()?.values.find((v) => !was.has(v.name));
    if (added) openValue(added.name);
  };
  on(sheet, 'focusin', (e) => {
    const r = state.project && e.target.closest('#values .trow');
    if (r) selectValue(r.dataset.path);
  });
  follow((e) => {
    if (e.kind === 'changed' || e.source !== 'agent') return;
    const name = getSession().projects?.find((p) => p.id === e.project)?.name ?? e.project;
    /* the program speaks, whatever was pressed last */
    snackbar(
      `에이전트가 ${name}의 ${e.entry.subject} 변경을 ${e.kind === 'written' ? '저장했습니다' : '미리 봤습니다'}`,
      {
        action: '활동에서 보기',
        duration: 12000,
        onAction: () => {
          if (state.project !== e.project) openProject(e.project);
          openScreen('activity');
        },
      },
    );
  });

  const download = (name: string, text: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const themeName = () =>
    (byId('themeName').value.trim() || 'my-project').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  UI.exportTheme = (name: string) => {
    const now = snapshot();
    /* a UI theme never re-points drawing roles (paper stays white); those live in drawing themes */
    const lines = allTokens
      .filter((t) => t.edit !== false && !/^draw\//.test(t.path) && now[t.path] !== base[t.path])
      .map((t) => {
        const v =
          t.type === 'color'
            ? readColor(t.path).hex
            : t.type === 'size' || t.type === 'time'
              ? ((s) => s.n + s.unit)(readSize(t.path))
              : rawValue(t.path);
        return `  ${UI.cssVar(t.path)}: ${v};`;
      });
    return `/* Theme "${name}": re-points semantic roles; components are not touched.\n   Save as themes/${name}.css, load it after tokens.semantic.css, and set <html data-theme="${name}">.\n   In Figma this is the variable mode "${name}". */\n\n:root[data-theme="${name}"] {\n${lines.join('\n') || '  /* nothing differs from the default theme */'}\n}\n`;
  };

  /* ---------- panels, theme ---------- */

  const setTheme = (id: string) => {
    const t = THEMES.find((x) => x.id === id) || THEMES[0]!;
    root.dataset.theme = t.id;
    byId('themeBtn').innerHTML = icon(t.glyph) + `<span class="ui-vh">테마: ${t.ko}</span>`;
    $$('#themes [role=menuitemradio]').forEach((o) =>
      o.setAttribute('aria-checked', String(o.dataset.value === t.id)),
    );
    applyOverrides();
  };
  const setSide = (id: string) => {
    state.side = id;
    if (app.classList.contains('no-side')) togglePanel('side');
    $$('.pane', side).forEach((p) => {
      p.hidden = p.dataset.pane !== id;
    });
    dressScreen();
  };
  function togglePanel(which: string) {
    const off = app.classList.toggle('no-' + which);
    byId(which + 'Btn').setAttribute('aria-pressed', String(!off));
    /* on a phone the two columns lie over the canvas, one at a time */
    const other = which === 'side' ? 'insp' : 'side';
    if (!off && narrow.matches && !app.classList.contains('no-' + other)) togglePanel(other);
    fitColumns();
  }
  /* below --screen-pc-from (64rem; a media query cannot read a role) the columns are drawers, closed at first */
  const narrow = matchMedia('(width < 64rem)');
  const fitPanels = () =>
    ['side', 'insp'].forEach((w) => {
      if (app.classList.contains('no-' + w) !== narrow.matches) togglePanel(w);
    });
  on(narrow, 'change', fitPanels);
  function closeDrawers() {
    if (narrow.matches) fitPanels();
  }

  /* ---------- the columns' widths ----------
     A column is as wide as its role (screen/side, screen/aside) until a person drags its edge; that width is kept in
     this browser, and Home gives the role's back. A window too narrow for both takes from the right one first; the
     width asked for returns with the room. */
  type Column = keyof typeof WIDTHS;
  const WIDTH_KEY = 'ui-system.columns';
  let asked: Partial<Record<Column, number>> = {};
  try {
    const kept = JSON.parse(localStorage.getItem(WIDTH_KEY) || '{}');
    (['side', 'insp'] as const).forEach((w) => {
      if (Number.isFinite(kept?.[w])) asked[w] = kept[w];
    });
  } catch (e) {
    asked = {};
  }
  const within = (w: Column, v: number) =>
    Math.round(Math.max(WIDTHS[w].min, Math.min(WIDTHS[w].max, v)));
  const edges = () => $$('.edge', app);
  const columnWidths = (): Record<Column, number> => {
    own.style.width = 'var(--screen-rail)';
    const rail = parseFloat(getComputedStyle(own).width);
    const role = (w: Column) => {
      own.style.width = `var(--screen-${w === 'side' ? 'side' : 'aside'})`;
      return parseFloat(getComputedStyle(own).width);
    };
    const side = asked.side ?? role('side'),
      insp = asked.insp ?? role('insp');
    own.style.width = '';
    const shown = (w: Column) =>
      !app.classList.contains('no-' + w) && !(w === 'insp' && app.classList.contains('no-aside'));
    const room = innerWidth - rail - MIDDLE;
    const over = (shown('side') ? side : 0) + (shown('insp') ? insp : 0) - room;
    if (over <= 0) return { side, insp };
    const fromInsp = shown('insp') ? Math.min(over, Math.max(0, insp - WIDTHS.insp.min)) : 0;
    return {
      side: shown('side') ? Math.max(WIDTHS.side.min, side - (over - fromInsp)) : side,
      insp: insp - fromInsp,
    };
  };
  const fitColumns = () => {
    const now = columnWidths();
    edges().forEach((d) => {
      const w = d.dataset.edge as Column;
      app.style.setProperty(`--_${w}-w`, `${now[w]}px`);
      d.setAttribute('aria-valuenow', String(Math.round(now[w])));
    });
  };
  const wireEdges = () =>
    edges().forEach((d) => {
      const w = d.dataset.edge as Column,
        way = w === 'side' ? 1 : -1;
      const set = (v: number) => {
        asked[w] = within(w, v);
        fitColumns();
      };
      UI.divider(d, {
        now: () => columnWidths()[w],
        set,
        perPixel: () => way,
        step: 16 * way,
        home: () => {
          delete asked[w];
          fitColumns();
        },
        end: () => set(WIDTHS[w].max),
        done: () => {
          /* what the window had no room for is not kept */
          if (asked[w] !== undefined) asked[w] = within(w, columnWidths()[w]);
          try {
            localStorage.setItem(WIDTH_KEY, JSON.stringify(asked));
          } catch (e) {
            /* private mode */
          }
          zoomNotes();
          UI.lay?.refit();
        },
      });
    });

  /* ---------- events ---------- */

  on(document, 'click', (e: MouseEvent) => {
    const t = e.target as El;
    if (!t.closest) return;
    /* the program's own screens and dialogs answer their presses themselves */
    if (t.closest('#screen, #dialogs, .insp--screen')) {
      /* on a phone what a screen says of the pressed row comes up over it */
      const said = t.closest('#screen tbody tr') && !t.closest('input, label');
      if (said && !app.classList.contains('no-aside') && asides.includes(state.screen!))
        if (narrow.matches && app.classList.contains('no-insp')) togglePanel('insp');
      return;
    }
    /* the large view: its bar works, a press on its page belongs to the page */
    if (t.closest<HTMLElement>('#big')) {
      const sh = t.closest<HTMLElement>('[data-big-show]');
      if (sh) {
        big[sh.dataset.bigShow!] = sh.getAttribute('aria-pressed') === 'true';
        return overlay();
      }
      const st = t.closest<HTMLElement>('[data-big-step]');
      if (st) return stepBig(+st.dataset.bigStep!);
      return;
    }
    const bg = t.closest<HTMLElement>('[data-big]');
    if (bg) return openBig(bg.dataset.big!);
    /* a press inside a sample belongs to the sample; the page only notes which cell it was in */
    if (t.closest<HTMLElement>('.cell__stage, .v__box, .insp__box')) {
      const c = t.closest<HTMLElement>('.cell[data-id]');
      if (c && state.sel !== c.dataset.id!) select(c.dataset.id!);
      return;
    }
    const hint = t.closest<HTMLElement>('[data-hint]');
    if (hint) {
      byId('q').value = hint.dataset.hint!;
      return setQuery(hint.dataset.hint!);
    }
    if (t.closest<HTMLElement>('[data-clear]')) {
      byId('q').value = '';
      setQuery('');
      return byId('q').focus();
    }
    if (t.closest('#projMenu > [data-ask="link"]')) return void ask({ kind: 'link' });
    if (t.closest('[data-screen-go="settings"]')) return openScreen('settings');
    /* 탐색 leads back to the cards, also from 설정 with no project open */
    if (!state.project && state.screen && t.closest('.rail__b[data-pane-go="tree"]'))
      openScreen(null);
    if (state.project) {
      const sc = t.closest<HTMLElement>('[data-screen-go]');
      if (sc) return openScreen(sc.dataset.screenGo as ScreenId);
      /* 탐색 leads back to the cards */
      if (t.closest('.rail__b[data-pane-go="tree"]') && state.screen) openScreen(null);
      if (t.closest('[data-preview]')) return void askValues();
      if (t.closest('[data-preset-update]')) return void askUpdate();
      if (t.closest('[data-preset-undo]') && state.project) {
        const write = presetUpdates.get(state.project);
        if (write) void ask(undoAsk(state.project, write), '[data-preset-update]');
        return;
      }
      if (t.closest('[data-part-add]')) return void askPart(true);
      if (t.closest('[data-part-delete]')) return void askPart(false);
      if (t.closest('[data-value-add]')) return void askAddValue();
      if (t.closest('[data-value-delete]')) return void askDeleteValue();
      const css = t.closest<HTMLElement>('[data-value-open]');
      if (css) return openValue(css.dataset.valueOpen!);
      const part = t.closest<HTMLElement>('[data-part-open]');
      if (part) return openPart(part.dataset.partOpen!);
      if (t.closest('[data-value-revert]')) {
        const path = state.val!;
        delete overrides[slot(token(path)!)];
        applyOverrides();
        return $<HTMLElement>(`#values .trow[data-path="${path}"] .trow__v`, sheet)?.focus();
      }
      const group = t.closest<HTMLElement>('[data-value-group]');
      if (group) {
        const first = open()!.values.find((v) => v.group === group.dataset.valueGroup);
        return first && openValue(first.name);
      }
      const value = t.closest<HTMLElement>('#values .trow');
      if (value) return selectValue(value.dataset.path!);
      const own = t.closest<HTMLElement>('.cell[data-own]');
      if (own) {
        selectOwn(own.dataset.own!);
        if (narrow.matches && app.classList.contains('no-insp')) togglePanel('insp');
        return;
      }
    }
    const paneGo = t.closest<HTMLElement>('[data-pane-go]');
    if (paneGo) return setSide(paneGo.dataset.paneGo!);
    if (t.closest<HTMLElement>('#sideBtn')) return togglePanel('side');
    if (t.closest<HTMLElement>('#inspBtn')) return togglePanel('insp');
    const gt = t.closest<HTMLElement>('[data-group-toggle]');
    if (gt) {
      const g = gt.closest<HTMLElement>('.tree__g') as El;
      if (onChevron(e as any)) {
        g.dataset.open = String(g.dataset.open !== 'true');
        return apply();
      }
      return setTopic(gt.dataset.view!);
    }
    const st = t.closest<HTMLElement>('[data-sys-toggle]');
    if (st) {
      const s = st.closest<HTMLElement>('.tree__s') as El;
      if (onChevron(e as any)) {
        s.dataset.open = String(s.dataset.open !== 'true');
        return apply();
      }
      return setTopic(st.dataset.view!);
    }
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) return editValue(ed.dataset.edit!);
    const rv = t.closest<HTMLElement>('[data-revert]');
    if (rv) {
      delete overrides[rv.dataset.revert!];
      return applyOverrides();
    }
    if (t.closest<HTMLElement>('[data-reset]')) {
      overrides = {};
      return applyOverrides();
    }
    const ex = t.closest<HTMLElement>('[data-export]');
    if (ex) {
      const n = themeName();
      return download(`${n}.css`, UI.exportTheme(n));
    }
    const go = t.closest<HTMLElement>('[data-goto]');
    if (go) {
      closeDrawers();
      return goto(go.dataset.goto!);
    }
    const leaf = t.closest<HTMLElement>('[data-leaf]');
    if (leaf) {
      if (state.project && !ready()) return;
      closeDrawers();
      return goto(leaf.dataset.leaf!);
    }
    const tp = t.closest<HTMLElement>('[data-topic]');
    if (tp && !tp.closest<HTMLElement>('.cell')) {
      if (tp.closest('.tree')) closeDrawers();
      return setTopic(
        tp.closest<HTMLElement>('.tree') &&
          state.topic === tp.dataset.topic &&
          tp.dataset.topic !== 'all' &&
          !state.q
          ? 'all'
          : tp.dataset.topic!,
      );
    }
    const row = t.closest<HTMLElement>('#dict [data-row]');
    if (row) return select(row.dataset.row!);
    const cell = t.closest<HTMLElement>('.cell[data-id]');
    if (cell && state.sel !== cell.dataset.id!) select(cell.dataset.id!);
    /* on a phone the pressed card's panel comes up over the cards */
    if (cell && narrow.matches && app.classList.contains('no-insp')) togglePanel('insp');
  });
  /* a press on a row's chevron (icons take no pointer events, so judge by position) */
  function onChevron(e: MouseEvent & { target: El }) {
    const row = e.target.closest('.tree__row'),
      c = row && row.querySelector('svg');
    // a press from the keyboard (Enter, Space; detail 0) has no pointer place: it goes to the row's view
    return !!c && e.detail !== 0 && e.clientX <= c.getBoundingClientRect().right + 2;
  }
  on(document, 'ui-pick', (e) => {
    const g = e.target,
      v = e.detail && e.detail.dataset.value;
    if (g.id === 'projMenu') {
      const what = e.detail.dataset.ask;
      if (what === 'link') void ask({ kind: 'link' });
      else if (what === 'unlink')
        void ask({ kind: 'unlink', project: open()!.project }).then(
          (done) => done && openProject(null),
        );
      else openProject(v);
    } else if (g.id === 'views') setView(v);
    else if (g.id === 'themes') setTheme(v);
    else if (g.id === 'bigFrame') {
      big.frame = v;
      renderBig();
    } else if (g.id === 'pvZoom') {
      state.pvZoom = v;
      const it = state.sel ? UI.items.get(state.sel) : undefined,
        pv = byId('pv');
      if (it && pv) {
        pv.innerHTML = preview(it);
        UI.init(pv);
        requestAnimationFrame(() => zoomNotes(pv));
      }
    } else if (g.dataset.prop && insp.contains(g)) setProp(g.dataset.prop, v);
  });
  on(bar, 'change', (e) => {
    if (e.target.id === 'usedSw') {
      state.used = e.target.checked;
      collectUsed();
      apply();
    }
  });
  on(insp, 'change', (e) => {
    if (e.target.matches('select[data-prop]')) setProp(e.target.dataset.prop, e.target.value);
  });
  on(side, 'input', (e) => {
    if (e.target.id === 'q') setQuery(e.target.value);
  });
  on(dict, 'keydown', (e) => {
    const r = e.target.closest('[data-row]');
    if (r && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      select(r.dataset.row);
    }
  });

  /* the tree from the keyboard, by the shared keys of a tree (tree-keys.ts): up and down, home and end, right opens or
     goes in, left closes or goes up (levels: a system 1, its groups 2, their topics 3, a topic's elements 4; the top
     rows 1), a letter goes to the next row whose name starts with it. Opening and closing is the chevron's: the
     row's box keeps data-open and apply() draws it; the current topic stays open, so left then goes up instead. */
  on(side, 'keydown', (e) => {
    const row = e.target.closest('.tree__row');
    const tree = byId('tree');
    if (!row || !tree || !tree.contains(row) || e.defaultPrevented) return;
    const rows = $$('button.tree__row', tree).filter((r) => !r.closest('[hidden]'));
    const move = treeMove(e, row, rows, (r) => $('.tree__n, span', r)?.textContent ?? '');
    if (!move) return;
    e.preventDefault();
    const focus = (r: El | undefined) => {
      if (!r) return;
      rows.forEach((x) => {
        x.tabIndex = x === r ? 0 : -1;
      });
      r.focus();
    };
    if (!move.toggle) return focus(move.to);
    // the row keyed is the Tab stop, so a close that hides the old one leaves one
    focus(row);
    const box = row.closest('.tree__node, .tree__g, .tree__s[data-open]') as El;
    const was = row.getAttribute('aria-expanded');
    // while searching every branch with a match is open whatever was saved: keys do not change what was saved
    if (!state.q) {
      box.dataset.open = String(was !== 'true');
      apply();
    }
    // a branch apply() keeps open (the current topic, a search) does not close: left goes up to the row above it
    if (e.key === 'ArrowLeft' && row.getAttribute('aria-expanded') === was) {
      const lvl = Number(row.getAttribute('aria-level'));
      const shown = $$('button.tree__row', tree).filter((r) => !r.closest('[hidden]'));
      focus(
        shown
          .slice(0, shown.indexOf(row))
          .reverse()
          .find((r) => Number(r.getAttribute('aria-level')) < lvl),
      );
    }
  });
  /* a template opens large with a double press on its page too */
  on(sheet, 'dblclick', (e: MouseEvent) => {
    const tg = e.target as El,
      c = tg.closest && tg.closest<HTMLElement>('.cell[data-id]');
    if (c && UI.items.get(c.dataset.id!)!.template) openBig(c.dataset.id!);
  });
  on(document, 'keydown', (e) => {
    if (byId('dialogs').childElementCount) return; /* a dialog over the page has the keys */
    const dlg = byId('big');
    if (
      dlg &&
      dlg.open &&
      !dlg.classList.contains('is-closing') &&
      !e.defaultPrevented &&
      !e.target.matches('input, textarea, select')
    ) {
      const k = e.key.toLowerCase();
      if (k === 'arrowright' || k === 'arrowleft') {
        e.preventDefault();
        return stepBig(k === 'arrowright' ? 1 : -1);
      }
      if (k === 'g' || k === 's') {
        const w = k === 'g' ? 'grid' : 'slots';
        big[w] = !big[w];
        const b = $(`#big [data-big-show="${w}"]`);
        if (b) b.setAttribute('aria-pressed', String(big[w]));
        return overlay();
      }
      if (k === 'f') {
        const fr = Layout.templates[UI.items.get(big.id!)!.template]!.frames;
        big.frame = fr[(fr.indexOf(big.frame as Frame) + 1) % fr.length]!;
        return renderBig();
      }
      return;
    }
    const typing = (e.target as El).matches('input, textarea, select, [contenteditable]');
    const q = byId('q');
    if (e.key === '/' && !typing) {
      e.preventDefault();
      setSide('tree');
      q.focus();
      q.select();
    } else if (e.key === 'Escape' && e.target === q && q.value) {
      q.value = '';
      setQuery('');
    }
  });
  on(window, 'resize', () => {
    fitColumns();
    refresh();
  });

  /* ---------- start ---------- */

  buildChrome();
  wireEdges();
  on(byId('big'), 'close', () => {
    big.id = null;
    byId('big').innerHTML = '';
    const p = new URLSearchParams(location.hash.slice(1));
    p.delete('big');
    history.replaceState(
      null,
      '',
      location.pathname + location.search + (p.toString() ? '#' + p : ''),
    );
  });
  buildSheet();
  UI.init(app);
  Object.assign(base, snapshot());
  byId('q').value = state.q;
  dressProject();
  setTheme(params.get('theme') || 'default');
  renderProps();
  collectUsed();
  setSide(state.side);
  applyOverrides();
  /* the tree is not remembered between visits: it opens fully closed, except the path to a topic
     named in the address */
  if (state.topic !== 'all' && state.topic !== 'values')
    openPath(state.topic); /* a topic, a system or a group */
  apply();
  if (params.get('big')) {
    const [id = '', fr] = params.get('big')!.split('/');
    goto(id);
    openBig(id, fr);
  } else if (params.get('open') && !state.project) goto(params.get('open')!);
  else if (state.project) renderProps();
  else if (UI.topics.length) {
    /* at the start the right side is never empty: the first element of the view in the address */
    const first = UI.topics.find((t) => t.items.length && inView(t.id)) || UI.topics[0];
    select(first!.items[0]!.id);
  }
  fitPanels();

  subscribe(onSession);
  void startSession().then(() => {
    if (state.project) return readProject(state.project);
  });
  return {
    openProject,
    openScreen,
    openValue,
    openPart,
    chooseProject: () => {
      if (narrow.matches && app.classList.contains('no-side')) togglePanel('side');
      if (state.side !== 'tree') setSide('tree');
      const b = $<HTMLElement>('#projMenu > button');
      if (b.getAttribute('aria-expanded') !== 'true') b.click();
    },
  };
}
