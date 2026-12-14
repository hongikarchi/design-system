/* Topic: 쪽의 틀 (Page frame). The two frames of a page and what they fix: the page, its grid, the title block.
   Every sample is a real page (sample.ts); the look is the layout system's own (layout.css). Figures in the
   right panel are read from the roles of a page of the chosen frame, so they are never written twice. */
import type { Topic, Props } from '../../ui/ui';
import { Layout } from '../../layout/layout';
import { lay } from './sample';

const { page, stage, role, labels, FRAMES, MODES } = lay;
const h = Layout.h;
const content = () =>
  '<div class="layout-grid">' +
  h.slot('picture', '1 / 7', '1 / 7', h.picture({})) +
  h.slot('text', '7 / 13', '1 / 4', '<p class="layout-text">' + h.words.body(6) + '</p>') +
  h.slot('facts', '7 / 13', '4 / 7', h.facts(h.times(4, () => [h.words.key, h.words.value]))) +
  '</div>';

export const pageFrame: Topic = {
  id: 'page-frame',
  ko: '쪽의 틀',
  en: 'Page frame',
  group: 'frame',
  system: 'layout',
  note: '쪽의 크기, 여백, 그리드, 제목 자리. 한 문서 안에서는 쪽마다 같다.',
  items: [
    {
      id: 'page',
      ko: '쪽',
      en: 'Page',
      also: ['페이지', '장', '프레임'],
      keywords: [
        'A3 가로 쪽',
        '16:9 발표 화면',
        '고정된 크기를 통째로 줄이는 쪽',
        '여백과 내용 영역',
      ],
      use: '문서나 발표의 한 장을 만들 때, 모든 것이 이 틀 안에 놓인다.',
      rules: [
        '한 문서 안에서 로고, 단계 막대, 제목, 한 줄, 내용 시작, 쪽 번호, 이전과 다음은 쪽마다 같은 자리에 있다.',
        '쪽은 정해진 크기로 그리고 화면에 맞춰 통째로 줄인다.',
        '어두운 쪽은 문서 전체가 아니라 한 쪽의 바탕이다.',
      ],
      props: { frame: FRAMES, mode: MODES },
      labels,
      classes: ['layout-main', 'layout-body'],
      parts: {
        bleed: '쪽 전체 사진',
        brand: '로고 자리',
        steps: '단계 막대',
        main: '제목과 내용',
        header: '제목 묶음',
        body: '내용 영역',
        'page-number': '쪽 번호',
        back: '이전',
        next: '다음',
      },
      slots: {
        children: 'body',
        props: ['header', 'bleed', 'brand', 'steps', 'page-number', 'back', 'next'],
      },
      tokens: [
        'color/ground',
        'color/ink',
        'color/accent',
        'type/tracking',
        'font/sans',
        'layout/type-body',
        'layout/leading-body',
        'layout/weight-text',
        'layout/page-w',
        'layout/page-h',
        'layout/margin-x',
        'layout/margin-top',
        'layout/margin-bottom',
        'layout/gutter',
      ],
      spec: (p: Props) => [
        ['크기', `${role('--layout-page-w', p.frame)} × ${role('--layout-page-h', p.frame)}`],
        ['옆 여백', role('--layout-margin-x', p.frame)],
        ['제목 위', role('--layout-margin-top', p.frame)],
        ['내용 아래', role('--layout-margin-bottom', p.frame)],
        ['제목 묶음', role('--layout-head-h', p.frame)],
      ],
      render: (p) => stage(page({ frame: p.frame, mode: p.mode, body: content() })),
    },
    {
      id: 'grid',
      ko: '그리드',
      en: 'Grid',
      also: ['칸', '단', '컬럼'],
      keywords: ['12칸 6줄', '칸 사이 간격', '슬롯을 놓는 칸', '내용 영역을 나누는 선'],
      use: '내용을 놓을 자리를 정할 때, 슬롯은 칸과 줄의 번호로 자리를 잡는다.',
      rules: [
        '바깥 틀은 바뀌지 않는다. 한 쪽 안에서만 칸 수를 달리할 수 있다.',
        '슬롯은 시작 칸과 끝 칸, 시작 줄과 끝 줄로 적는다.',
        '16:9 발표에는 적힌 그리드가 없어서 A3의 그리드를 따른다.',
      ],
      props: { frame: FRAMES, mode: MODES },
      labels,
      parts: { slot: '슬롯' },
      slots: { children: 'slot' },
      classes: ['layout-slot'],
      tokens: ['layout/columns', 'layout/rows', 'layout/gutter'],
      spec: (p: Props) => [
        ['칸', role('--layout-columns', p.frame)],
        ['줄', role('--layout-rows', p.frame)],
        ['칸 사이', role('--layout-gutter', p.frame)],
      ],
      render: (p) =>
        stage(
          page({
            frame: p.frame,
            mode: p.mode,
            show: 'grid',
            body:
              '<div class="layout-grid">' +
              h.slot('a', '1 / 5', '1 / 4', h.picture({})) +
              h.slot('b', '5 / 9', '1 / 4', h.picture({})) +
              h.slot('c', '9 / 13', '1 / 4', h.picture({})) +
              h.slot('d', '1 / 7', '4 / 7', h.picture({})) +
              h.slot('e', '7 / 13', '4 / 7', h.picture({})) +
              '</div>',
          }),
        ),
    },
    {
      id: 'header',
      ko: '제목 묶음',
      en: 'Title block',
      also: ['머리', '쪽 제목과 한 줄', '헤더'],
      keywords: ['쪽 제목', '제목 아래 한 줄', '내용 위 같은 자리', '리드'],
      use: '쪽마다 같은 자리에 제목과 그 아래 한 줄을 둘 때.',
      rules: [
        '제목은 쪽마다 하나다.',
        '한 줄은 제목이 말하는 것을 한 문장으로 적는다.',
        '표지와 닫는 쪽, 제목을 스스로 놓는 쪽에는 없다.',
      ],
      props: { frame: FRAMES, mode: MODES },
      labels,
      parts: { title: '쪽 제목', lead: '한 줄' },
      slots: { props: ['title', 'lead'] },
      classes: ['layout-title', 'layout-lead'],
      tokens: [
        'color/ink-2',
        'layout/type-title',
        'layout/type-lead',
        'layout/leading-title',
        'layout/leading-lead',
        'layout/tracking-title',
        'layout/weight-title',
        'layout/head-h',
        'layout/title-h',
        'layout/lead-w',
        'layout/lead-gap',
      ],
      spec: (p: Props) => [
        ['높이', role('--layout-head-h', p.frame)],
        ['제목 줄', role('--layout-title-h', p.frame)],
        ['한 줄 최대 너비', role('--layout-lead-w', p.frame)],
        ['제목과 한 줄 사이', role('--layout-lead-gap', p.frame)],
      ],
      render: (p) =>
        stage(page({ frame: p.frame, mode: p.mode, body: content() }), {
          crop: '.layout-header',
          win: '1100 230',
        }),
    },
  ],
};
