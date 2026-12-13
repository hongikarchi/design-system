/* The program's wireframes (code-manager stage 4, step 2; issue #53): every screen of docs/SPEC.md "Screens" as grey
   boxes with real labels and the catalogue part each box will be (docs/DESIGN.md, "Parts of each screen"). No look:
   the boxes only say what goes where. /wireframes lists the screens; /wireframes?screen=<id> shows one at 1440 x 900,
   the size it is put on the Figma canvas at. */
import type { ReactNode } from 'react';
import './wireframes.css';

/** One box: the catalogue part it will be, its real label, and the boxes inside it. */
interface Box {
  part: string;
  label: string;
  /** Laid out in a row instead of a column. */
  row?: boolean;
  /** Share of the free space along the parent's direction; without it the box takes what its content needs. */
  grow?: number;
  /** A fixed height in px, for boxes that stand for a block of content. */
  h?: number;
  /** A fixed width in px. */
  w?: number;
  kids?: Box[];
  /** Where a press leads, by screen id; drawn as a note on the box. */
  to?: string;
}

const b = (part: string, label: string, more: Partial<Box> = {}): Box => ({ part, label, ...more });
const row = (kids: Box[], more: Partial<Box> = {}): Box => ({
  part: '',
  label: '',
  row: true,
  kids,
  ...more,
});
const col = (kids: Box[], more: Partial<Box> = {}): Box => ({ part: '', label: '', kids, ...more });

interface Screen {
  id: string;
  title: string;
  /** The SPEC section it draws. */
  spec: string;
  /** The project screen it opens over, for a dialog. */
  over?: string;
  /** Which row of the side column is the current place. */
  here: string;
  body: Box[];
  dialog?: Box[];
  /** The layout tag in the top bar; `구성: web 틀` when left out. */
  layout?: string;
}

function footer(back: string, primary: Box): Box {
  return row([
    b('', '', { grow: 1 }),
    b('button (secondary)', '취소', { w: 170, to: back }),
    primary,
  ]);
}

const tableRows = (n: number, label: string) =>
  Array.from({ length: n }, (_, i) => b('table row', `${label} ${i + 1}`, { h: 32 }));

const baseScreens: Screen[] = [
  {
    id: 'frame',
    title: '앱 틀',
    spec: 'The frame',
    here: '개요',
    body: [
      b('banner (danger)', 'AI 연결 꺼짐: 포트 4174를 다른 프로그램이 쓰는 중', { h: 40 }),
      b('', '화면 (선택한 곳의 내용)', { grow: 1 }),
      b('toast', '에이전트가 값 바꾸기를 미리 봄 · 누르면 활동', { h: 44, w: 420, to: 'activity' }),
    ],
  },
  {
    id: 'projects',
    title: '프로젝트',
    spec: '프로젝트 (Projects)',
    here: '프로젝트',
    body: [
      row([
        b('', '프로젝트', { grow: 1 }),
        b('button (primary)', '프로젝트 연결', { w: 160, to: 'link-project' }),
      ]),
      b('table', '연결한 프로젝트: 이름 · 폴더 · 구성 · 브랜치', {
        kids: [
          b('table header-row', '이름 · 폴더 · 구성 · 브랜치', { h: 32 }),
          ...tableRows(3, '프로젝트 줄 (누르면 개요)'),
          b('table row + status-dot', '폴더 없음 표시가 있는 줄', { h: 32 }),
        ],
      }),
      row([
        b('kebab + dropdown-menu', '줄마다: 연결 끊기', { grow: 1 }),
        b('alert-dialog (neutral)', '연결 끊기 확인: 폴더 안은 바뀌지 않음', { grow: 1 }),
      ]),
      b('first-use-empty', '빈 상태: 프로그램이 하는 일 한 문장 + 프로젝트 연결', { h: 120 }),
    ],
  },
  {
    id: 'link-project',
    title: '프로젝트 연결',
    spec: '프로젝트 연결 (Link a project)',
    over: 'projects',
    here: '프로젝트',
    body: [],
    dialog: [
      b('modal header', '프로젝트 연결', { h: 40 }),
      row([
        b('text-field', '폴더 경로', { grow: 1 }),
        b('button (secondary)', '폴더 고르기', { w: 140 }),
      ]),
      b('inline-error', 'git 저장소가 아닌 폴더 (not_a_repository)', { h: 28 }),
      b('radio', '웹 부분 고르기 (part_required일 때): web/ · admin/', { h: 72 }),
      b('banner', '이미 연결됨 (already_linked) + 열기', { h: 40 }),
      row([
        b('', '', { grow: 1 }),
        b('button (secondary)', '취소', { w: 170, to: 'projects' }),
        b('button-loading (primary)', '연결', { w: 170, to: 'overview' }),
      ]),
    ],
  },
  {
    id: 'overview',
    title: '개요',
    spec: '개요 (Overview)',
    here: '개요',
    body: [
      row([
        b('', '개요: 사무실 웹사이트', { grow: 1 }),
        b('tag', '구성: web 틀', { w: 140 }),
        b('tag', '프리셋 3bdc078', { w: 140 }),
      ]),
      row([
        b('card + value-swatch (color)', '색: 견본과 이름 24개', { grow: 1, h: 220, to: 'values' }),
        b('card + value-swatch (type)', '글자: 크기 견본 8개', { grow: 1, h: 220, to: 'values' }),
        b('card + value-swatch (space)', '간격: 막대 9개', { grow: 1, h: 220, to: 'values' }),
      ]),
      row([
        b('card + list', '부품 이름 (누르면 부품)', { grow: 2, h: 160, to: 'parts' }),
        b('card + list', '글꼴', { grow: 1, h: 160 }),
      ]),
      b('badge', '모서리 6 · 선 3 · 기타 4 (개수)', { h: 32 }),
      b('', '작은 글: 구성, 값이 있는 곳, 프리셋과 버전', { h: 28 }),
      b(
        'locked-state',
        '디자인 시스템 없음: 대응 파일 만들기 · 프리셋으로 시작 · 빈 디자인 시스템 만들기 · 코드에서 찾기',
        { h: 72 },
      ),
    ],
  },
  {
    id: 'values',
    title: '값',
    spec: '값 (Values)',
    here: '값',
    body: [
      row([
        b('', '값', { grow: 1 }),
        b('search-bar', '이름으로 찾기', { w: 280 }),
        b('button (primary)', '값 추가', { w: 120, to: 'change' }),
      ]),
      b('top-tabs + badge', '색 24 · 글자 18 · 간격 12 · 모서리 6 · 선 3 · 기타 4', { h: 40 }),
      b('table (compact)', '견본 · 이름 · 값 · 테마별 값 · 메뉴', {
        kids: [
          b('table header-row', '견본 · 이름 · 값 · dark', { h: 28 }),
          b('table row + value-swatch', '--color-ink · #1d1d1b', { h: 32 }),
          b('table row + chip (input)', '--color-cta → --raw-ink-900 (참조)', { h: 32 }),
          b('table row (바뀜 표시)', '밖에서 바뀐 줄: 연한 info 바탕', { h: 32 }),
          ...tableRows(4, '값 줄'),
        ],
      }),
      row([
        b('kebab + dropdown-menu', '줄마다: 바꾸기 · 지우기', { grow: 1, to: 'change' }),
        b('color-picker', '바꾸기: 색 고르기 (직접 값 또는 참조)', { grow: 1 }),
      ]),
      b('', '작은 글: 선언된 파일과 줄 src/tokens/ui/tokens.semantic.css:12', { h: 28 }),
      row([
        b('no-search-results', '찾는 이름 없음 + 검색 지우기', { grow: 1, h: 72 }),
        b('first-use-empty', '이 묶음에 값 없음 + 값 추가', { grow: 1, h: 72 }),
      ]),
    ],
  },
  {
    id: 'parts',
    title: '부품',
    spec: '부품 (Parts)',
    here: '부품',
    body: [
      row([
        b('', '부품', { grow: 1 }),
        b('button (primary)', '프리셋에서 추가', { w: 160, to: 'presets' }),
      ]),
      row(
        [
          b('list', '부품 목록: 이름 · 위치 · 쓰임 · 값 수', {
            w: 420,
            kids: [
              b('list item (selected)', 'button · src/components/button · 쓰임', { h: 48 }),
              b('list item + tag', 'modal · 안 쓰임', { h: 48 }),
              b('list item', 'table · 쓰임', { h: 48 }),
              b('list item', 'tag · 쓰임', { h: 48 }),
            ],
          }),
          col(
            [
              b('', '고른 부품: button', { h: 36 }),
              b('list + link', '쓰는 값 (누르면 값)', { h: 160, to: 'values' }),
              b('list', '이 부품을 쓰는 파일', { h: 120 }),
              row([
                b('', '', { grow: 1 }),
                b('button (danger)', '지우기', { w: 100, to: 'change' }),
              ]),
            ],
            { grow: 1 },
          ),
        ],
        { grow: 1 },
      ),
    ],
  },
  {
    id: 'from-code',
    title: '코드에서 찾기',
    spec: '코드에서 찾기 (From code)',
    here: '코드에서 찾기',
    body: [
      row([
        b('', '코드에서 찾기', { grow: 1 }),
        b('button (primary)', '디자인 시스템에 넣기', { w: 200, to: 'change' }),
      ]),
      b('top-tabs', '값 · 컴포넌트', { h: 40 }),
      row([
        b('filter-chips', '색 · 글자 크기 · 간격', { grow: 1 }),
        b('sort-control', '많이 쓴 순', { w: 160 }),
      ]),
      b('table + checkbox', '고르기 · 종류 · 견본 · 값 · 쓴 횟수', {
        kids: [
          b('table header-row', '고르기 · 종류 · 견본 · 값 · 쓴 횟수', { h: 28 }),
          ...tableRows(4, '찾은 값 줄'),
          b('accordion', '쓴 곳: 파일과 줄', { h: 64 }),
        ],
      }),
      b('progress-bar (indeterminate)', '읽는 중: 코드가 클수록 오래 걸림, 다른 화면으로 가도 됨', {
        h: 32,
      }),
      b('', '작은 글: 너무 커서 건너뛴 파일', { h: 28 }),
      b('banner (info)', '컴포넌트 탭: 부품으로 만드는 일은 에이전트가 코드에서', { h: 40 }),
    ],
  },
  {
    id: 'map',
    title: '대응 파일',
    spec: '대응 파일 (Map)',
    here: '대응 파일',
    body: [
      row([
        b('', '대응 파일', { grow: 1 }),
        b('button (primary)', '저장', { w: 120, to: 'change' }),
      ]),
      ...['tokens 값', 'components 부품', 'lib 시스템', 'fonts 글꼴'].map((k) =>
        b('table + text-field', `${k}: 프로젝트 경로 → 가는 곳`, {
          kids: [
            b('accordion', `${k}이 무엇인지 한 줄`, { h: 28 }),
            b('table row + text-field', 'src/styles/tokens.css → tokens.css', { h: 32 }),
            b('button (ghost)', '줄 추가', { h: 28, w: 100 }),
          ],
        }),
      ),
      b('first-use-empty', '대응 파일 없음: 값이 다른 곳에 있는 프로젝트를 다루는 방법', { h: 56 }),
    ],
  },
  {
    id: 'figma',
    title: 'Figma 변수',
    spec: 'Figma 변수 (Figma)',
    here: 'Figma 변수',
    body: [
      row([b('', 'Figma 변수', { grow: 1 }), b('button (secondary)', '복사', { w: 120 })]),
      b('banner (info)', '에이전트가 자기 Figma 연결로 프로젝트의 Figma 파일에 씀', { h: 40 }),
      ...['color 24', 'type 18', 'space 12'].map((k) =>
        b('accordion + table (compact)', `모음 ${k}: 이름 · 종류 · 값 또는 별칭`, {
          kids: [
            b('table row + tag', 'color/ink · COLOR · #1d1d1b', { h: 32 }),
            b('table row + tag', 'color/cta · COLOR · → raw/ink-900', { h: 32 }),
          ],
        }),
      ),
      b('toast', '복사함', { h: 40, w: 200 }),
    ],
  },
  {
    id: 'presets',
    title: '프리셋',
    spec: '프리셋 (Presets)',
    here: '프리셋',
    body: [
      row([
        b('', '프리셋', { grow: 1 }),
        b('select', '대상 프로젝트: 고르지 않음', { w: 280, to: 'presets-target' }),
      ]),
      row([
        b('card', '사무실 기본 · 버전 3bdc078 · 값 229 · 부품 46', { grow: 1, h: 80 }),
        b('button (secondary)', '전체 적용 (디자인 시스템 없는 프로젝트만)', {
          w: 300,
          to: 'change',
        }),
      ]),
      b('top-tabs', '값 · 부품', { h: 40 }),
      b('grid-view', '카탈로그 항목: 모양과 변형, 가져오는 부품 tag', {
        row: true,
        kids: Array.from({ length: 4 }, (_, i) =>
          b('grid tile + button', i === 0 ? '버튼 · 이 프로젝트에 추가' : `항목 ${i + 1}`, {
            grow: 1,
            h: 200,
            to: i === 0 ? 'change' : undefined,
          }),
        ),
      }),
      b('', '작은 글: 디자인 시스템이 있는 프로젝트에는 부품을 하나씩 추가', { h: 28 }),
    ],
  },
  {
    id: 'activity',
    title: '활동',
    spec: '활동 (Activity)',
    here: '활동',
    body: [
      b('', '활동', { h: 36 }),
      row(
        [
          b('timeline', '미리보기와 쓰기, 최신 먼저', {
            w: 460,
            kids: [
              b(
                'timeline item + tag',
                '03:12 · 사무실 웹사이트 · update_value · 에이전트 · 미리봄',
                { h: 56 },
              ),
              b('timeline item + tag', '03:05 · 사무실 웹사이트 · create_part · 화면 · 씀', {
                h: 56,
              }),
              b('timeline item + tag', '02:40 · 공모전 페이지 · delete_value · 화면 · 거절됨', {
                h: 56,
              }),
              b('timeline item + tag', '02:31 · 사무실 웹사이트 · update_value · 에이전트 · 지남', {
                h: 56,
              }),
            ],
          }),
          b('diff-view', '고른 항목의 바뀐 내용: 파일별, 줄별', { grow: 1 }),
        ],
        { grow: 1 },
      ),
      b('first-use-empty', '빈 상태: 프로그램을 켠 뒤로 미리보기나 쓰기가 없음', { h: 56 }),
    ],
  },
  {
    id: 'change',
    title: '변경 미리보기',
    spec: 'Change dialog (변경 미리보기)',
    over: 'values',
    here: '값',
    body: [],
    dialog: [
      row([
        b('modal header (size l)', '변경 미리보기: --color-cta 바꾸기', { grow: 1 }),
        b('tag', '브랜치 web_cta-colour', { w: 200 }),
      ]),
      b('list', '같이 바뀌는 것: --color-cta-hover · button · banner', { h: 56 }),
      b('diff-view', 'src/tokens/ui/tokens.semantic.css · 한 줄 빠짐, 한 줄 더함', {
        grow: 1,
        kids: [b('tag (warn)', '커밋 안 된 변경 있음', { w: 260 })],
      }),
      footer('values', b('button-loading (primary)', '쓰기', { w: 170, to: 'values-written' })),
    ],
  },
];

/** The change dialog's head, and its foot: 취소 back to the screen under it, then the primary. */
const changeHead = (what = '--color-cta 바꾸기') =>
  row([
    b('modal header (size l)', `변경 미리보기: ${what}`, { grow: 1 }),
    b('tag', '브랜치 web_cta-colour', { w: 200 }),
  ]);
const diff = b('diff-view', 'src/tokens/ui/tokens.semantic.css · 한 줄 빠짐, 한 줄 더함', {
  grow: 1,
});
const waysIn = (title: string, note: string): Box[] => [
  row([b('', title, { grow: 1 }), b('tag', '구성: 없음', { w: 140 })]),
  b('locked-state', note, {
    kids: [
      row([
        b('button (primary)', '대응 파일 만들기', { grow: 1, to: 'map' }),
        b('button (secondary)', '프리셋으로 시작', { grow: 1, to: 'presets-apply' }),
        b('button (secondary)', '빈 디자인 시스템 만들기', { grow: 1, to: 'change' }),
        b('button (secondary)', '코드에서 찾기', { grow: 1, to: 'from-code' }),
      ]),
    ],
  }),
];
const notice = (part: string, label: string, buttons: Box[]): Box[] => [
  b(part, label, { h: 120 }),
  row([...buttons, b('', '', { grow: 1 })]),
];
const base = (id: string) => baseScreens.find((x) => x.id === id)!;
/** A state of a screen: the screen with its body, dialog or other fields replaced. */
const state = (of: string, id: string, title: string, more: Partial<Screen>): Screen => ({
  ...base(of),
  id,
  title: `${base(of).title} · ${title}`,
  ...more,
});

/** The states SPEC names that the screens above do not show as boxes ("States every screen shares", "Change
    dialog", and each screen's own), each its own frame, named as the mockups' frames are. */
const states: Record<string, Screen[]> = {
  overview: [
    state('overview', 'overview-no-design-system', '디자인 시스템 없음', {
      layout: '구성: 없음',
      body: waysIn('개요', '이 프로젝트에는 디자인 시스템이 없음 (no_layout): 시작하는 방법 넷'),
    }),
    state('overview', 'overview-root-missing', '폴더 없음', {
      body: notice('error-state', '프로젝트 폴더가 없음 (root_missing): 그 폴더 경로', [
        b('button (primary)', '다시 보기', { w: 160, to: 'overview' }),
        b('button (secondary)', '연결 끊기', { w: 160, to: 'projects' }),
      ]),
    }),
    state('overview', 'overview-unreadable', '읽을 수 없는 파일', {
      body: notice(
        'error-state',
        '값 파일을 읽을 수 없음 (unreadable_file): src/tokens/ui/tokens.semantic.css 41줄',
        [b('button (primary)', '다시 보기', { w: 160, to: 'overview' })],
      ),
    }),
    state('overview', 'overview-error', '오류', {
      body: notice(
        'error-state',
        '프로젝트를 찾을 수 없음 (project_not_found): 그 자리에 오류 문장',
        [b('button (primary)', '프로젝트', { w: 160, to: 'projects' })],
      ),
    }),
  ],
  values: [
    state('values', 'values-no-design-system', '디자인 시스템 없음', {
      layout: '구성: 없음',
      body: waysIn('값', '값을 바꿀 수 없음 (no_layout): 값 추가 대신 시작하는 방법 넷'),
    }),
    state('values', 'values-written', '쓰기 끝남', {
      body: [
        ...base('values').body,
        b('toast', '파일 2개를 썼습니다 (누르면 활동)', { h: 44, w: 360, to: 'activity' }),
      ],
    }),
  ],
  parts: [
    state('parts', 'parts-no-design-system', '디자인 시스템 없음', {
      layout: '구성: 없음',
      body: waysIn(
        '부품',
        '부품을 더할 수 없음 (no_layout): 프리셋에서 추가 대신 시작하는 방법 넷',
      ),
    }),
  ],
  presets: [
    state('presets', 'presets-target', '대상 프로젝트에 추가', {
      body: [
        row([
          b('', '프리셋', { grow: 1 }),
          b('select', '대상 프로젝트: 사무실 웹사이트', { w: 280 }),
        ]),
        b('card', '사무실 기본 · 버전 3bdc078 · 값 229 · 부품 46', { h: 80 }),
        b(
          'banner (info)',
          '디자인 시스템이 있어 부품을 하나씩 추가 (전체 적용은 없는 프로젝트만)',
          {
            h: 40,
          },
        ),
        b('table', '항목: 모양 · 이름 · 가져오는 부품 · 동작', {
          kids: [
            b('table row + button (ghost)', '버튼 · button · 있음 · 부품에서 열기', {
              h: 32,
              to: 'parts',
            }),
            b('table row + button', '상태 점 · status-dot · 이 프로젝트에 추가', {
              h: 32,
              to: 'change',
            }),
            b('table row + button', '배지 · badge · 이 프로젝트에 추가', { h: 32, to: 'change' }),
          ],
        }),
      ],
    }),
    state('presets', 'presets-apply', '전체 적용', {
      body: [
        row([
          b('', '프리셋', { grow: 1 }),
          b('button (primary)', '전체 적용', { w: 140, to: 'change' }),
          b('select', '대상 프로젝트: 공모전 제출 페이지 (디자인 시스템 없음)', { w: 360 }),
        ]),
        b('card', '사무실 기본 · 버전 3bdc078 · 값 229 · 부품 46', { h: 80 }),
        b('table', '항목: 모양 · 이름 · 가져오는 부품', { h: 160 }),
      ],
    }),
  ],
  change: [
    state('change', 'change-making', '만드는 중', {
      dialog: [
        changeHead(),
        b('skeleton', '미리보기를 만드는 중: 바뀔 내용이 들어올 자리', { grow: 1 }),
        footer('values', b('button (primary, disabled)', '쓰기', { w: 170 })),
      ],
    }),
    state('change', 'change-writing', '다른 쓰기 진행 중', {
      dialog: [
        changeHead(),
        b('banner (info)', '같은 프로젝트에 다른 쓰기가 진행 중: 끝나면 이어서 씀', { h: 40 }),
        diff,
        footer('values', b('button-loading (primary, loading)', '쓰는 중', { w: 170 })),
      ],
    }),
    state('change', 'change-stale', '파일이 바뀜', {
      dialog: [
        changeHead(),
        b('banner (danger)', '미리본 뒤 파일이 바뀌어 쓸 수 없음 (preview_stale): 바뀐 파일 이름', {
          h: 40,
        }),
        diff,
        footer('values', b('button (primary)', '다시 미리보기', { w: 170, to: 'change' })),
      ],
    }),
    state('change', 'change-expired', '미리보기 지남', {
      dialog: [
        changeHead(),
        b('banner (danger)', '미리보기가 지남 (preview_expired): 10분 동안만 쓸 수 있음', {
          h: 40,
        }),
        diff,
        footer('values', b('button (primary)', '다시 미리보기', { w: 170, to: 'change' })),
      ],
    }),
    state('change', 'change-in-use', '쓰는 곳이 있어 못 지움', {
      over: 'parts',
      dialog: [
        b('modal header', '지울 수 없음: button', { h: 40 }),
        b('', '이 부품을 쓰는 곳이 있어 지우지 않음 (in_use): 쓰는 곳을 먼저 바꾸기', { h: 28 }),
        b('list', '쓰는 곳: 값은 값 화면, 부품은 부품 화면, 파일은 경로', {
          kids: [
            b('list item', 'src/pages/Home.tsx', { h: 32 }),
            b('list item', 'src/components/modal/Modal.tsx', { h: 32, to: 'parts' }),
          ],
        }),
        row([b('', '', { grow: 1 }), b('button (secondary)', '닫기', { w: 170, to: 'parts' })]),
      ],
    }),
  ],
};

const screens: Screen[] = baseScreens.flatMap((s) => [s, ...(states[s.id] ?? [])]);

const side = ['개요', '값', '부품', '코드에서 찾기', '대응 파일', 'Figma 변수'];
/** Where each row of the side column leads, by screen id. */
const sideTo: Record<string, string> = {
  개요: 'overview',
  값: 'values',
  부품: 'parts',
  '코드에서 찾기': 'from-code',
  '대응 파일': 'map',
  'Figma 변수': 'figma',
  프로젝트: 'projects',
  프리셋: 'presets',
  활동: 'activity',
};

function BoxView({ box }: { box: Box }): ReactNode {
  const style = {
    flexGrow: box.grow ?? 0,
    height: box.h,
    width: box.w,
    flexShrink: box.w ? 0 : 1,
  };
  const group = !box.part && !box.label;
  return (
    <div
      className={group ? 'wf-group' : 'wf-box'}
      data-figma={group ? undefined : `${box.part || 'text'} · ${box.label}`}
      data-to={box.to ? `page:${box.to}@pc` : undefined}
      style={style}
    >
      {!group && (
        <div className="wf-head">
          <span className="wf-label">{box.label}</span>
          {box.part && <span className="wf-part">{box.part}</span>}
          {box.to && <span className="wf-to">→ {screens.find((s) => s.id === box.to)?.title}</span>}
        </div>
      )}
      {box.kids && (
        <div className="wf-kids" data-row={box.row ? 'true' : undefined}>
          {box.kids.map((k, i) => (
            <BoxView key={i} box={k} />
          ))}
        </div>
      )}
    </div>
  );
}

function Frame({ screen }: { screen: Screen }) {
  const behind = screen.over ? screens.find((s) => s.id === screen.over)! : screen;
  return (
    <div className="wf-frame" data-figma={`frame:${screen.id}`}>
      <aside className="wf-side" data-figma="app-frame side · 옆 칸">
        <div className="wf-box" data-figma="tree-view · 프로젝트">
          <div className="wf-head">
            <span className="wf-label">프로젝트</span>
            <span className="wf-part">tree-view + divider (label)</span>
          </div>
          <div className="wf-kids">
            <BoxView box={b('tree row (expanded)', '사무실 웹사이트')} />
            {side.map((s) => (
              <BoxView
                key={s}
                box={b(s === behind.here ? 'tree row (selected)' : 'tree row', `　${s}`, {
                  to: sideTo[s],
                })}
              />
            ))}
            <BoxView box={b('tree row', '공모전 페이지')} />
            <BoxView
              box={b('tree row + status-dot', '자료실 (폴더 없음)', {
                to: 'overview-root-missing',
              })}
            />
          </div>
        </div>
        <div className="wf-box" data-figma="list (compact) · 프리셋, 활동">
          <div className="wf-head">
            <span className="wf-label">프로그램</span>
            <span className="wf-part">list (compact) + divider (label)</span>
          </div>
          <div className="wf-kids">
            {['프로젝트', '프리셋', '활동'].map((s) => (
              <BoxView
                key={s}
                box={b(s === behind.here ? 'list item (selected)' : 'list item', s, {
                  to: sideTo[s],
                })}
              />
            ))}
          </div>
        </div>
      </aside>
      <div className="wf-main">
        <header className="wf-top" data-figma="app-frame top · 윗줄">
          <BoxView
            box={b('sticky-header', '사무실 웹사이트 · /work/office-site/web', { grow: 1 })}
          />
          <BoxView box={b('tag', screen.layout ?? behind.layout ?? '구성: web 틀', { w: 130 })} />
          <BoxView box={b('tag', '브랜치 main', { w: 130 })} />
          <BoxView box={b('status-dot + tooltip', 'AI 연결 켜짐', { w: 150 })} />
        </header>
        <main className="wf-screen" data-figma={`screen · ${behind.title}`}>
          {behind.body.map((box, i) => (
            <BoxView key={i} box={box} />
          ))}
        </main>
      </div>
      {screen.dialog && (
        <div className="wf-scrim" data-figma="modal scrim · 막">
          <div
            className="wf-dialog"
            data-large={
              screen.id.startsWith('change') && screen.id !== 'change-in-use' ? 'true' : undefined
            }
            data-figma={`modal · ${screen.title}`}
          >
            {screen.dialog.map((box, i) => (
              <BoxView key={i} box={box} />
            ))}
          </div>
        </div>
      )}
      <div className="wf-note" data-figma="note · 명세">
        {screen.title} · SPEC "{screen.spec}"
      </div>
    </div>
  );
}

export default function Wireframes() {
  const id = new URLSearchParams(location.search).get('screen');
  const screen = screens.find((s) => s.id === id);
  document.title = screen ? `wireframe:${screen.id}` : '와이어프레임';
  if (screen) return <Frame screen={screen} />;
  return (
    <main className="wf-index">
      <h1>와이어프레임</h1>
      <ul>
        {screens.map((s) => (
          <li key={s.id}>
            <a href={`?screen=${s.id}`}>{s.title}</a> <code>{s.id}</code>
          </li>
        ))}
      </ul>
    </main>
  );
}
