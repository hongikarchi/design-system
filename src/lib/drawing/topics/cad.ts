/* Topic: CAD 표시 (CAD marks). Registry and drawing; the look is in cad.css.
   Same pattern as orient.js: a mark function returns a <g ${attrs(id, p)} data-mark> at a paper
   position (mm) on the shared sample (UI.draw.sheet), and geometry a role or local sets (tick,
   circle size, text offsets) is CSS, so editing it redraws the mark. Positions on the sample are
   here. The plan and section samples are 1:300: one paper mm is 300 model mm, so a value written
   on a mark is (paper length x scale) in model mm with a thousands comma.

   Grid bubble, section mark and callout are the office's circle symbols. The office keeps them as
   CAD blocks; they are redrawn here from the archived block sizes (grid bubble circle 5 mm with
   2.0 mm text, callout circle 6 mm). Where a size is not in the archive it is inferred and says so. */
import { UI, type Topic, type Props } from '../../ui/ui';
import '../draw';

const { attrs } = UI;
const D = UI.draw;
const f = D.f;
const tx = (cls: string, x: number, y: number, s: string | number, more = '') =>
  `<text class="draw-tx ${cls}" x="${f(x)}" y="${f(y)}"${more ? ' ' + more : ''}>${s}</text>`;
const comma = (n: number) => Math.round(n).toLocaleString('en-US');

/* ---------- dimension ----------
   Along the plan's south wall (outer face y 94, inner face y 93.33). Single: axis 80 to axis 120.
   Chain: the axes and the entrance jambs, 40-80-96-104-120-160. Outer: the line 9 mm outside
   the wall; inner: 4.3 mm inside it. Extension lines start 1 mm off the wall and run 1 mm past
   the dimension line (both inferred: the firm rule gives tick, text height and text gap only). */
const DIM: Record<string, any> = {
  single: [80, 120],
  chain: [40, 80, 96, 104, 120, 160],
  outer: { line: 103, from: 95, past: 1 },
  inner: { line: 89, from: 92.33, past: -1 },
};
/* one run of dimension points: extension lines, the line, ticks and the figures */
const dimRun = (
  xs: number[],
  o: { line: number; from: number; past: number },
  s: number,
  ticksAt = xs,
) => {
  const y = o.line,
    end = y + o.past;
  return (
    `<path class="draw-dimension__ext" d="${ticksAt.map((x) => `M${x} ${o.from}V${end}`).join('')}"/>` +
    `<path class="draw-dimension__line" d="M${xs[0]} ${y}H${xs[xs.length - 1]}"/>` +
    ticksAt
      .map((x) => `<g transform="translate(${x} ${y})"><rect class="draw-dimension__tick"/></g>`)
      .join('') +
    xs
      .slice(1)
      .map((x, i) =>
        tx(
          'draw-dimension__text',
          (x + xs[i]!) / 2,
          y,
          comma((x - xs[i]!) * s),
          'data-anchor="middle"',
        ),
      )
      .join('')
  );
};
/* the whole run is the mark; the cell's view widens for the chain so no span is cut */
const dimension = (p: Props) => {
  const s = +p.scale || 300,
    o = DIM[p.side] || DIM.outer;
  return `<g ${attrs('dimension', p)} data-mark>${dimRun(p.kind === 'chain' ? DIM.chain : DIM.single, o, s)}</g>`;
};

/* ---------- level mark ----------
   The exact firm block shape is not in the archive (only the 1.5 mm level text): this is the
   common form. Section: a triangle whose tip sits on the floor line, pointing down, a short
   level line out from the building, the level text above the line right of the triangle.
   Plan: the same small triangle with the text beside it, no line. FL is a hollow triangle,
   SL a filled one (inferred, to tell them apart). SL here is FL minus a 150 mm finish
   (an example value, inferred). Floors of the section sample: ground 70, 56, 42, roof 28,
   14 mm apart = 4,200 at 1:300. */
const lv = (n: number) => (n === 0 ? '±0' : (n > 0 ? '+' : '-') + comma(Math.abs(n)));
const LEVELS: [number, number][] = [
  [70, 0],
  [56, 4200],
  [42, 8400],
  [28, 12600],
];
const level = (p: Props) => {
  const sl = p.type === 'sl',
    pre = sl ? 'SL' : 'FL',
    fin = sl ? -150 : 0;
  const one = (x: number, y: number, v: number, withLine: boolean) =>
    `<g class="draw-level-mark__one" transform="translate(${x} ${y})">` +
    (withLine ? '<rect class="draw-level-mark__line"/>' : '') +
    '<g class="draw-level-mark__tri-g"><path class="draw-level-mark__tri" d="M-0.577 -1H0.577L0 0Z"/></g>' +
    tx('draw-level-mark__text', 0, 0, pre + lv(v + fin)) +
    '</g>';
  /* the mark is the 2nd floor; in the section the floor above is context with the same look (the
     ground and roof levels lie outside the view and are left out) */
  const plan = p.view === 'plan';
  const ctx = plan
    ? ''
    : LEVELS.filter(([y]) => y === 42)
        .map(([y, v]) => one(168, y, v, true))
        .join('');
  const main = plan ? one(54, 80, 0, false) : one(168, 56, 4200, true);
  return `<g ${attrs('level-mark', p, 'draw-level-mark__context')}>${ctx}</g><g ${attrs('level-mark', p)} data-mark>${main}</g>`;
};

/* ---------- grid bubble ----------
   A circle at each end of a grid axis, the axis ending on the circle. The plan's axes: x 40,
   80, 120, 160 (from y 18 to 106) and y 30, 62, 94 (from x 28 to 172). Y axes count from the
   bottom. Both: a bubble at both ends of each axis; one: only the top and left ends. */
const grid = (p: Props) => {
  const both = p.side !== 'one',
    letter = p.label === 'letter';
  const xs = [40, 80, 120, 160],
    ys = [94, 62, 30];
  const xl = (i: number) => (letter ? String(i + 1) : 'X' + (i + 1));
  const yl = (i: number) => (letter ? 'ABC'[i]! : 'Y' + (i + 1));
  const b = (x: number, y: number, end: string, s: string) =>
    `<g class="draw-grid-bubble__one" data-end="${end}" transform="translate(${x} ${y})"><g class="draw-grid-bubble__at"><circle class="draw-grid-bubble__ring"/>${tx('draw-grid-bubble__label', 0, 0, s, 'data-anchor="middle"')}</g></g>`;
  /* every bubble is the mark; the cell's view takes in the whole grid */
  let all = xs
    .map((x, i) => b(x, 18, 'top', xl(i)) + (both ? b(x, 106, 'bottom', xl(i)) : ''))
    .join('');
  all += ys
    .map((y, i) => b(28, y, 'left', yl(i)) + (both ? b(172, y, 'right', yl(i)) : ''))
    .join('');
  return `<g ${attrs('grid-bubble', p)} data-mark>${all}</g>`;
};

/* a split circle: the number or letter over a line, the sheet reference under it */
const split = (cls: string, top: string, ref: string) =>
  `<circle class="draw-cad-circle__ring"/><rect class="draw-cad-circle__split"/>` +
  tx(`draw-cad-circle__top ${cls}__top`, 0, 0, top, 'data-anchor="middle"') +
  tx(`draw-cad-circle__ref ${cls}__ref`, 0, 0, ref, 'data-anchor="middle"');

/* ---------- section mark ----------
   A cut line across the plan at y 46 (the line the section sample is taken on), a split circle
   at each end, and a filled pointer on the circle toward the side the section looks at. The
   pointer is the part between the circle and two tangents from a tip 1.6 r out (shape inferred:
   the archive keeps the block, not its drawing). Circle as the callout's, 6 mm (inferred). */
const section = (p: Props) => {
  const top = p.label === 'letter' ? 'A' : '1';
  const rot = p.direction === 'down' ? 180 : 0;
  const end = (x: number) =>
    `<g class="draw-section-mark__end" transform="translate(${x} 46)">${split('draw-section-mark', top, 'A-301')}` +
    `<g transform="rotate(${rot})"><g class="draw-cad-circle__unit"><path class="draw-section-mark__pointer" d="M-2.34 -1.875A3 3 0 0 1 2.34 -1.875L0 -4.8Z"/></g></g></g>`;
  /* the whole cut with both ends is the mark; the cell's view takes in both circles */
  return `<g ${attrs('section-mark', p)} data-mark><path class="draw-section-mark__cut" d="M25 46H175"/>${end(22)}${end(178)}</g>`;
};

/* ---------- callout ----------
   A dashed circle round the detail (the door by axis X2), a leader to a split circle: the detail
   number over the sheet it is drawn on. Boundary circle and leader in the secondary line. */
const CALL: { at: [number, number]; r: number; gap: number } = { at: [83, 59], r: 4.5, gap: 14 };
const callout = (p: Props) => {
  const top = p.label === 'letter' ? 'A' : '1';
  const k = p.side === 'left' ? -1 : 1;
  const [cx, cy] = CALL.at,
    bx = cx + k * CALL.gap,
    by = cy - 1;
  const a = Math.atan2(by - cy, bx - cx),
    d = Math.hypot(bx - cx, by - cy);
  const p0: [number, number] = [cx + Math.cos(a) * CALL.r, cy + Math.sin(a) * CALL.r],
    p1: [number, number] = [cx + Math.cos(a) * (d - 3), cy + Math.sin(a) * (d - 3)];
  return (
    `<g ${attrs('callout', p)} data-mark>` +
    `<circle class="draw-callout__area" cx="${cx}" cy="${cy}" r="${CALL.r}"/>` +
    `<path class="draw-callout__leader" d="M${f(p0[0])} ${f(p0[1])}L${f(p1[0])} ${f(p1[1])}"/>` +
    `<g class="draw-callout__bubble" transform="translate(${bx} ${by})">${split('draw-callout', top, 'A-501')}</g></g>`
  );
};

/* ---------- hatch ----------
   SVG patterns; an id per render (a counter), since several cells draw the same item.
   earth: plan earth, 45 deg lines 1.5 mm apart, line 0.05 mm, outline 0.13 mm, fixed on paper.
     Here a patch of earth against the north wall, x 84-116.
   section-earth: solid grey 20 % to 8 mm below the ground line of the section.
   concrete: a simplified concrete hatch (45 deg lines with aggregate dots) for the material band
     1/50 and smaller, on a footing 3 mm deep under the ground floor, x 84-116.
   fixed paper: spacing and depth are paper mm at any scale. fixed model: they are model lengths
   that scale with the drawing; the paper values are taken as true at 1:100 (reference scale
   inferred), so at the sample's 1:300 a model hatch is three times as fine. */
let seq = 0;
const HATCH = { earth: 1.5, concrete: 2.4, depth: 8, ref: 100 };
const hatch = (p: Props) => {
  const id = 'cad-hatch-' + ++seq;
  const k = p.fixed === 'model' ? HATCH.ref / 300 : 1;
  const m = p.material || 'earth';
  if (m === 'section-earth') {
    /* the mark is the stretch a cell shows; the band goes on either side as context */
    const band = (x: number, w: number) =>
      `<rect class="draw-hatch__solid" x="${x}" y="70" width="${w}" height="${f(HATCH.depth * k)}"/>`;
    return `<g ${attrs('hatch', p, 'draw-hatch__context')}>${band(-60, 143)}${band(117, 143)}</g><g ${attrs('hatch', p)} data-mark>${band(83, 34)}</g>`;
  }
  if (m === 'concrete') {
    const s = f(HATCH.concrete * k);
    const pat =
      `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${s}" height="${s}" patternTransform="rotate(45)">` +
      `<path class="draw-hatch__stroke" d="M${f(s / 2)} 0V${s}"/>` +
      `<circle class="draw-hatch__dot" cx="${f(s * 0.15)}" cy="${f(s * 0.3)}" r="${f(0.12 * k)}"/>` +
      `<circle class="draw-hatch__dot" cx="${f(s * 0.8)}" cy="${f(s * 0.75)}" r="${f(0.09 * k)}"/></pattern>`;
    return (
      `<g ${attrs('hatch', p, 'draw-hatch__context')}><defs>${pat}</defs></g><g ${attrs('hatch', p)} data-mark>` +
      `<rect class="draw-hatch__area" x="84" y="70" width="32" height="3" style="fill:url(#${id})"/>` +
      '<rect class="draw-hatch__outline" x="84" y="70" width="32" height="3"/></g>'
    );
  }
  const s = f(HATCH.earth * k);
  const pat =
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${s}" height="${s}" patternTransform="rotate(45)">` +
    `<path class="draw-hatch__stroke" d="M${f(s / 2)} 0V${s}"/></pattern>`;
  return (
    `<g ${attrs('hatch', p, 'draw-hatch__context')}><defs>${pat}</defs></g><g ${attrs('hatch', p)} data-mark>` +
    `<rect class="draw-hatch__area" x="84" y="22" width="32" height="8" style="fill:url(#${id})"/>` +
    '<rect class="draw-hatch__outline" x="84" y="22" width="32" height="8"/></g>'
  );
};

const FIRM_RULE = '사무소 CAD 블록을 따른 기호다. 예전 사무소 규칙에 남은 크기대로 다시 그렸다.';

export const cad: Topic = {
  id: 'cad',
  ko: 'CAD 표시',
  en: 'CAD marks',
  group: 'parts',
  system: 'drawing',
  note: '평면도와 단면도에 쓰는 치수, 레벨, 축번호, 단면과 상세 기호, 해치',
  items: [
    {
      zoom: 2.1,
      wide: true,
      id: 'dimension',
      ko: '치수선',
      en: 'Dimension line',
      also: ['치수', '디멘션', '연속 치수'],
      keywords: ['두 점 사이 길이', '사선 눈금', '천 단위 쉼표', '축 사이 거리'],
      use: '평면도와 단면도에서 두 점 사이의 실제 길이를 적을 때.',
      rules: [
        '길이는 mm로 쓰고 천 단위 쉼표를 넣는다.',
        '끝은 사선 눈금이고, 축척이 크면 눈금도 커진다.',
        '한 도면에는 축척마다 치수 모양을 하나만 쓴다.',
      ],
      props: {
        kind: ['single', 'chain'],
        side: ['outer', 'inner'],
        scale: ['300', '200'],
        theme: D.THEMES,
      },
      labels: {
        kind: '종류',
        single: '한 구간',
        chain: '연속 치수',
        side: '위치',
        outer: '건물 밖',
        inner: '건물 안',
        scale: '축척',
        300: '1:300 (눈금 0.75 mm)',
        200: '1:200 (눈금 1.0 mm)',
      },
      parts: { line: '치수선', ext: '보조선', tick: '사선 눈금', text: '치수 글자' },
      tokens: [
        'draw/text-dim',
        'draw/line-secondary',
        'draw/weight-hair',
        'draw/weight-mark',
        'draw/weight-floor',
        'draw/mark-ink',
        'draw/ink',
      ],
      render: (p) =>
        D.sheet(
          {
            ground: 'plan',
            view: p.kind === 'chain' ? [34, 82, 132, 25] : [72, 82, 56, 25],
            theme: p.theme,
            scale: +p.scale,
            label: '평면도 남쪽 벽의 치수선',
          },
          dimension(p),
        ),
    },
    {
      zoom: 2,
      id: 'level-mark',
      ko: '레벨 표시',
      en: 'Level mark',
      also: ['레벨', 'FL 표시', '높이 표시'],
      keywords: ['바닥 높이', '삼각형과 숫자', 'FL 과 SL', '층 높이'],
      use: '바닥 높이를 적을 때.',
      rules: [
        '단면도에서는 바닥선 끝에 삼각형을 얹고 옆에 높이를 쓴다. 평면도에서는 방 안에 삼각형과 높이 글자만 둔다.',
        'FL은 마감 바닥, SL은 구조체(슬래브) 윗면이다.',
      ],
      props: { view: ['section', 'plan'], type: ['fl', 'sl'], theme: D.THEMES },
      labels: {
        view: '도면',
        section: '단면도',
        plan: '평면도',
        type: '종류',
        fl: 'FL (마감 바닥)',
        sl: 'SL (슬래브 윗면)',
      },
      parts: { tri: '삼각형', line: '레벨 선', text: '높이 글자' },
      tokens: [
        'draw/text-level',
        'draw/weight-mark',
        'draw/weight-hair',
        'draw/line-secondary',
        'draw/mark-ink',
        'draw/ink',
      ],
      render: (p) =>
        p.view === 'plan'
          ? D.sheet(
              {
                ground: 'plan',
                view: [44, 72, 28, 14],
                theme: p.theme,
                label: '평면도의 레벨 표시',
              },
              level(p),
            )
          : D.sheet(
              {
                ground: 'section',
                view: [148, 36, 44, 26],
                theme: p.theme,
                label: '단면도의 레벨 표시',
              },
              level(p),
            ),
    },
    {
      zoom: 1.5,
      wide: true,
      firm: true,
      id: 'grid-bubble',
      ko: '축번호',
      en: 'Grid bubble',
      also: ['그리드 번호', '통리 번호', '축선 번호'],
      keywords: ['축선 끝의 원', 'X1 Y1', '1 2 3 과 A B C', '기둥 줄 번호'],
      use: '평면도의 축선 끝에 축 이름을 달 때.',
      rules: [
        '가로 방향 축은 X1, X2 (또는 1, 2), 세로 방향 축은 아래부터 Y1, Y2 (또는 A, B)다.',
        FIRM_RULE,
      ],
      props: { label: ['number', 'letter'], side: ['both', 'one'], theme: D.THEMES },
      labels: {
        label: '이름 방식',
        number: 'X1·Y1',
        letter: '1·2 와 A·B',
        side: '붙이는 끝',
        both: '양 끝',
        one: '위와 왼쪽만',
      },
      parts: { ring: '원', label: '축 이름' },
      tokens: ['draw/weight-mark', 'draw/weight-floor', 'draw/mark-ink', 'draw/ink'],
      render: (p) =>
        D.sheet(
          {
            ground: 'plan',
            view: [22, 12, 156, 100],
            theme: p.theme,
            label: '평면도 축선 끝의 축번호',
          },
          grid(p),
        ),
    },
    {
      zoom: 1.5,
      wide: true,
      firm: true,
      id: 'section-mark',
      ko: '단면 표시',
      en: 'Section mark',
      also: ['단면 기호', '절단선', '섹션 마크'],
      keywords: ['자르는 선', '보는 방향 화살', '단면 번호와 도면 번호', '평면도 위 기호'],
      use: '평면도에서 단면도를 자른 자리와 보는 방향을 알려 줄 때.',
      rules: [
        '자르는 선 양 끝 원의 위에 단면 번호, 아래에 그 단면이 그려진 도면 번호를 쓴다.',
        '채운 화살이 보는 쪽을 가리킨다.',
        FIRM_RULE,
      ],
      diff: { callout: '단면 표시는 자른 자리, 상세 표시는 확대해 그린 부분을 가리킨다' },
      props: { direction: ['up', 'down'], label: ['number', 'letter'], theme: D.THEMES },
      labels: {
        direction: '보는 방향',
        up: '위쪽',
        down: '아래쪽',
        label: '단면 이름',
        number: '숫자 (1)',
        letter: '글자 (A)',
      },
      parts: {
        cut: '자르는 선',
        ring: '원',
        split: '가름선',
        top: '단면 번호',
        ref: '도면 번호',
        pointer: '보는 방향 화살',
      },
      tokens: [
        'draw/text-note',
        'draw/weight-mark',
        'draw/weight-hair',
        'draw/weight-floor',
        'draw/line-secondary',
        'draw/mark-ink',
        'draw/ink',
      ],
      render: (p) =>
        D.sheet(
          { ground: 'plan', view: [14, 38, 172, 16], theme: p.theme, label: '평면도의 단면 표시' },
          section(p),
        ),
    },
    {
      zoom: 2,
      firm: true,
      id: 'callout',
      ko: '상세 표시',
      en: 'Callout',
      also: ['상세 기호', '디테일 마크', '확대 표시'],
      keywords: ['점선 원으로 둘러싼 부분', '상세 번호', '도면 번호', '확대 도면 찾기'],
      use: '도면의 한 부분을 다른 도면에서 크게 그렸음을 알릴 때.',
      rules: [
        '그 부분을 점선 원으로 두르고, 지시선 끝 원에 상세 번호와 도면 번호를 쓴다.',
        FIRM_RULE,
      ],
      diff: { 'section-mark': '상세 표시는 확대한 부분, 단면 표시는 자른 자리를 가리킨다' },
      props: { side: ['right', 'left'], label: ['number', 'letter'], theme: D.THEMES },
      labels: {
        side: '원 위치',
        right: '오른쪽',
        left: '왼쪽',
        label: '상세 이름',
        number: '숫자 (1)',
        letter: '글자 (A)',
      },
      parts: {
        area: '상세 범위 (점선 원)',
        leader: '지시선',
        ring: '원',
        split: '가름선',
        top: '상세 번호',
        ref: '도면 번호',
      },
      tokens: [
        'draw/text-note',
        'draw/weight-mark',
        'draw/weight-hair',
        'draw/weight-floor',
        'draw/line-secondary',
        'draw/mark-ink',
        'draw/ink',
      ],
      render: (p) =>
        D.sheet(
          {
            ground: 'plan',
            view: p.side === 'left' ? [62, 50, 30, 18] : [74, 50, 30, 18],
            theme: p.theme,
            label: '평면도의 상세 표시',
          },
          callout(p),
        ),
    },
    {
      zoom: 2,
      id: 'hatch',
      ko: '해치',
      en: 'Hatch',
      also: ['해칭', '재료 무늬', '패턴 채움'],
      keywords: ['빗금 채움', '흙 표시', '콘크리트 무늬', '잘린 바닥'],
      use: '잘린 바닥, 흙, 재료를 무늬로 채울 때.',
      rules: [
        '흐린 펜으로 그린다.',
        '평면의 흙은 45° 빗금, 단면의 흙은 지반선 아래 회색 채움이다.',
        '재료 무늬는 축척 구간마다 정한다. 1/50과 그보다 작은 도면의 콘크리트는 간단한 무늬로 쓴다.',
        '종이 고정이면 어느 축척에서도 간격이 종이 위에서 같다.',
      ],
      props: {
        material: ['earth', 'section-earth', 'concrete'],
        fixed: ['paper', 'model'],
        theme: D.THEMES,
      },
      labels: {
        material: '재료',
        earth: '평면의 흙 (45° 빗금)',
        'section-earth': '단면의 흙 (회색 채움)',
        concrete: '콘크리트 (간단한 무늬)',
        fixed: '간격 기준',
        paper: '종이에 고정',
        model: '도면 축척 따라',
      },
      parts: {
        area: '무늬 채움',
        stroke: '빗금',
        dot: '골재 점',
        outline: '테두리',
        solid: '회색 채움',
      },
      tokens: [
        'draw/line-secondary',
        'draw/line-faint',
        'draw/line-cut',
        'draw/weight-cut',
        'draw/weight-floor',
      ],
      render: (p) =>
        p.material === 'earth'
          ? D.sheet(
              {
                ground: 'plan',
                view: [80, 16, 40, 18],
                theme: p.theme,
                label: '평면도 북쪽 벽 옆의 흙 해치',
              },
              hatch(p),
            )
          : D.sheet(
              {
                ground: 'section',
                view: [80, 63, 40, 18],
                theme: p.theme,
                label:
                  p.material === 'concrete'
                    ? '단면도 기초의 콘크리트 해치'
                    : '단면도 지반선 아래의 흙',
              },
              hatch(p),
            ),
    },
  ],
};
