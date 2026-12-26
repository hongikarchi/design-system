/* sample.ts: how the catalogue shows an element of the layout system. Not a topic; index.ts imports it before the
   layout topics, which import `lay` from it. Registers nothing and changes no layout file.

   A sample is a real page (Layout.page: the document medium, the frame's roles and the furniture apply) standing in
   a .layout-stage. The stage shows the whole page, or a window on one element of it, so a part is seen at a size
   that reads and still in its real place on its real page:
     data-crop="<selector>"   the element to show: the window is its box plus data-pad page px all round (24)
     data-ink                 the window is round what the element holds rather than the element's own box
     data-win="W H"           a fixed window W x H page px from the element's top left, less the pad: one scale for
                              every type role, so their sizes compare
   UI.lay.page(o)       the html of a page whose content area is o.body: { frame, mode, body, title, lead, show,
                        header: false, furniture: false | { names } }
   UI.lay.stage(html, o)  the html of a stage round it: { crop, pad, win, at, ink, live }; a stage is inert unless live
   UI.lay.watch(...roots)  fits every stage under them now and whenever it gets a size, then runs Layout.ready on it
   UI.lay.refit()       fits every stage again (after a value is edited)
   UI.lay.role(name, frame, mode)  a role's value on a page of that frame and mode, for an item's spec
   setBrandDir(dir)     points the sample furniture's marks at another folder (a page served over http) */
import { UI, type El } from '../../ui/ui';
import { Layout, type Frame, type Mode, type Furniture, type Template } from '../../layout/layout';

/** What UI.lay.page takes. */
export interface SamplePage {
  frame?: Frame;
  mode?: Mode;
  body?: string;
  title?: string | null;
  lead?: string | null;
  show?: string;
  header?: false;
  furniture?: false | Furniture | null;
}

/** What UI.lay.stage takes. */
export interface StageOptions {
  crop?: string;
  pad?: number;
  win?: string;
  at?: string;
  ink?: boolean;
  live?: boolean;
}

/** The catalogue's helpers for layout samples, also on UI.lay. */
export interface Lay {
  page(o?: SamplePage): string;
  stage(html: string, o?: StageOptions): string;
  fit(sts: HTMLElement[]): HTMLElement[];
  watch(...roots: ParentNode[]): void;
  refit(): void;
  role(name: string, frame?: Frame, mode?: Mode): string;
  labels: Record<string, string>;
  FRAMES: Frame[];
  MODES: Mode[];
}

const L = Layout,
  h = L.h;
const SPEC = 'specimen';

/* the furniture every sample page carries, as the template viewer sets it: the office's mark, a step bar of three
   groups, a page number, the two buttons */
L.furniture = {
  brand: {
    ink: '../../public/images/brand/mark-ink.png',
    white: '../../public/images/brand/mark-white.png',
    label: '사무소 마크',
    inset: 0.117,
  },
  steps: [
    { name: '첫째 묶음', pages: ['쪽 1', '쪽 2', '쪽 3'] },
    { name: '둘째 묶음', pages: ['쪽 4', '쪽 5', '쪽 6', '쪽 7'] },
    { name: '셋째 묶음', pages: ['쪽 8', '쪽 9'] },
  ],
  at: [1, 1],
  number: '5/9',
  back: '← 이전',
  next: '다음 쪽 →',
};

/* the marks above are addressed from the catalogue's folder on disk; a page served over http calls this with the
   folder the server gives them ('/images/brand/') */
export function setBrandDir(dir: string): void {
  const b = L.furniture.brand;
  if (!b) return;
  b.ink = dir + 'mark-ink.png';
  b.white = dir + 'mark-white.png';
  if (UI.draw?.office)
    Object.assign(UI.draw.office, {
      ink: b.ink,
      white: b.white,
      sheetInk: dir + 'sheet-mark-ink.svg',
      sheetWhite: dir + 'sheet-mark-white.svg',
    });
}

/* a page of a passing template: it is put in the registry for the one call and taken out again */
const page = (o: SamplePage = {}): string => {
  L.templates[SPEC] = {
    id: SPEC,
    frames: ['a3', 'wide'],
    furniture: o.furniture === false ? false : undefined,
    header: o.header,
    sample: () => ({}),
    body: () => o.body || '',
  } as unknown as Template;
  let html: string;
  try {
    html = L.page(SPEC, {
      frame: o.frame,
      mode: o.mode,
      furniture: (typeof o.furniture === 'object' ? o.furniture : undefined) as
        Furniture | undefined,
      slots: {
        title: o.title == null ? h.words.title : o.title,
        lead: o.lead == null ? h.words.lead : o.lead,
      },
    });
  } finally {
    delete L.templates[SPEC];
  }
  return o.show
    ? html.replace(
        '<section class="layout-page',
        `<section data-show="${o.show}" class="layout-page`,
      )
    : html;
};
const stage = (html: string, o: StageOptions = {}): string =>
  `<div class="layout-stage"${o.live ? '' : ' inert'}${o.crop ? ` data-crop="${h.esc(o.crop)}"` : ''}${o.pad != null ? ` data-pad="${o.pad}"` : ''}${o.win ? ` data-win="${o.win}"` : ''}${o.at ? ` data-at="${o.at}"` : ''}${o.ink ? ' data-ink' : ''}>${html}</div>`;

/* the window on the crop element, centred in the stage: the scale and the place of the page; null: the whole page.
   It only reads, from a page that stands whole in its stage */
const windowOf = (st: HTMLElement, pg: HTMLElement): { k: number; translate: string } | null => {
  const el = st.dataset.crop && pg.querySelector(st.dataset.crop);
  if (!el) return null;
  /* data-ink: the box of what the element holds (pills in a row, words in a line), not of the element itself */
  const ink = () => {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const b = rg.getBoundingClientRect();
    return b.width ? b : el.getBoundingClientRect();
  };
  const P = pg.getBoundingClientRect(),
    k0 = P.width / pg.offsetWidth,
    r = st.dataset.ink != null ? ink() : el.getBoundingClientRect();
  if (!k0 || !r.width) return null;
  const pad = st.dataset.pad != null ? +st.dataset.pad : 24;
  const [w, ht] = (
    st.dataset.win
      ? st.dataset.win.split(' ').map(Number)
      : [r.width / k0 + 2 * pad, r.height / k0 + 2 * pad]
  ) as [number, number];
  /* data-at="center": the window is centred on the element (a line as wide as the page, the page number) */
  const mid = st.dataset.at === 'center';
  const x = mid ? (r.left + r.width / 2 - P.left) / k0 - w / 2 : (r.left - P.left) / k0 - pad;
  const y = mid ? (r.top + r.height / 2 - P.top) / k0 - ht / 2 : (r.top - P.top) / k0 - pad;
  const k = Math.min(st.clientWidth / w, st.clientHeight / ht);
  /* a fixed window keeps its top left at the element and grows right and down to the stage's shape, so every type
     role starts at the same place in its cell; any other window is centred */
  const vw = st.clientWidth / k,
    vh = st.clientHeight / k;
  const cx = st.dataset.win && !mid ? x + vw / 2 : x + w / 2,
    cy = st.dataset.win && !mid ? y + vh / 2 : y + ht / 2;
  return {
    k,
    translate: `${-(cx - pg.offsetWidth / 2) * k}px ${-(cy - pg.offsetHeight / 2) * k}px`,
  };
};
/* the size each stage was last fitted at; none: never, or it was hidden when asked for */
const sizeOf = (st: Element): string => `${st.clientWidth} ${st.clientHeight}`;
const fitted = new WeakMap<Element, string>();
/* fit: the whole page (as Layout.fit has it), then the window on the crop element. Gives the stages that have a size.
   Every step is done for all stages before the next: a read after a write brings the whole document up to date again,
   and stage by stage that was several times each, 40 ms a stage on an older Mac (#493). */
const fit = (sts: HTMLElement[]): HTMLElement[] => {
  const put = (pg: HTMLElement, k: number, translate: string) => {
    pg.style.setProperty('--_k', String(k));
    pg.style.translate = translate;
  };
  const shown = sts.flatMap((st) => {
    const pg = st.querySelector<HTMLElement>('.layout-page');
    fitted.delete(st);
    if (!pg || !st.isConnected || !st.clientWidth || !st.clientHeight) return [];
    fitted.set(st, sizeOf(st));
    const k = Math.min(st.clientWidth / pg.offsetWidth, st.clientHeight / pg.offsetHeight);
    return [{ st, pg, k }];
  });
  shown.forEach(({ pg, k }) => put(pg, k, ''));
  const windows = shown.map(({ st, pg }) => windowOf(st, pg));
  windows.forEach((w, i) => w && put(shown[i]!.pg, w.k, w.translate));
  return shown.map(({ st }) => st);
};
/* threads between lines (parts.deck.css): a template draws its own in its mount; a sample of the part draws them
   here the same way, from the end of each [data-to] line to the start of each line it names */
const threads = (sheet: HTMLElement) => {
  const svg = sheet.querySelector('.layout-threads__svg'),
    S = sheet.getBoundingClientRect(),
    k = S.width / sheet.offsetWidth;
  if (!svg || !k) return;
  const box = (el: Element) => {
    const r = el.getBoundingClientRect();
    return {
      l: (r.left - S.left) / k,
      r: (r.right - S.left) / k,
      y: (r.top + r.height / 2 - S.top) / k,
    };
  };
  let d = '';
  sheet.querySelectorAll<HTMLElement>('[data-to]').forEach((el) => {
    const a = box(el);
    el.dataset
      .to!.split(' ')
      .filter(Boolean)
      .forEach((id) => {
        const to = sheet.querySelector(`[data-id="${id}"]`);
        if (!to) return;
        const b = box(to),
          x1 = a.r + 8,
          x2 = b.l - 10,
          m = (x1 + x2) / 2;
        d += `<path${el.dataset.state === 'on' ? ' data-state="on"' : ''} d="M${x1} ${a.y}C${m} ${a.y} ${m} ${b.y} ${x2} ${b.y}"/>`;
      });
  });
  svg.innerHTML = d;
};
/* the stages that wait for the fonts. However often they were asked for meanwhile, the first wait to end takes them all
   and the others find none */
const late = new Set<HTMLElement>();
const settle = (sts: HTMLElement[], waited = 0): void => {
  const shown = fit(sts);
  if (!shown.length) return;
  /* mounts measure the page, and some redraw once fonts load (flow.ts); run them only after fonts are in, while the
     stage is shown, so no later redraw lands on a hidden cell.
     In WebKit `ready` can be fulfilled while a face is still on its way, and to wait for it alone, again and again,
     never gives the page a turn (#490). So every face asked for is waited for too (one on its way says "error" there,
     not "loading"), and once more only when others were asked for meanwhile. */
  if (document.fonts && document.fonts.status !== 'loaded') {
    const asked = [...document.fonts].filter((f) => f.status !== 'unloaded');
    if (asked.length > waited) {
      shown.forEach((st) => late.add(st));
      void Promise.allSettled([document.fonts.ready, ...asked.map((f) => f.loaded)]).then(() => {
        const due = [...late];
        late.clear();
        settle(due, asked.length);
      });
      return;
    }
  }
  shown.forEach((st) => {
    L.ready(st);
    st.querySelectorAll<HTMLElement>('.layout-threads[data-sample]').forEach(threads);
  });
  /* a part that draws itself (a lane graph) has its size, and so its window, only now */
  fit(shown.filter((st) => st.dataset.crop && st.querySelector('[data-drawn]')));
};
/* it also calls when it begins to watch a stage and when one is hidden or shown again: a stage still fitted at the size
   it has needs nothing */
const ro: ResizeObserver | null =
  typeof ResizeObserver === 'function'
    ? new ResizeObserver((es) => {
        const sts = es.map((e) => e.target as HTMLElement);
        sts.filter((st) => !st.isConnected).forEach((st) => ro!.unobserve(st));
        settle(sts.filter((st) => st.clientWidth && sizeOf(st) !== fitted.get(st)));
      })
    : null;
const watch = (...roots: ParentNode[]): void => {
  const sts = roots.flatMap((root) => [...root.querySelectorAll<El>('.layout-stage')]);
  sts.forEach((st) => {
    if (ro && !st.layoutWatched) {
      st.layoutWatched = true;
      ro.observe(st);
    }
  });
  settle(sts);
};
const refit = (): void => settle([...document.querySelectorAll<HTMLElement>('.layout-stage')]);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);

/* a role's value on a page of a frame and mode: read from a hidden page, so edits on the page count */
let probe: HTMLElement | null = null;
const role = (name: string, frame: Frame = 'a3', mode: Mode = 'light'): string => {
  if (!probe) {
    probe = document.createElement('section');
    probe.className = 'layout-page is-worn';
    probe.hidden = true;
    document.body.append(probe);
  }
  probe.dataset.frame = frame;
  probe.dataset.mode = mode;
  return getComputedStyle(probe).getPropertyValue(name).trim();
};

/* how the properties and values of layout items are said */
const labels: Record<string, string> = {
  frame: '틀',
  mode: '바탕',
  a3: 'A3',
  wide: '16:9',
  light: '밝은 쪽',
  dark: '어두운 쪽',
  kind: '종류',
  dir: '방향',
  density: '촘촘함',
  roomy: '넉넉하게',
  dense: '촘촘하게',
  names: '이름',
  all: '모든 쪽',
  current: '지금 쪽만',
  align: '값 정렬',
  end: '오른쪽',
  start: '왼쪽',
  rules: '줄',
  ruled: '있음',
  none: '없음',
  state: '상태',
  off: '보통',
  on: '고름',
  place: '자리 (채움)',
  sequence: '순서 (테두리)',
  row: '가로',
  column: '세로',
  pill: '알약',
  box: '세 줄 상자',
  back: '이전',
  next: '다음',
};
const FRAMES: Frame[] = ['a3', 'wide'],
  MODES: Mode[] = ['light', 'dark'];

export const lay: Lay = { page, stage, fit, watch, refit, role, labels, FRAMES, MODES };
UI.lay = lay;
