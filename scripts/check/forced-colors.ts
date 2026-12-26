// What is chosen, on or current in Windows' high contrast (forced-colors: active), where the system's few colours take
// the place of ours and shadows are dropped (#500). Every sample of the catalogue is drawn twice, in an ordinary page and
// in one with forced colours: each element that carries a mark of state (MARKS), as it is and with the mark taken off.
// Where the ordinary look tells the two apart, the forced one has to as well; the weight of the text is set aside, since
// a word a little bolder is not told from its neighbours. The text of what is marked can be read on its ground, and
// everything stands where it stands in the ordinary look. The parts of a deck are drawn on the page of a deck opened from
// disk, which has its own stylesheets.
//   node scripts/check/forced-colors.ts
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

/** Parts that say it with bold text (700 beside 400), in high contrast as well: the row a list of pairs dwells on. */
const BY_WEIGHT = /^pairs:/;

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
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; font-weight: 400 !important }';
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
      [...x.childNodes].some((t) => t.nodeType === 3 && t.data.trim()) && x.checkVisibility() && contrast(x) < 3).map((x) => x.textContent.trim().slice(0, 20))),
    /* with it what says the same inside it, and the state a sample's frame repeats around it */
    unmark: () => cells.forEach(({ cell, e }) => {
      const frames = [...cell.querySelectorAll('[data-state=selected]')].filter((x) => x.contains(e));
      [...frames, e, ...e.querySelectorAll('[aria-current=step]')].forEach(unmark);
    }),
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

interface Sample {
  html: string;
  n: number;
  set: Record<string, string>;
  name: string;
}
interface Sheet {
  samples(layout: boolean, more: typeof MORE): Sample[];
  draw(samples: Sample[], wide: number, high: number): void;
  boxes(): string[];
  unread(): string[][];
  unmark(): void;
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
        await page.evaluate(() => forced.unmark());
        const args = [on, await shot(), wide, high, sheet.length];
        const counts = (await pictures.evaluate(
          `(${DIFFER})(${JSON.stringify(args)})`,
        )) as number[];
        return { boxes, unread, counts };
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
await b.close();
process.exit(c.end() ? 0 : 1);
