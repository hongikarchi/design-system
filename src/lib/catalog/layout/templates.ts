/* Topic: 쪽 템플릿 (Page templates). One cell per template registered with Layout.template (src/lib/templates/),
   in the order they are loaded; the name, frames, documents and slots are the template's own. A cell is the whole
   page, live; the right panel switches its frame and opens it large (large-view.ts) with the grid and the slots over it
   (Layout.overlay, src/lib/layout/overlay.ts). An item's id is its page's class, template-<id>.
   Only what the template does not say is here: an English name, one plain line of use, a few search words. */
import { UI, type Topic, type Item, type Props } from '../../ui/ui';
import { Layout, type Frame, type Template } from '../../layout/layout';
import { lay } from './sample';

const { stage, labels } = lay;
const L = Layout;
const DOC: Record<string, string> = {
  both: '두 문서 모두',
  a3: 'A3 문서',
  wide: '16:9 발표',
  none: '원본 없음 (새 쪽)',
};
const MODE: Record<string, string> = { light: '밝은 쪽', dark: '어두운 쪽' };
/* id: [English name, use, search words] */
const ABOUT: Record<string, [string, string, string[]]> = {
  cover: [
    'Cover',
    '문서의 첫 쪽. 이름, 문서 종류, 곳과 날짜, 사무소 마크를 가운데 한 덩어리로.',
    ['표지', '첫 쪽', '제목 쪽'],
  ],
  bleed: [
    'Full-bleed picture',
    '사진 한 장이 쪽 전체를 채우고 그 위에 짧은 글을 얹을 때.',
    ['전면 사진', '배경 사진', '풀 블리드'],
  ],
  statement: [
    'Statement',
    '한 문장으로 서는 쪽. 문장, 그때 나온 말, 날짜와 사람, 흐리게 깐 바탕 사진.',
    ['한 문장', '결정', '인용', '선언'],
  ],
  'picture-text': [
    'Pictures and text',
    '왼쪽에 사진, 오른쪽에 요약 표와 본문을 둘 때.',
    ['사진 왼쪽 글 오른쪽', '개요와 본문', '두 단'],
  ],
  'plan-key': [
    'Plan and key',
    '왼쪽에 도면, 오른쪽에 범례와 번호 붙은 곳들을 풀어 적을 때.',
    ['도면 설명', '범례', '번호 풀이'],
  ],
  'picture-row': [
    'Row of pictures',
    '사진 여럿을 한 줄로 두고 사진마다 이름과 한 줄, 아래에 표를 둘 때.',
    ['사진 나열', '사례', '비교 사진'],
  ],
  terms: ['Terms', '몇 개의 낱말을 가로로 읽히게 펼쳐 둘 때.', ['키워드', '개념', '낱말']],
  schedule: [
    'Schedule',
    '일정표 하나, 또는 갈래 그래프 하나로 한 쪽을 채울 때.',
    ['일정', '공정', '간트', '갈래 그래프'],
  ],
  'work-table': [
    'Work table',
    '단계, 할 일, 낼 것, 기간을 표로 적을 때.',
    ['업무 범위', '단계별 일', '산출물'],
  ],
  roles: ['Roles', '누가 무엇을 맡는지 단으로 나눠 적을 때.', ['조직', '역할 분담', '참여 회사']],
  profile: [
    'Office profile',
    '사무소의 마크, 말, 사실, 해마다 한 일을 한 쪽에 둘 때.',
    ['회사 소개', '실적', '사무소'],
  ],
  closing: ['Closing', '문서의 끝 쪽. 표지 자리에 한마디만.', ['끝 쪽', '마무리', '감사']],
  opener: [
    'Part opener',
    '문서의 한 부분을 여는 쪽. 어두운 사진, 가운데 이름, 아래 연혁 줄.',
    ['간지', '부분 시작', '연혁'],
  ],
  building: [
    'Building',
    '건물 하나를 큰 사진 위에 글, 표, 위치도, 평면, 사진 두 장으로 보일 때.',
    ['건물 소개', '시설', '평면'],
  ],
  'map-tiles': [
    'Map and tiles',
    '번호 붙은 지도와 같은 번호의 사진 격자를 나란히 둘 때.',
    ['지도', '사진 격자', '위치'],
  ],
  comparison: [
    'Comparison',
    '서너 곳을 도면, 수치, 사진으로 나란히 견줄 때.',
    ['비교', '대안', '사례 비교'],
  ],
  phases: [
    'Phases',
    '지도 위 단계 표시와 단계마다 사진과 몇 줄을 둘 때.',
    ['단계', '순서', '공정'],
  ],
  'time-axis': [
    'Time axis',
    '시각을 한 줄에 두고 그 위아래에 사진을 걸 때.',
    ['하루', '시간표', '행사 흐름'],
  ],
  contents: ['Contents', '문서가 어떤 부분으로 되어 있는지 보일 때.', ['차례', '목차', '부분']],
  'big-number': [
    'Big number',
    '어두운 바탕에 그림 하나와 큰 숫자 하나를 보일 때.',
    ['큰 숫자', '수치 강조', '핵심 수치'],
  ],
  'card-grid': [
    'Card grid',
    '탭으로 고르는 번호 카드 격자와 펼친 카드 하나를 둘 때.',
    ['카드', '격자', '매트릭스'],
  ],
  'stage-card': [
    'Stage and card',
    '장면이 쪽을 채우고 오른쪽에 흰 카드를 둘 때.',
    ['장면', '옆 카드', '쓰임'],
  ],
  flow: ['Flow', '단마다 줄을 두고 줄과 줄을 곡선으로 이을 때.', ['흐름', '연결', '논리']],
  'picture-wall': [
    'Picture wall',
    '어두운 바탕에 작은 사진을 빽빽이 모을 때.',
    ['사진 모음', '모자이크', '참고 사진'],
  ],
};
const list = L.order.map((id) => L.templates[id]).filter((t): t is Template => !!(t && t.body));
const modeOf = (t: Template, f: Frame) =>
  (typeof t.mode === 'function' ? t.mode(f) : t.mode) || 'light';

export const templatesTopic: Topic = {
  id: 'templates',
  ko: '쪽 템플릿',
  en: 'Page templates',
  group: 'templates',
  system: 'layout',
  kind: 'template',
  prefix: '',
  note: '쪽의 종류마다 하나. 누르면 오른쪽에서 틀을 바꾸고, 크게 열어 그리드와 슬롯을 본다.',
  items: list.map((t): Item => {
    const [en, use, words] = ABOUT[t.id] || [
      UI.figmaWord(t.id),
      t.name + ' 쪽을 만들 때.',
      [t.name],
    ];
    return {
      id: 'template-' + t.id,
      template: t.id,
      ko: t.name,
      en,
      use,
      keywords: [t.name, DOC[t.documents] || t.documents, ...words],
      props: t.frames.length > 1 ? { frame: t.frames.slice() } : {},
      labels,
      spec: (p: Props) => {
        const f = p.frame || t.frames[0];
        return [
          ['문서', DOC[t.documents] || t.documents],
          ['틀', t.frames.map((x) => labels[x]).join(' · ')],
          ['바탕', MODE[modeOf(t, f)] || modeOf(t, f)],
          ['슬롯', Object.keys(t.slots || {}).join(', ')],
        ];
      },
      render: (p) => stage(L.page(t.id, { frame: p.frame || t.frames[0] })),
    };
  }),
};
