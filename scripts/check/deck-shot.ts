// Checks a page made with Layout.deck (src/lib/layout/deck.ts): a run of template pages shown one at a time.
// usage: node scripts/check/deck-shot.ts <page.html, from the repository root> [W H] [--allow-under N]
//        [--pictures <content.json>[#<key>]]
// Every page is shown, shot to _check_shots/deck_<W>_<n>_<id>.png and measured: what leaves the page or the content
// area, what lies under the previous and next buttons or the page number, pictures that did not load, text cut by its
// box. Then the presses: next, back, a step of the step bar, the first data-go inside a page, a picture opened and closed
// with Escape, a picture with others paged by the arrow key, the arrow keys. With --pictures, every picture the content
// file lists (json[key], default "pictures": an object or a list of entries with a file or src) must be reachable from the
// page: on a page, or among the pictures an opened picture pages through. Compared by file name. Ends with OK when
// nothing is wrong.
// Past the content area is allowed where the layout README allows it (the 16:9 line under a page, legend, side panel):
// up to 66 px; --allow-under raises or lowers that.
// Pressed too: the mark, and an address with a page's name.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { call, launch, ROOT, SHOTS } from './edge.ts';

const root = ROOT;
const out = SHOTS;
fs.mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
let allow = 66;
if (args.includes('--allow-under')) {
  const i = args.indexOf('--allow-under');
  allow = parseInt(args[i + 1]!, 10);
  args.splice(i, 2);
}
let pictures: string | null = null;
if (args.includes('--pictures')) {
  const i = args.indexOf('--pictures');
  pictures = args[i + 1]!;
  args.splice(i, 2);
}
const pagePath = args[0]!;
const [w, h] = args.length > 2 ? [parseInt(args[1]!, 10), parseInt(args[2]!, 10)] : [1920, 1080];
const url = pathToFileURL(path.resolve(root, pagePath)).href;
const CUR = '.layout-deck__cell[data-state="current"]';
const MEASURE = String.raw`() => { const cell = document.querySelector('.layout-deck__cell[data-state="current"]'), page = cell.querySelector('.layout-page');
  const P = page.getBoundingClientRect(), k = P.width / page.offsetWidth, B = page.querySelector('.layout-body').getBoundingClientRect();
  let past = 0, body = 0; const who = [];
  page.querySelectorAll('.layout-body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    const o = Math.max(r.right - P.right, r.bottom - P.bottom, P.left - r.left, P.top - r.top) / k; if (o > past) past = o;
    const ob = Math.max(r.right - B.right, r.bottom - B.bottom) / k; if (ob > body) { body = ob; if (ob > 1) who.push((typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase()) + ' ' + Math.round(ob)); } });
  const marks = [...page.querySelectorAll('.layout-nav, .layout-page-number')].filter(e => getComputedStyle(e).display !== 'none').map(e => {
    if (!e.classList.contains('layout-page-number')) return [e.dataset.dir || 'nav', e.getBoundingClientRect()];
    const r = document.createRange(); r.selectNodeContents(e); return ['number', r.getBoundingClientRect()]; });
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const under = new Set(), cut = new Set();
  page.querySelectorAll('.layout-bleed *, .layout-main *').forEach(e => {
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
    const rects = [], name = typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase();
    e.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); rects.push(...r.getClientRects()); } });
    if (rects.length && cs.overflow !== 'visible' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) cut.add(name + ' "' + e.textContent.trim().slice(0, 16) + '"');
    const b = e.getBoundingClientRect();
    const painted = e.tagName === 'IMG' || cs.backgroundImage !== 'none' || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(cs['border' + d + 'Width']) > 0 && cs['border' + d + 'Style'] !== 'none');
    const backdrop = b.width * b.height >= 0.4 * P.width * P.height || (e.closest('.layout-bleed') && b.width >= 0.9 * P.width);
    if (painted && !backdrop && b.width && b.height) rects.push(b);
    for (const r of rects) for (const [m, box] of marks) if (hit(r, box)) under.add(m + ' <- ' + name);
  });
  const broken = [...page.querySelectorAll('img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src').split('/').pop());
  return { id: cell.id, template: page.dataset.template, past: Math.round(past), body: Math.round(body), who: who.slice(-2).join('; '),
    under: [...under].slice(0, 6).join('; '), cut: [...cut].slice(0, 6).join('; '), broken: broken.join(' ') }; }`;
const REACH = String.raw`() => { const s = [];
          document.querySelectorAll('.layout-deck__cell .layout-picture').forEach(b => { const i = b.querySelector('img'); if (i) s.push(i.getAttribute('src'));
            try { JSON.parse(b.dataset.more || '[]').forEach(m => s.push(m.src)); } catch (e) {} });
          return s.map(x => x.split('/').pop()); }`;

type Measure = {
  id: string;
  template: string;
  past: number;
  body: number;
  who: string;
  under: string;
  cut: string;
  broken: string;
};

const b = await launch();
const pg = await b.newPage({ viewport: { width: w, height: h } });
const errs: string[] = [];
const bad: string[] = [];
pg.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text());
});
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e.message ?? e)));
pg.on('requestfailed', (r) => errs.push('FAILED ' + r.url().split('/').pop()));
await pg.goto(url);
await pg.evaluate('document.fonts.ready');
await pg.waitForTimeout(1500);
const ids = (await pg.evaluate(
  "[...document.querySelectorAll('.layout-deck__cell')].map(c => c.id)",
)) as string[];
const cur = async (): Promise<string> =>
  (await pg.evaluate(`document.querySelector('${CUR}').id`)) as string;
await pg.keyboard.press('Home');
for (const [i, cid] of ids.entries()) {
  await pg.waitForTimeout(350);
  await pg.screenshot({
    path: path.join(out, `deck_${w}_${String(i + 1).padStart(2, '0')}_${cid}.png`),
  });
  const m = (await pg.evaluate(call(MEASURE))) as Measure;
  const line =
    `${String(i + 1).padStart(2)} ${String(m.id).padEnd(5)} ${String(m.template).padEnd(12)} | past the page ${m.past}, past the content area ${m.body}` +
    (m.who ? ` (${m.who})` : '') +
    ` | under a button or the page number: ${m.under || 'nothing'}` +
    (m.cut ? ` | cut text: ${m.cut}` : '') +
    (m.broken ? ` | pictures not loaded: ${m.broken}` : '');
  console.log(line);
  if (m.id !== cid || m.past > 0 || m.body > allow || m.under || m.cut || m.broken) bad.push(cid);
  await pg.keyboard.press('ArrowRight');
}
// the presses
function step(name: string, ok: boolean): void {
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
  if (!ok) bad.push(name);
}
await pg.keyboard.press('Home');
step('Home shows the first page', (await cur()) === ids[0]);
if (ids.length > 1) {
  await pg.click(`${CUR} .layout-nav[data-dir=next]`);
  step('next button', (await cur()) === ids[1]);
  await pg.click(`${CUR} .layout-nav[data-dir=back]`);
  step('back button', (await cur()) === ids[0]);
  await pg.click(`${CUR} .layout-steps__item[data-go='${ids.at(-1)}']`);
  step('a step of the step bar', (await cur()) === ids.at(-1));
  await pg.keyboard.press('ArrowLeft');
  step('arrow key back', (await cur()) === ids.at(-2));
  await pg.click(`${CUR} .layout-brand`);
  step('the mark leads to the first page', (await cur()) === ids[0]);
  await pg.goto(url + '#' + ids[1]);
  await pg.reload();
  await pg.waitForTimeout(600);
  step('the address opens its page', (await cur()) === ids[1]);
}
for (const cid of ids) {
  // the first link inside a page's content
  await pg.evaluate(`location.hash = '${cid}'`);
  await pg.waitForTimeout(150);
  const go = await pg.$(`${CUR} .layout-body [data-go]`);
  if (go) {
    const want = await go.getAttribute('data-go');
    await go.click();
    step(`a link inside page ${cid} leads to ${want}`, (await cur()) === want);
    break;
  }
}
for (const cid of ids) {
  // the first picture that opens
  await pg.evaluate(`location.hash = '${cid}'`);
  await pg.waitForTimeout(150);
  const pic = await pg.$(`${CUR} .layout-picture img`);
  if (pic) {
    await pic.click();
    await pg.waitForTimeout(200);
    step(
      `a picture on page ${cid} opens whole`,
      (await pg.evaluate(
        "(() => { const v = document.querySelector('.layout-viewer'); return !!v && !v.hidden && !!v.querySelector('img').naturalWidth; })()",
      )) as boolean,
    );
    await pg.screenshot({ path: path.join(out, `deck_${w}_viewer.png`) });
    await pg.keyboard.press('Escape');
    step(
      'Escape closes it',
      (await pg.evaluate("document.querySelector('.layout-viewer').hidden")) as boolean,
    );
    break;
  }
}
for (const cid of ids) {
  // the first picture that has others to page through
  await pg.evaluate(`location.hash = '${cid}'`);
  await pg.waitForTimeout(150);
  const pic = await pg.$(
    `${CUR} .layout-picture[data-more] img, ${CUR} .layout-picture[data-set] img`,
  );
  if (pic) {
    await pic.click();
    await pg.waitForTimeout(200);
    const one = (await pg.evaluate(
      "[document.querySelector('.layout-viewer img').src, document.querySelector('.layout-viewer__count').textContent]",
    )) as [string, string];
    await pg.keyboard.press('ArrowRight');
    await pg.waitForTimeout(200);
    const two = (await pg.evaluate(
      "[document.querySelector('.layout-viewer img').src, document.querySelector('.layout-viewer__count').textContent]",
    )) as [string, string];
    step(
      `on page ${cid} the arrow key pages to the next picture (${one[1]} -> ${two[1]})`,
      one[0] !== two[0] && one[1].startsWith('1 /') && two[1].startsWith('2 /'),
    );
    await pg.keyboard.press('Escape');
    step(
      'Escape returns to the page',
      ((await pg.evaluate("document.querySelector('.layout-viewer').hidden")) as boolean) &&
        (await cur()) === cid,
    );
    break;
  }
}
if (pictures) {
  // every picture of the content file reachable
  const hash = pictures.indexOf('#');
  const file = hash < 0 ? pictures : pictures.slice(0, hash);
  const key = hash < 0 ? '' : pictures.slice(hash + 1);
  type Entry = { file?: unknown; src?: unknown };
  const data = (
    JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) as Record<
      string,
      Entry[] | Record<string, Entry>
    >
  )[key || 'pictures']!;
  const listed: [string, Entry][] = Array.isArray(data)
    ? data.map((v, k) => [String(k), v])
    : Object.entries(data);
  const name = (s: unknown): string =>
    String(s ?? 'None')
      .replaceAll('\\', '/')
      .split('/')
      .pop()!;
  const reach = new Set((await pg.evaluate(call(REACH))) as string[]);
  const missing = listed.filter(([, v]) => !reach.has(name(v.file || v.src))).map(([k]) => k);
  console.log(
    `pictures reachable: ${listed.length - missing.length} of ${listed.length}` +
      (missing.length ? ` (missing: ${missing.slice(0, 8).join(', ')})` : ''),
  );
  if (missing.length) bad.push('pictures not reachable');
}
console.log('errors:', JSON.stringify(errs));
console.log(
  !errs.length && !bad.length
    ? 'OK'
    : 'FAIL: ' + [...new Set(bad)].join(', ') + (errs.length ? '; script errors' : ''),
);
await b.close();
process.exit(!errs.length && !bad.length ? 0 : 1);
