/* Topic: 도면의 틀 (Sheet and frame). Registry and drawing; the look is in frames.css.
   Same pattern as orient.ts: a mark function returns a <g ${attrs(id, p)} data-mark>, render(p)
   puts it on UI.draw.sheet. A catalogue cell fits the item's view whole; the item's zoom is used
   only by the right panel's preview. Line weights and text heights are roles or locals in CSS.

   The sheet geometry comes from the firm's A3 sheet (survey, "Title block"): drawing field on A3
   vertical form [20,10,365,287], horizontal form [20,10,410,261] mm. These four numbers are read
   as two corners (x0, y0, x1, y1), not as x, y, width, height: read as corners both forms keep a
   10 mm margin at top, right and bottom and a 20 mm binding margin at the left, and the rest is
   the title block strip:
     vertical   = an upright strip on the right side, 410 - 365 = 45 mm wide, full field height;
     horizontal = a band along the bottom, 287 - 261 = 26 mm tall, full field width.
   (Read as x, y, w, h the vertical field would run to the paper's bottom edge with no margin.)
   Both forms are on a landscape A3. Cell sizes inside the strip are not in the source: inferred. */
import { roleHost } from '../../ui/role-host';
import { UI, type Topic, type Props } from '../../ui/ui';
import '../draw';

const { attrs } = UI;
const D = UI.draw;
const f = D.f;

/* ---------- sheet geometry, paper mm ---------- */
const PAPER: Record<string, [number, number]> = {
  a3: [420, 297],
  a2: [594, 420],
  a1: [841, 594],
}; /* ISO 216 A-series */
const MARGIN = 10,
  BIND = 20; /* from the A3 corners above */
const STRIP_V = 45,
  STRIP_H = 26; /* the title block strip, from the A3 corners above */
/* for A2 and A1 the source gives no numbers: the same margins and the same fixed-size strip
   are assumed (inferred; a title block keeps its size on every paper) */
const frameOf = (W: number, H: number, form: string) => {
  const fr = { x0: BIND, y0: MARGIN, x1: W - MARGIN, y1: H - MARGIN };
  const field =
    form === 'vertical' ? { ...fr, x1: fr.x1 - STRIP_V } : { ...fr, y1: fr.y1 - STRIP_H };
  return { W, H, fr, field };
};

/* ---------- the title block's fields (generic placeholders, no project) ---------- */
const FIELDS: Record<string, [string, string]> = {
  project: ['프로젝트 이름', '○○ 신축 공사'],
  name: ['도면 이름', '1층 평면도'],
  number: ['도면 번호', 'A-101'],
  scale: ['축척', '1/300'],
  date: ['날짜', '2026. 12. 10'],
  design: ['설계', '○○○'],
  check: ['검토', '○○○'],
};
/* cell layout (inferred). Text sits from the cell's top-left: label baseline 2.4 mm down,
   value baseline 7.6 mm, project name baseline 9.8 mm; 1.5 mm in from the left line. */
const TX = { inset: 1.5, label: 2.4, value: 7.6, project: 9.8 };
const MARK_BOX: [number, number] = [
  16, 8.4,
]; /* the identity box (stands in for the firm's mark), inferred */

/* the cells of a block: [x, y, w, h, key]. vertical: a stack of rows standing on the frame's
   bottom line at the right; horizontal: a row of cells ending at the frame's right line. */
const cellsOf = (form: string, mark: boolean, xr: number, yb: number) => {
  const c: [number, number, number, number, string][] = [];
  if (form === 'vertical') {
    const x = xr - STRIP_V,
      top = yb - 50;
    if (mark) c.push([x, top, 19, 12.4, 'mark'], [x + 19, top, 26, 12.4, 'project']);
    else c.push([x, top, 45, 12.4, 'project']);
    c.push(
      [x, top + 12.4, 45, 9.4, 'name'],
      [x, top + 21.8, 45, 9.4, 'number'],
      [x, top + 31.2, 22.5, 9.4, 'scale'],
      [x + 22.5, top + 31.2, 22.5, 9.4, 'date'],
      [x, top + 40.6, 22.5, 9.4, 'design'],
      [x + 22.5, top + 40.6, 22.5, 9.4, 'check'],
    );
  } else {
    const s = xr - 203,
      t = yb - STRIP_H;
    if (mark) c.push([s, t, 22, 26, 'mark']);
    c.push(
      [s + 22, t, 50, 26, 'project'],
      [s + 72, t, 45, 26, 'name'],
      [s + 117, t, 30, 26, 'number'],
      [s + 147, t, 28, 13, 'scale'],
      [s + 147, t + 13, 28, 13, 'date'],
      [s + 175, t, 28, 13, 'design'],
      [s + 175, t + 13, 28, 13, 'check'],
    );
  }
  return c;
};

/* rough text length in em, for the grey bars that stand in for text on a whole-sheet view */
const ems = (s: string) =>
  [...s].reduce((n, ch) => n + (/[ㄱ-힣○]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.58), 0);

/* the block's contents. text: real text; bars: grey bars where the text would be (whole sheet) */
const blockBody = (cells: [number, number, number, number, string][], mode: string, cls: string) =>
  cells
    .map(([x, y, w, h, k]) => {
      const cell = `<path class="${cls}__cell" d="${D.rect(f(x), f(y), f(w), f(h))}"/>`;
      if (k === 'mark') {
        const [bw, bh] = MARK_BOX;
        return (
          cell +
          `<rect class="${cls}__mark" x="${f(x + (w - bw) / 2)}" y="${f(y + 2)}" width="${bw}" height="${bh}"/>`
        );
      }
      const [label, value] = FIELDS[k]!,
        big = k === 'project';
      const lx = f(x + TX.inset),
        vy = f(y + (big ? TX.project : TX.value)),
        ly = f(y + TX.label);
      if (mode === 'bars') {
        return (
          cell +
          `<rect class="${cls}__bar" data-t="label" x="${lx}" y="${ly}" style="--_em:${f(ems(label))}"/>` +
          `<rect class="${cls}__bar" data-t="${big ? 'project' : 'value'}" x="${lx}" y="${vy}" style="--_em:${f(ems(value))}"/>`
        );
      }
      return (
        cell +
        `<text class="draw-tx ${cls}__label" x="${lx}" y="${ly}">${label}</text>` +
        `<text class="draw-tx ${cls}__${big ? 'project' : 'value'}" x="${lx}" y="${vy}">${value}</text>`
      );
    })
    .join('');

/* screen px per paper mm: the preview's zoom, or (in a cell, which fits the view) an estimate
   from the wide cell's well, about 535 x 184 px */
const zpx = (view: number[]) =>
  +UI.draw.zoomNow! ? +UI.draw.zoomNow! * D.PX : Math.min(535 / view[2]!, 184 / view[3]!);

/* ---------- title block ----------
   Drawn on the A3 sheet of its form. The frame, the field/strip line and the paper edge are
   context around the mark; the mark (data-mark) is the block of cells and fields. */
const TB_VIEW = { vertical: [358, 234, 64, 56], horizontal: [203, 257, 220, 34] };
const titleBlock = (p: Props) => {
  const form = p.orientation === 'horizontal' ? 'horizontal' : 'vertical';
  const s = frameOf(420, 297, form),
    { fr, field } = s;
  const view = TB_VIEW[form];
  const sep =
    form === 'vertical' ? `M${field.x1} ${fr.y0}V${fr.y1}` : `M${fr.x0} ${field.y1}H${fr.x1}`;
  const ctx =
    `<g class="draw-title-block__context" style="--_zpx:${f(zpx(view))}">` +
    `<path class="draw-frame__edge" d="${D.rect(0, 0, 420, 297)}"/>` +
    `<path class="draw-frame__line" d="${D.rect(fr.x0, fr.y0, fr.x1 - fr.x0, fr.y1 - fr.y0)}${sep}"/></g>`;
  const cells = cellsOf(form, p.mark !== 'none', fr.x1, fr.y1);
  return D.sheet(
    { ground: 'none', view, theme: p.theme, label: 'A3 도면의 표제란' },
    ctx +
      `<g ${attrs('title-block', p)} data-mark>${blockBody(cells, 'text', 'draw-title-block')}</g>`,
  );
};

/* ---------- sheet frame ----------
   The whole sheet: paper edge, margins, frame line, drawing field, title block strip. A
   landscape sheet takes the vertical strip at the right (as the source's screen frame: "title
   block on the right"); a portrait sheet takes the horizontal band at the bottom (inferred).
   Nothing on a whole sheet is read, so the fields are grey bars, not text. */
const sheetFrame = (p: Props) => {
  const [a, b] = PAPER[p.paper] || PAPER.a3!;
  const [W, H] = p.orientation === 'portrait' ? [b, a] : [a, b];
  const form = p.orientation === 'portrait' ? 'horizontal' : 'vertical';
  const { fr, field } = frameOf(W, H, form);
  const m = H * 0.03,
    view = [-m, -m, W + 2 * m, H + 2 * m];
  const sep =
    form === 'vertical' ? `M${field.x1} ${fr.y0}V${fr.y1}` : `M${fr.x0} ${field.y1}H${fr.x1}`;
  const cells = cellsOf(form, true, fr.x1, fr.y1);
  const body =
    `<path class="draw-frame__edge" d="${D.rect(0, 0, W, H)}"/>` +
    `<path class="draw-frame__line" d="${D.rect(fr.x0, fr.y0, fr.x1 - fr.x0, fr.y1 - fr.y0)}${sep}"/>` +
    `<g class="draw-sheet-frame__block">${blockBody(cells, 'bars', 'draw-sheet-frame')}</g>`;
  return D.sheet(
    { ground: 'none', view, theme: p.theme, label: `${p.paper.toUpperCase()} 도면 한 장` },
    `<g ${attrs('sheet-frame', p)} data-mark style="--_zpx:${f(zpx(view))};--_ph:${H}">${body}</g>`,
  );
};

/* ---------- drawing box ----------
   A CAD plot placed 1:1 in a page box (the plotted paper equals the box). The plot is the
   shared sample drawn at the chosen scale: 1:300 the plan, 1:1200 the site, 1:5000 the site
   shrunk by 1200/5000. Pens follow UI.draw.pen through the sheet's pen factor (--_k); the
   plot's own shrink (--_g) is divided out in CSS so a pen keeps its paper weight. Beside the
   box: the scale and rule as a note, and a ladder of the eight pen tiers at that scale and
   rule, all in ink so only the weight differs. rotation 90 turns the plot so CAD +x (taken as
   north, as in the firm's CAD files) points up; the north arrow in the box says which way. */
const TIERS: [string, string][] = [
  ['cut', '벽, 구조'],
  ['outline', '윤곽'],
  ['opening', '창, 문'],
  ['mark', '기호, 그리드'],
  ['elevation', '입면'],
  ['grey', '회색 펜'],
  ['faint', '길, 5 m 등고선'],
  ['hair', '1 m 등고선, 주차'],
];
const BOX: [number, number, number, number] = [2, 2, 100, 46];
const DB_VIEW = [0, 0, 150, 50];
const PLOT: Record<number, { ground: string; c: [number, number] }> = {
  300: { ground: 'plan', c: [100, 70] },
  1200: { ground: 'site', c: [105, 60] },
  5000: { ground: 'site', c: [108, 58] },
};
const role = (n: string, d: number) => {
  try {
    const v = parseFloat(getComputedStyle(roleHost()).getPropertyValue(n));
    return isNaN(v) ? d : v;
  } catch (e) {
    return d;
  }
};
const BASE_W: Record<string, number> = {
  cut: 0.3,
  outline: 0.25,
  opening: 0.18,
  mark: 0.13,
  elevation: 0.12,
  grey: 0.06,
  faint: 0.02,
  hair: 0.01,
};
const baseOf = (t: string) => role('--draw-weight-' + t, BASE_W[t]!);

const drawingBox = (p: Props) => {
  const s = +p.scale || 1200,
    R = p.rule === 'a' ? 'A' : 'B';
  const pl = PLOT[s] || PLOT[1200]!,
    gr = D.GROUNDS[pl.ground]!;
  const g = gr.scale / s; /* the plot's size against the sample's own */
  const [bx, by, bw, bh] = BOX,
    vw = bw / g,
    vh = bh / g;
  const rot = p.rotation === '90' ? ` transform="rotate(-90 ${pl.c[0]} ${pl.c[1]})"` : '';
  const plot = `<svg class="draw-drawing-box__plot" x="${bx}" y="${by}" width="${bw}" height="${bh}" viewBox="${f(pl.c[0] - vw / 2)} ${f(pl.c[1] - vh / 2)} ${f(vw)} ${f(vh)}" style="--_g:${f(g)}"><g class="draw-ground"${rot}>${gr.draw()}</g></svg>`;
  const arrow = D.north(
    { form: 'deck', letter: 'false', rotation: p.rotation === '90' ? '0' : '90', theme: p.theme },
    bx + bw - 6.5,
    by + 6.5,
  );
  const k = D.penK(s, R);
  const note =
    `<text class="draw-tx draw-drawing-box__note" x="108" y="6">1:${s} · 규칙 ${R}</text>` +
    `<text class="draw-tx draw-drawing-box__note" x="108" y="10.6">펜 ×${k}${s === D.BASE ? ' (A = B)' : ''}</text>`;
  const ladder = TIERS.map(([t], i) => D.line(`M108 ${f(16 + i * 4.3)}H148`, t)).join('');
  return `<g ${attrs('drawing-box', p)} data-mark>${plot}<path class="draw-drawing-box__edge" d="${D.rect(bx, by, bw, bh)}"/>${arrow}${note}<g class="draw-drawing-box__ladder">${ladder}</g></g>`;
};

export const frames: Topic = {
  id: 'frames',
  ko: '도면의 틀',
  en: 'Sheet and frame',
  group: 'parts',
  system: 'drawing',
  note: '도면 한 장의 종이, 여백, 도곽선, 표제란, 그리고 도면을 담는 상자와 축척별 펜 굵기',
  items: [
    {
      /* panel preview: 1.5 mm labels reach 11 px at 11 / (3.78 x 1.5) = 1.94; 1.95 */
      zoom: 1.95,
      wide: true,
      id: 'title-block',
      ko: '도곽 표제란',
      en: 'Title block',
      also: ['표제란', '타이틀 블록', '도곽'],
      keywords: [
        '프로젝트 이름과 도면 번호',
        '오른쪽 띠',
        '아래쪽 띠',
        '설계 검토 칸',
        '회사 표시 자리',
      ],
      use: '사무소 CAD 도면 한 장에 표제란을 달 때.',
      rules: [
        '세로형은 오른쪽 세로 띠, 가로형은 아래 가로 띠다.',
        '회사 표시 자리에는 실제 로고 대신 회색 상자를 둔다.',
      ],
      diff: { 'sheet-frame': '표제란은 칸과 글자, 도면 틀은 종이 한 장 전체' },
      props: { orientation: ['vertical', 'horizontal'], mark: ['box', 'none'], theme: D.THEMES },
      labels: {
        orientation: '띠 방향',
        vertical: '세로형 (오른쪽 띠)',
        horizontal: '가로형 (아래 띠)',
        mark: '회사 표시',
        box: '회색 상자',
        none: '없음',
      },
      parts: {
        cell: '칸 선',
        label: '항목 이름',
        value: '값',
        project: '프로젝트 이름',
        mark: '회사 표시 상자 (회색)',
      },
      tokens: [
        'draw/weight-frame',
        'draw/weight-cell',
        'draw/ink',
        'draw/line-cut',
        'draw/line-faint',
        'draw/fill-room',
        'draw/paper',
      ],
      render: titleBlock,
    },
    {
      /* panel preview: nothing on a whole sheet is read (fields are grey bars), so the zoom only
         has to show the sheet: 0.25 puts A3 landscape at about 400 x 280 px; larger papers scroll */
      zoom: 0.25,
      wide: true,
      id: 'sheet-frame',
      ko: '도면 틀',
      en: 'Sheet frame',
      also: ['도곽', '도면 테두리', '시트'],
      keywords: ['종이와 여백', '굵은 도곽선', '도면 영역', '표제란 띠', 'A3 A2 A1'],
      use: '도면 한 장 전체(종이, 여백, 도곽선, 표제란)를 잡을 때.',
      rules: [
        '왼쪽 철하는 쪽 여백을 더 넓게 둔다.',
        '화면에서 종이를 작게 보이면 인쇄용 도곽선이 사라지므로, 화면용 도곽선은 따로 굵게 긋는다.',
      ],
      diff: {
        'title-block': '도면 틀은 종이 한 장 전체, 표제란은 그 안의 칸과 글자',
        'drawing-box': '도면 상자는 장표 위에 CAD 출력을 담는 상자',
      },
      props: {
        paper: ['a3', 'a2', 'a1'],
        orientation: ['landscape', 'portrait'],
        medium: ['screen', 'print'],
        theme: D.THEMES,
      },
      labels: {
        paper: '종이',
        a3: 'A3 (420 x 297)',
        a2: 'A2 (594 x 420)',
        a1: 'A1 (841 x 594)',
        orientation: '종이 방향',
        landscape: '가로 (표제란 오른쪽)',
        portrait: '세로 (표제란 아래)',
        screen: '화면 (굵은 도곽선)',
        print: '인쇄 (0.5 mm)',
      },
      parts: {
        edge: '종이 가장자리',
        line: '도곽선',
        bar: '글자 자리 (회색 막대)',
        cell: '표제란 칸',
        mark: '회사 표시 상자',
      },
      tokens: [
        'draw/paper',
        'draw/weight-frame',
        'draw/weight-cell',
        'draw/line-cut',
        'draw/line-faint',
        'draw/fill-room',
      ],
      render: sheetFrame,
    },
    {
      /* panel preview: the note text (draw/text-label 3.07 mm) reaches 11 px at 0.95 */
      zoom: 0.95,
      wide: true,
      id: 'drawing-box',
      ko: '도면 상자',
      en: 'Drawing box',
      also: ['CAD 도면 상자', '도면 칸', '플롯 상자'],
      keywords: [
        'CAD 출력을 상자에',
        '축척대로 놓기',
        '펜 굵기 표',
        '흐린 배경 도면',
        '90도 돌리기',
      ],
      use: '장표나 피그마 상자에 CAD 출력을 축척 그대로 넣을 때.',
      rules: [
        '상자 크기는 출력 종이 크기와 같다.',
        '펜 굵기는 축척에 따라 정하고, 정한 범위보다 가늘거나 굵게 하지 않는다. 펜 표는 수치에 있다.',
        '페이지의 주인공이 아닌 도면은 흐린 펜으로 배경처럼 넣는다.',
        'CAD의 +x가 북쪽이면 90도 돌려 북쪽을 위로 둔다.',
      ],
      diff: { 'sheet-frame': '도면 틀은 CAD 도면 한 장, 도면 상자는 장표 위에 그 출력을 담는 칸' },
      props: {
        scale: ['1200', '300', '5000'],
        rule: ['b', 'a'],
        focus: ['bright', 'faint'],
        rotation: ['0', '90'],
        theme: D.THEMES,
      },
      labels: {
        rule: '펜 규칙',
        b: 'B (제곱근, 기본)',
        a: 'A (비례)',
        focus: '보이기',
        bright: '선명 (주인공 도면)',
        faint: '흐림 (배경 도면)',
        rotation: '회전',
        0: '그대로',
        90: '90° (CAD +x 를 위로)',
        1200: '1:1200',
        300: '1:300',
        5000: '1:5000',
      },
      parts: {
        plot: 'CAD 출력',
        edge: '상자 테두리',
        note: '축척과 규칙',
        ladder: '펜 굵기 사다리',
      },
      tokens: [
        'draw/weight-cut',
        'draw/weight-outline',
        'draw/weight-opening',
        'draw/weight-mark',
        'draw/weight-elevation',
        'draw/weight-grey',
        'draw/weight-faint',
        'draw/weight-hair',
        'draw/weight-floor',
        'draw/weight-cap',
        'draw/line-cut',
        'draw/line-faint',
        'draw/text-label',
        'draw/size-north-deck',
        'draw/mark-ink',
        'draw/ink',
      ],
      /* the CAD pen settings per scale: each tier's plotted weight (UI.draw.pen: rule, floor 0.02, cap 0.50) */
      spec: (p: Props) => {
        const s = +p.scale || 1200,
          R = p.rule === 'a' ? 'A' : 'B';
        return [
          ['축척', `1:${s}`],
          ['규칙', R === 'A' ? 'A: 굵기 x 1200/n' : 'B: 굵기 x √(1200/n)'],
          ['배수', `×${D.penK(s, R)}`],
        ].concat(
          TIERS.map(([t, ko]) => {
            const b = baseOf(t),
              w = D.pen(b, s, R),
              raw = Math.round(b * (R === 'A' ? D.BASE / s : Math.sqrt(D.BASE / s)) * 1000) / 1000;
            return [
              `${ko} (${t})`,
              `${w.toFixed(3).replace(/0$/, '')} mm` +
                (w !== raw ? (w > raw ? '  (최소값)' : '  (최대값)') : ''),
            ];
          }),
        );
      },
      render: (p) =>
        D.sheet(
          {
            ground: 'none',
            view: DB_VIEW,
            theme: p.theme,
            scale: +p.scale,
            rule: p.rule === 'a' ? 'A' : 'B',
            label: '장표 위 도면 상자와 펜 굵기',
          },
          drawingBox(p),
        ),
    },
  ],
};
