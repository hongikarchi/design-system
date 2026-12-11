/* Topic: 글자 역할 (Type roles). The document type scale: a text takes its size from its role, never a size of its
   own (layout README, "Type roles"). Each cell shows a window of the same size on a real page, so the roles keep
   their sizes against each other; the title and the lead are the frame's own, the others stand in the content. */
import type { Topic, Props } from '../../ui/ui';
import { Layout } from '../../layout/layout';
import { lay } from './sample';

const { page, stage, role, labels, FRAMES, MODES } = lay;
const h = Layout.h;
const WIN = '420 110';

/* [id, ko, en, also, keywords, use, sample text, role name, weight role, where] */
const ROLES: [
  string,
  string,
  string,
  string[],
  string[],
  string,
  string,
  string,
  string,
  string,
][] = [
  [
    'title',
    '쪽 제목',
    'Title',
    ['제목', '쪽 이름'],
    ['가장 큰 글', '쪽마다 하나', '맨 위 같은 자리'],
    '쪽의 이름, 쪽마다 하나.',
    h.words.title,
    'title',
    'title',
    'header',
  ],
  [
    'heading',
    '묶음 이름',
    'Heading',
    ['소제목', '머리글'],
    ['블록의 이름', '내용 묶음 위', '둘째 크기'],
    '내용 한 묶음의 이름.',
    h.words.head,
    'head',
    'text',
    'body',
  ],
  [
    'subhead',
    '줄 이름',
    'Subhead',
    ['행 이름', '일정표 줄 이름'],
    ['일정표의 줄', '표 왼쪽 이름', '셋째 크기'],
    '일정표처럼 큰 표의 줄 이름.',
    '설계',
    'subhead',
    'text',
    'body',
  ],
  [
    'lead',
    '제목 아래 한 줄',
    'Lead',
    ['리드', '요약 한 줄'],
    ['제목 바로 아래', '쪽이 말하는 것', '흐린 글'],
    '제목 아래, 이 쪽이 말하는 것을 한 문장으로.',
    h.words.lead,
    'lead',
    'text',
    'header',
  ],
  [
    'small',
    '표 칸 글',
    'Small text',
    ['카드 글', '표 글'],
    ['표의 칸', '카드 안 글', '본문보다 조금 큰'],
    '표의 칸과 카드 안의 글.',
    '표 칸에 들어가는 글',
    'small',
    'text',
    'body',
  ],
  [
    'text',
    '본문',
    'Body text',
    ['본문 글', '문단'],
    ['이어 읽는 글', '문단', '넓은 줄 간격'],
    '이어서 읽는 글.',
    h.words.body(3),
    'body',
    'text',
    'body',
  ],
  [
    'label',
    '설명 글',
    'Label',
    ['캡션', '표 머리', '범례 글'],
    ['사진 설명', '표의 머리', '범례와 열쇠'],
    '사진 설명, 표의 머리, 범례처럼 무엇을 가리키는 짧은 글.',
    h.words.caption,
    'label',
    'text',
    'body',
  ],
  [
    'note',
    '주석',
    'Note',
    ['단위', '각주'],
    ['가장 작은 글', '단위와 주석', '단계 막대 글'],
    '단위, 주석처럼 맨 나중에 읽어도 되는 글.',
    '주석, 단위',
    'note',
    'note',
    'body',
  ],
];

export const typeRoles: Topic = {
  id: 'type-roles',
  ko: '글자 역할',
  en: 'Type roles',
  group: 'frame',
  system: 'layout',
  note: '문서의 글자 크기는 역할로만 정한다. 같은 창 크기로 보여 크기를 서로 견줄 수 있다.',
  items: ROLES.map(([id, ko, en, also, keywords, use, text, r, w, where]) => ({
    id,
    ko,
    en,
    also,
    keywords,
    use,
    rules: [
      '글자 크기는 역할에서만 가져온다. 따로 크기를 적지 않는다.',
      '한 역할 안의 강조는 굵기로만 한다.',
    ],
    props: { frame: FRAMES, mode: MODES },
    labels,
    /* written here, not by scripts/sync-tokens.ts: the items are made from the table above */
    tokens: [`layout/type-${r}`, `layout/leading-${r}`, `layout/weight-${w}`].concat(
      r === 'title' ? ['layout/tracking-title'] : [],
      r === 'lead'
        ? ['layout/lead-w', 'color/ink-2']
        : r === 'body'
          ? ['color/ink-2']
          : r === 'note'
            ? ['color/ink-3']
            : [],
    ),
    spec: (p: Props) =>
      [
        ['크기', role(`--layout-type-${r}`, p.frame)],
        ['줄 간격', role(`--layout-leading-${r}`, p.frame)],
        ['굵기', role(`--layout-weight-${w}`, p.frame)],
      ].concat(r === 'title' ? [['자간', role('--layout-tracking-title', p.frame)]] : []),
    render: (p) =>
      where === 'header'
        ? stage(page({ frame: p.frame, mode: p.mode }), {
            crop: `.layout-header .layout-${id}`,
            win: WIN,
            pad: 16,
          })
        : stage(
            page({
              frame: p.frame,
              mode: p.mode,
              header: false,
              body:
                '<div class="layout-grid">' +
                h.slot('text', '1 / 5', '1 / 3', `<p class="layout-${id}">${h.esc(text)}</p>`) +
                '</div>',
            }),
            { crop: `.layout-body .layout-${id}`, win: WIN, pad: 16 },
          ),
  })),
};
