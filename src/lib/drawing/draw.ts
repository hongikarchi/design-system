/* draw.ts: what every drawing mark shares. It sets UI.draw (../ui/ui.ts); the drawing topics import it.

     UI.draw.sheet(opts, marks)   an SVG sheet in paper mm with a neutral sample drawing under the marks
     UI.draw.line(d, tier, extra)  a path drawn with one pen tier (cut, outline, opening, mark, ...)
     UI.draw.text(x, y, s, size, extra)  text on paper; size is a --draw-text-* role name
     UI.draw.pen(base, scale, rule)  a pen weight in mm at a scale (rule A or B, floor, cap)
     UI.draw.barLength(scale)      the round scale-bar length in m for a scale
     UI.draw.THEMES, UI.draw.GROUNDS, UI.draw.SCALES, UI.draw.PT

   One SVG user unit is one paper millimetre. Every mark is drawn at its paper size; the sheet's
   viewBox chooses how much paper the cell shows. Lines take their weight from a pen tier, scaled
   from the base 1:1200 to the sheet's scale by the pen rule, never thinner than the floor role
   nor thicker than the cap. The sample drawing names no project: a site, a plan and a section
   that could be anyone's. */
import { roleHost } from '../ui/role-host';
import { UI } from '../ui/ui';

/** A sample drawing under the marks: how it is drawn, its scale and the window on it in paper mm. */
export interface Ground {
  draw: () => string;
  scale: number;
  box: number[];
  ko: string;
}
/** What a sheet shows: the sample ground, its scale and pen rule, the window in mm, the drawing theme. */
export interface SheetOptions {
  ground?: string;
  scale?: number | string;
  rule?: string;
  view?: number[];
  theme?: string;
  label?: string;
}
/** UI.draw: the shared drawing helpers. The topics add their marks (north, bar, mark, key, leader ...) and the
    catalogue sets zoomNow for the right panel's preview. */
export interface DrawApi {
  PT: number;
  PX: number;
  BASE: number;
  SCALES: number[];
  THEMES: string[];
  GROUNDS: Record<string, Ground>;
  pen(base: number, scale?: number, rule?: string): number;
  penK(scale?: number, rule?: string): number;
  barLength(scale: number, max?: number, min?: number): { m: number; mm: number; short: boolean };
  line(d: string, tier?: string, extra?: string): string;
  text(x: number, y: number, s: string | number, size?: string, extra?: string): string;
  rect(x: number, y: number, w: number, h: number): string;
  sheet(o?: SheetOptions, marks?: string): string;
  f(n: number): number;
  labels: Record<string, string>;
  zoomNow?: number | string;
  lastZoom?: number;
  [more: string]: any;
}

const PT = 0.3528; /* one point in mm */
const PX = 3.7795; /* one mm in CSS px at 100 % */
const BASE = 1200; /* the pen table's base scale */
const CAP = 0.5,
  FLOOR = 0.02; /* the firm's pen limits, mm */
const SCALES = [200, 250, 300, 800, 1000, 1100, 1200, 2000, 2800, 3000, 5000, 6000, 10000];
const THEMES = ['paper', 'deck-dark', 'cad'];
const BAR_M = [5, 10, 20, 50, 100, 200]; /* round lengths; 1:1200 gives 20 m as in the source */

const f = (n: number): number => Math.round(n * 100) / 100;
/* a pen at a scale: rule A thins in proportion, rule B by the square root; then floor and cap */
const pen = (base: number, scale: number = BASE, rule: string = 'B'): number => {
  const k = rule === 'A' ? BASE / scale : Math.sqrt(BASE / scale);
  return Math.min(CAP, Math.max(FLOOR, Math.round(base * k * 1000) / 1000));
};
const penK = (scale: number = BASE, rule: string = 'B'): number =>
  f(rule === 'A' ? BASE / scale : Math.sqrt(BASE / scale));
/* the longest round length whose bar is not longer than the max role (28.2 mm = 80 pt) */
/* the role values when a page is there (edits in the values panel count), else the defaults */
const role = (name: string, d: number): number => {
  try {
    const v = parseFloat(getComputedStyle(roleHost()).getPropertyValue(name));
    return isNaN(v) ? d : v;
  } catch (e) {
    return d;
  }
};
const barLength = (
  scale: number,
  max: number = role('--draw-size-bar-max', 28.2),
  min: number = role('--draw-size-bar-min', 14.1),
) => {
  const fits = BAR_M.filter((m) => (m * 1000) / scale <= max);
  const m = (fits.length ? fits[fits.length - 1] : BAR_M[0])!;
  return { m, mm: f((m * 1000) / scale), short: (m * 1000) / scale < min };
};

/* a path with a pen tier: colour role draw/line-<colour>, weight role draw/weight-<tier> */
const COLOUR: Record<string, string> = {
  cut: 'cut',
  outline: 'outline',
  opening: 'secondary',
  mark: 'secondary',
  elevation: 'outline',
  grey: 'faint',
  faint: 'faint',
  hair: 'hair',
  frame: 'cut',
  cell: 'cut',
};
const line = (d: string, tier: string = 'outline', extra: string = ''): string =>
  `<path class="draw-ln" d="${d}" style="--_w:var(--draw-weight-${tier});--_c:var(--draw-line-${COLOUR[tier] || 'outline'})"${extra ? ' ' + extra : ''}/>`;
const text = (
  x: number,
  y: number,
  s: string | number,
  size: string = 'note',
  extra: string = '',
): string =>
  `<text class="draw-tx" x="${f(x)}" y="${f(y)}" style="font-size:calc(var(--draw-text-${size}) * 1px)"${extra ? ' ' + extra : ''}>${s}</text>`;
const rect = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;

/* ---------- the sample drawings, in paper mm at their own scale ---------- */

const contours = (ys: number[], tier: string): string =>
  ys
    .map((y, i) =>
      line(`M-20 ${y}C40 ${y - 9} 110 ${y + 11} 220 ${y - 5}`, i % 5 === 0 ? 'faint' : tier),
    )
    .join('');
const tree = (x: number, y: number, r: number = 2.2): string =>
  `<circle class="draw-fill" cx="${x}" cy="${y}" r="${r}" style="--_f:var(--draw-planting)"/>`;

/* site, 1:1200: land, contours, two roads, a dashed site edge, a level platform, one building
   of four rooms, a few trees and a pond. Building corners: (70,42)-(140,78). */
const site =
  () => `<rect class="draw-fill" x="-60" y="-60" width="320" height="250" style="--_f:var(--draw-ground)"/>
    <path class="draw-fill" d="M34 20L176 14L184 98L40 102Z" style="--_f:var(--draw-site)"/>
    ${contours([6, 14, 22, 30, 38, 46, 54, 62, 70, 78, 86, 96, 104, 120, 128, 136], 'hair')}
    ${line('M-20 108L220 108', 'grey')}${line('M-20 116L220 116', 'grey')}${line('M14 -20L14 108', 'grey')}${line('M22 -20L22 108', 'grey')}
    <path class="draw-fill" d="${rect(62, 36, 88, 48)}" style="--_f:var(--draw-platform)"/>
    <ellipse class="draw-fill" cx="160" cy="34" rx="9" ry="5" style="--_f:var(--draw-water)"/>
    ${(
      [
        [50, 30],
        [56, 88],
        [154, 88],
        [166, 60],
        [46, 60],
        [168, 76],
      ] as [number, number][]
    )
      .map(([x, y]) => tree(x, y))
      .join('')}
    <path class="draw-fill" d="${rect(70, 42, 70, 36)}" style="--_f:var(--draw-fill-room)"/>
    ${line(rect(70, 42, 70, 36), 'cut')}${line('M94 42V78M116 42V78M116 60H140', 'opening')}
    <path class="draw-edge" d="M34 20L176 14L184 98L40 102Z"/>`;

/* plan, 1:300: walls as solid poche 0.2 m thick, four rooms, door swings, an entrance gap
   in the south wall, grid axes. Walls inside (40,30)-(160,94). */
const W = 0.67;
const walls: [number, number, number, number][] = [
  [40, 30, 120, W],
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
];
const plan =
  () => `<rect class="draw-fill" x="-60" y="-60" width="320" height="250" style="--_f:var(--draw-site)"/>
    ${[40, 80, 120, 160].map((x) => line(`M${x} 18V106`, 'hair', 'stroke-dasharray="4 1 1 1"')).join('')}
    ${[30, 62, 94].map((y) => line(`M28 ${y}H172`, 'hair', 'stroke-dasharray="4 1 1 1"')).join('')}
    <path class="draw-fill" d="${rect(40, 30, 120, 64)}" style="--_f:var(--draw-fill-room)"/>
    ${walls.map(([x, y, w, h]) => `<path class="draw-poche" d="${rect(x, y, w, h)}"/>`).join('')}
    ${line('M80 56A6 6 0 0 1 86 62M120 52A6 6 0 0 0 114 58M136 62A6 6 0 0 0 142 56', 'opening')}
    ${line('M52 30V31M68 30V31M92 30V31M108 30V31M132 30V31M148 30V31', 'opening')}
    ${line('M40 101H160', 'faint')}${line('M96 94V101M104 94V101', 'faint')}`;

/* section, 1:300: ground line, earth band 8 mm deep, a three-storey building with slabs and a
   roof, windows seen beyond. Ground at y 70, floors at 56 and 42, roof at 28; x 40 to 160. */
const section =
  () => `<rect class="draw-fill" x="-60" y="70" width="320" height="8" style="--_f:var(--draw-line-hair)"/>
    ${[56, 42].map((y) => [50, 66, 82, 98, 114, 130, 146].map((x) => line(rect(x, y + 3, 8, 8), 'elevation')).join('')).join('')}
    ${[50, 66, 82, 98, 114, 130, 146].map((x) => line(rect(x, 59, 8, 8), 'elevation')).join('')}
    ${(
      [
        [40, 70 - 0.8, 120, 0.8],
        [40, 56 - 0.8, 120, 0.8],
        [40, 42 - 0.8, 120, 0.8],
        [38, 28 - 1, 124, 1],
        [40, 28, W, 42],
        [160 - W, 28, W, 42],
      ] as [number, number, number, number][]
    )
      .map(([x, y, w, h]) => `<path class="draw-poche" d="${rect(x, y, w, h)}"/>`)
      .join('')}
    ${line('M-20 70H220', 'cut')}`;

const GROUNDS: Record<string, Ground> = {
  site: { draw: site, scale: 1200, box: [0, 0, 200, 130], ko: '배치도' },
  plan: { draw: plan, scale: 300, box: [0, 0, 200, 130], ko: '평면도' },
  section: { draw: section, scale: 300, box: [0, 0, 200, 100], ko: '단면도' },
  none: { draw: () => '', scale: 1200, box: [0, 0, 200, 130], ko: '빈 종이' },
};

/* a sheet: paper, the sample drawing, then the marks; view is the window on the paper in mm */
const sheet = (o: SheetOptions = {}, marks: string = ''): string => {
  const g = (GROUNDS[o.ground || 'site'] || GROUNDS.site)!;
  const scale = +o.scale! || g.scale,
    rule = o.rule || 'B';
  let view = o.view || g.box,
    zoomed = '';
  /* Without a zoom the sheet fits its container whole (a catalogue cell): the view, which holds
     the whole mark, is never cut; the sample ground around it is only context. With a zoom
     (UI.draw.zoomNow, the right panel's preview) the view is drawn at exactly that many times
     its paper size, and the preview scrolls if it is larger than the box. */
  const z = UI.draw.zoomNow;
  if (z) {
    const zz = z === 'fit' ? 1 : +z;
    UI.draw.lastZoom = zz;
    zoomed = ` width="${f(view[2]! * zz * PX)}" height="${f(view[3]! * zz * PX)}" data-zoom="${zz}"`;
  }
  return `<svg class="draw-sheet${zoomed ? ' draw-sheet--zoomed' : ''}"${zoomed} data-draw-theme="${o.theme || 'paper'}" viewBox="${view.map(f).join(' ')}" preserveAspectRatio="xMidYMid meet" style="--_k:${penK(scale, rule)}" role="img" aria-label="${o.label || g.ko}"><g class="draw-ground" aria-hidden="true">${g.draw()}</g>${marks}</svg>`;
};

const draw: DrawApi = {
  PT,
  PX,
  BASE,
  SCALES,
  THEMES,
  GROUNDS,
  pen,
  penK,
  barLength,
  line,
  text,
  rect,
  sheet,
  f,
  /* labels every drawing item shares, so the right panel says them the same way */
  labels: {
    theme: '도면 테마',
    paper: '밝은 종이',
    'deck-dark': '어두운 장표',
    cad: 'CAD 출력',
    medium: '쓰는 곳',
    deck: '장표',
    web: '웹',
    firm: '사무소 CAD',
    scale: '축척',
  },
};

UI.draw = draw;
