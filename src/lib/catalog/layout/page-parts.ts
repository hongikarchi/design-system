/* Topic: 쪽 부품 (Page parts). The parts more than one template is made of: parts.css and the schedule (schedule.css,
   schedule.ts). Each cell is a window on the part standing in a slot of a real page; the markup is the part's own
   (Layout.h where a helper exists). tokens lists are written by scripts/sync-tokens.ts from the part's CSS rules
   (its class, its __pieces and the classes named in `classes`). */
import type { Topic, Props } from '../../ui/ui';
import { Layout } from '../../layout/layout';
import { lay, type StageOptions } from './sample';

const { page, stage, role, labels, FRAMES, MODES } = lay;
const h = Layout.h,
  w = h.words;
/* a page whose content is one slot, without title and furniture so the window holds the part alone; the slot
   stands away from the page's edges, so a window wider than the part still shows page round it */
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
      frame: p.frame || 'a3',
      mode: p.mode,
      header: false,
      furniture: false,
      body: '<div class="layout-grid">' + h.slot('part', cols, rows, html) + '</div>',
    }),
    { crop: '.layout-body ' + crop, pad: o.pad, win: o.win, ink: o.ink },
  );
const both = { frame: FRAMES, mode: MODES };

export const pageParts: Topic = {
  id: 'page-parts',
  ko: '쪽 부품',
  en: 'Page parts',
  group: 'parts',
  system: 'layout',
  note: '여러 템플릿이 함께 쓰는 부품. 사진이 없으면 회색 상자, 글은 일반적인 말로 둔다.',
  items: [
    {
      id: 'picture',
      ko: '사진 자리',
      en: 'Picture',
      also: ['이미지', '사진 칸', '회색 상자'],
      keywords: ['사진이 놓이는 칸', '사진이 없으면 회색', '칸을 채우는 사진'],
      use: '사진이 놓일 자리. 사진이 없을 때는 회색 상자로 둔다.',
      rules: [
        '사진은 칸을 채운다. 다 보여야 하는 그림만 맞춤으로 둔다.',
        'A3 문서의 사진은 모서리가 각지다.',
      ],
      props: both,
      labels,
      tokens: [
        'color/ground',
        'color/ground-2',
        'color/line-2',
        'line/hair',
        'layout/radius-picture',
        'layout/color-placeholder',
      ],
      spec: (p: Props) => [['모서리', role('--layout-radius-picture', p.frame)]],
      render: (p) => on(p, '4 / 8', '2 / 4', h.picture({}), '.layout-picture'),
    },
    {
      id: 'figure',
      ko: '사진과 설명',
      en: 'Figure with caption',
      also: ['캡션 달린 사진', '그림 설명'],
      keywords: ['사진 아래 설명', '사진 왼쪽 끝에서 시작하는 글', '설명 글 크기'],
      use: '사진 아래에 그 사진이 무엇인지 한 줄로 적을 때.',
      rules: [
        '설명은 사진 바로 아래, 사진의 왼쪽 끝에서 시작한다.',
        '아래 선에 선 사진은 설명 높이만큼 줄어서 설명이 선에서 끝난다.',
      ],
      props: both,
      labels,
      classes: ['layout-caption'],
      tokens: [
        'color/ink-2',
        'color/ink-3',
        'layout/type-label',
        'layout/leading-label',
        'layout/caption-gap',
      ],
      spec: (p: Props) => [
        ['사진과 설명 사이', role('--layout-caption-gap', p.frame)],
        ['설명 글자', role('--layout-type-label', p.frame)],
      ],
      render: (p) => on(p, '4 / 8', '2 / 4', h.figure({ caption: w.caption }), '.layout-figure'),
    },
    {
      id: 'pictures',
      ko: '사진 줄',
      en: 'Row of pictures',
      also: ['사진 나열', '이미지 행'],
      keywords: ['같은 크기 사진 여럿', '가로 한 줄', '칸 사이만큼 띄움'],
      use: '같은 무게의 사진 여럿을 한 줄로 나란히 둘 때.',
      rules: ['사진 사이는 칸 사이와 같다.', '한 줄의 사진은 같은 높이다.'],
      props: both,
      labels,
      tokens: ['layout/gutter'],
      spec: (p: Props) => [['사이', role('--layout-gutter', p.frame)]],
      render: (p) =>
        on(
          p,
          '1 / 13',
          '1 / 3',
          '<div class="layout-pictures" style="--_n:4;--_h:220px">' +
            h.times(4, () => h.figure({ caption: w.caption })).join('') +
            '</div>',
          '.layout-pictures',
        ),
    },
    {
      id: 'facts',
      ko: '요약 표',
      en: 'Key-value table',
      also: ['개요 표', '항목과 값'],
      keywords: ['왼쪽 항목 오른쪽 값', '줄마다 가는 선', '개요'],
      use: '항목과 값을 줄마다 짝지어 적을 때.',
      rules: [
        '항목은 흐리게 왼쪽, 값은 오른쪽에 맞춘다.',
        '사진 아래처럼 줄로 읽을 때는 값을 왼쪽에 붙이고 선을 뺀다.',
      ],
      props: { align: ['end', 'start'], rules: ['ruled', 'none'], frame: FRAMES, mode: MODES },
      labels,
      parts: { head: '머리', row: '줄', key: '항목', value: '값' },
      /* the rows are a data prop, each with its key and value */
      slots: { props: ['head'] },
      tokens: [
        'color/ink-2',
        'color/ink-3',
        'color/line',
        'line/hair',
        'layout/type-label',
        'layout/leading-label',
        'layout/weight-strong',
        'layout/facts-row',
      ],
      spec: (p: Props) => [
        ['줄 높이', role('--layout-facts-row', p.frame)],
        ['글자', role('--layout-type-label', p.frame)],
      ],
      render: (p) =>
        on(
          p,
          '5 / 8',
          '2 / 5',
          h.facts(
            h.times(4, () => [w.key, w.value]),
            {
              head: w.head,
              align: (p.align === 'start' ? 'start' : null) as string | undefined,
              rules: (p.rules === 'none' ? 'none' : null) as string | undefined,
            },
          ),
          '.layout-facts',
        ),
    },
    {
      id: 'block-head',
      ko: '묶음 머리',
      en: 'Block head',
      also: ['표 제목', '블록 머리'],
      keywords: ['굵은 짧은 이름', '아래 검은 선', '표 위 이름'],
      use: '표나 목록 한 묶음 위에 그 이름을 적을 때.',
      rules: ['설명 글 크기로 굵게 적고 아래에 글자 색 선을 둔다.'],
      props: both,
      labels,
      tokens: [
        'color/ink',
        'line/hair',
        'layout/type-label',
        'layout/leading-label',
        'layout/weight-strong',
      ],
      render: (p) =>
        on(
          p,
          '5 / 8',
          '3 / 4',
          `<div class="layout-block-head">${h.esc(w.head)}</div>`,
          '.layout-block-head',
          { win: '420 110' },
        ),
    },
    {
      id: 'drawing',
      ko: '도면 자리',
      en: 'Place of a drawing',
      also: ['도면 칸', '도면 슬롯'],
      keywords: ['도면이 놓이는 칸', '방위표와 축척 자리', '점선 표시'],
      use: '도면이 놓일 자리와 방위표, 축척 막대의 자리를 비워 둘 때.',
      rules: [
        '방위표와 축척 막대는 도면 시스템이 그린다. 쪽은 자리만 둔다.',
        '방위표와 축척 막대는 도면 왼쪽 아래에 짝으로 둔다.',
      ],
      props: both,
      labels,
      classes: ['layout-draw'],
      tokens: ['color/ground', 'color/line', 'color/line-2', 'line/hair', 'draw/size-inset'],
      render: (p) => on(p, '4 / 9', '2 / 5', h.drawing(), '.layout-drawing'),
    },
    {
      id: 'mark',
      ko: '번호 원',
      en: 'Numbered mark',
      also: ['번호', '자리 번호'],
      keywords: ['작은 원 안 숫자', '사진과 자리를 잇는 번호', '채운 원과 테두리 원'],
      use: '사진, 줄, 목록을 도면 위 한 자리와 번호로 이을 때.',
      rules: [
        '자리는 채운 원, 순서는 테두리 원이다.',
        '도면 시스템의 번호 원이 들어오기 전까지 대신 쓴다.',
      ],
      props: { kind: ['place', 'sequence'], frame: FRAMES, mode: MODES },
      labels,
      classes: ['draw-place-mark', 'draw-sequence-mark'],
      tokens: [
        'draw/paper',
        'draw/build-ink',
        'draw/mark-ink',
        'draw/mark-on-ink',
        'draw/text-mark',
        'draw/size-mark',
        'draw/size-mark-edge',
      ],
      spec: (p: Props) => [
        ['원', role('--layout-mark', p.frame)],
        ['숫자', role('--layout-type-mark', p.frame)],
      ],
      render: (p) => {
        const k = p.kind === 'sequence' ? 'sequence' : null;
        return on(
          p,
          '4 / 9',
          '3 / 4',
          `<p class="layout-label">${h.mark(1, k)} 첫째 곳 &nbsp; ${h.mark(2, k)} 둘째 곳 &nbsp; ${h.mark(3, k)} 셋째 곳</p>`,
          '.layout-label',
          { ink: true, pad: 32 },
        );
      },
    },
    {
      id: 'legend',
      ko: '범례',
      en: 'Legend',
      also: ['기호 설명', '레전드'],
      keywords: ['색 칩과 이름', '선 종류 설명', '표와 도면의 열쇠'],
      use: '도면이나 표의 색, 선, 점이 무엇인지 알려 줄 때.',
      rules: ['칩 다음에 이름을 적는다.', '줄이 많으면 세로로 쌓는다.'],
      props: { dir: ['row', 'column'], frame: FRAMES, mode: MODES },
      labels,
      parts: { item: '한 항목', swatch: '칩' },
      tokens: ['color/ink', 'color/ink-3', 'layout/type-label', 'layout/leading-label'],
      render: (p) =>
        on(
          p,
          '4 / 9',
          '3 / 4',
          h.legend(
            [
              ['면', {}],
              ['경계', { kind: 'line' }],
              ['길', { kind: 'line', style: 'dashed' }],
              ['지점', { kind: 'dot' }],
            ],
            (p.dir === 'column' ? 'column' : null) as string | undefined,
          ),
          '.layout-legend',
          { ink: true, pad: 32 },
        ),
    },
    {
      id: 'lines',
      ko: '줄 목록',
      en: 'Ruled list',
      also: ['선으로 나눈 목록', '항목 목록'],
      keywords: ['이름과 그 아래 한 줄', '줄 사이 가는 선', '역할 목록'],
      use: '이름과 설명 한 줄로 된 항목을 가는 선으로 나눠 적을 때.',
      rules: ['이름은 굵게, 설명은 흐리게 한 줄.'],
      props: both,
      labels,
      parts: { item: '항목', name: '이름', text: '설명' },
      tokens: [
        'color/ink-3',
        'color/line-2',
        'line/hair',
        'layout/type-lead',
        'layout/type-label',
        'layout/leading-lead',
        'layout/weight-strong',
      ],
      render: (p) =>
        on(
          p,
          '5 / 8',
          '2 / 5',
          '<div class="layout-lines">' +
            h
              .times(
                3,
                () =>
                  `<div class="layout-lines__item"><b class="layout-lines__name">${h.esc(w.name)}</b><span class="layout-lines__text">${h.esc(w.line)}</span></div>`,
              )
              .join('') +
            '</div>',
          '.layout-lines',
        ),
    },
    {
      id: 'layout-card',
      prefix: '',
      ko: '번호 카드',
      en: 'Numbered card',
      also: ['카드', '항목 카드'],
      keywords: ['번호, 이름, 한 줄', '둥근 모서리 흰 상자', '골라 펼치는 카드'],
      use: '번호가 붙은 항목을 카드로 늘어놓고 하나를 골라 펼칠 때.',
      rules: ['그림자 없이 가는 테두리 하나.', '고른 카드는 테두리가 글자 색이 된다.'],
      props: { state: ['off', 'on'], frame: FRAMES, mode: MODES },
      labels,
      parts: { no: '번호', name: '이름', text: '한 줄' },
      tokens: [
        'color/surface',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'color/line-2',
        'line/hair',
        'layout/type-fine',
        'layout/type-card',
        'layout/leading-fine',
        'layout/weight-strong',
        'layout/radius-card',
      ],
      spec: (p: Props) => [
        ['모서리', role('--layout-radius-card', p.frame)],
        ['이름 글자', role('--layout-type-card', p.frame)],
      ],
      render: (p) =>
        on(
          p,
          '6 / 8',
          '3 / 5',
          `<button type="button" class="layout-card"${p.state === 'on' ? ' data-state="on"' : ''}><span class="layout-card__no">01</span><b class="layout-card__name">${h.esc(w.name)}</b><span class="layout-card__text">${h.esc(w.line)}</span></button>`,
          '.layout-card',
          { pad: 32 },
        ),
    },
    {
      id: 'number',
      ko: '숫자',
      en: 'Number',
      also: ['큰 숫자', '수치'],
      keywords: ['숫자 하나와 그 아래 설명', '수치 강조', '16:9에서는 크고 굵게'],
      use: '숫자 하나를 그 자체로 보여 주고 아래에 무엇인지 적을 때.',
      rules: ['A3 문서는 묶음 이름 크기를 넘지 않는다.', '16:9 발표는 크고 아주 굵게 쓴다.'],
      props: both,
      labels,
      parts: { figure: '숫자', note: '설명' },
      slots: { children: 'figure', props: ['note'] },
      tokens: [
        'color/ink-3',
        'layout/type-fine',
        'layout/type-number',
        'layout/leading-number',
        'layout/tracking-number',
        'layout/weight-number',
      ],
      spec: (p: Props) => [
        ['크기', role('--layout-type-number', p.frame)],
        ['굵기', role('--layout-weight-number', p.frame)],
      ],
      render: (p) =>
        on(
          p,
          '6 / 9',
          '3 / 5',
          '<div class="layout-number"><b class="layout-number__figure">1,280</b><span class="layout-number__note">숫자가 무엇인지 한 줄</span></div>',
          '.layout-number',
          { pad: 32 },
        ),
    },
    {
      id: 'kicker',
      ko: '경로 줄',
      en: 'Kicker',
      also: ['킥커', '위 작은 줄'],
      keywords: ['제목 위 작은 글', '어느 묶음인지', '흐린 굵은 글'],
      use: '제목 위에 이 쪽이 어느 묶음에 있는지 작게 적을 때.',
      rules: ['단계 막대가 있는 쪽에서는 쓰지 않는다.'],
      props: both,
      labels,
      tokens: ['color/ink-4', 'layout/type-fine', 'layout/leading-fine'],
      render: (p) =>
        on(
          p,
          '5 / 9',
          '3 / 4',
          '<p class="layout-kicker">첫째 묶음 · 쪽 이름</p>',
          '.layout-kicker',
          { ink: true, pad: 32 },
        ),
    },
    {
      id: 'schedule',
      ko: '일정표',
      en: 'Schedule',
      also: ['간트', '공정표', '일정 표'],
      keywords: ['달마다 칸', '막대와 이름', '보고와 결정 선'],
      use: '일의 기간을 달 칸 위 막대로 보이고 보고, 결정 날짜를 선으로 적을 때.',
      rules: [
        '줄이 많으면 촘촘한 표를 쓴다.',
        '중요한 날만 포인트 색으로 적는다.',
        '사무소의 일이 아닌 줄은 흐리게 둔다.',
      ],
      props: { density: ['roomy', 'dense'], frame: FRAMES, mode: MODES },
      labels,
      parts: {
        head: '머리',
        row: '줄',
        name: '줄 이름',
        bar: '막대',
        line: '날짜 선',
        bracket: '묶음 괄호',
        legend: '범례',
      },
      tokens: [
        'color/ground',
        'color/ink',
        'color/ink-3',
        'color/ink-4',
        'color/line',
        'color/accent',
        'line/hair',
        'line/strong',
        'layout/type-subhead',
        'layout/type-small',
        'layout/type-body',
        'layout/type-label',
        'layout/type-note',
        'layout/leading-subhead',
        'layout/leading-small',
        'layout/leading-body',
        'layout/leading-label',
        'layout/leading-note',
        'layout/color-bar',
      ],
      render: (p) =>
        on(
          p,
          '2 / 12',
          '2 / 6',
          h.schedule!(
            {
              cols: 8,
              years: [
                { name: '첫 해', n: 2 },
                { name: '둘째 해', n: 6 },
              ],
              months: ['11월', '12월', '1월', '2월', '3월', '4월', '5월', '6월'],
              rows: [
                {
                  name: '설계',
                  bars: [
                    { a: 0, n: 2, name: '단계 1', note: '2개월' },
                    { a: 2, n: 3, name: '단계 2', note: '3개월', tone: 2 },
                  ],
                  lines: [
                    { x: 2, name: '보고' },
                    { x: 5, name: '결정', kind: 'decision' },
                  ],
                },
                {
                  name: '감리',
                  bars: [{ a: 5, n: 3, name: '단계 3', note: '3개월', tone: 3 }],
                  lines: [{ x: 5, name: '착수', kind: 'key' }],
                },
              ],
              legend: [
                { name: '보고' },
                { kind: 'decision', name: '결정' },
                { kind: 'key', name: '중요한 날' },
              ],
            },
            { density: p.density === 'dense' ? 'dense' : null },
          ),
          '.layout-schedule',
        ),
    },
    {
      id: 'lane-graph',
      ko: '갈래 그래프',
      en: 'Lane graph',
      also: ['작업 그래프', 'git 그래프', '갈래', '누가 언제'],
      keywords: ['갈래마다 한 줄', '날짜 축 위의 점', '넘겨줌 선', '접은 갈래', '시기 띠'],
      use: '누가 언제 무엇을 했는지, 누가 누구에게 넘겼는지, 무엇을 해 보고 접었는지를 날짜 축 위 갈래로 보일 때.',
      rules: [
        '갈래 색은 범주 색이다. 포인트 색이 아니며 늘 갈래 이름과 함께 쓴다.',
        '이름표는 서로 겹치지 않는다. 놓을 자리가 없는 이름은 빼고 점만 남긴다.',
        '큰 날은 상자 이름, 가장 큰 날은 채운 상자다.',
        '도운 갈래는 옅은 점으로만 보인다.',
      ],
      props: {
        lanes: ['4', '3'],
        phases: ['shown', 'none'],
        legend: ['shown', 'none'],
        frame: ['wide', 'a3'],
        mode: MODES,
      },
      labels: { ...labels, lanes: '갈래 수', phases: '시기 띠', legend: '범례', shown: '있음' },
      parts: {
        band: '시기 띠',
        lane: '갈래 선',
        mark: '점',
        handover: '넘겨줌 선',
        fork: '접은 갈래',
        helper: '도운 갈래',
        flag: '큰 날 상자',
        name: '짧은 이름',
        axis: '날짜 축',
        key: '범례',
      },
      tokens: [
        'color/ground',
        'color/ground-2',
        'color/ink',
        'color/ink-2',
        'color/ink-3',
        'color/ink-4',
        'color/line',
        'color/category-1',
        'color/category-2',
        'color/category-3',
        'color/category-4',
        'color/category-5',
        'color/category-6',
        'color/category-7',
        'color/category-8',
        'color/category-9',
        'color/category-10',
        'color/category-11',
        'color/category-12',
        'font/sans',
        'layout/type-subhead',
        'layout/type-label',
        'layout/type-note',
        'layout/type-fine',
      ],
      render: (p) => {
        const n = +(p.lanes || 4),
          keys = ['a', 'b', 'c', 'd'].slice(0, n);
        const ev = [
          { date: '01.02', lane: 'a', kind: 'key', weight: 1, label: '시작' },
          { date: '01.03', lane: 'b', weight: 1, label: '첫 일', from: 'a', helpers: ['c'] },
          { date: '01.05', lane: 'c', weight: 1, label: '맡긴 일', from: 'b' },
          { date: '01.06', lane: 'c', kind: 'fork', label: '접은 시도' },
          { date: '01.08', lane: 'a', kind: 'key', weight: 2, label: '결정', from: 'c' },
          { date: '01.09', lane: 'b' },
          { date: '01.10', lane: 'a', weight: 1, label: '다음 일', helpers: ['b'] },
          { date: '01.11', lane: n > 3 ? 'd' : 'b', weight: 1, label: '넘긴 일', from: 'a' },
          { date: '01.12', lane: 'c', kind: 'drop' },
          { date: '01.14', lane: 'a', kind: 'head', weight: 1, label: '끝' },
        ];
        return on(
          { ...p, frame: p.frame || 'wide' },
          '1 / 13',
          '1 / 5',
          h.laneGraph!({
            first: '2027-01-01',
            month: '월',
            lanes: keys.map((k, i) => ({ key: k, name: '갈래 ' + (i + 1) })),
            phases:
              p.phases === 'none'
                ? null
                : [
                    { from: '01.01', to: '01.04', name: '첫 시기' },
                    { from: '01.05', to: '01.09', name: '둘째 시기' },
                    { from: '01.10', to: '01.14', name: '셋째 시기' },
                  ],
            events: ev,
            legend:
              p.legend === 'none'
                ? null
                : [
                    { kind: 'handover', name: '넘겨줌' },
                    { kind: 'fork', name: '접은 갈래' },
                    { kind: 'helper', name: '도움' },
                    { kind: 'key', name: '큰 날' },
                  ],
          }),
          '.layout-lane-graph',
        );
      },
    },
  ],
};
