/* chrome.ts: what stands round the cards: the rail, the tree and the changes at the left, the bar, the head of the
   inspector. Written once at the start; catalog.ts keeps it up to date and answers the presses. */
import { UI, type El, type System, type Topic } from '../ui/ui';
import { WIDTHS } from './columns';
import { footHTML, headHTML, screens } from './project-view';
import { seg } from './segments';

const { esc, icon } = UI;
interface Group {
  id: string;
  ko: string;
}

/* a system shows only the groups it has topics in, in this order (layout: 틀, 부품, 템플릿) */
export const GROUPS = [
  { id: 'frame', ko: '틀' },
  { id: 'parts', ko: '부품' },
  { id: 'screens', ko: '화면' },
  { id: 'terms', ko: '용어' },
  { id: 'templates', ko: '템플릿' },
];
/* the themes a person chooses between. A theme is a file under src/tokens/ui/themes/, imported by
   src/pages/catalog.css; `sample` is one more, for the checks of the re-skin, and is not offered */
export const THEMES = [
  { id: 'default', ko: '밝게', glyph: 'sun' },
  { id: 'dark', ko: '어둡게', glyph: 'moon' },
  { id: 'neobrutalism', ko: '네오 브루탈리즘', glyph: 'shapes' },
  { id: 'bento', ko: '벤토', glyph: 'dashboard' },
];

export const groupOf = (t: { group?: string }) =>
  GROUPS.find((g) => g.id === (t.group || 'parts')) || GROUPS[0]!;

/** Fills the regions and adds the edges of the two columns and the dialog of the large view (`#big`); `values` is how
    many values the catalogue has. */
export const buildChrome = (
  { app, rail, side, bar, insp }: Record<'app' | 'rail' | 'side' | 'bar' | 'insp', El>,
  state: { used: boolean; view: string },
  values: number,
) => {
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
        <button type="button" class="tree__row tree__row--top tree__row--last" role="treeitem" aria-level="1" tabindex="-1" data-topic="values">${icon('sliders')}<span class="tree__n">색, 글자, 간격</span><i>${UI.countWords(values)}</i></button>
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
