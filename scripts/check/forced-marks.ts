// The marks of the UI parts in Windows' high contrast (forced-colors: active), where the system's few colours take the
// place of ours, every ground becomes the page's and shadows and gradients are dropped (#511): there a dot, a bar or an
// icon drawn only by its ground or in a colour of ours goes away, and a marked word is not read. Every sample of the UI
// items, with each value of its properties, is drawn in an ordinary page and in two with forced colours, one where they
// are the reverse of our theme each way (light on black in the light theme, black on white in the dark one):
// - each mark the ordinary look shows (an element with nothing in it to see, an icon on its ground, what stands before or
//   after an element) is seen there too: by a sixth of its pixels or by its outline, at 3:1;
// - every word that is read in the ordinary look is read there, at 3:1;
// - nothing moves.
// The marks are drawn in a chosen and in a disabled row as well, and two states of one mark are told apart (PAIRS).
// A disabled mark needs 1.5:1. Two values of a bar or a dial are told apart too. What may be lost stands in LEFT
// with its reason, and a row there that nothing needs any more fails; --only names the parts, --list says what is
// left, and why.
//   node scripts/check/forced-marks.ts [--only status-dot] [--list]
import { parseArgs } from 'node:util';
import type { Page } from 'playwright';
import { launch } from './edge.ts';
import { lastPart, mine, piece } from './part.ts';
import { page as served } from './served.ts';
import { checks, drawn } from './wait.ts';

const { values: a } = parseArgs({
  options: {
    only: { type: 'string', default: '.' },
    list: { type: 'boolean', default: false },
    part: { type: 'string' }, // part.ts reads it
  },
});

/** What is lost there and may be, by the reason; a row that nothing needs any more fails. */
const LEFT: Record<string, RegExp> = {
  'ornament, or a drawing of a page': /^(confetti|glassmorphism|single-column|breakpoints): /,
  'the arrow of a box that has an edge': /^tooltip: .*before or after/,
  'a line of the sample, not of the part': /^progressive-image: .*before or after/,
  'the word stands on the mark of the system itself': /^highlight-sweep: .*before or after/,
  'the track is as wide as the place it stands in': /^scroll-progress: div\.ui-scroll-progress$/,
  'its colour is what it says, and it keeps it':
    /^(git-graph: i\.ui-git-graph__dot|option-picker: button)/,
};

/** Two states of a part whose marks have to be told apart. */
const PAIRS: [string, Record<string, string>, Record<string, string>][] = [
  ['status-dot', { tone: 'ok' }, { tone: 'neutral' }],
  ['live-indicator', { state: 'live' }, { state: 'paused' }],
  ['avatar', { status: 'online' }, { status: 'none' }],
  ['progress-bar', { type: 'determinate' }, { type: 'indeterminate' }],
  ['password-strength', { level: 'empty' }, { level: 'weak' }],
  ['password-strength', { level: 'fair' }, { level: 'good' }],
  ['password-strength', { level: 'good' }, { level: 'strong' }],
  ['scroll-progress', { at: '30' }, { at: '100' }],
  ['saved-indicator', { state: 'saved' }, { state: 'unsaved' }],
];
/** Bars and dials: a value of 10 is told from the sample's own, also in a chosen row. */
const BARS = [
  'progress-bar',
  'progress-ring',
  'gauge',
  'linear-meter',
  'completion-meter',
  'checklist',
  'slider',
];
const VALUE = /(<progress[^>]* value="|--_at: ?|<i style="width: ?)\d+/g;

const CELL = { wide: 320, high: 200 };
const VIEW = { width: 1600, height: 1200 };
const A_SHEET = (VIEW.width / CELL.wide) * (VIEW.height / CELL.high);

interface Sample {
  id: string;
  html: string;
}
/** Something drawn: in which sample, what it is, where, whether it is seen at all, and the contrast of its words. */
interface Mark {
  i: number;
  name: string;
  kind: 'leaf' | 'around';
  box: [number, number, number, number];
  at: string;
  shown: boolean;
  leaf: boolean;
  pseudo: boolean;
  off: boolean;
  read?: number;
}
interface Marks {
  samples(): Sample[];
  draw(samples: Sample[]): Mark[];
  hide(what: 'leaf' | 'pseudo' | 'words'): void;
  html(id: string, set?: Record<string, string>): string;
}
declare const marks: Marks;

/* in the page: the samples, a sheet of them, and what in it is a mark */
const SETUP = `(() => {
  const still = document.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important }'
    + '[data-hide=leaf] :is([data-leaf]:not(svg), svg[data-leaf] > *) { visibility: hidden !important }'
    + '[data-hide=pseudo] *::before, [data-hide=pseudo] *::after { visibility: hidden !important }'
    + '[data-hide=words] * { -webkit-text-fill-color: transparent !important }';
  document.head.append(still);
  const host = document.createElement('main');
  host.style.cssText = 'position:fixed;inset:0;overflow:hidden;z-index:2147483647;background:var(--color-ground)';
  document.body.append(host);
  document.body.querySelectorAll(':scope > :not(main)').forEach((e) => e.remove());
  const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const over = (colour, ground) => {
    for (const c of ['rgb(' + ground.join(' ') + ')', colour]) { paint.fillStyle = c; paint.fillRect(0, 0, 1, 1); }
    return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const ground = (e) => e ? over(getComputedStyle(e).backgroundColor, ground(e.parentElement)) : [255, 255, 255];
  const light = (c) => c.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const read = (e) => {
    const g = ground(e), [x, y] = [light(over(getComputedStyle(e).color, g)), light(g)].sort((p, q) => p - q);
    return (y + 0.05) / (x + 0.05);
  };
  const draw = (id, set = {}, how = 'render') => {
    const it = UI.items.get(id);
    return (it[how] ?? it.stage)({ ...UI.defaults(it), ...set });
  };
  const row = (state, inside) => '<div class="ui-list"><div class="ui-list__row" ' + state + ' style="height:auto;padding:8px">' + inside + '</div></div>';
  window.marks = {
    html: (id, set, state) => state ? row(state, draw(id, set)) : draw(id, set),
    samples() {
      const out = [], seen = new Set();
      const add = (id, html) => { if (!seen.has(html)) { seen.add(html); out.push({ id, html }); } };
      for (const [id, it] of UI.items) {
        if (it.system !== 'ui') continue;
        const turns = Object.entries(it.props ?? {}).flatMap(([k, v]) => Array.isArray(v) ? v.map((x) => [k, x?.value ?? x]) : []);
        for (const turn of [null, ...turns])
          for (const how of ['render', 'stage'])
            if (it[how]) add(id + (turn ? ' ' + turn.join('=') : ''), draw(id, turn && Object.fromEntries([turn]), how));
      }
      for (const state of ['aria-current="true"', 'aria-disabled="true"'])
        for (const [id, set] of [['status-dot'], ['status-dot', { tone: 'neutral' }], ['live-indicator'], ['live-indicator', { state: 'paused' }], ['badge'], ['badge', { type: 'dot' }], ['progress-bar'], ['progress-ring'], ['gauge'], ['linear-meter'], ['avatar', { status: 'online' }]])
          add('a row with ' + state + ': ' + id + (set ? ' ' + Object.entries(set).flat().join('=') : ''), row(state, draw(id, set)));
      for (const state of ['aria-current="true"', 'aria-disabled="true"']) {
        add('a row with ' + state + ': an icon and a marked word', row(state, UI.icon('check') + ' <mark>말</mark>'));
        // a chip as dark, and one as light, as the ground of what is chosen
        for (const colour of ['#37006e', '#1aebff'])
          add('a row with ' + state + ': a chip of ' + colour, row(state, draw('value-swatch').replace(/--_v:[^"]*/, '--_v:' + colour)));
      }
      return out;
    },
    draw(samples) {
      host.innerHTML = '';
      host.removeAttribute('data-hide');
      samples.forEach(({ html }, i) => {
        const cell = document.createElement('div');
        cell.style.cssText = 'position:absolute;overflow:hidden;contain:strict;width:${CELL.wide - 10}px;height:${CELL.high - 10}px;left:' + (i % ${VIEW.width / CELL.wide}) * ${CELL.wide} + 'px;top:' + Math.floor(i / ${VIEW.width / CELL.wide}) * ${CELL.high} + 'px';
        cell.innerHTML = html;
        host.append(cell);
      });
      return [...host.children].flatMap((cell, i) => {
        const c = cell.getBoundingClientRect();
        return [...cell.querySelectorAll('*')].filter((e) => !e.parentElement.closest('svg') && !e.matches('.ui-vh')).map((e) => {
          const r = e.getBoundingClientRect();
          const [x, y, right, bottom] = [Math.max(r.x, c.x), Math.max(r.y, c.y), Math.min(r.right, c.right), Math.min(r.bottom, c.bottom)];
          const icon = e.localName === 'svg', theirs = !/^ui-(?!pic)/.test(e.closest('[class]')?.getAttribute('class') ?? ''), leaf = icon || [...e.childNodes].every((n) => n.nodeType === 1 ? n.matches('.ui-vh') : !n.data.trim());
          if (leaf) e.setAttribute('data-leaf', '');
          const shown = right - x >= 1 && bottom - y >= 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const own = e.getAttribute('class') ?? '';
          const words = shown && !icon && [...e.childNodes].some((t) => t.nodeType === 3 && t.data.trim());
          return {
            i, leaf: leaf && !theirs, shown,
            name: e.localName + (own && '.' + own.trim().split(/\\s+/)[0]) + (own.startsWith('ui-') ? '' : ' in ' + (e.parentElement.closest('[class^="ui-"]')?.getAttribute('class').split(' ')[0] ?? 'the sample')),
            at: [r.x - c.x, r.y - c.y, r.width, r.height].map((n) => Math.round(n * 2) / 2).join(' '),
            box: [Math.floor(x) - 2, Math.floor(y) - 2, Math.ceil(right - x) + 4, Math.ceil(bottom - y) + 4],
            pseudo: !theirs && ['::before', '::after'].some((p) => !['none', 'normal'].includes(getComputedStyle(e, p).content)),
            off: !!e.closest(':disabled, [aria-disabled="true"], [data-state="disabled"], :has(> :disabled)'),
            ...(words && { read: read(e) }),
          };
        });
      });
    },
    hide: (what) => host.setAttribute('data-hide', what),
  };
  return matchMedia('(forced-colors: active)').matches;
})()`;

/* in a page of its own: for each box, how many pixels change between two pictures by at least this contrast */
const COUNT = `async ([a, b, boxes, leasts]) => {
  const pixels = async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const { width, height } = image;
    const c = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    image.close(); // hundreds are read: none is left for the browser to clear away
    return c.getImageData(0, 0, width, height);
  };
  const [p, q] = [await pixels(a), await pixels(b)], { width, height } = p;
  const share = Array.from({ length: 256 }, (_, v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const light = (d, i) => 0.2126 * share[d[i]] + 0.7152 * share[d[i + 1]] + 0.0722 * share[d[i + 2]] + 0.05;
  return boxes.map(([left, top, wide, high], k) => {
    let n = 0;
    for (let y = Math.max(0, top); y < Math.min(height, top + high); y++)
      for (let x = Math.max(0, left); x < Math.min(width, left + wide); x++) {
        const i = (y * width + x) * 4;
        if (p.data[i] === q.data[i] && p.data[i + 1] === q.data[i + 1] && p.data[i + 2] === q.data[i + 2]) continue;
        const [s, t] = [light(p.data, i), light(q.data, i)];
        if (Math.max(s, t) / Math.min(s, t) >= leasts[k]) n++;
      }
    return n;
  });
}`;

/** One way of drawing on every machine: that of a PC with a graphics card, which the browser plays in software. Where there
    is no card it draws thin lines another way: of the arrow in the app frame's sample, 6 px wide at 0.4 of its size, 2 dots
    of 16 were left at 3:1 on a machine of GitHub's, and 5 of 13 this way. */
const AS_WITH_A_CARD = [
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
];
const b = await launch(undefined, AS_WITH_A_CARD);
const c = checks();
const url = await served('catalog');
const LOOKS = [
  ['ordinary', 'light', 'light', 'none'],
  ['light on black', 'light', 'dark', 'active'],
  ['black on white', 'dark', 'light', 'active'],
] as const;
const pages = await Promise.all(
  LOOKS.map(async ([look, theme, colorScheme, forcedColors]) => {
    const page = await b.newPage({ viewport: VIEW, colorScheme, forcedColors });
    await page.goto(url);
    await drawn(page);
    await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    const forced = await page.evaluate(SETUP);
    await c.ok(
      forced === (forcedColors === 'active'),
      `${look}: the page has the colours it should`,
    );
    return { look, page };
  }),
);
const counter = await b.newPage();
/** One picture at a time: three asked for at once on a busy PC have left one waiting for its 30 s. */
let last: Promise<unknown> = Promise.resolve();
const shot = async (page: Page) => {
  const picture = last.then(() => page.screenshot({ scale: 'css' }));
  last = picture;
  return (await picture).toString('base64');
};
const count = async (from: string, to: string, boxes: Mark['box'][], leasts: number[]) =>
  (await counter.evaluate(`(${COUNT})(${JSON.stringify([from, to, boxes, leasts])})`)) as number[];

const only = new RegExp(a.only);
const every = (await pages[0]!.page.evaluate(() => marks.samples())).filter((s) => only.test(s.id));
/* a part of the check has whole UI parts, since what is found is told by UI part; the first has all that LEFT names, since
   a row there may be about several */
const item = ({ id }: Sample) => id.split(' ')[0]!;
const words = Object.values(LEFT).flatMap((row) => row.source.match(/[a-z-]+/g)!);
const [named, others] = [true, false].map((is) =>
  [...new Set(every.map(item))].filter((id) => words.includes(id) === is),
);
const these = [...(piece(1) ? named! : []), ...mine(others!)];
const samples = every.filter((s) => these.includes(item(s)));
/** By part and mark: where it is lost, and how; nothing where it holds. */
const found = new Map<string, Set<string>>();
for (let from = 0; from < samples.length; from += A_SHEET) {
  const sheet = samples.slice(from, from + A_SHEET);
  const [plain, ...forced] = await Promise.all(
    pages.map(async ({ look, page }, k) => {
      const all = await page.evaluate((s) => marks.draw(s), sheet);
      await page.evaluate('document.fonts.ready.then(() => true)');
      const whole = await shot(page);
      const seen: Record<string, number[]> = {};
      for (const what of ['leaf', 'pseudo'] as const) {
        await page.evaluate((w) => marks.hide(w), what);
        const boxes = all.map((m) => m.box);
        const leasts = all.map((m) => (k ? (m.off ? 1.5 : 3) : 1.12)); // what is disabled is faint
        seen[what] = await count(whole, await shot(page), boxes, leasts);
      }
      return { look, all, leaf: seen.leaf!, pseudo: seen.pseudo! };
    }),
  );
  plain!.all.forEach((m, k) => {
    const { id } = sheet[m.i]!;
    const say = (what: string, wrong?: string) => {
      const key = `${id.split(' ')[0] === 'a' ? id.replace(/: .*/, '') : id.split(' ')[0]}: ${m.name}${what}`;
      const lost = found.get(key) ?? new Set();
      if (wrong) lost.add(`${id}, ${wrong}`);
      found.set(key, lost);
    };
    for (const f of forced) {
      const other = f.all[k]!;
      if (other.at !== m.at) say(' moves', `${f.look}: ${m.at}, ${other.at}`);
      if (!m.shown) continue;
      for (const what of ['leaf', 'pseudo'] as const) {
        const [told, n] = [plain![what][k]!, f[what][k]!];
        if (!m[what] || told < 9) continue;
        const least = Math.min(told / 6, m.box[2] + m.box[3] - 8);
        say(
          what === 'leaf' ? '' : ', before or after it',
          n >= least ? undefined : `${f.look}: ${n} of ${told}`,
        );
      }
      if ((m.read ?? 0) >= 3)
        say(', its words', other.read! >= 3 ? undefined : `${f.look}: ${other.read!.toFixed(1)}`);
    }
  });
}
const reasons = new Map(Object.keys(LEFT).map((why) => [why, 0]));
for (const [key, lost] of [...found].sort()) {
  const why = lost.size && Object.keys(LEFT).find((one) => LEFT[one]!.test(key));
  if (why) reasons.set(why, reasons.get(why)! + 1);
  if (why && a.list) console.log(`left ${key}: ${why}`);
  if (!why)
    await c.ok(!lost.size, `${key}${lost.size ? `: ${[...lost].slice(0, 3).join('; ')}` : ''}`);
}
if (a.only === '.' && piece(1))
  for (const [why, n] of reasons)
    await c.ok(n, `LEFT, ${why}: ${n ? `${n} marks` : 'take it out'}`);

/* two states of one mark, and two values of one bar: what differs between them, the words set aside */
const pairs = (await pages[0]!.page.evaluate(
  `(${JSON.stringify([...PAIRS, ...BARS.map((id) => [id]), ...BARS.map((id) => [id, {}, {}, 'aria-current="true"'])])}).map(([id, one, two, state]) => [one, two].map((set) => marks.html(id, set, state)))`,
)) as [string, string][];
const names = [
  ...PAIRS.map(([id, one, two]) => `${id}: ${Object.values(one)} and ${Object.values(two)}`),
  ...['', ', in a chosen row'].flatMap((where) =>
    BARS.map((id) => `${id}: a small value and a larger one${where}`),
  ),
];
pairs.forEach((pair, k) => {
  if (k >= PAIRS.length)
    pair[1] = pair[1]
      .replace(VALUE, (_, before: string) => `${before}10`)
      .replace('<input type="range"', '<input type="range" style="--_at: 10%"'); // its script sets it
});
const asked = names
  .map((name, k) => ({ name, pair: pairs[k]! }))
  .filter(({ name }) => lastPart && only.test(name));
if (asked.length > A_SHEET) throw new Error('more pairs than a sheet holds');
for (const { look, page } of pages) {
  const [one, two] = [[], []] as string[][];
  let boxes: Mark['box'][] = [];
  for (const [k, shots] of [one!, two!].entries()) {
    const all = await page.evaluate(
      (s) => marks.draw(s),
      asked.map(({ name, pair }) => ({ id: name, html: pair[k]! })),
    );
    await page.evaluate(() => marks.hide('words'));
    shots.push(await shot(page));
    boxes = asked.map((_, i) => all.find((m) => m.i === i)!.box);
  }
  const n = await count(
    one![0]!,
    two![0]!,
    boxes,
    boxes.map(() => (look === 'ordinary' ? 1.12 : 3)),
  );
  for (const [i, { name }] of asked.entries())
    await c.ok(n[i]! >= 12, `${look}, ${name}: told apart (${n[i]} pixels)`);
}
await b.close();
process.exit(c.end() ? 0 : 1);
