// What is chosen, on or current in Windows' high contrast (forced-colors: active), where the system's few colours take
// the place of ours and shadows are dropped (#500). Every sample of the catalogue is drawn twice, in an ordinary page and
// in one with forced colours: each element that carries a mark of state (MARKS), as it is and with the mark taken off.
// Where the ordinary look tells the two apart, the forced one has to as well; the weight of the text is set aside, since
// a word a little bolder is not told from its neighbours. The text of what is marked can be read on its ground, and
// everything stands where it stands in the ordinary look. What is chosen and disabled is told from what is only chosen.
// The ring of the focus on what is chosen is seen and crosses none of its letters. A chosen day of another month can be
// read while it is held. In the month, on the page and on the grey ground, a plain day, today, the chosen day and today
// chosen each look another way, and on the grey the line between two weeks goes on over the chosen day (#531). The parts
// of a deck are drawn on the page of a deck opened from disk, which has its own stylesheets. An end of a range looks
// another way than a day between the ends, and that one than a day outside.
// What a project puts into a chosen part of ours (THEIRS) reads there as it does in one that is not chosen, in a light
// and in a dark scheme: in a page that takes our parts (parts.css), in one that is all ours (ui.css), in a deck, and in a
// deck that takes our parts; a drawing keeps its own colours there (#511).
//   node scripts/check/forced-colors.ts
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright';
import { launch, ROOT } from './edge.ts';
import { page as served } from './served.ts';
import { checks, drawn } from './wait.ts';

/** States that no sample shows: the item, the element in it, and the marks it then has. */
const MORE: [string, string, Record<string, string>][] = [
  ['inline-calendar', '.ui-inline-calendar__day:nth-child(9)', { 'data-in': '' }],
  ['inline-calendar', '.ui-inline-calendar__day:nth-child(9)', { 'data-today': '' }],
  ['month-picker', '.ui-month-picker__grid button', { 'data-now': '' }],
  ['citations', '.ui-citations__list li', { 'data-on': '' }],
];

/** Parts that say it with bold text, in high contrast as well: the row a list of pairs dwells on, and the menu in the
    frame around the sample of a loading bar. */
const BY_WEIGHT = /^(pairs|top-loading-bar):/;

/** What a project has of its own: its styles, and by name what it puts into a part of ours, or beside our parts. */
const STYLES = `.tag { background: #fff; color: inherit } .grey { color: #6b7280 } .own em { color: #6b7280 }
  .own strong { background: #fff } .badge { forced-color-adjust: none; background: #a00; color: #fff }
  .photo { background: linear-gradient(90deg, #0f0 20px, transparent 20px); padding-left: 24px }`;
const ICON = (ink: string) =>
  `<svg width="20" height="20" viewBox="0 0 20 20" fill="${ink}"><path d="M2 2h10v16H2z"/></svg>`;
const OUR_ICON = ICON('currentColor').replace('<svg', '<svg class="ui-icon"');
const THEIRS: [string, string][] = [
  ['a tag with a ground of its own', '<span class="tag" data-look>MMM</span>'],
  ['a grey word', '<span class="grey" data-look>MMM</span>'],
  ['a word its page makes grey', '<em data-look>MMM</em>'],
  ['a word its page gives a ground', '<strong data-look>MMM</strong>'],
  ['a badge that keeps its colours', '<span class="badge" data-look>MMM</span>'],
  ['words on a picture', '<span class="photo" data-look>MMM</span>'],
  ['a field', '<input class="grey" value="MMM" size="3" data-look>'],
  ['an icon', `<span data-look>${ICON('currentColor')}</span>`],
  ['an icon in a wrapper', `<span class="wrap" data-look>${ICON('currentColor')}</span>`],
  ['an icon of ours', `<span data-look>${OUR_ICON}</span>`],
  ['an icon of ours in a wrapper', `<span class="wrap" data-look>${OUR_ICON}</span>`],
  ['a logo', `<span data-look>${ICON('#333')}</span>`],
  [
    'a logo as a picture',
    `<img data-look alt="" src="data:image/svg+xml,${encodeURIComponent(ICON('#222').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}">`,
  ],
];
/** The parts it stands in, chosen; a part that is not has its mark off. */
const OURS: [string, string, string][] = [
  [
    'a button',
    '<button class="ui-button" data-variant="secondary" data-size="m" aria-pressed="true">',
    '</button>',
  ],
  [
    'the title of a row',
    '<div class="ui-list__row" aria-current="true"><span class="ui-list__name">',
    '</span></div>',
  ],
];
const DECK: typeof OURS = [
  ['a card of a deck', '<div class="layout-card" data-state="on">', '</div>'],
  [
    'a tab of a deck',
    '<div class="layout-tabs"><span class="layout-tabs__item" data-state="on">',
    '</span></div>',
  ],
];
/** A drawing in colours of its own, over its whole box: it keeps them in a chosen part. */
const DRAWN =
  '<span data-look><svg width="24" height="24" viewBox="0 0 24 24"><path fill="#2f5d8a" d="M0 0h24v24H0z"/><path fill="#e8b04a" d="M6 6h12v12H6z"/></svg></span>';
/** What stays as it is, whether it is marked as chosen or not. */
const APART: [string, string][] = [
  [
    "a project's own button with a picture",
    '<button class="photo" aria-pressed="true" data-look>MMM</button>',
  ],
];

const WIDE = 1600;
const HIGH = 1200;

/* in the page: the samples with a mark, and a sheet of them in boxes of one size */
const SETUP = `(() => {
  const MARKS = [
    ['aria-current', /^(?!false$)/], ['aria-selected', /^true$/], ['aria-checked', /^true$/], ['aria-pressed', /^true$/],
    ['data-active', /^true$/], ['data-state', /^(selected|current|on)$/], ['data-status', /^current$/],
    ['data-step-state', /^current$/], ['data-done', /^true$/], ['data-on', /^(?!false$)/], ['data-today', /^/], ['data-now', /^/], ['data-in', /^(?!false$)/], ['data-latest', /^/],
  ];
  const still = document.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; font-weight: 400 !important } [data-bare], [data-bare] * { -webkit-text-fill-color: transparent !important }';
  document.head.append(still);
  const host = document.createElement('main');
  host.style.cssText = 'position:fixed;inset:0;overflow:hidden;z-index:2147483647;background:var(--color-ground)';
  document.body.append(host);
  document.body.querySelectorAll(':scope > :not(main)').forEach((e) => e.remove());
  const marksOf = (e) => [...MARKS.filter(([name, value]) => value.test(e.getAttribute(name) ?? 'false') && e.hasAttribute(name)).map(([name]) => name), ...(e.checked ? ['checked'] : [])];
  const unmark = (e) => {
    for (const name of marksOf(e))
      if (name === 'checked') e.checked = false;
      else if (/^aria-(?!current)/.test(name)) e.setAttribute(name, 'false');
      else e.removeAttribute(name);
  };
  /* a closed panel, dialog or fold stands open around it */
  const reveal = (e) => {
    for (let x = e; x; x = x.parentElement) {
      x.removeAttribute('hidden');
      if (x.localName === 'details' || x.localName === 'dialog') x.setAttribute('open', '');
    }
  };
  const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const over = (colour, ground) => {
    paint.fillStyle = 'rgb(' + ground.join(' ') + ')';
    paint.fillRect(0, 0, 1, 1);
    paint.fillStyle = colour;
    paint.fillRect(0, 0, 1, 1);
    return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const ground = (e) => e ? over(getComputedStyle(e).backgroundColor, ground(e.parentElement)) : [255, 255, 255];
  const light = (c) => c.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (e) => {
    const under = ground(e);
    const [low, high] = [light(over(getComputedStyle(e).color, under)), light(under)].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  };
  let cells;
  /* words of a chosen thing that keeps its colours have no ground of their own over a picture */
  const pictured = (x) => {
    while (x && getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(x).backgroundImage === 'none') x = x.parentElement;
    return x && getComputedStyle(x).forcedColorAdjust === 'none' && getComputedStyle(x).backgroundImage !== 'none';
  };
  window.forced = {
    /* each part once with each mark: as a sample shows it, or turned on where a sample shows it off */
    samples(layout, more) {
      const found = [], seen = new Set();
      const add = (id, html, e, n, set) => {
        for (const [name, value] of Object.entries(set)) e.setAttribute(name, value);
        const marks = marksOf(e);
        const part = [e, e.parentElement, e.parentElement?.parentElement].map((x) => x?.getAttribute?.('class')?.split(' ')[0]).find(Boolean) ?? '';
        const key = part + ' ' + e.localName + ' ' + marks.map((m) => m + '=' + (e.getAttribute(m) ?? '')).join(' ');
        if (!marks.length || seen.has(key)) return;
        reveal(e);
        if (!e.checkVisibility()) return;
        seen.add(key);
        found.push({ html, n, set, name: id + ': ' + key });
      };
      for (const [id, it] of UI.items) {
        if ((it.system === 'layout') !== layout) continue;
        const rest = UI.defaults(it);
        const turns = Object.entries(it.props ?? {}).flatMap(([k, values]) => Array.isArray(values) ? values.map((v) => ({ [k]: v?.value ?? v })) : []);
        for (const turn of [{}, ...turns]) for (const how of ['render', 'stage']) {
          if (!it[how]) continue;
          const html = it[how]({ ...rest, ...turn });
          const box = document.createElement('div');
          box.innerHTML = html;
          host.replaceChildren(box);
          [...box.querySelectorAll('*')].forEach((e, n) => {
            const off = ['aria-pressed', 'aria-checked', 'aria-selected'].find((name) => e.getAttribute(name) === 'false');
            add(id, html, e, n, off ? { [off]: 'true' } : {});
          });
        }
      }
      for (const [id, what, set] of more) {
        const it = UI.items.get(id), box = document.createElement('div');
        const html = box.innerHTML = (it.render ?? it.stage)(UI.defaults(it));
        host.replaceChildren(box);
        const e = box.querySelector(what);
        unmark(e);
        add(id, html, e, [...box.querySelectorAll('*')].indexOf(e), set);
      }
      return found;
    },
    draw(samples, wide, high) {
      host.innerHTML = '';
      cells = samples.map(({ html, n, set }, i) => {
        const cell = document.createElement('div');
        const across = Math.floor(innerWidth / wide);
        cell.style.cssText = 'position:absolute;overflow:hidden;width:' + (wide - 10) + 'px;height:' + (high - 10) + 'px;left:' + (i % across) * wide + 'px;top:' + Math.floor(i / across) * high + 'px';
        cell.innerHTML = html;
        host.append(cell);
        for (const s of cell.querySelectorAll('.layout-stage')) s.style.cssText = 'width:var(--layout-page-w);height:var(--layout-page-h)';
        const e = cell.querySelectorAll('*')[n];
        for (const [name, value] of Object.entries(set)) e.setAttribute(name, value);
        reveal(e);
        e.scrollIntoView({ block: 'center', inline: 'nearest' });
        host.scrollTo(0, 0);
        return { cell, e };
      });
    },
    boxes: () => cells.map(({ cell }) => [...cell.querySelectorAll('*')].map((e) => {
      const r = e.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 2) / 2).join(' ');
    }).join('|')),
    unread: () => cells.map(({ e }) => [e, ...e.querySelectorAll('*')].filter((x) =>
      [...x.childNodes].some((t) => t.nodeType === 3 && t.data.trim()) && x.checkVisibility() && (contrast(x) < 3 || pictured(x))).map((x) => x.textContent.trim().slice(0, 20))),
    /* with it what says the same inside it, and the state a sample's frame repeats around it */
    unmark: () => cells.forEach(({ cell, e }) => {
      const frames = [...cell.querySelectorAll('[data-state=selected]')].filter((x) => x.contains(e));
      [...frames, e, ...e.querySelectorAll('[aria-current=step]')].forEach(unmark);
    }),
    /* what a reader cannot use: by the word for the ear, and a control by its own as well */
    disable: (on) => cells.forEach(({ e }) => {
      if (e.matches('button, input')) e.disabled = on;
      if (on) e.setAttribute('aria-disabled', 'true');
      else e.removeAttribute('aria-disabled');
    }),
    /* the box around one whose colours are the chosen pair, where it takes the focus, with room for a ring */
    focus(i) {
      const { cell, e } = cells[i];
      if (getComputedStyle(e).forcedColorAdjust !== 'none') return null;
      e.focus({ preventScroll: true });
      if (document.activeElement !== e || !e.matches(':focus-visible')) return null;
      const [r, c] = [e.getBoundingClientRect(), cell.getBoundingClientRect()];
      const [x, y] = [Math.floor(Math.max(c.x, r.x - 8)), Math.floor(Math.max(c.y, r.y - 8))];
      return { x, y, width: Math.ceil(Math.min(c.right, r.right + 8)) - x, height: Math.ceil(Math.min(c.bottom, r.bottom + 8)) - y };
    },
    blur: () => document.activeElement.blur(),
    /* the letters of what is marked, there or gone */
    letters: (shown) => cells.forEach(({ e }) => e.toggleAttribute('data-bare', !shown)),
  };
  return matchMedia('(forced-colors: active)').matches;
})()`;

/* in a page of its own: how many pixels differ between two pictures, for each box of the sheet */
const DIFFER = `async ([a, b, wide, high, n]) => {
  const pixels = async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
    c.drawImage(image, 0, 0);
    return c.getImageData(0, 0, image.width, image.height);
  };
  const [x, y] = [await pixels(a), await pixels(b)];
  const counts = new Array(n).fill(0);
  for (let i = 0; i < x.data.length; i += 4) {
    if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) < 24) continue;
    const at = Math.floor(i / 4 / x.width / high) * Math.floor(x.width / wide) + Math.floor(((i / 4) % x.width) / wide);
    if (at < n) counts[at]++;
  }
  return counts;
}`;

/* what both of the next read a picture with */
const PIXELS = `const pixels = async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
    c.drawImage(image, 0, 0);
    return c;
  };`;

/* there too: how many pixels the ring of a focus has (what comes with it), and how many of them a letter has as well
   (what goes away with the letters). The first two are pictures of a sheet, the others of a box on it with the focus
   and without its letters, since a letter in the colour of the ring would hide what crosses it */
const CROSSED = `async ([rest, bare, focused]) => {
  ${PIXELS}
  const [a, b] = [await pixels(rest), await pixels(bare)];
  const differs = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90;
  return Promise.all(focused.map(async (one) => {
    if (!one) return null;
    const { x, y, width, height } = one.box;
    const [with_it, letters, without] = [await pixels(one.picture), a, b].map((c, i) => c.getImageData(i ? x : 0, i ? y : 0, width, height).data);
    let ring = 0, both = 0;
    for (let i = 0; i < without.length; i += 4)
      if (differs(without, with_it, i)) {
        ring++;
        if (differs(without, letters, i)) both++;
      }
    return [ring, both];
  }));
}`;

/* there too: how far what is drawn in each box of a picture stands out from the ground around it, as the contrast of two
   colours, and what tells its pixels from another's */
const STANDS_OUT = `async ([picture, boxes]) => {
  ${PIXELS}
  const c = await pixels(picture);
  const light = (colour) => colour.split(' ').map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  return boxes.map(({ x, y, width, height }) => {
    const d = c.getImageData(x, y, width, height).data;
    const seen = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const colour = d[i] + ' ' + d[i + 1] + ' ' + d[i + 2];
      seen.set(colour, (seen.get(colour) ?? 0) + 1);
    }
    const often = [...seen].sort((a, b) => b[1] - a[1]);
    const ground = light(often[0][0]);
    return {
      contrast: Math.max(...often.filter(([, n]) => n > 9).map(([colour]) => light(colour)).map((l) => (Math.max(l, ground) + 0.05) / (Math.min(l, ground) + 0.05))),
      pixels: [...d].join(),
    };
  });
}`;

interface Sample {
  html: string;
  n: number;
  set: Record<string, string>;
  name: string;
}
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Sheet {
  samples(layout: boolean, more: typeof MORE): Sample[];
  draw(samples: Sample[], wide: number, high: number): void;
  boxes(): string[];
  unread(): string[][];
  unmark(): void;
  disable(on: boolean): void;
  focus(i: number): Box | null;
  blur(): void;
  letters(shown: boolean): void;
}
declare const forced: Sheet;

const b = await launch();
const c = checks();
const open = async (url: string, forcedColors: 'active' | 'none'): Promise<Page> => {
  const page = await b.newPage({ viewport: { width: WIDE, height: HIGH }, forcedColors });
  await page.goto(url);
  return page;
};
const pictures = await b.newPage();

/** For each box of the sheet that takes the focus: the pixels of the ring, and those it shares with the letters. */
async function ringsOf(page: Page, n: number, rest: string): Promise<(number[] | null)[]> {
  const shot = async (clip?: Box) =>
    (await page.screenshot({ scale: 'css', ...(clip && { clip }) })).toString('base64');
  await page.evaluate(() => forced.letters(false));
  const bare = await shot();
  const focused: ({ box: Box; picture: string } | null)[] = [];
  for (let i = 0; i < n; i++) {
    const box = await page.evaluate((at) => forced.focus(at), i);
    focused.push(box && { box, picture: await shot(box) });
  }
  await page.evaluate(() => forced.blur());
  await page.evaluate(() => forced.letters(true));
  const args = JSON.stringify([rest, bare, focused]);
  return (await pictures.evaluate(`(${CROSSED})(${args})`)) as (number[] | null)[];
}

/** Draws the samples on both pages, sheet by sheet, and compares what is marked with what is not. */
async function look(plain: Page, contrast: Page, samples: Sample[], wide: number, high: number) {
  const a_sheet = Math.floor(WIDE / wide) * Math.floor(HIGH / high);
  for (let from = 0; from < samples.length; from += a_sheet) {
    const sheet = samples.slice(from, from + a_sheet);
    const seen = await Promise.all(
      [plain, contrast].map(async (page) => {
        await page.evaluate(([s, w, h]) => forced.draw(s, w, h), [sheet, wide, high] as const);
        await page.evaluate('document.fonts.ready.then(() => true)');
        const boxes = await page.evaluate(() => forced.boxes());
        const unread = await page.evaluate(() => forced.unread());
        const shot = async () => (await page.screenshot({ scale: 'css' })).toString('base64');
        const on = await shot();
        const rings = page === contrast ? await ringsOf(page, sheet.length, on) : [];
        const differ = async () => {
          const args = [on, await shot(), wide, high, sheet.length];
          return (await pictures.evaluate(`(${DIFFER})(${JSON.stringify(args)})`)) as number[];
        };
        await page.evaluate(() => forced.disable(true));
        const disabled = await differ();
        await page.evaluate(() => forced.disable(false));
        await page.evaluate(() => forced.unmark());
        return { boxes, unread, counts: await differ(), disabled, rings };
      }),
    );
    const [ordinary, high_contrast] = seen as [(typeof seen)[0], (typeof seen)[0]];
    for (const [i, { name }] of sheet.entries()) {
      const told = ordinary.counts[i]!;
      if (told < 9 || BY_WEIGHT.test(name)) continue; // or a mark that is only for the ear, or for a script
      const n = high_contrast.counts[i]!;
      await c.ok(n >= Math.min(told, 12), `${name}: looks chosen (${n} pixels, ${told} without)`);
      const lost = high_contrast.unread[i]!;
      await c.ok(
        !lost.length,
        `${name}: can be read${lost.length ? `, but for ${lost.join(', ')}` : ''}`,
      );
      await c.ok(ordinary.boxes[i] === high_contrast.boxes[i], `${name}: nothing moves`);
      if (ordinary.disabled[i]! >= 9)
        await c.ok(
          high_contrast.disabled[i]! >= 12,
          `${name}: disabled, it looks so (${high_contrast.disabled[i]} pixels)`,
        );
      const ring = high_contrast.rings[i];
      if (ring)
        await c.ok(
          ring[0]! >= 60 && ring[1]! < 3,
          `${name}: the ring of the focus is seen (${ring[0]} pixels) and crosses no letter (${ring[1]})`,
        );
    }
  }
}

const catalog = await served('catalog');
const [plain, contrast] = [await open(catalog, 'none'), await open(catalog, 'active')];
await Promise.all([drawn(plain), drawn(contrast)]);
await c.ok(!(await plain.evaluate(SETUP)), 'one page has the ordinary colours');
await c.ok(await contrast.evaluate(SETUP), 'one page has forced colours');
await look(
  plain,
  contrast,
  await plain.evaluate((more) => forced.samples(false, more), MORE),
  320,
  200,
);

const deck = pathToFileURL(path.join(ROOT, 'scripts/pack/sample-deck.html')).href;
const parts = await plain.evaluate(() => forced.samples(true, []));
const [page, forcedPage] = [await open(deck, 'none'), await open(deck, 'active')];
for (const one of [page, forcedPage]) {
  for (const sheet of ['parts.a3.css', 'schedule.css'])
    await one.addStyleTag({ path: path.join(ROOT, 'src/lib/layout', sheet) }); // the sample deck has neither
  await one.evaluate(SETUP);
}
await look(page, forcedPage, parts, 800, 600);

/* a chosen day of the month before, held */
await contrast.evaluate(`(() => {
  const it = UI.items.get('month-view');
  forced.draw([{ html: (it.render ?? it.stage)(UI.defaults(it)), n: 0, set: {} }], 800, 600);
})()`);
const day = contrast.locator('.ui-month-view__day[data-outside]').first();
await day.evaluate((e) => e.setAttribute('aria-pressed', 'true'));
await day.hover();
await contrast.mouse.down();
const [held] = await contrast.evaluate(() => forced.unread());
await contrast.mouse.up();
await c.ok(!held!.length, 'month-view: a chosen day of another month can be read while it is held');

/** How far the drawing in each box of a picture stands out from its ground, and its pixels. */
const standsOut = async (picture: string, boxes: Box[]) =>
  (await pictures.evaluate(`(${STANDS_OUT})(${JSON.stringify([picture, boxes])})`)) as {
    contrast: number;
    pixels: string;
  }[];

/** The pairs that look the same, of pictures of one thing in its states. */
const alike = async (kinds: [string, string][]) => {
  const same: string[] = [];
  for (const [i, [name, one]] of kinds.entries())
    for (const [other, two] of kinds.slice(i + 1)) {
      const args = JSON.stringify([one, two, 800, 600, 1]);
      const [n] = (await pictures.evaluate(`(${DIFFER})(${args})`)) as number[];
      if (n! < 12) same.push(`${name} and ${other} (${n} pixels)`);
    }
  return same;
};

/* a day outside a range, one between its ends, and an end */
await contrast.mouse.move(1, 1);
await contrast.evaluate(`(() => {
  const it = UI.items.get('inline-calendar');
  forced.draw([{ html: (it.render ?? it.stage)(UI.defaults(it)), n: 0, set: {} }], 800, 600);
})()`);
const range: [string, string][] = [];
for (const [name, set] of [
  ['a day outside', {}],
  ['a day between', { 'data-in': '' }],
  ['an end', { 'data-in': '', 'data-edge': 'start', 'aria-pressed': 'true' }],
] as const) {
  await contrast
    .locator('.ui-inline-calendar__day:not([data-today], [data-outside], [aria-pressed="true"])')
    .first()
    .evaluate((e, set) => {
      for (const [k, v] of Object.entries(set)) e.setAttribute(k, v);
    }, set);
  range.push([name, (await contrast.screenshot({ scale: 'css' })).toString('base64')]);
}
const one_look = await alike(range);
await c.ok(!one_look.length, `inline-calendar: a range has ends and days between ${one_look}`);

/* one day of the month as each of the four it can be: no two look the same */
for (const ground of ['page', 'recessed']) {
  await contrast.mouse.move(1, 1);
  await contrast.evaluate(`(() => {
    const it = UI.items.get('month-view');
    forced.draw([{ html: it.render({ ...UI.defaults(it), ground: '${ground}' }), n: 0, set: {} }], 800, 600);
  })()`);
  const kinds: [string, string][] = [];
  for (const chosen of [false, true])
    for (const today of [false, true]) {
      await contrast.locator('.ui-month-view__day[data-date="2026-12-16"]').evaluate(
        (e, [on, now]) => {
          for (const day of e.parentElement!.children) {
            day.setAttribute('aria-pressed', String(on && day === e));
            day.toggleAttribute('data-today', now && day === e);
            if (now && day === e) day.setAttribute('aria-current', 'date');
            else day.removeAttribute('aria-current');
          }
        },
        [chosen, today] as const,
      );
      const name = `${chosen ? 'chosen' : 'plain'}${today ? ', today' : ''}`;
      kinds.push([name, (await contrast.screenshot({ scale: 'css' })).toString('base64')]);
    }
  const same = await alike(kinds);
  await c.ok(!same.length, `month-view, ${ground}: no two kinds of day look the same ${same}`);
  if (ground === 'page') continue;
  /* the line over the chosen day and the one over the next day, between them and the week before */
  const over = (await contrast.evaluate(`(() => {
    const day = document.querySelector('.ui-month-view__day[data-date="2026-12-16"]'), before = document.querySelector('[data-date="2026-12-09"]').getBoundingClientRect();
    return [day, day.nextElementSibling].map((e) => { const r = e.getBoundingClientRect(); return { x: Math.ceil(r.x) + 2, y: Math.floor(before.bottom), width: Math.floor(r.width) - 4, height: Math.ceil(r.top) - Math.floor(before.bottom) }; });
  })()`)) as Box[];
  const lines = await standsOut(kinds.at(-1)![1], over);
  await c.ok(
    lines.every((l) => l.contrast >= 3),
    `month-view, ${ground}: the line between two weeks goes on over the chosen day ${lines.map((l) => l.contrast.toFixed(1))}`,
  );
}

const sheets = (...files: string[]) =>
  files.map((file) => fs.readFileSync(path.join(ROOT, 'src', file), 'utf8')).join('\n');
const VALUES = ['tokens/ui/tokens.raw.css', 'tokens/ui/tokens.semantic.css'];
const OF_A_DECK = ['layout', 'parts', 'parts.deck'].map((f) => `lib/layout/${f}.css`);
const PAGES: [string, string, typeof OURS][] = [
  ['parts.css', sheets(...VALUES, 'lib/ui/parts.css', 'lib/ui/topics/basics.css'), OURS],
  ['ui.css', sheets(...VALUES, 'lib/ui/ui.css', 'lib/ui/topics/basics.css'), OURS],
  ['a deck', sheets(...VALUES, ...OF_A_DECK), DECK],
  ['a deck with our parts', sheets(...VALUES, 'lib/ui/parts.css', ...OF_A_DECK), DECK],
];
const theirs = await open('about:blank', 'active');
for (const [sheet, css, ours] of PAGES)
  for (const colorScheme of ['light', 'dark'] as const) {
    await theirs.emulateMedia({ colorScheme, forcedColors: 'active' });
    const inside = ours.flatMap(([part, before, after]) =>
      THEIRS.map(([what, html]) => [`${what} in ${part}`, before + html + after] as const),
    );
    const same = [
      ...ours.map(([part, before, after]) => [`a drawing in ${part}`, before + DRAWN + after]),
      ...APART,
    ];
    const boxes = [...inside, ...same].map(
      ([, html]) => `<div class="own" style="padding: 8px">${html}</div>`,
    );
    await theirs.setContent(`<!doctype html><meta charset="utf-8"><meta name="color-scheme" content="light dark">
      <style>${STYLES} em { font-style: normal }</style><style>${css}
      * { transition: none !important }</style><div class="ui-page layout-page" style="display: grid; grid-template-columns: repeat(4, 1fr); width: auto; height: auto">${boxes.join('')}</div>`);
    const look_at = async () => {
      const boxes =
        (await theirs.evaluate(`[...document.querySelectorAll('[data-look]')].map((e) => {
        const r = (e.querySelector('svg') ?? e).getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
      })`)) as Box[];
      const picture = await theirs.screenshot({ scale: 'css' }); // a fullPage one has no forced colours
      return standsOut(picture.toString('base64'), boxes);
    };
    const chosen = await look_at();
    await theirs.evaluate(`(() => {
      for (const e of document.querySelectorAll('[aria-pressed]')) e.setAttribute('aria-pressed', 'false');
      for (const e of document.querySelectorAll('[aria-current]')) e.removeAttribute('aria-current');
      for (const e of document.querySelectorAll('[data-state]')) e.removeAttribute('data-state');
    })()`);
    const not = await look_at();
    for (const [i, [what]] of [...inside, ...same].entries()) {
      const where = `${sheet}, ${colorScheme}: ${what}`;
      const [now, before] = [chosen[i]!, not[i]!];
      if (i >= inside.length) await c.ok(now.pixels === before.pixels, `${where} stays as it is`);
      else
        await c.ok(
          now.contrast >= Math.min(before.contrast, 7),
          `${where} reads as well as in one that is not chosen (${now.contrast.toFixed(1)}:1, ${before.contrast.toFixed(1)}:1 there)`,
        );
    }
  }
await b.close();
process.exit(c.end() ? 0 : 1);
