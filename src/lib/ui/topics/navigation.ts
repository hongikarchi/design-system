/* Topic: 내비게이션 (Navigation). Registry and behaviour; the look is in navigation.css.
   How a person moves between screens and along a long one. Every sample sits on a piece of
   a phone or of a desktop page and really moves: tabs switch, the drawer slides in, pages turn. */
import { UI, type Topic, type El, type Props } from '../ui';

const { icon, attrs, pic, $, $$, on } = UI;

const sheets: [string, string][] = [
  ['A-001', '배치도'],
  ['A-101', '1층 평면도'],
  ['A-102', '2층 평면도'],
  ['A-103', '3층 평면도'],
  ['A-104', '지붕 평면도'],
  ['A-201', '종단면도'],
  ['A-202', '횡단면도'],
  ['A-301', '정면도'],
  ['A-302', '배면도'],
  ['A-401', '상세도'],
];
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);
const row = ([no, t]: [string, string]) => `<li><span>${t}</span><span>${no}</span></li>`;
const mini = (label: string, inner: string, extra = '') =>
  `<button type="button" class="demo-mini" aria-label="${label}" ${extra}>${inner}</button>`;
const closeBtn = (still: boolean) =>
  `<button type="button" class="ui-button" data-variant="ghost" data-size="s" data-icon="only" aria-label="닫기"${still ? '' : ' data-close'}>${icon('close')}</button>`;

/* tab bar: with badge on, a place carries the dot (something new) or a count (how many wait) */
const places: [string, string, (true | number)?][] = [
  ['home', '홈'],
  ['folder', '도면', 3],
  ['bell', '알림', true],
  ['settings', '설정'],
];
const tabBar = (p: Props) => {
  /* words where there is room: under the icons of the bottom row; on the rail only when asked (labels=true), short */
  const bare = p.labels === 'false' || (p.side === 'left' && p.labels !== 'true');
  return `<nav ${attrs('tab-bar', p)} aria-label="주 메뉴" data-ui="pick">${places
    .map(([g, t, mark], i) => {
      const on = p.badge === 'true' ? mark : undefined;
      const count = typeof on === 'number' && on > 0 ? (on > 99 ? '99+' : String(on)) : '';
      /* the mark comes after the words, so a reader hears the name first; it is placed over the icon by CSS */
      const sign =
        on === true
          ? '<span class="ui-badge ui-tab-bar__badge" data-type="dot"></span>'
          : count
            ? `<span class="ui-badge ui-tab-bar__badge" data-type="count">${count}</span>`
            : '';
      /* without words the count is said in the place's name */
      const name = count ? `${t} ${count}` : t;
      /* on the rail the whole name is also the hover tip: without words it is the only one, with them it shows a cut one */
      const tip = bare
        ? ` aria-label="${name}" title="${t}"`
        : p.side === 'left'
          ? ` title="${t}"`
          : '';
      return `<button type="button" class="ui-tab-bar__item" data-pick${i === 0 ? ' aria-current="page"' : ''}${tip}>${icon(g)}${bare ? '' : `<span>${t}</span>`}${sign}</button>`;
    })
    .join('')}</nav>`;
};

/* top tabs */
const kinds: [string, string, string, string][] = [
  ['평면', 'plan', '1층 평면도', 'A-101'],
  ['단면', 'section', '종단면도', 'A-201'],
  ['배치', 'site', '배치도', 'A-001'],
];
const topTabs = (p: Props) => {
  const id = UI.uid('tabs');
  return `<div ${attrs('top-tabs', p)} data-ui="tabs"><div class="ui-top-tabs__list" role="tablist" aria-label="도면 종류">${kinds
    .map(
      ([t], i) =>
        `<button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${t}</button>`,
    )
    .join('')}</div>${kinds
    .map(
      ([, g, name, no], i) =>
        `<div class="ui-top-tabs__panel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? ' hidden' : ''}><span class="demo-navigation-sheet"><i>${pic(g)}</i><span><b>${name}</b><span>${no}</span></span></span></div>`,
    )
    .join('')}</div>`;
};

/* drawer: the left one holds the menu, the right one holds filters */
const menuPlaces: [string, string][] = [
  ['home', '홈'],
  ['file', '도면'],
  ['grid', '모형'],
  ['users', '회의'],
  ['settings', '설정'],
];
const drawerInner = (p: Props, still: boolean) =>
  p.side === 'right'
    ? `<header class="ui-drawer__head"><h2>필터</h2>${closeBtn(still)}</header>
      <div class="ui-drawer__body">${['평면도', '단면도', '배치도'].map((t, i) => `<label class="ui-checkbox" data-ui="checkbox"><input type="checkbox"${i < 2 ? ' checked' : ''}><span class="ui-checkbox__box"></span><span>${t}</span></label>`).join('')}</div>
      <footer class="ui-drawer__foot"><button type="button" class="ui-button"${still ? '' : ' data-close'}>취소</button><button type="button" class="ui-button" data-variant="primary"${still ? '' : ' data-close'}>적용</button></footer>`
    : `<header class="ui-drawer__head"><h2>메뉴</h2>${closeBtn(still)}</header>
      <nav class="ui-drawer__nav" aria-label="메뉴" data-ui="pick">${menuPlaces.map(([g, t], i) => `<a href="#" class="ui-opt" data-pick${i === 1 ? ' aria-current="page"' : ''}${still ? '' : ' data-close'}>${icon(g)}${t}</a>`).join('')}</nav>`;

/* breadcrumb: names is the path from the first level to the current one */
const crumbs = (names: string[], p: Props) => {
  const last = names.length - 1;
  const link = (i: number) => `<li><a href="#" data-level="${i}">${names[i]}</a></li>`;
  const hidden = p.type === 'collapsed' && names.length > 3 ? range(1, last - 1) : [];
  const more = hidden.length
    ? `<li><span class="ui-breadcrumb__more" data-ui="menu"><button type="button" aria-haspopup="menu" aria-expanded="false" aria-label="가려진 단계 ${hidden.length}개">${icon('more-horizontal')}</button><span class="ui-float" role="menu" hidden>${hidden.map((i) => `<button type="button" class="ui-opt" role="menuitem" tabindex="-1" data-level="${i}">${icon('folder')}${names[i]}</button>`).join('')}</span></span></li>`
    : '';
  return `<nav ${attrs('breadcrumb', p)} aria-label="경로"><ol>${link(0)}${more}${range(1, last)
    .filter((i) => !hidden.includes(i))
    .map(link)
    .join('')}<li><span aria-current="page">${names[last]}</span></li></ol></nav>`;
};
type Folder = { name: string; kids?: Folder[] };
const tree: Folder = {
  name: '홈',
  kids: [
    {
      name: '공모',
      kids: [
        {
          name: '도면',
          kids: [
            { name: '평면도', kids: [{ name: '1층 평면도' }, { name: '2층 평면도' }] },
            { name: '단면도', kids: [{ name: '종단면도' }, { name: '횡단면도' }] },
          ],
        },
        { name: '모형', kids: [{ name: '1:200 모형' }, { name: '1:500 모형' }] },
      ],
    },
    { name: '자료실', kids: [{ name: '현장 사진' }, { name: '참고 자료' }] },
  ],
};

/* pagination */
const pagination = (p: Props, page: number, total = 5) => {
  const step = (d: number, text: string, label: string) =>
    `<button type="button" class="ui-pagination__step" data-step="${d}"${p.type === 'simple' ? '' : ` aria-label="${label}"`}>${d < 0 ? icon('chevron-left', 's') : ''}${p.type === 'simple' ? text : ''}${d > 0 ? icon('chevron-right', 's') : ''}</button>`;
  return `<nav ${attrs('pagination', p)} aria-label="페이지" data-ui="pagination" data-page="${page}" data-total="${total}">${step(-1, '이전', '이전 페이지')}${
    p.type === 'simple'
      ? `<span class="ui-pagination__count" aria-live="polite"><b>${page}</b> / ${total}</span>`
      : range(1, total + 1)
          .map(
            (n) =>
              `<button type="button" class="ui-pagination__page" data-page="${n}" aria-label="${n}페이지"${n === page ? ' aria-current="page"' : ''}>${n}</button>`,
          )
          .join('')
  }${step(1, '다음', '다음 페이지')}</nav>`;
};

/* infinite scroll */
const feedRow = (i: number) =>
  `<li class="ui-infinite-scroll__row"><span>${Math.floor(i / 4) + 1}층 ${['평면도', '천장도', '전개도', '상세도'][i % 4]}</span><span>A-${101 + i}</span></li>`;
const feed = (p: Props) =>
  `<div ${attrs('infinite-scroll', p)}${p.state === 'idle' ? ' data-ui="infinite-scroll navigation-feed"' : ''} tabindex="0" role="region" aria-label="도면 목록"><ul class="ui-infinite-scroll__list">${range(
    0,
    p.state === 'idle' ? 6 : 2,
  )
    .map(feedRow)
    .join(
      '',
    )}</ul><p class="ui-infinite-scroll__status" role="status"><span data-when="idle">${icon('arrow-down', 's')}내리면 더 불러옵니다</span><span data-when="loading"><i class="ui-infinite-scroll__spin"></i>불러오는 중</span><span data-when="end">20장을 모두 불러왔습니다<button type="button" class="ui-infinite-scroll__again">처음으로</button></span></p></div>`;

/* back navigation */
const back = (p: Props, more = '') =>
  `<button type="button" ${attrs('back-navigation', p)} aria-label="${p.type === 'close' ? '닫기' : p.type === 'arrow-label' ? '도면으로 돌아가기' : '뒤로'}"${more}>${icon(p.type === 'close' ? 'close' : p.type === 'arrow-label' ? 'chevron-left' : 'arrow-left')}${p.type === 'arrow-label' ? '도면' : ''}</button>`;

/* app frame: the window of a program or a web screen, in its PC or phone form. On a screen it fills the window and only
   the screen scrolls; the specimen (data-static) is the same frame at 0.4 of its size, so it fits a cell. In the sample
   a place in the side column, the rail or the tab bar opens its screen: the top bar takes its name. */
const framePlaces = ['개요', '값', '부품', '활동'];
const appFrame = (p: Props, live = false) =>
  `<div ${attrs('app-frame', p)} data-static${live ? ' data-ui="navigation-frame"' : ''}>${p.rail === 'true' ? `<div class="ui-app-frame__rail">${tabBar({ labels: 'false', badge: 'false', side: 'left' })}</div>` : ''}
    <nav class="ui-app-frame__side" aria-label="곳" data-ui="pick">${framePlaces.map((t, i) => `<button type="button" class="ui-opt" data-pick${i === 1 ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>
    <header class="ui-app-frame__top">${p.form === 'phone' ? back({ type: 'arrow', state: 'default' }) : ''}<b>${framePlaces[1]}</b></header>
    <main class="ui-app-frame__screen"><i class="demo-lines"></i></main>${p.aside === 'right' ? '<aside class="ui-app-frame__aside" aria-label="자세히"><i class="demo-lines"></i></aside>' : ''}${p.form === 'pc' ? '' : `<div class="ui-app-frame__tab-bar">${tabBar({ labels: 'true', badge: 'false', side: 'bottom' })}</div>`}
  </div>`;

export const navigation: Topic = {
  id: 'navigation',
  ko: '내비게이션',
  en: 'Navigation',
  group: 'parts',
  note: '화면 사이를 오가고 긴 화면을 따라가는 것',
  items: [
    {
      id: 'tab-bar',
      ko: '탭 바',
      en: 'Tab bar',
      also: ['하단 탭', '바텀 내비게이션', '하단 메뉴', '내비게이션 레일'],
      keywords: [
        '휴대폰 맨 아래 아이콘 줄',
        '아래에 붙은 메뉴 네 개',
        '홈 알림 설정이 나란히',
        '앱 아래쪽 메뉴',
        '창 왼쪽의 좁은 아이콘 줄',
      ],
      use: '앱의 큰 갈래 서너 개를 늘 보이게 둘 때. PC의 옆 레일은 아이콘만 두지만, 처음 쓰는 사람이 많으면 아이콘 아래에 짧은 이름을 단다(labels=true).',
      rules: ['옆 레일의 이름은 두세 글자로 짧게 쓴다. 길면 잘린다.'],
      diff: { 'top-tabs': '화면 하나가 아니라 앱 전체', gnb: '웹 머리가 아니라 앱 아래쪽' },
      props: {
        labels: ['auto', 'true', 'false'],
        badge: ['false', 'true'],
        side: ['bottom', 'left'],
      },
      labels: {
        labels: '글자',
        auto: '자리에 맞게',
        'labels.true': '레일에도',
        badge: '알림 표시',
        side: '자리',
        bottom: '아래 줄',
        left: '옆 레일',
      },
      parts: {
        항목: 'item',
        아이콘: 'icon',
        글자: 'label',
        '지금 표시': 'active-indicator',
        '알림 점': 'badge',
        '알림 수': 'count',
      },
      /* slots: none; the items come from a data prop, each with its icon, label, dot or count, and own props */
      slots: {},
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/selected',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/line-2',
        'type/small',
        'space/2',
        'size/hit-touch',
        'size/icon',
        'radius/s',
        'line/hair',
        'motion/fast',
        'screen/rail',
      ],
      wide: true,
      render: (p) =>
        p.side === 'left' ? `<div class="demo-navigation-railbox">${tabBar(p)}</div>` : tabBar(p),
      stage: (p) =>
        `<div class="demo-phone demo-navigation-phone" data-edge="bottom" data-ui="navigation-screens"><div class="demo-navigation-view"><b>홈</b><div class="demo-lines"></div></div>${tabBar({ ...p, badge: 'true' })}</div>`,
    },
    {
      id: 'top-tabs',
      ko: '탭',
      en: 'Tabs',
      also: ['상단 탭', '탭 메뉴', '탭 내비게이션'],
      keywords: [
        '위에 나란히 놓인 제목들',
        '밑줄이 옮겨 가는 메뉴',
        '누르면 아래 내용이 바뀜',
        '서류철 꼬리표',
      ],
      use: '한 화면 안에서 내용을 갈래로 나눠 볼 때.',
      diff: {
        'segmented-control': '보기가 아니라 내용이 바뀐다',
        'tab-bar': '한 화면 안쪽만 가른다',
        gnb: '사이트가 아니라 한 화면 안',
      },
      props: { type: ['underline', 'boxed'], state: ['default', 'hover', 'focus'] },
      labels: { underline: '밑줄', boxed: '상자' },
      parts: { '탭 줄': 'tab-list', 탭: 'tab', '지금 표시': 'indicator', 내용: 'panel' },
      /* the tabs come from a data prop; the panel of the current tab is the main content */
      slots: { children: 'panel' },
      tokens: [
        'color/surface',
        'color/ground-2',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/line',
        'color/focus',
        'type/body',
        'space/1',
        'space/2',
        'space/3',
        'radius/s',
        'line/hair',
        'line/strong',
        'motion/fast',
      ],
      wide: true,
      render: (p) => topTabs(p),
      stage: (p) => `<div class="demo-screen">${topTabs(p)}</div>`,
    },
    {
      id: 'drawer',
      ko: '드로어',
      en: 'Drawer',
      also: ['사이드 메뉴', '내비게이션 드로어', '사이드 패널', '오프캔버스'],
      keywords: [
        '옆에서 밀려 나오는 판',
        '왼쪽에서 나오는 메뉴',
        '화면 옆을 덮는 서랍',
        '뒤가 어두워지는 옆 판',
      ],
      use: '메뉴나 필터를 옆에 숨겼다가 꺼낼 때.',
      diff: {
        'bottom-sheet': '아래가 아니라 옆에서 나온다',
        'mobile-menu': '화면 한쪽만 덮는다',
        modal: '가운데가 아니라 옆에 붙는다',
      },
      props: { side: ['left', 'right'] },
      parts: { 막: 'scrim', 머리: 'header', 메뉴: 'nav', 몸: 'body', 발: 'footer', 닫기: 'close' },
      tokens: [
        'color/selected',
        'color/ink',
        'color/ink-2',
        'type/title',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'size/hit',
        'radius/m',
        'line/hair',
        'shadow/float',
        'motion/fast',
        'motion/slow',
        'motion/ease',
      ],
      render: (p) =>
        `<div ${attrs('drawer', p, 'ui-layer')} data-static role="dialog" aria-label="${p.side === 'right' ? '필터' : '메뉴'}">${drawerInner(p, true)}</div>`,
      stage: () => {
        const a = UI.uid('drawer'),
          b = UI.uid('drawer');
        return `<div class="demo-navigation-row">${mini('드로어 열기', '<i data-is="scrim"></i><i data-is="panel" data-at="drawer"></i><i data-at="drawer-lines"></i>', `data-open="#${a}"`)}<div class="demo-navigation-col"><button type="button" class="ui-button" data-open="#${a}">${icon('menu')}메뉴</button><button type="button" class="ui-button" data-open="#${b}">필터${icon('sliders')}</button></div>
            <dialog class="ui-layer ui-drawer" data-side="left" id="${a}" aria-label="메뉴">${drawerInner({ side: 'left' }, false)}</dialog>
            <dialog class="ui-layer ui-drawer" data-side="right" id="${b}" aria-label="필터">${drawerInner({ side: 'right' }, false)}</dialog></div>`;
      },
    },
    {
      id: 'breadcrumb',
      ko: '브레드크럼',
      en: 'Breadcrumb',
      also: ['경로', '이동 경로', '빵부스러기'],
      keywords: [
        '홈 > 도면 > 평면도',
        '꺾쇠로 이어진 글자',
        '지금 어디인지 보여 주는 줄',
        '점 세 개로 줄인 경로',
      ],
      use: '깊은 곳에서 지금 자리와 윗단계를 보일 때.',
      diff: { 'back-navigation': '지나온 단계가 다 보인다' },
      props: { type: ['full', 'collapsed'], separator: ['chevron', 'slash'] },
      labels: {
        full: '다 보이기',
        collapsed: '가운데 접기',
        separator: '사이 표시',
        chevron: '꺾쇠',
        slash: '빗금',
      },
      parts: {
        단계: 'crumb',
        '사이 표시': 'separator',
        '접힌 단계': 'overflow',
        '지금 자리': 'current',
      },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'type/label',
        'space/2',
        'size/control-s',
        'radius/s',
      ],
      wide: true,
      render: (p) => crumbs(['홈', '공모', '도면', '평면도'], p),
      stage: () => `<div class="demo-navigation-pane" data-ui="navigation-path"></div>`,
    },
    {
      id: 'sticky-header',
      ko: '스티키 헤더',
      en: 'Sticky header',
      also: ['고정 헤더', '상단 고정', '픽스드 헤더'],
      keywords: ['내려도 위에 붙어 있는 줄', '스크롤해도 따라오는 머리', '위에 고정된 제목 줄'],
      use: '길게 내려도 제목과 도구를 위에 붙여 둘 때.',
      diff: { 'shrinking-header': '크기는 그대로, 붙어만 있다' },
      props: { scrolled: ['false', 'true'] },
      labels: { scrolled: '스크롤', false: '맨 위', true: '내린 뒤' },
      parts: { 제목: 'title', 도구: 'action' },
      slots: { children: 'title', props: ['action'] },
      tokens: [
        'color/surface',
        'color/line',
        'space/1',
        'space/2',
        'space/3',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        `<header ${attrs('sticky-header', p)} data-ui="sticky-header"><b class="ui-sticky-header__title">도면 목록</b><button type="button" class="ui-button" data-variant="ghost" data-size="s" data-icon="only" aria-label="찾기">${icon('search')}</button></header>`,
      stage: (p) =>
        `<div class="demo-screen"><div class="demo-navigation-scroller" tabindex="0" role="region" aria-label="도면 목록">${UI.items.get('sticky-header')!.render!(p)}<ul class="demo-navigation-rows">${sheets.map(row).join('')}</ul></div></div>`,
    },
    {
      id: 'floating-action-button',
      ko: '플로팅 버튼',
      en: 'Floating action button',
      also: ['FAB', '플로팅 액션 버튼', '떠 있는 버튼'],
      keywords: [
        '오른쪽 아래 떠 있는 동그란 단추',
        '더하기 동그라미',
        '화면 위에 뜬 단추',
        '스크롤해도 따라오는 단추',
      ],
      use: '화면의 으뜸 동작 하나를 늘 떠 있게 둘 때.',
      diff: { button: '내용 위에 떠서 늘 보인다' },
      props: { type: ['icon', 'extended'], state: ['default', 'hover', 'pressed', 'focus'] },
      labels: { icon: '아이콘만', extended: '글과 함께' },
      parts: { 아이콘: 'icon', 글: 'label' },
      tokens: [
        'color/cta',
        'color/cta-hover',
        'color/on-cta',
        'type/body',
        'space/2',
        'space/3',
        'space/4',
        'size/hit-touch',
        'radius/pill',
        'line/hair',
        'shadow/float',
        'motion/fast',
      ],
      render: (p) =>
        `<button type="button" ${attrs('floating-action-button', p)}${p.type === 'extended' ? '' : ' aria-label="새 도면"'}>${icon('plus')}${p.type === 'extended' ? '<span>새 도면</span>' : ''}</button>`,
      stage: (p) =>
        `<div class="demo-phone" data-edge="bottom" data-ui="navigation-add"><ul class="demo-navigation-rows" aria-live="polite">${sheets.slice(1, 4).map(row).join('')}</ul><span class="demo-navigation-corner">${UI.items.get('floating-action-button')!.render!(p)}</span></div>`,
    },
    {
      id: 'pagination',
      ko: '페이지네이션',
      en: 'Pagination',
      also: ['페이지 번호', '페이징', '쪽 번호'],
      keywords: [
        '아래에 1 2 3 숫자 단추',
        '이전 다음 화살표',
        '쪽 번호 누르기',
        '목록을 여러 쪽으로 나눔',
      ],
      use: '긴 목록을 쪽으로 나눠 번호로 오갈 때.',
      diff: { 'infinite-scroll': '쪽을 나누고 번호로 간다' },
      props: { type: ['numbers', 'simple'], position: ['first', 'middle', 'last'] },
      labels: {
        numbers: '번호',
        simple: '앞뒤만',
        first: '첫 쪽',
        middle: '가운데',
        last: '끝 쪽',
      },
      parts: { 이전: 'previous', 번호: 'page', '지금 쪽': 'current', 다음: 'next' },
      tokens: [
        'color/surface',
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/label',
        'font/sans',
        'font/mono',
        'space/1',
        'space/2',
        'size/control-s',
        'radius/s',
        'line/hair',
        'motion/fast',
      ],
      wide: true,
      render: (p) =>
        pagination(p, ({ first: 1, middle: 3, last: 5 } as Record<string, number>)[p.position]!),
      stage: (p) =>
        `<div class="demo-navigation-stack-y" data-ui="navigation-pages"><ul class="demo-navigation-rows" aria-live="polite">${sheets.slice(0, 2).map(row).join('')}</ul>${pagination(p, 1)}</div>`,
    },
    {
      id: 'infinite-scroll',
      ko: '무한 스크롤',
      en: 'Infinite scroll',
      also: ['인피니트 스크롤', '끝없는 스크롤', '자동 더 보기'],
      keywords: [
        '내리면 계속 나오는 목록',
        '끝에 닿으면 더 불러옴',
        '쪽 번호가 없는 긴 목록',
        '아래에서 빙글 돌고 이어짐',
      ],
      use: '끝에 닿으면 다음 것을 이어 붙일 때.',
      diff: { pagination: '번호 없이 끝에서 이어진다' },
      props: { state: ['idle', 'loading', 'end'] },
      labels: { idle: '기다림', loading: '불러오는 중', end: '끝' },
      parts: { 목록: 'list', 줄: 'row', '상태 줄': 'status', '도는 표시': 'spinner' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'type/label',
        'type/small',
        'font/mono',
        'space/2',
        'radius/s',
        'line/hair',
        'motion/slow',
      ],
      wide: true,
      render: (p) => feed(p),
    },
    {
      id: 'back-navigation',
      ko: '뒤로 가기',
      en: 'Back navigation',
      also: ['백 버튼', '뒤로 버튼', '이전 화면'],
      keywords: [
        '왼쪽 위 화살표',
        '꺾쇠와 앞 화면 이름',
        '이전 화면으로 돌아감',
        '엑스로 닫고 돌아가기',
      ],
      use: '한 단계 들어온 화면에서 되돌아갈 때.',
      diff: { breadcrumb: '바로 앞 단계로만 간다' },
      props: {
        type: ['arrow', 'arrow-label', 'close'],
        state: ['default', 'hover', 'pressed', 'focus'],
      },
      labels: { arrow: '화살표', 'arrow-label': '앞 화면 이름', close: '닫기' },
      parts: { 아이콘: 'icon', '앞 화면 이름': 'label' },
      slots: { children: 'label' },
      tokens: [
        'color/hover',
        'color/press',
        'color/ink',
        'color/ink-2',
        'type/body',
        'space/1',
        'space/2',
        'size/control',
        'size/hit-touch',
        'radius/s',
        'motion/fast',
      ],
      render: (p) => back(p),
      stage: () =>
        `<div class="demo-phone" data-edge="top" data-ui="navigation-stack" data-depth="0"><header class="demo-navigation-appbar">${back({ type: 'arrow-label' }, ' hidden')}<b>도면</b></header><div class="demo-navigation-stack"><ul class="ui-list" data-density="compact" data-screen="0">${[
          ['1층 평면도', 'plan', 'A-101 / 1:200'],
          ['종단면도', 'section', 'A-201 / 1:200'],
        ]
          .map(
            ([t, g, m]) =>
              `<li><button type="button" class="ui-list__row" data-go="${t}" data-pic="${g}" data-meta="${m}"><span class="ui-list__title">${t}</span>${icon('chevron-right', 's')}</button></li>`,
          )
          .join(
            '',
          )}</ul><div class="demo-navigation-detail" data-screen="1" inert><i></i><span></span></div></div></div>`,
    },
    {
      id: 'app-frame',
      ko: '앱 틀',
      en: 'App frame',
      also: ['앱 셸', '앱 레이아웃', '창 틀', '웹 화면 틀', '반응형 틀', '휴대폰 틀'],
      keywords: [
        '왼쪽 메뉴 기둥과 위 막대',
        '관리 프로그램의 바깥 틀',
        '옆 기둥, 위 줄, 가운데 화면',
        '가운데만 스크롤되는 창',
        '휴대폰에서는 아래 탭, 넓은 화면에서는 옆 기둥',
        '창이 좁아지면 휴대폰 모양이 되는 틀',
      ],
      use: '프로그램 창이나 웹 화면의 바깥 틀을 세울 때. 넓은 화면은 아이콘 줄, 옆 기둥, 위 막대, 화면, 오른쪽 판이고, 휴대폰은 위 막대, 화면 하나, 아래 탭 막대다. 옆 기둥과 위 막대는 줄 때만 그리고, 주지 않으면 화면이 그 자리를 쓴다. 화면 안의 부품은 틀이 세로로 쌓고, 맨 앞의 스티키 헤더가 화면 제목 줄이 된다.',
      diff: {
        'sidebar-layout': '그 모양을 쓰는 부품. 창을 채우고 화면만 스크롤된다',
        drawer: '옆 기둥이 늘 서 있다',
        'tab-bar': '틀이 탭 바를 아이콘 줄과 아래 막대 자리에 담는다',
      },
      props: { form: ['pc', 'phone', 'auto'], aside: ['none', 'right'], rail: ['false', 'true'] },
      labels: {
        form: '모양',
        pc: '넓은 화면',
        phone: '휴대폰',
        auto: '창 폭 따라',
        aside: '오른쪽 판',
        none: '없음',
        right: '오른쪽',
        rail: '아이콘 줄',
        false: '없음',
        true: '있음',
      },
      parts: {
        '아이콘 줄': 'rail',
        '옆 기둥': 'side',
        '위 막대': 'top-bar',
        화면: 'screen',
        '오른쪽 판': 'aside',
        '아래 탭 막대': 'tab-bar',
      },
      slots: { children: 'screen', props: ['side', 'top-bar', 'aside', 'rail', 'tab-bar'] },
      tokens: [
        'color/ground',
        'color/surface',
        'color/ground-2',
        'color/line',
        'type/small',
        'space/1',
        'space/2',
        'space/3',
        'space/4',
        'radius/s',
        'line/hair',
        'screen/rail',
        'screen/side',
        'screen/aside',
        'screen/phone',
      ],
      wide: true,
      render: (p) => appFrame(p),
      stage: (p) => appFrame(p, true),
    },
  ],
};

/* navigation-screens (sample): the tab bar names the screen above it; opening 알림 clears its dot */
UI.part('navigation-screens', (el) => {
  on(el, 'click', (e) => {
    const t = e.target.closest('[data-pick]');
    if (!t) return;
    $('.demo-navigation-view b', el).textContent =
      t.getAttribute('title') || $('span:not(.ui-badge)', t)?.textContent || '';
    const dot = $('.ui-badge', t);
    if (dot) dot.remove();
  });
});

/* navigation-path (sample): a small folder tree. A crumb goes up, a row goes down,
   and the middle of the path folds into a menu once it is more than three levels deep. */
UI.part('navigation-path', (el) => {
  let path = [0, 0, 0];
  const draw = (focus: boolean) => {
    const list: Folder[] = [tree];
    path.forEach((i) => list.push(list[list.length - 1]!.kids![i]!));
    const here = list[list.length - 1]!;
    el.innerHTML =
      crumbs(
        list.map((n) => n.name),
        { type: 'collapsed', separator: 'chevron' },
      ) +
      `<ul class="ui-list">${here.kids!.map((k, i) => `<li><button type="button" class="ui-list__row" ${k.kids ? `data-kid="${i}"` : `data-toast="${k.name} 파일을 엽니다"`}>${icon(k.kids ? 'folder' : 'file')}<span class="ui-list__title">${k.name}</span>${k.kids ? icon('chevron-right', 's') : ''}</button></li>`).join('')}</ul>`;
    UI.init(el);
    if (focus) $('.ui-list__row', el).focus();
  };
  on(el, 'click', (e) => {
    const up = e.target.closest('[data-level]'),
      down = e.target.closest('[data-kid]');
    if (up) {
      e.preventDefault();
      path = path.slice(0, +up.dataset.level);
      draw(true);
    } else if (down) {
      path = [...path, +down.dataset.kid];
      draw(true);
    }
  });
  draw(false);
});

/* sticky-header: marks itself once the pane it sticks to has been scrolled */
UI.part('sticky-header', (el) => {
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  if (box)
    on(box, 'scroll', () => {
      el.dataset.scrolled = String(box.scrollTop > 0);
    });
});

/* navigation-frame (sample): a place in the side column, the rail or the tab bar names the top bar */
UI.part('navigation-frame', (el) =>
  on(el, 'click', (e) => {
    const b = e.target.closest('.ui-opt, .ui-tab-bar__item');
    if (b)
      $('.ui-app-frame__top b', el).textContent =
        b.textContent.trim() || b.getAttribute('aria-label');
  }),
);

/* navigation-add (sample): the floating button adds a drawing at the top of the list */
UI.part('navigation-add', (el) => {
  const list = $('ul', el);
  let n = 0;
  on($('.ui-floating-action-button', el), 'click', () => {
    n++;
    list.insertAdjacentHTML(
      'afterbegin',
      `<li data-new><span>새 도면 ${n}</span><span>A-${500 + n}</span></li>`,
    );
    while (list.children.length > 4) list.lastElementChild!.remove();
  });
});

/* pagination: the steps and the numbers move data-page between 1 and data-total; says "ui-page" */
UI.part('pagination', (el) => {
  const total = +el.dataset.total! || 1;
  const [prev, next] = $$('.ui-pagination__step', el) as [El, El],
    count = $('.ui-pagination__count b', el);
  const go = (n: number, tell: boolean) => {
    n = Math.max(1, Math.min(total, n));
    el.dataset.page = n as any;
    $$('.ui-pagination__page', el).forEach((b) =>
      +b.dataset.page! === n
        ? b.setAttribute('aria-current', 'page')
        : b.removeAttribute('aria-current'),
    );
    if (count) count.textContent = n as any;
    const had = document.activeElement as El;
    prev.disabled = n <= 1;
    next.disabled = n >= total;
    if (had && el.contains(had) && had.disabled) (had === prev ? next : prev).focus();
    if (tell) el.dispatchEvent(new CustomEvent('ui-page', { bubbles: true, detail: n }));
  };
  on(el, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    go(b.dataset.step ? +el.dataset.page! + +b.dataset.step : +b.dataset.page!, true);
  });
  go(+el.dataset.page! || 1, false);
});

/* navigation-pages (sample): two drawings a page */
UI.part('navigation-pages', (el) => {
  on(el, 'ui-page', (e) => {
    $('ul', el).innerHTML = sheets
      .slice((e.detail - 1) * 2, e.detail * 2)
      .map(row)
      .join('');
  });
});

/* infinite-scroll: at the end of the pane it turns to "loading" and says "ui-more";
   whoever listens adds rows and calls detail.done(true when nothing is left) */
UI.part('infinite-scroll', (el) => {
  let busy = false;
  on(el, 'scroll', () => {
    if (busy || el.dataset.state === 'end' || el.scrollTop + el.clientHeight < el.scrollHeight - 4)
      return;
    busy = true;
    el.dataset.state = 'loading';
    el.dispatchEvent(
      new CustomEvent('ui-more', {
        bubbles: true,
        detail: {
          done: (end: boolean) => {
            busy = false;
            el.dataset.state = end ? 'end' : 'idle';
          },
        },
      }),
    );
  });
});

/* navigation-feed (sample): four more drawings each time, twenty in all; "처음으로" starts over */
UI.part('navigation-feed', (el) => {
  const list = $('ul', el),
    first = list.children.length,
    total = 20;
  on(el, 'ui-more', (e) =>
    setTimeout(() => {
      const from = list.children.length;
      list.insertAdjacentHTML(
        'beforeend',
        range(from, Math.min(from + 4, total))
          .map(feedRow)
          .join(''),
      );
      e.detail.done(list.children.length >= total);
    }, 700),
  );
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-infinite-scroll__again')) return;
    while (list.children.length > first) list.lastElementChild!.remove();
    el.dataset.state = 'idle';
    el.scrollTop = 0;
    el.focus();
  });
});

/* navigation-stack (sample): a row pushes the detail screen; the back button pops it */
UI.part('navigation-stack', (el) => {
  const backBtn = $('.ui-back-navigation', el),
    title = $('.demo-navigation-appbar b', el);
  const list = $('[data-screen="0"]', el),
    detail = $('[data-screen="1"]', el);
  let from: El | null = null;
  const go = (r: El | null) => {
    const deep = !!r;
    el.dataset.depth = deep ? '1' : '0';
    backBtn.hidden = !deep;
    list.inert = deep;
    detail.inert = !deep;
    if (deep) {
      from = r;
      title.textContent = r.dataset.go!;
      $('i', detail).innerHTML = pic(r.dataset.pic);
      $('span', detail).textContent = r.dataset.meta!;
      backBtn.focus();
    } else {
      title.textContent = '도면';
      if (from) from.focus();
    }
  };
  on(list, 'click', (e) => {
    const r = e.target.closest('[data-go]');
    if (r) go(r);
  });
  on(backBtn, 'click', () => go(null));
});
