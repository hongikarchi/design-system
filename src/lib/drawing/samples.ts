/* samples.ts: the neutral building drawings. It fills the plan and section grounds of UI.draw.GROUNDS (1:300, under the
   marks of the catalogue) and gives the item building-view its three drawings at 1/100 and 1/20, with every mark of the
   system on them. They are nobody's building. Lines, materials and notes come from building.ts, marks from cad-marks.ts
   and the topics (UI.draw.room, title, entry). */
import { UI } from '../ui/ui';
import './draw';
import { building as B, type Note } from './building';
import { cadMarks as M } from './cad-marks';
import { chain, checkChain, stepAt, type Box, type Point } from './rules';

const D = UI.draw;
const f = D.f;
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const open = (...runs: Point[][]): string => runs.map((r) => B.pathOf(r, false)).join('');

/** What is cut, as one mass: the boxes' union filled, and the cut line along its outer edges only. */
const mass = (boxes: Box[]): string => {
  const sorted = (v: number[]) => [...new Set(v)].sort((a, b) => a - b);
  const xs = sorted(boxes.flatMap(([x, , w]) => [x, x + w]));
  const ys = sorted(boxes.flatMap(([, y, , h]) => [y, y + h]));
  const full = (i: number, j: number) => {
    const [x, y] = [(xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2];
    return boxes.some(([bx, by, w, h]) => x > bx && x < bx + w && y > by && y < by + h);
  };
  let edges = '';
  for (let j = 0; j < ys.length; j++)
    for (let i = 0; i < xs.length; i++) {
      if (i + 1 < xs.length && full(i, j - 1) !== full(i, j))
        edges += `M${f(xs[i]!)} ${f(ys[j]!)}H${f(xs[i + 1]!)}`;
      if (j + 1 < ys.length && full(i - 1, j) !== full(i, j))
        edges += `M${f(xs[i]!)} ${f(ys[j]!)}V${f(ys[j + 1]!)}`;
    }
  const area = boxes.map(([x, y, w, h]) => D.rect(x, y, w, h)).join('');
  return (
    `<path class="draw-build-area" data-fill="solid" d="${area}"/>` +
    B.line(edges, 'cut', 'stroke-linecap="square"')
  );
};

/* ---------- the plan and the section under the marks, paper mm at 1:300 ---------- */

/* plan: four rooms, three doors, an entrance in the south wall, windows in the north wall, grid axes. Walls inside
   (40,30)-(160,94), 0.67 mm = 200 thick. */
const W = 0.67;
const WINDOWS = [52, 92, 132]; /* 16 wide */
const plan = () =>
  [40, 80, 120, 160].map((x) => B.line(`M${x} 18V106`, 'axis')).join('') +
  [30, 62, 94].map((y) => B.line(`M28 ${y}H172`, 'axis')).join('') +
  mass([
    [40, 30, 12, W],
    [68, 30, 24, W],
    [108, 30, 24, W],
    [148, 30, 12, W],
    [40, 94 - W, 56, W],
    [104, 94 - W, 56, W],
    [40, 30, W, 64],
    [160 - W, 30, W, 64],
    [80 - W / 2, 30, W, 26],
    [80 - W / 2, 62, W, 32],
    [120 - W / 2, 30, W, 22],
    [120 - W / 2, 58, W, 36],
    [120, 62 - W / 2, 16, W],
    [142, 62 - W / 2, 18, W],
  ]) +
  B.line(WINDOWS.map((x) => D.rect(x, 30, 16, W) + `M${x} ${30 + W / 2}h16`).join(''), 'part') +
  B.line('M80 62H86M120 58H114M142 62V56', 'seen') +
  B.line('M80 56A6 6 0 0 1 86 62M120 52A6 6 0 0 0 114 58M136 62A6 6 0 0 1 142 56', 'swing');

/* section: the ground at y 70, floors at 56 and 42, roof at 28, x 40 to 160, windows seen beyond */
const section = () => {
  const bays = [50, 66, 82, 98, 114, 130, 146];
  return (
    B.hatch('earth', rect(-20, 70, 220, 76), 100) +
    B.line(
      [31.5, 45.5, 59.5].map((y) => bays.map((x) => D.rect(x, y, 8, 7)).join('')).join(''),
      'seen',
    ) +
    mass([
      [40, 69.2, 120, 2.2],
      [40, 55.2, 120, 0.8],
      [40, 41.2, 120, 0.8],
      [38, 27, 124, 1],
      [40, 28, W, 42],
      [160 - W, 28, W, 42],
    ]) +
    B.line('M-20 70H40M160 70H220', 'cut')
  );
};
Object.assign(D.GROUNDS, {
  plan: { draw: plan, scale: 300, box: [0, 0, 200, 130], ko: '평면도' },
  section: { draw: section, scale: 300, box: [0, 0, 200, 100], ko: '단면도' },
});

/* ---------- the whole drawings of building-view: a building of two rooms a floor, model mm ---------- */

/** [x0, y0, x1, y1] in the building as a box on the paper */
const boxOf =
  (P: (x: number, y: number) => Point) =>
  (x0: number, y0: number, x1: number, y1: number): Box => {
    const [[ax, ay], [bx, by]] = [P(x0, y1), P(x1, y0)];
    return [ax, ay, bx - ax, by - ay];
  };
/** a chain through places in the building, checked before it is drawn */
const figures = (points: number[], scale: number) => {
  const c = chain(points, stepAt(scale));
  const bad = checkChain({ ...c, scale });
  if (bad.length) throw new Error(bad.join('; '));
  return c;
};
const part = (id: string, svg: string) => `<g class="draw-${id}">${svg}</g>`;
/* a chain along x on the paper: witness lines `ext` toward the drawing */
const across = (xs: number[], y: number, values: number[], ext: number) =>
  part(
    'dimension',
    M.dimension(xs, { line: y, from: y + ext, past: -0.8 * Math.sign(ext), values }),
  );
/* a chain up the paper: turned by a quarter, its points run upward */
const upward = (ys: number[], x: number, values: number[], ext: number) =>
  part(
    'dimension',
    M.vertical(
      M.dimension(
        ys.map((y) => -y),
        { line: 0, from: ext, past: -0.8 * Math.sign(ext), values },
      ),
      x,
    ),
  );

const AX = [100, 3100, 7300];
const AY = [100, 5500];
const Z = [0, 3300, 6600];

export interface Sample {
  svg: string;
  view: [number, number, number, number];
}
const fullPlan = (): Sample => {
  const [ox, oy] = [30, 32];
  const P = (x: number, y: number): Point => [ox + x / 100, oy + (5600 - y) / 100];
  const X = (x: number) => P(x, 0)[0];
  const Y = (y: number) => P(0, y)[1];
  const R = (x0: number, y0: number, x1: number, y1: number) => [
    P(x0, y0),
    P(x1, y0),
    P(x1, y1),
    P(x0, y1),
  ];
  const path = (x0: number, y0: number, x1: number, y1: number) => B.pathOf(R(x0, y0, x1, y1));
  const box = boxOf(P);
  const desks = [4600, 5050, 5500].map(
    (x) => path(x, 4120, x + 350, 4300) + path(x, 5100, x + 350, 5200),
  );
  const [cx, cy] = [figures(AX, 100), figures(AY, 100)];
  const notes: Note[] = [
    { at: P(7300, 2300), text: '외벽 THK200', end: 'dot' },
    { at: P(5000, 3200), text: '바닥 타일', end: 'dot', level: true },
    { at: P(7400, 900), text: '외단열', end: 'arrow' },
  ];
  /* free paper: right of the site boundary, and in the meeting room between the beam and the wall taken down */
  const free = [box(8080, -600, 10800, 3000), box(3200, 3050, 7150, 3850)];
  const rooms = [R(200, 200, 3050, 5400), R(3150, 200, 7200, 5400)];
  return {
    view: [2, 10, 136, 108],
    svg:
      B.line(open([P(-900, -1000), P(8300, -1000)], [P(-900, -1300), P(8300, -1300)]), 'context') +
      B.line(path(-500, -700, 7900, 6000), 'site') +
      B.line(open(...AX.map((x) => [P(x, 6950), P(x, -300)])), 'axis') +
      B.line(open(...AY.map((y) => [P(-1700, y), P(7700, y)])), 'axis') +
      B.line(open([P(3150, 3000), P(7200, 3000)], [P(3150, 2700), P(7200, 2700)]), 'above') +
      B.line(path(3150, 3900, 5900, 4000), 'removed') +
      B.line(
        path(4400, 4350, 6000, 5050) +
          desks.join('') +
          path(250, 4500, 850, 5350) +
          path(250, 2400, 700, 3900),
        'furniture',
      ) +
      mass([
        box(0, 0, 200, 5600),
        box(7200, 0, 7400, 5600),
        box(0, 0, 4700, 200),
        box(5700, 0, 7400, 200),
        box(0, 5400, 900, 5600),
        box(2400, 5400, 4200, 5600),
        box(6200, 5400, 7400, 5600),
        box(3050, 0, 3150, 800),
        box(3050, 1700, 3150, 5600),
      ]) +
      B.line(
        path(900, 5400, 2400, 5600) +
          path(4200, 5400, 6200, 5600) +
          open([P(900, 5500), P(2400, 5500)], [P(4200, 5500), P(6200, 5500)]),
        'part',
      ) +
      B.line(open([P(3050, 800), P(2150, 800)], [P(4700, 200), P(4700, 1200)]), 'seen') +
      B.line(
        `M${f(X(2150))} ${f(Y(800))}A9 9 0 0 1 ${f(X(3050))} ${f(Y(1700))}M${f(X(4700))} ${f(Y(1200))}A10 10 0 0 1 ${f(X(5700))} ${f(Y(200))}`,
        'swing',
      ) +
      D.room(X(1650), Y(3300), '사무실', '14.8 m²') +
      D.room(X(5000), Y(2000), '회의실', '21.1 m²') +
      part('level-mark', M.planLevel(X(5750), Y(900), 0, -60)) +
      D.entry({ kind: 'main', medium: 'firm' }, X(5200), Y(-100)) +
      part(
        'grid-bubble',
        AX.map((x, i) => M.bubble(X(x), oy - 16.5, `X${i + 1}`)).join('') +
          AY.map((y, i) => M.bubble(ox - 20, Y(y), `Y${i + 1}`)).join(''),
      ) +
      across(AX.map(X), oy - 7.2, cx.values, 2.6) +
      across([X(100), X(7300)], oy - 11, [cx.total], 1.6) +
      upward(AY.map(Y), ox - 14, [cy.total], 2.4) +
      part(
        'section-mark',
        M.sectionMark(ox - 6.6, Y(3650), 'A', '02', { cut: 1 }) +
          M.sectionMark(X(7400) + 8.2, Y(3650), 'A', '02', { cut: -1 }),
      ) +
      part('note-leader', B.leaders(notes, { words: free, rooms })) +
      D.title(
        { form: 'firm', size: 'sheet', scale: '100', 'scale-text': 'true' },
        60,
        113,
        '1',
        '1층 평면도',
      ),
  };
};

const fullSection = (): Sample => {
  const [ox, oy] = [27, 22];
  const P = (x: number, z: number): Point => [ox + x / 100, oy + (7100 - z) / 100];
  const X = (x: number) => P(x, 0)[0];
  const Y = (z: number) => P(0, z)[1];
  const path = (x0: number, z0: number, x1: number, z1: number) =>
    B.pathOf([P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)]);
  const box = boxOf(P);
  const floors = [0, 3300];
  const cz = figures(Z, 100);
  const notes: Note[] = [
    { at: P(100, 5700), text: '외벽 THK200', end: 'dot' },
    { at: P(0, 4700), text: '외단열', end: 'arrow' },
  ];
  /* free paper: left of the wall, over the house next door */
  const free = [box(-2500, 4600, -200, 7000)];
  const rooms = floors.flatMap((z) => [
    [P(200, z), P(3050, z), P(3050, z + 3100), P(200, z + 3100)],
    [P(3150, z), P(7200, z), P(7200, z + 3100), P(3150, z + 3100)],
  ]);
  return {
    view: [1, 6, 136, 112],
    svg:
      B.hatch(
        'earth',
        [
          P(-1500, 0),
          P(0, 0),
          P(0, -400),
          P(7400, -400),
          P(7400, 0),
          P(8900, 0),
          P(8900, -800),
          P(-1500, -800),
        ],
        100,
      ) +
      B.line(
        path(-1500, 0, -700, 4500) + path(-1300, 2900, -900, 4000) + path(-1300, 800, -900, 2100),
        'context',
      ) +
      B.line(open(...AX.map((x) => [P(x, 7900), P(x, -700)])), 'axis') +
      B.line(open(...Z.map((z) => [P(7500, z), P(9250, z)])), 'axis') +
      B.line(
        floors
          .map(
            (z) =>
              path(800, z + 900, 2300, z + 2100) +
              open([P(1550, z + 900), P(1550, z + 2100)]) +
              path(5600, z, 6500, z + 2100),
          )
          .join(''),
        'seen',
      ) +
      B.line(floors.map((z) => path(3800, z, 5300, z + 720)).join(''), 'furniture') +
      B.line(open(...floors.map((z) => [P(3150, z + 2600), P(7200, z + 2600)])), 'hidden') +
      mass([
        box(0, -400, 200, 7100),
        box(7200, -400, 7400, 800),
        box(7200, 2300, 7400, 4100),
        box(7200, 5600, 7400, 7100),
        box(3050, 0, 3150, 6600),
        box(0, -400, 7400, 0),
        box(0, 3100, 7400, 3300),
        box(0, 6400, 7400, 6600),
      ]) +
      B.line(floors.map((z) => path(7280, z + 800, 7320, z + 2300)).join(''), 'part') +
      B.line(open([P(-1500, 0), P(0, 0)], [P(7400, 0), P(8900, 0)]), 'cut') +
      D.room(X(4500), Y(1900), '회의실') +
      D.room(X(1600), Y(400), '사무실') +
      part('grid-bubble', AX.map((x, i) => M.bubble(X(x), oy - 11, `X${i + 1}`)).join('')) +
      across(AX.map(X), oy - 3.8, figures(AX, 100).values, 2) +
      upward(Z.map(Y), X(7400) + 6, cz.values, -2.6) +
      upward([Y(0), Y(6600)], X(7400) + 11, [cz.total], -2.6) +
      part(
        'level-mark',
        ['1F', '2F', 'RF'].map((n, i) => M.level(X(7400) + 20, Y(Z[i]!), n, Z[i]!)).join(''),
      ) +
      part('note-leader', B.leaders(notes, { words: free, rooms })) +
      D.title(
        { form: 'firm', size: 'sheet', scale: '100', 'scale-text': 'true' },
        60,
        111,
        '2',
        '단면도 A',
      ),
  };
};

const fullDetail = (): Sample => {
  const d = B.detail(20, { window: [-620, -440, 980, 900] });
  const [gx, gy] = [25, 14];
  const at = (x: number, y: number): Point => [gx + d.at(x, y)[0], gy + d.at(x, y)[1]];
  const xs = [-200, -120, 0, 200];
  const c = figures(xs, 20);
  const notes: Note[] = [
    { at: at(213, 700), text: '석고보드 12.5T', end: 'arrow' },
    { at: at(100, 500), text: '콘크리트 THK200', end: 'dot' },
    { at: at(330, 0), text: '포세린타일 12T', end: 'arrow' },
    { at: at(480, -36), text: '모르타르 48T', end: 'dot' },
    { at: at(-185, 700), text: '외장 패널 30T', end: 'dot' },
    { at: at(-60, 540), text: '단열재 THK120', end: 'dot' },
    { at: at(-140, 400), text: '고정 철물 12T', end: 'arrow' },
  ];
  /* free paper: the room on the right of the wall, the air on its left */
  const free = [boxOf(at)(260, 30, 980, 880), boxOf(at)(-1060, 20, -260, 880)];
  const over = d.over.map((pts) => pts.map(([x, y]): Point => [gx + x, gy + y]));
  return {
    view: [1, 2, 134, 93],
    svg:
      `<g transform="translate(${gx} ${gy})">${d.svg}</g>` +
      across(
        xs.map((x) => at(x, 0)[0]),
        gy - 3.4,
        c.values,
        2,
      ) +
      across([at(-200, 0)[0], at(200, 0)[0]], gy - 8, [c.total], 2) +
      part('note-leader', B.leaders(notes, { words: free, over })) +
      D.title(
        { form: 'firm', size: 'detail', scale: '20', 'scale-text': 'true' },
        60,
        90,
        '3',
        '외벽 단면 상세도',
      ),
  };
};
export const samples: Record<string, () => Sample> = {
  plan: fullPlan,
  section: fullSection,
  detail: fullDetail,
};
