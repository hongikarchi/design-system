/* Topic: 쪽의 고정 요소 (Page furniture). What stands on every page but the cover and the closing page, at the
   same place: the logo slot, the step bar, the page number, previous and next (layout README, "Furniture").
   Each cell is a window on the furniture of a real page; Layout.furniture is set in sample.ts. */
import type { Topic, Props } from '../../ui/ui';
import { Layout } from '../../layout/layout';
import { lay } from './sample';

const { page, stage, role, labels, FRAMES, MODES } = lay;
const h = Layout.h;
const body =
  '<div class="layout-grid">' + h.slot('picture', '1 / 13', '1 / 7', h.picture({})) + '</div>';

export const furnitureTopic: Topic = {
  id: 'furniture',
  ko: '쪽의 고정 요소',
  en: 'Page furniture',
  group: 'frame',
  system: 'layout',
  note: '로고, 단계 막대, 쪽 번호, 이전과 다음. 표지와 닫는 쪽 말고는 모든 쪽의 같은 자리에 있다.',
  items: [
    {
      id: 'brand',
      ko: '로고 자리',
      en: 'Logo slot',
      also: ['마크', '브랜드', '사무소 로고'],
      keywords: ['왼쪽 위 마크', '사무소의 마크', '어두운 쪽에서는 흰 마크'],
      use: '쪽 왼쪽 위에 사무소의 마크를 둘 때, 누르면 첫 쪽으로 간다.',
      rules: [
        '사무소의 마크만 둔다. 의뢰처의 로고는 두지 않는다.',
        '어두운 쪽에서는 흰 마크로 바뀐다.',
      ],
      props: { frame: FRAMES, mode: MODES },
      labels,
      parts: { ink: '검은 마크', white: '흰 마크' },
      slots: { props: ['ink', 'white'] },
      tokens: ['layout/brand-x', 'layout/brand-top', 'layout/brand-size'],
      spec: (p: Props) => [
        ['왼쪽', role('--layout-brand-x', p.frame)],
        ['위', role('--layout-brand-top', p.frame)],
        ['크기', role('--layout-brand-size', p.frame)],
      ],
      render: (p) =>
        stage(page({ frame: p.frame, mode: p.mode, body }), {
          crop: '.layout-brand',
          win: '520 220',
          pad: 40,
        }),
    },
    {
      id: 'steps',
      ko: '단계 막대',
      en: 'Step bar',
      also: ['진행 막대', '쪽 탭', '목차 막대'],
      keywords: ['오른쪽 위 점들', '묶음 이름과 쪽마다 점', '지금 쪽은 포인트 색', '어디쯤인지'],
      use: '문서의 어디쯤인지 보여 줄 때, 묶음 이름 아래 쪽마다 점 하나.',
      rules: [
        '지금 쪽의 점만 포인트 색이다.',
        '쪽이 많은 문서는 지금 쪽의 이름만 적는다.',
        '점을 누르면 그 쪽으로 간다.',
      ],
      props: { frame: FRAMES, mode: MODES, names: ['all', 'current'] },
      labels,
      parts: { track: '선', group: '묶음', name: '묶음 이름', item: '쪽 점' },
      slots: {},
      tokens: [
        'color/ground',
        'color/ink',
        'color/line',
        'color/accent',
        'color/accent-muted',
        'line/hair',
        'layout/type-note',
        'layout/leading-note',
        'layout/weight-strong',
        'layout/steps-top',
        'layout/steps-right',
        'layout/color-bar',
      ],
      spec: (p: Props) => [
        ['위', role('--layout-steps-top', p.frame)],
        ['오른쪽', role('--layout-steps-right', p.frame)],
        ['글자', role('--layout-type-note', p.frame)],
      ],
      render: (p) =>
        stage(
          page({
            frame: p.frame,
            mode: p.mode,
            body,
            furniture: p.names === 'current' ? { names: 'current' } : null,
          }),
          { crop: '.layout-steps', pad: 20 },
        ),
    },
    {
      id: 'page-number',
      ko: '쪽 번호',
      en: 'Page number',
      also: ['페이지 번호', '쪽수'],
      keywords: ['아래 가운데', '지금 쪽과 전체 쪽', 'A3 문서에만'],
      use: 'A3 문서의 쪽 아래 가운데에 지금 쪽과 전체 쪽 수를 적을 때.',
      rules: [
        '16:9 발표에는 없다.',
        '내용 아래 띠에는 쪽 번호와 이전, 다음 말고 아무것도 두지 않는다.',
      ],
      props: { mode: MODES },
      labels,
      parts: { number: '번호' },
      slots: { children: 'number' },
      tokens: ['color/ink-4', 'layout/type-label', 'layout/leading-label', 'layout/number-bottom'],
      spec: () => [
        ['아래', role('--layout-number-bottom')],
        ['글자', role('--layout-type-label')],
      ],
      render: (p) =>
        stage(page({ frame: 'a3', mode: p.mode, body }), {
          crop: '.layout-page-number',
          win: '360 150',
          at: 'center',
        }),
    },
    {
      id: 'nav',
      ko: '이전, 다음',
      en: 'Previous and next',
      also: ['넘김 버튼', '페이지 이동'],
      keywords: ['아래 양 끝 알약', '다음 쪽 이름', '쪽 넘기기'],
      use: '쪽 아래 양 끝에서 앞뒤 쪽으로 넘길 때.',
      rules: [
        '다음 버튼은 채우고, 이전 버튼은 테두리만 둔다.',
        '16:9 발표의 다음 버튼은 다음 쪽 이름을 적는다.',
      ],
      props: { dir: ['next', 'back'], frame: FRAMES, mode: MODES },
      labels,
      parts: { label: '글' },
      slots: { children: 'label' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/line',
        'color/cta',
        'color/on-cta',
        'radius/pill',
        'line/hair',
        'layout/type-nav',
        'layout/leading-body',
        'layout/weight-strong',
        'layout/nav-bottom',
        'layout/nav-x',
      ],
      spec: (p: Props) => [
        ['아래', role('--layout-nav-bottom', p.frame)],
        ['옆', role('--layout-nav-x', p.frame)],
        ['글자', role('--layout-type-nav', p.frame)],
      ],
      render: (p) =>
        stage(page({ frame: p.frame, mode: p.mode, body }), {
          crop: `.layout-nav[data-dir="${p.dir}"]`,
          pad: 64,
        }),
    },
  ],
};
