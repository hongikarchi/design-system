/* The words and figures of the example screens, all made up. A product that takes the screens replaces this file (or
   fills the same shapes from its server) and changes nothing else. */
import type { Category } from '../ui/react';
import type { WorkStatus } from '../../components/status-tag/StatusTag';

/** The day the content is told from; a product gives the server's day. */
export const today = '2026-12-29';

export type PlaceId = 'overview' | 'tasks' | 'questions' | 'buildings' | 'figures';
export interface Place {
  id: PlaceId;
  icon: string;
  label: string;
  href: string;
  /** How many wait there. */
  count?: number;
}
export const product = {
  mark: '정',
  name: '정담 건축',
  me: { name: '한지우', role: '건축가' },
  places: [
    { id: 'overview', icon: 'dashboard', label: '개요', href: '/screens/overview' },
    { id: 'tasks', icon: 'check-circle', label: '할 일', href: '/screens/tasks' },
    { id: 'questions', icon: 'message', label: '문의', href: '/screens/questions', count: 3 },
    { id: 'buildings', icon: 'home', label: '건물', href: '/screens/buildings' },
    { id: 'figures', icon: 'pie-half', label: '지표', href: '/screens/figures' },
  ] satisfies Place[] as Place[],
};

export interface Building {
  id: string;
  name: string;
  /** Its colour, the same wherever it is named; none that a state wears (blue, violet). */
  category: Category;
  /** When it is drawn, first day and last. */
  start: string;
  end: string;
  /** Its tasks, done and all. */
  done: number;
  total: number;
  facts: { label: string; value: string }[];
  people: { name: string; role: string; phone: string }[];
  /** What is masked until it is asked for; the value itself is never in the content. */
  secrets: string[];
}
const building = (
  id: string,
  name: string,
  category: Category,
  [start, end]: [string, string],
  [done, total]: [number, number],
  [kind, address, area, floors, phase, permit, ...built]: string[],
  people: [string, string, string][],
): Building => ({
  id,
  name,
  category,
  start,
  end,
  done,
  total,
  facts: [
    { label: '주소', value: address! },
    { label: '쓰임', value: kind! },
    { label: '연면적', value: area! },
    { label: '층수', value: floors! },
    { label: '단계', value: phase! },
    { label: '허가일', value: permit! },
    { label: '착공 예정', value: built[0]! },
    { label: '준공 예정', value: built[1]! },
  ],
  people: people.map(([n, role, phone]) => ({ name: n, role, phone })),
  secrets: ['출입문 번호', '현장 와이파이', '도면함 비밀번호'],
});
export const buildings: Building[] = [
  building(
    'corner',
    '모퉁이 책방',
    3,
    ['2026-12-01', '2027-01-15'],
    [14, 19],
    [
      '책방',
      '가온시 모퉁이길 12',
      '248.60㎡',
      '지상 2층',
      '실시 설계',
      '2026.11.20',
      '2027.03.02',
      '2027.08.31',
    ],
    [
      ['문가온', '건축주', '010-0000-0101'],
      ['오민재', '담당', '010-0000-0102'],
    ],
  ),
  building(
    'hill',
    '언덕 어린이집',
    2,
    ['2026-12-08', '2027-01-22'],
    [9, 14],
    [
      '어린이집',
      '가온시 언덕로 7',
      '612.40㎡',
      '지상 3층',
      '기본 설계',
      '2026.12.11',
      '2027.04.05',
      '2027.11.30',
    ],
    [
      ['윤해든', '원장', '010-0000-0201'],
      ['서유나', '담당', '010-0000-0202'],
    ],
  ),
  building(
    'river',
    '강가 작업실',
    5,
    ['2026-12-15', '2027-01-29'],
    [3, 11],
    [
      '작업실',
      '가온시 강변길 31',
      '186.20㎡',
      '지상 1층',
      '계획 설계',
      '2026.12.24',
      '2027.05.10',
      '2027.09.17',
    ],
    [
      ['임도담', '건축주', '010-0000-0301'],
      ['한지우', '담당', '010-0000-0302'],
    ],
  ),
];

export interface Task {
  id: string;
  title: string;
  /** A Building's id. */
  building: string;
  who: string;
  status: WorkStatus;
  start: string;
  due: string;
  /** Its steps, done and all. */
  done: number;
  total: number;
  /** The ids of the tasks that are done before it. */
  after?: string[];
}
const task = (
  id: string,
  title: string,
  at: string,
  who: string,
  status: WorkStatus,
  [start, due]: [string, string],
  [done, total]: [number, number],
  after?: string[],
): Task => ({ id, title, building: at, who, status, start, due, done, total, after });
export const tasks: Task[] = [
  task('plan', '1층 평면도', 'corner', '한지우', 'doing', ['2026-12-21', '2026-12-30'], [2, 4]),
  task('window', '창호 치수', 'hill', '오민재', 'ask', ['2026-12-23', '2026-12-30'], [3, 4]),
  task(
    'stair',
    '계단 난간 상세',
    'corner',
    '서유나',
    'doing',
    ['2026-12-24', '2026-12-31'],
    [1, 3],
  ),
  task(
    'frame',
    '구조 검토 의견',
    'river',
    '문가온',
    'review',
    ['2026-12-22', '2027-01-04'],
    [4, 5],
  ),
  task(
    'brick',
    '외벽 벽돌 견본',
    'hill',
    '한지우',
    'waiting',
    ['2026-12-28', '2027-01-05'],
    [1, 2],
    ['window'],
  ),
  task(
    'roof',
    '지붕 방수 상세',
    'river',
    '오민재',
    'todo',
    ['2027-01-04', '2027-01-08'],
    [0, 3],
    ['frame'],
  ),
  task(
    'tile',
    '화장실 타일 나누기',
    'corner',
    '서유나',
    'todo',
    ['2027-01-04', '2027-01-07'],
    [0, 2],
    ['plan'],
  ),
  task('garden', '조경 배치도', 'hill', '문가온', 'doing', ['2026-12-28', '2027-01-08'], [1, 4]),
  task('permit', '인허가 서류', 'river', '한지우', 'review', ['2026-12-28', '2027-01-11'], [5, 6]),
  task(
    'kitchen',
    '주방 설비 위치',
    'corner',
    '오민재',
    'waiting',
    ['2026-12-30', '2027-01-12'],
    [1, 3],
    ['plan'],
  ),
  task(
    'light',
    '조명 배치도',
    'corner',
    '한지우',
    'todo',
    ['2027-01-11', '2027-01-15'],
    [0, 3],
    ['tile', 'kitchen'],
  ),
  task(
    'cost',
    '내역서 초안',
    'hill',
    '오민재',
    'todo',
    ['2027-01-08', '2027-01-18'],
    [0, 5],
    ['brick', 'garden'],
  ),
];
/** The lanes and the order of the states. */
export const states: { id: WorkStatus; label: string }[] = [
  { id: 'ask', label: '확인 필요' },
  { id: 'doing', label: '진행 중' },
  { id: 'review', label: '검토 중' },
  { id: 'waiting', label: '외부 대기' },
  { id: 'todo', label: '할 일' },
];

/** Hours a month, for the overview. */
export const hours = [412, 388, 455, 470, 436, 502, 518, 405, 476, 530, 548, 496].map(
  (value, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    value,
  }),
);

/** The last twelve months that are over, for the key figures: the one that runs is not counted yet. */
const monthly = (...values: (number | null)[]) =>
  values.map((value, i) => ({
    month: i ? `2026-${String(i).padStart(2, '0')}` : '2025-12',
    value,
  }));
export const figures = {
  asked: monthly(14, 15, 13, 17, 19, 18, 22, 25, 24, 29, 35, 41),
  hours: monthly(421, 412, 388, 455, 470, 436, 502, 518, 405, 476, 530, 548),
  /** What came in less what went out, in 만원. */
  left: monthly(210, 340, -120, 180, -260, -90, 150, 420, 380, 460, 510, 620),
  /** Days until a question is answered; two months were not written down. */
  days: monthly(3.1, 2.9, 3.0, null, null, 2.6, 2.4, 2.5, 2.1, 2.0, 1.9, 1.8),
  drawings: { checked: 32, all: 40 },
  /** Hours of November by building; together they are the month's. */
  byBuilding: [
    { id: 'corner', label: '모퉁이 책방', value: 289 },
    { id: 'hill', label: '언덕 어린이집', value: 171 },
    { id: 'river', label: '강가 작업실', value: 88 },
  ],
  /** The questions of November by what they are about. */
  byKind: [
    { id: 'finish', label: '마감재', value: 18 },
    { id: 'services', label: '설비', value: 11 },
    { id: 'time', label: '일정', value: 7 },
    { id: 'rest', label: '그 밖', value: 5 },
  ],
};

/** What the calendar shows besides the tasks. */
export const events = [
  { date: '2026-12-03', label: '현장 방문' },
  { date: '2026-12-10', label: '견본 도착' },
  { date: '2026-12-15', label: '건축주 회의' },
  { date: '2026-12-29', label: '중간 검토' },
  { date: '2027-01-06', label: '건축주 회의' },
  { date: '2027-01-14', label: '현장 방문' },
];
export const holidays: Record<string, string> = {
  '2026-12-25': '성탄절',
  '2027-01-01': '새해 첫날',
};

/** The one task that is opened on a page of its own. */
export const opened = {
  id: 'plan',
  text: '서가를 벽 쪽으로 붙이고 계산대를 입구 옆으로 옮깁니다. 유아차가 지나갈 수 있게 통로는 1.2m를 지키고, 창가에는 앉는 자리를 여섯 개 둡니다.',
  reviewer: '문가온',
  steps: [
    { id: 'a', label: '서가 위치', done: true },
    { id: 'b', label: '계산대와 출입문 간격', done: true },
    { id: 'c', label: '통로 폭' },
    { id: 'd', label: '의자 자리' },
  ],
  comments: [
    { who: '오민재', time: '2026.12.28 16:20', text: '계산대 뒤 전기 배선은 그대로 써도 됩니다.' },
    { who: '서유나', time: '2026.12.29 09:10', text: '창가 자리는 난방기와 60cm 떨어져야 합니다.' },
  ],
  files: [
    { name: '1층 평면도.pdf', size: '2.4MB' },
    { name: '서가 배치.dwg', size: '860KB' },
  ],
};

export interface Question {
  id: string;
  title: string;
  who: string;
  building: string;
  state: 'new' | 'answered';
  time: string;
  messages: { who: string; time: string; text: string }[];
}
export const questions: Question[] = [
  {
    id: 'q1',
    title: '창가 자리 콘센트',
    who: '문가온',
    building: 'corner',
    state: 'new',
    time: '2026.12.29 10:40',
    messages: [
      {
        who: '문가온',
        time: '2026.12.29 10:40',
        text: '창가 자리마다 콘센트를 하나씩 둘 수 있나요? 노트북을 쓰는 손님이 많습니다.',
      },
      {
        who: '문가온',
        time: '2026.12.29 10:42',
        text: '바닥보다는 탁자 아래에 있으면 좋겠습니다.',
      },
    ],
  },
  ...(
    [
      [
        'q2',
        '낮잠 방 창 크기',
        '윤해든',
        'hill',
        'new',
        '2026.12.29 09:05',
        '낮잠 방 창을 조금 줄여도 환기에 문제가 없을까요?',
      ],
      [
        'q3',
        '작업실 문 너비',
        '임도담',
        'river',
        'new',
        '2026.12.28 17:30',
        '폭 1.8m 작업대가 들어가야 합니다.',
      ],
      [
        'q4',
        '간판 위치',
        '문가온',
        'corner',
        'answered',
        '2026.12.26 14:12',
        '간판을 모퉁이 쪽으로 옮기고 싶습니다.',
      ],
      [
        'q5',
        '놀이터 바닥 재료',
        '윤해든',
        'hill',
        'answered',
        '2026.12.24 11:20',
        '넘어져도 다치지 않는 바닥이면 좋겠습니다.',
      ],
      [
        'q6',
        '천창 청소',
        '임도담',
        'river',
        'answered',
        '2026.12.23 15:48',
        '천창은 안에서 닦을 수 있나요?',
      ],
      [
        'q7',
        '서가 높이',
        '문가온',
        'corner',
        'answered',
        '2026.12.22 10:02',
        '가장 높은 칸도 손이 닿았으면 합니다.',
      ],
    ] as const
  ).map(([id, title, who, at, state, time, text]) => ({
    id,
    title,
    who,
    building: at,
    state,
    time,
    messages: [{ who, time, text }],
  })),
];

/** What the form of a new task offers. */
export const kinds = ['도면', '협의', '현장', '서류'];
export const people = ['한지우', '오민재', '서유나', '문가온'];
