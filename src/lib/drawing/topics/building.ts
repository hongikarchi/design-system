/* Topic: 건물 도면 (Drawings at building scales). Registry and drawing; the look is in building.css, what the items draw
   with is ../building.ts. Every item stands on the neutral detail or on blank paper; widths, colours and text heights
   are roles, positions are here. */
import { UI, type Topic, type Props } from '../../ui/ui';
import { building as B, type Note } from '../building';
import { samples } from '../samples';
import type { Point } from '../rules';

const { attrs } = UI;
const D = UI.draw;
const f = D.f;
const tx = (cls: string, x: number, y: number, s: string, more = '') =>
  `<text class="draw-tx ${cls}" x="${f(x)}" y="${f(y)}"${more ? ' ' + more : ''}>${s}</text>`;

/* ---------- line types: a row each, the line at its true width, its name and what it says ---------- */
const SETS: Record<string, string[]> = {
  solid: ['cut', 'part', 'seen', 'furniture', 'context'],
  dashed: ['site', 'axis', 'above', 'hidden', 'swing', 'removed'],
};
const ROW = 5;
const lineType = (p: Props) =>
  `<g ${attrs('line-type', p)} data-mark>` +
  (SETS[p.set] ?? SETS.solid)!
    .map((id, i) => {
      const t = B.LINES[id]!;
      const y = 4 + i * ROW;
      return (
        B.line(`M3 ${f(y)}H35`, id) +
        tx('draw-line-type__name', 39, y, t.ko) +
        tx('draw-line-type__means', 57, y, t.means)
      );
    })
    .join('') +
  '</g>';

/* ---------- notes with leaders, beside the detail at 1/20: the words stand in the air on one side of the wall ---------- */
const noteLeader = (p: Props) => {
  const d = B.detail(20);
  const left = p.side === 'left';
  const notes: Note[] = left
    ? [
        { at: d.at(-200, 780), text: '외장 패널 30T', end: 'arrow' },
        { at: d.at(-60, 560), text: '단열재 THK120', end: 'dot' },
        { at: d.at(-140, 400), text: '고정 철물 12T', end: 'arrow' },
      ]
    : [
        { at: d.at(213, 700), text: '석고보드 12.5T', end: 'arrow' },
        { at: d.at(100, 480), text: '콘크리트 THK200', end: 'dot' },
        { at: d.at(380, -36), text: '바닥 모르타르 48T', end: 'dot' },
      ];
  return D.sheet(
    {
      ground: 'none',
      view: [left ? -18 : 14, -3, 80, 53],
      theme: p.theme,
      label: '상세도의 재료 지시선',
    },
    `<g class="draw-ground">${d.svg}</g><g ${attrs('note-leader', p)} data-mark>` +
      B.leaders(notes, { words: [left ? [-17, 0, 35, 45] : [44, 0, 49, 45]], over: d.over }) +
      '</g>',
  );
};

/* ---------- materials: the four cut materials at one scale ---------- */
const MATERIALS: [string, string, string][] = [
  ['concrete', '콘크리트', 'cut'],
  ['steel', '철', 'part'],
  ['insulation', '단열재', 'furniture'],
  ['earth', '흙', ''],
];
const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const material = (p: Props) =>
  `<g ${attrs('material', p)} data-mark>` +
  MATERIALS.map(([id, ko, edge], i) => {
    const x = 2 + i * 25;
    const small =
      +p.scale === 100; /* a cut at 1/100 is a few mm thick, at 1/5 it fills the place */
    const area = box(x, 2, x + 21, 2 + (small ? (id === 'insulation' ? 1.5 : 5) : 16));
    return (
      B.hatch(id, area, +p.scale) +
      B.line(edge ? B.pathOf(area) : `M${x} 2H${x + 21}`, edge || 'cut') +
      tx('draw-material__name', x, 22.5, ko)
    );
  }).join('') +
  '</g>';

/* ---------- break line ---------- */
const breakMark = (p: Props) => {
  const wall = (y0: number, y1: number) =>
    B.hatch('concrete', box(20, y0, 30, y1), 20) + B.line(`M20 ${y0}V${y1}M30 ${y0}V${y1}`, 'cut');
  return (
    `<g class="draw-ground">${wall(-4, 9)}${wall(13, 26)}</g>` +
    `<g ${attrs('break-line', p)} data-mark>${B.breakLine(14, 36, 9)}${B.breakLine(14, 36, 13)}</g>`
  );
};

/* ---------- revision table: 45 wide, as the title strip; a triangle waits in each free row ---------- */
const COLS: [number, string][] = [
  [3.5, 'NO.'],
  [17, 'DESCRIPTION'],
  [36, 'DATE'],
];
const revision = (p: Props) => {
  const rows = +p.rows || 7;
  const h = 6 * (rows + 1);
  let d = D.rect(0, 0, 45, h);
  for (let i = 1; i <= rows; i++) d += `M0 ${6 * i}H45`;
  d += `M7 0V${h}M27 0V${h}`;
  const tri = Array.from({ length: rows }, (_, i) => {
    const y = 9 + 6 * i;
    return `<path class="draw-revision-table__mark" d="M3.5 ${f(y - 1.2)}L4.7 ${f(y + 0.9)}H2.3Z"/>`;
  }).join('');
  const filled =
    p.filled === 'true'
      ? tx('draw-revision-table__text', 8, 9, '계단 위치 변경') +
        tx('draw-revision-table__text', 36, 9, '2026.12', 'data-anchor="middle"')
      : '';
  return (
    `<g ${attrs('revision-table', p)} data-mark><path class="draw-revision-table__cell" d="${d}"/>${tri}${filled}` +
    COLS.map(([x, s]) =>
      p.bars === 'true'
        ? `<rect class="draw-revision-table__bar" x="${x - s.length * 0.4}" y="2.4" width="${f(s.length * 0.8)}" height="1.1"/>`
        : tx('draw-revision-table__head', x, 3, s, 'data-anchor="middle"'),
    ).join('') +
    '</g>'
  );
};
/* for the title strip (frames.ts), which holds one */
UI.draw.revision = (p: Props) => revision({ filled: 'false', ...p });

/* ---------- a whole building drawing, every mark in its place ---------- */
const view = (p: Props) => {
  const s = (samples[p.view] ?? samples.plan!)();
  return D.sheet(
    { ground: 'none', view: s.view, theme: p.theme, label: '견본 건물 도면' },
    `<g ${attrs('building-view', p)} data-mark>${s.svg}</g>`,
  );
};

export const buildings: Topic = {
  id: 'building',
  ko: '건물 도면',
  en: 'Building drawings',
  group: 'parts',
  system: 'drawing',
  note: '1/100, 1/20, 1/5 도면의 견본, 선 종류, 재료 무늬, 지시선, 개정표',
  items: [
    {
      zoom: 1.5,
      wide: true,
      id: 'building-view',
      ko: '건물 도면 견본',
      en: 'Building drawing',
      also: ['평면도 견본', '단면도 견본', '상세도 견본'],
      keywords: ['1층 평면도', '단면도', '외벽 상세도', '모든 표시를 쓴 도면', '선 굵기 보기'],
      use: '건물 평면도, 단면도, 상세도에 표시를 어떻게 함께 쓰는지 볼 때.',
      rules: [
        '잘린 벽은 회색 면에 검은 테두리로 그린다.',
        '방 이름은 건물 도면에서만 네모 칸에 넣는다.',
        '배치도(1:1200부터)는 따로 정한 선 굵기를 쓴다.',
      ],
      diff: { 'line-type': '견본은 도면 한 장, 선 종류는 선마다의 뜻이다' },
      props: { view: ['plan', 'section', 'detail'], theme: D.THEMES },
      labels: {
        view: '도면',
        plan: '평면도 1/100',
        section: '단면도 1/100',
        detail: '상세도 1/20',
      },
      parts: {},
      tokens: [
        'draw/build-ink',
        'draw/build-grey',
        'draw/build-over',
        'draw/line-removed',
        'draw/fill-cut',
        'draw/fill-concrete',
        'draw/paper',
        'draw/weight-build-cut',
        'draw/weight-build-part',
        'draw/weight-build-seen',
        'draw/weight-build-mark',
        'draw/weight-build-dim',
        'draw/weight-build-thin',
        'draw/weight-build-context',
        'draw/weight-build-site',
        'draw/weight-build-removed',
        'draw/weight-hatch',
        'draw/text-dim',
        'draw/text-note',
        'draw/text-room',
        'draw/text-title',
      ],
      render: view,
    },
    {
      zoom: 2,
      wide: true,
      id: 'line-type',
      ko: '선 종류',
      en: 'Line types',
      also: ['선 굵기', '파선', '일점쇄선'],
      keywords: ['대지 경계선', '중심선', '숨은 선', '철거할 것', '잘린 선과 보이는 선'],
      use: '건물 도면에서 선마다 무엇을 뜻하는지 정할 때.',
      rules: [
        '선 굵기는 축척이 바뀌어도 종이 위에서 같다.',
        '잘린 것이 가장 굵고, 멀거나 우리 것이 아닐수록 흐리다.',
      ],
      diff: { key: '범례는 도면에 쓴 것만 설명하고, 선 종류는 그리는 사람이 고르는 표다' },
      props: { set: ['solid', 'dashed'], theme: D.THEMES },
      labels: { set: '묶음', solid: '이어진 선', dashed: '끊어진 선' },
      parts: { name: '이름', means: '뜻' },
      tokens: [
        'draw/build-ink',
        'draw/build-grey',
        'draw/build-over',
        'draw/line-removed',
        'draw/weight-build-cut',
        'draw/weight-build-part',
        'draw/weight-build-seen',
        'draw/weight-build-thin',
        'draw/weight-build-context',
        'draw/weight-build-site',
        'draw/weight-build-removed',
        'draw/weight-floor',
        'draw/text-note',
      ],
      render: (p) =>
        D.sheet(
          { ground: 'none', view: [0, 0, 94, 33], theme: p.theme, label: '선 종류와 뜻' },
          lineType(p),
        ),
    },
    {
      zoom: 2,
      wide: true,
      id: 'note-leader',
      ko: '재료 지시선',
      en: 'Note leader',
      also: ['재료 주기', '인출선 글'],
      keywords: ['45도 지시선', '재료 이름', '두께 표기', '점과 화살표', '상세도 글'],
      use: '단면도와 상세도 옆에 재료와 두께를 적을 때.',
      rules: [
        '가리키는 것에서 곧은 45도 선을 긋고, 글 옆에서 3mm쯤 가로로 끝낸다. 꺾는 곳은 많아야 한 번이다.',
        '글이 바로 옆에 있으면 꺾지 않은 가로 선 하나로 잇는다.',
        '글은 가리키는 것 가까이 둔다. 글줄을 맞추는 것보다 짧은 지시선이 먼저다.',
        '지시선은 다른 지시선이나 다른 방을 가로지르지 않는다.',
        '점은 면, 재료, 공간을 가리키고, 화살표는 모서리, 선, 얇은 부재를 가리킨다.',
      ],
      diff: {
        'leader-label': '지시선 이름은 배치도와 장표의 이름, 재료 지시선은 건물 도면의 재료 글이다',
      },
      props: { side: ['right', 'left'], theme: D.THEMES },
      labels: { side: '글 자리', right: '오른쪽', left: '왼쪽' },
      parts: { line: '지시선', dot: '점 (면)', text: '글' },
      tokens: [
        'draw/build-ink',
        'draw/weight-build-mark',
        'draw/weight-floor',
        'draw/size-note-dot',
        'draw/text-note',
      ],
      render: noteLeader,
    },
    {
      zoom: 2,
      wide: true,
      id: 'material',
      ko: '재료 무늬',
      en: 'Material pattern',
      also: ['재료 해치', '단면 무늬'],
      keywords: ['콘크리트 세모', '철 빗금', '단열재 지그재그', '흙', '축척별 무늬'],
      use: '건물 단면도와 상세도에서 잘린 재료를 구분할 때.',
      rules: [
        '1/100에서는 무늬가 뭉치므로 콘크리트와 철을 회색 면으로 채운다.',
        '1/20과 1/5에서는 무늬를 그린다.',
        '무늬는 잘린 면에만 쓴다.',
      ],
      diff: { hatch: '해치는 배치도와 작은 축척, 재료 무늬는 1/100부터의 건물 도면에 쓴다' },
      props: { scale: ['20', '5', '100'], theme: D.THEMES },
      labels: { 20: '1/20', 5: '1/5', 100: '1/100' },
      parts: { name: '재료 이름' },
      tokens: [
        'draw/fill-cut',
        'draw/fill-concrete',
        'draw/build-ink',
        'draw/build-grey',
        'draw/weight-hatch',
        'draw/weight-build-cut',
        'draw/weight-build-part',
        'draw/weight-build-thin',
        'draw/weight-floor',
        'draw/text-note',
      ],
      render: (p) =>
        D.sheet(
          { ground: 'none', view: [0, 0, 100, 25], theme: p.theme, label: '잘린 재료의 무늬' },
          material(p),
        ),
    },
    {
      zoom: 2,
      id: 'break-line',
      ko: '끊는 선',
      en: 'Break line',
      also: ['절단 생략선', '파단선'],
      keywords: ['같은 부분 생략', '긴 벽 줄여 그리기', '꺾인 선'],
      use: '긴 부재의 가운데를 빼고 그릴 때.',
      rules: ['남은 두 쪽의 끝에 하나씩, 나란히 긋는다.'],
      props: { theme: D.THEMES },
      parts: { ln: '끊는 선' },
      tokens: ['draw/build-ink', 'draw/weight-build-thin', 'draw/weight-floor'],
      render: (p) =>
        D.sheet(
          {
            ground: 'none',
            view: [5, 0, 40, 22],
            theme: p.theme,
            label: '벽을 줄여 그린 끊는 선',
          },
          breakMark(p),
        ),
    },
    {
      zoom: 2,
      id: 'revision-table',
      ko: '개정표',
      en: 'Revision table',
      also: ['도면 변경 이력', '리비전'],
      keywords: ['개정 번호 세모', '변경 내용', '변경 날짜', '표제란 위 표'],
      use: '도면을 낸 뒤 바뀐 내용과 날짜를 적을 때.',
      rules: ['표제란과 같은 너비로, 그 바로 위에 둔다.', '사람 이름은 넣지 않는다.'],
      diff: { 'title-block': '표제란은 도면이 무엇인지, 개정표는 무엇이 바뀌었는지 적는다' },
      props: { filled: ['true', 'false'], rows: ['3', '7'], theme: D.THEMES },
      labels: {
        filled: '내용',
        true: '한 줄 씀',
        false: '비어 있음',
        rows: '줄 수',
        3: '3줄',
        7: '7줄',
      },
      parts: { cell: '칸 선', head: '칸 이름', mark: '개정 세모', text: '내용' },
      tokens: [
        'draw/build-ink',
        'draw/weight-build-mark',
        'draw/text-tb-label',
        'draw/text-tb-value',
      ],
      render: (p) =>
        D.sheet(
          {
            ground: 'none',
            view: [-2, -2, 49, +p.rows === 7 ? 52 : 28],
            theme: p.theme,
            label: '개정표',
          },
          revision(p),
        ),
    },
  ],
};
