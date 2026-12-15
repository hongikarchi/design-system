/* Topic: A3 부품 (A3 parts). The parts only the A3 document's page types have (parts.a3.css): the history row of the
   opener, the tiles of the map page, the key list, the phase, the time axis. Shown on an A3 page; a part's private
   inputs (--_n, --_y ...) are set the way its template sets them. tokens: scripts/sync-tokens.ts. */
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
  o: StageOptions = {},
) =>
  stage(
    page({
      frame: 'a3',
      mode: p.mode,
      header: false,
      furniture: false,
      body: '<div class="layout-grid">' + h.slot('part', cols, rows, html) + '</div>',
    }),
    { crop: '.layout-body ' + crop, pad: o.pad, win: o.win, ink: o.ink },
  );

export const a3Parts: Topic = {
  id: 'a3-parts',
  ko: 'A3 부품',
  en: 'A3 parts',
  group: 'parts',
  system: 'layout',
  note: 'A3 문서의 쪽에만 있는 부품.',
  items: [
    {
      id: 'history',
      ko: '연혁 줄',
      en: 'History row',
      also: ['타임라인', '연도 줄'],
      keywords: ['해마다 작은 사진', '선 위의 점과 연도', '앞으로 할 일은 빈 점'],
      use: '여러 해의 일을 작은 사진과 연도로 한 줄에 늘어놓을 때.',
      rules: [
        '지금은 포인트 색 점, 앞으로 할 일은 빈 점과 흐린 글이다.',
        '연도는 설명 글 크기로 적는다. 큰 숫자로 쓰지 않는다.',
      ],
      props: { mode: MODES },
      labels,
      parts: { item: '한 해', tick: '점과 선', year: '연도', name: '이름' },
      tokens: [
        'color/ground',
        'color/ink',
        'color/ink-4',
        'color/line',
        'color/accent',
        'color/accent-muted',
        'layout/type-label',
        'layout/leading-label',
        'layout/weight-strong',
      ],
      render: (p) =>
        on(
          p,
          '2 / 12',
          '2 / 5',
          '<div class="layout-history" style="--_n:6">' +
            ['2014', '2016', '2018', '2020', '2022', '예정']
              .map(
                (y, i) =>
                  `<div class="layout-history__item"${i === 4 ? ' data-state="current"' : i === 5 ? ' data-state="planned"' : ''}>${h.picture({})}<div class="layout-history__tick"><i></i></div><b class="layout-history__year">${y}</b><span class="layout-history__name">${h.esc(w.name)}</span></div>`,
              )
              .join('') +
            '</div>',
          '.layout-history',
        ),
    },
    {
      id: 'tiles',
      ko: '번호 사진 칸',
      en: 'Photo tiles',
      also: ['사진 격자', '타일'],
      keywords: ['작은 사진 촘촘히', '귀퉁이 번호', '지도 번호와 짝'],
      use: '지도 위 번호와 같은 번호를 단 작은 사진을 촘촘히 늘어놓을 때.',
      rules: ['번호는 사진 왼쪽 위 안쪽에 둔다.', '번호는 지도 위의 번호와 같다.'],
      props: { mode: MODES },
      labels,
      classes: ['layout-picture', 'draw-sequence-mark'],
      tokens: [
        'color/ground',
        'color/ground-2',
        'color/line-2',
        'line/hair',
        'draw/paper',
        'draw/build-ink',
        'draw/mark-ink',
        'draw/text-mark',
        'draw/size-mark',
        'draw/size-mark-edge',
        'layout/radius-picture',
        'layout/color-placeholder',
      ],
      render: (p) =>
        on(
          p,
          '4 / 9',
          '2 / 5',
          '<div class="layout-tiles" style="--_n:3">' +
            h
              .times(
                6,
                (i) =>
                  `<div class="layout-tiles__item">${h.picture({})}${h.mark(i + 1, 'sequence')}</div>`,
              )
              .join('') +
            '</div>',
          '.layout-tiles',
        ),
    },
    {
      id: 'keys',
      ko: '번호 목록',
      en: 'Key list',
      also: ['열쇠 목록', '번호 설명'],
      keywords: ['번호 원과 이름', '도면 번호 풀이', '세로로 쌓은 줄'],
      use: '도면 위 번호가 무엇인지 번호와 이름으로 풀어 적을 때.',
      rules: ['번호 다음에 이름을 적는다.', '도면 옆에 세로로 쌓는다.'],
      props: { mode: MODES },
      labels,
      classes: ['draw-place-mark'],
      tokens: [
        'draw/build-ink',
        'draw/mark-ink',
        'draw/mark-on-ink',
        'draw/text-mark',
        'draw/size-mark',
        'layout/type-label',
        'layout/leading-label',
      ],
      render: (p) =>
        on(
          p,
          '5 / 8',
          '2 / 5',
          '<div class="layout-keys">' +
            h
              .times(
                4,
                (i) =>
                  `<div class="layout-keys__item">${h.mark(i + 1)}<span>곳의 이름</span></div>`,
              )
              .join('') +
            '</div>',
          '.layout-keys',
          { pad: 32 },
        ),
    },
    {
      id: 'phase',
      ko: '단계',
      en: 'Phase',
      also: ['단계 설명', '공정 단계'],
      keywords: ['빈 점과 아래로 이어지는 선', '단계 이름', '줄글과 수치 한 줄'],
      use: '한 단계를 점, 이름, 설명, 수치로 적고 다음 단계로 선을 이을 때.',
      rules: ['점은 속이 빈 원이다.', '수치 앞에 한 줄을 비운다.'],
      props: { mode: MODES },
      labels,
      classes: ['layout-phase-point'],
      tokens: [
        'color/ground',
        'color/ink',
        'layout/type-head',
        'layout/type-body',
        'layout/leading-head',
        'layout/leading-body',
        'layout/gutter',
      ],
      render: (p) =>
        on(
          p,
          '4 / 9',
          '2 / 4',
          `<div class="layout-phase" data-last><i class="layout-phase-point"></i><h2 class="layout-heading">1단계 · ${h.esc(w.name)}</h2><p class="layout-text layout-phase__text">${h.esc(w.body(1))}</p><p class="layout-text layout-phase__figures">${h.esc(w.key)} 0,000㎡</p></div>`,
          '.layout-phase',
        ),
    },
    {
      id: 'axis',
      ko: '시간 축',
      en: 'Time axis',
      also: ['시간 선', '하루 흐름'],
      keywords: ['한 줄의 시각', '선 위아래 사진', '빈 점과 가는 선'],
      use: '하루나 한 행사의 시각을 한 줄에 두고 그때의 사진을 위아래에 걸 때.',
      rules: ['첫 사진과 끝 사진은 내용 영역 끝에 맞춘다.', '점은 속이 빈 원이다.'],
      props: { mode: MODES },
      labels,
      classes: ['layout-phase-point'],
      tokens: [
        'color/ground',
        'color/ink',
        'color/ink-3',
        'layout/type-label',
        'layout/leading-label',
        'layout/weight-strong',
        'layout/caption-gap',
      ],
      render: (p) => {
        const hours = ['9시', '11시', '13시', '15시', '17시'];
        const ev = (i: number, side?: string) =>
          `<figure class="layout-axis__event" style="--_i:${i}">${h.picture({})}<b class="layout-axis__event-name">${h.esc(w.name)}</b><span class="layout-axis__event-line">${h.esc(w.line)}</span></figure>`;
        return on(
          p,
          '1 / 13',
          '1 / 7',
          '<div class="layout-axis" style="--_n:5;--_pw:220px;--_ph:150px;--_y:260px">' +
            `<div class="layout-axis__band" data-side="above">${ev(0)}${ev(3)}</div><div class="layout-axis__band" data-side="below">${ev(1)}${ev(4)}</div>` +
            '<div class="layout-axis__line"></div><div class="layout-axis__hours">' +
            hours
              .map(
                (t, i) =>
                  `<div class="layout-axis__hour" style="--_i:${i}" data-tick="${i === 0 || i === 3 ? 'up' : i === 1 || i === 4 ? 'down' : ''}"><i class="layout-phase-point"></i><span>${t}</span></div>`,
              )
              .join('') +
            '</div>' +
            '<b class="layout-axis__name" data-side="above">오전</b><b class="layout-axis__name" data-side="below">오후</b></div>',
          '.layout-axis',
          { win: '1760 580', pad: 16 },
        );
      },
    },
  ],
};
