/* Topic: 16:9 부품 (Deck parts). The parts only the 16:9 deck has (parts.deck.css), shown on a 16:9 page. The threads
   between columns are drawn by sample.ts the way the flow template's mount draws them.
   tokens: scripts/sync-tokens.ts. */
import type { Topic, Props } from '../../ui/ui';
import { Layout } from '../../layout/layout';
import { lay, type StageOptions } from './sample';

const { page, stage, labels, MODES } = lay;
const h = Layout.h,
  w = h.words;
const on = (
  p: Props,
  cols: string,
  rows: string,
  html: string,
  crop: string,
  o: StageOptions & { free?: string } = {},
) =>
  stage(
    page({
      frame: 'wide',
      mode: p.mode,
      header: false,
      furniture: o.free ? undefined : false,
      body:
        '<div class="layout-grid">' + h.slot('part', cols, rows, html) + '</div>' + (o.free || ''),
    }),
    { crop: '.layout-body ' + crop, pad: o.pad, win: o.win, ink: o.ink, at: o.at },
  );

export const deckParts: Topic = {
  id: 'deck-parts',
  ko: '16:9 부품',
  en: 'Deck parts',
  group: 'parts',
  system: 'layout',
  note: '16:9 발표의 쪽에만 있는 부품.',
  items: [
    {
      id: 'tabs',
      ko: '알약 탭',
      en: 'Tabs',
      also: ['탭', '토글 탭', '필터 탭'],
      keywords: ['둥근 알약 여럿', '보이는 것은 채움', '세 줄 상자 탭'],
      use: '같은 자리에 보일 것을 알약 모양 탭으로 바꿀 때.',
      rules: ['지금 보이는 탭만 채운다.', '두 축을 고를 때는 세 줄 상자와 곱하기 표로 쓴다.'],
      props: { kind: ['pill', 'box'], mode: MODES },
      labels,
      parts: { item: '탭', name: '이름', line: '한 줄', items: '담긴 것', by: '곱하기' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/cta',
        'color/on-cta',
        'radius/pill',
        'line/hair',
        'layout/leading-label',
        'layout/weight-text',
        'layout/weight-number',
      ],
      render: (p) =>
        on(
          p,
          '4 / 10',
          '3 / 4',
          p.kind === 'box'
            ? '<div class="layout-tabs" data-kind="box">' +
                ['첫째 축', '둘째 축']
                  .map(
                    (n, i) =>
                      `<span class="layout-tabs__item"${i === 0 ? ' data-state="on"' : ''}><b class="layout-tabs__name">${n}</b><small class="layout-tabs__line">${h.esc(w.line)}</small><em class="layout-tabs__items">하나 · 둘 · 셋</em></span>`,
                  )
                  .join('<i class="layout-tabs__by">×</i>') +
                '</div>'
            : '<div class="layout-tabs">' +
                ['첫째', '둘째', '셋째']
                  .map(
                    (n, i) =>
                      `<button type="button" class="layout-tabs__item"${i === 0 ? ' data-state="on"' : ''}>${n} 쓰임</button>`,
                  )
                  .join('') +
                '</div>',
          '.layout-tabs',
          { ink: true, pad: 32 },
        ),
    },
    {
      id: 'threads',
      ko: '이어지는 줄',
      en: 'Threads',
      also: ['연결선', '흐름 선'],
      keywords: ['단과 단을 잇는 곡선', '줄에서 줄로', '흐름도'],
      use: '왼쪽 단의 줄들이 오른쪽 단의 어느 줄로 이어지는지 곡선으로 보일 때.',
      rules: ['선은 가늘고 흐리다. 지금 따라가는 선만 글자 색이다.'],
      props: { mode: MODES },
      labels,
      parts: {
        svg: '선',
        label: '단 이름',
        head: '머리',
        line: '줄',
        point: '요점',
        end: '끝 상자',
      },
      tokens: [
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'color/accent',
        'layout/leading-label',
        'layout/weight-text',
        'layout/weight-strong',
      ],
      render: (p) =>
        on(
          p,
          '2 / 12',
          '2 / 5',
          '<div class="layout-threads" data-sample style="display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;column-gap:96px"><svg class="layout-threads__svg" aria-hidden="true"></svg>' +
            '<div><p class="layout-threads__label">처음</p><p class="layout-threads__head">묶음 이름</p>' +
            ['첫째 줄', '둘째 줄', '셋째 줄']
              .map(
                (t, i) =>
                  `<p class="layout-threads__line" data-to="b${i < 2 ? 1 : 2}"${i === 0 ? ' data-state="on"' : ''}>${t}</p>`,
              )
              .join('') +
            '</div>' +
            '<div><p class="layout-threads__point" data-id="b1" data-to="c1"><i>1</i>이어지는 요점</p><br><p class="layout-threads__point" data-id="b2" data-to="c1"><i>2</i>다른 요점</p></div>' +
            '<div class="layout-threads__end" data-id="c1"><small>물음 1</small><b>큰 물음</b><span>한 줄 설명</span></div></div>',
          '.layout-threads',
        ),
    },
    {
      id: 'footline',
      ko: '쪽 아래 한 줄',
      en: 'Line under the page',
      also: ['캡션 줄', '아래 설명'],
      keywords: ['두 버튼 사이 가운데', '쪽 맨 아래 한 줄', '작은 둘째 줄'],
      use: '16:9 쪽 맨 아래, 이전과 다음 버튼 사이에 한 줄을 둘 때.',
      rules: [
        '버튼과 겹치지 않게 가운데에만 둔다.',
        '내용 아래 띠에 둘 수 있는 것은 이 한 줄뿐이다.',
      ],
      props: { mode: MODES },
      labels,
      tokens: ['color/ink', 'color/ink-4', 'layout/margin-bottom'],
      render: (p) =>
        on(p, '1 / 13', '1 / 7', h.picture({}), '.layout-footline', {
          free: '<p class="layout-footline">쪽 아래 한 줄: 이 쪽을 한마디로<small>작은 둘째 줄</small></p>',
          win: '1100 220',
          at: 'center',
        }),
    },
    {
      id: 'chapters',
      ko: '부분 목록',
      en: 'List of parts',
      also: ['차례', '장 목록'],
      keywords: ['로마 숫자와 이름', '흐린 한 줄', '문서의 부분들'],
      use: '문서가 어떤 부분으로 되어 있는지 번호와 이름으로 늘어놓을 때.',
      rules: ['한 부분에 이름 하나, 흐린 한 줄 하나.'],
      props: { mode: MODES },
      labels,
      parts: { item: '부분', name: '이름', line: '한 줄' },
      tokens: ['color/ink-4', 'layout/leading-label', 'layout/weight-strong'],
      render: (p) =>
        on(
          p,
          '5 / 9',
          '2 / 5',
          '<ol class="layout-chapters">' +
            ['I', 'II', 'III']
              .map(
                (n) =>
                  `<li class="layout-chapters__item"><b class="layout-chapters__name"><span>${n}</span>부분의 ${h.esc(w.name)}</b><small class="layout-chapters__line">${h.esc(w.line)}</small></li>`,
              )
              .join('') +
            '</ol>',
          '.layout-chapters',
          { pad: 32 },
        ),
    },
    {
      id: 'toc',
      ko: '쪽 찾아보기',
      en: 'Index',
      also: ['목차', '인덱스'],
      keywords: ['종류, 이름, 쪽 번호', '세 단 표', '찾아보기'],
      use: '종류별로 이름과 그 쪽 번호를 세 단으로 적을 때.',
      rules: ['쪽 번호는 오른쪽 단에 이름과 같은 줄로 맞춘다.'],
      props: { mode: MODES },
      labels,
      parts: { kind: '종류', names: '이름', pages: '쪽' },
      tokens: ['layout/weight-text'],
      render: (p) =>
        on(
          p,
          '4 / 10',
          '2 / 5',
          '<div class="layout-toc">' +
            ['첫째 종류', '둘째 종류']
              .map(
                (k) =>
                  `<span class="layout-toc__kind">${k}</span><span class="layout-toc__names"><b>${h.esc(w.name)}</b><b>${h.esc(w.name)}</b></span><span class="layout-toc__pages"><b>12</b><b>18</b></span>`,
              )
              .join('') +
            '</div>',
          '.layout-toc',
          { pad: 32 },
        ),
    },
    {
      id: 'pairs',
      ko: '짝 줄',
      en: 'Key-text pairs',
      also: ['물음과 답', '항목 줄'],
      keywords: ['작은 머리글과 한 줄', '답하는 줄은 진하게', '왜 줄'],
      use: '작은 머리글과 한 줄을 짝지어 쌓고, 답이 되는 줄을 진하게 둘 때.',
      rules: ['답이 되는 줄 하나만 진하게 한다.'],
      props: { mode: MODES },
      labels,
      parts: { row: '줄', key: '머리글', text: '글' },
      tokens: ['color/ink', 'color/ink-3', 'color/ink-4'],
      render: (p) =>
        on(
          p,
          '5 / 9',
          '3 / 5',
          '<div class="layout-pairs">' +
            [
              ['왜', w.line],
              ['무엇', w.line],
              ['답', '답이 되는 한 줄'],
            ]
              .map(
                (r, i) =>
                  `<p class="layout-pairs__row"${i === 2 ? ' data-state="on"' : ''}><i class="layout-pairs__key">${r[0]}</i><span class="layout-pairs__text">${h.esc(r[1])}</span></p>`,
              )
              .join('') +
            '</div>',
          '.layout-pairs',
          { pad: 32 },
        ),
    },
    {
      id: 'points',
      ko: '요점 줄',
      en: 'Points',
      also: ['글머리표', '불릿'],
      keywords: ['포인트 색 점', '짧은 요점', '세 줄 남짓'],
      use: '짧은 요점 몇 줄을 점 하나씩 앞에 두고 적을 때.',
      rules: ['요점은 한 줄로 짧게 쓴다.'],
      props: { mode: MODES },
      labels,
      tokens: ['color/ink-2', 'color/accent'],
      render: (p) =>
        on(
          p,
          '5 / 9',
          '3 / 5',
          '<ul class="layout-points">' +
            h.times(3, () => '<li class="layout-points__item">짧게 적은 요점 한 줄</li>').join('') +
            '</ul>',
          '.layout-points',
          { pad: 32 },
        ),
    },
    {
      id: 'tagged',
      ko: '이름표 사진',
      en: 'Tagged picture',
      also: ['라벨 사진', '태그 사진'],
      keywords: ['왼쪽 아래 이름표', '사진 위 흰 띠', '참고 사진'],
      use: '사진 왼쪽 아래에 이름표를 붙여 무엇인지 적을 때.',
      rules: ['이름표는 사진 안 왼쪽 아래에 붙인다.'],
      props: { mode: MODES },
      labels,
      parts: { tag: '이름표' },
      tokens: ['color/ground', 'color/ink', 'layout/leading-label', 'layout/radius-picture'],
      render: (p) =>
        on(
          p,
          '4 / 9',
          '2 / 5',
          `<figure class="layout-tagged" style="height:100%">${h.picture({})}<figcaption class="layout-tagged__tag">${h.esc(w.caption)}</figcaption></figure>`,
          '.layout-tagged',
        ),
    },
    {
      id: 'wall',
      ko: '사진 벽',
      en: 'Picture wall',
      also: ['모자이크', '사진 모음'],
      keywords: ['작은 사진 빽빽이', '한 줄에 열둘', '두 칸 사진'],
      use: '많은 참고 사진을 작게 빽빽이 모아 한눈에 보일 때.',
      rules: ['모서리는 각지고 사이는 좁다.', '사진 하나는 두 칸을 차지할 수 있다.'],
      props: { mode: MODES },
      labels,
      classes: ['layout-picture'],
      tokens: [
        'color/ground',
        'color/ground-2',
        'color/line-2',
        'line/hair',
        'layout/radius-picture',
        'layout/color-placeholder',
      ],
      render: (p) =>
        on(
          p,
          '1 / 13',
          '1 / 7',
          '<div class="layout-wall" style="--_rows:6">' +
            h
              .times(64, (i) => h.picture({}, { cls: i % 9 === 4 ? 'layout-wall__wide' : '' }))
              .join('') +
            '</div>',
          '.layout-wall',
        ),
    },
  ],
};
