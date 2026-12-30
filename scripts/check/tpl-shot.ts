// Screenshots of the template viewer (served). usage: node scripts/check/tpl-shot.ts [W H] [id[/frame] ...]
// Without ids: the overview. With ids: each opened at full size -> _check_shots/tpl_<W>_<id>_<frame>.png. Reports script
// errors and, for an opened template, what leaves the page or the content area.
// Passes with `errors: []`, "past the page 0" and "under a button or the page number: nothing"; past the content area 0
// too, except where the layout README allows it.
import fs from 'node:fs';
import path from 'node:path';
import { SHOTS as out, call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn } from './wait.ts';

fs.mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
const digits = (s: string | undefined) => !!s && /^\d+$/.test(s);
const [w, h] =
  args.length > 1 && digits(args[0]) ? [Number(args[0]), Number(args[1])] : [1920, 1080];
const ids = args.filter((a) => !digits(a));
const url = await served('templates');
// What lies under the previous and next buttons or the page number: text (by the box of its glyph lines) and painted boxes
// (a fill, a picture, a border). A backdrop is not content: the page-filling picture, its shade, a stage behind the page.
const UNDER = String.raw`() => { const page = document.querySelector('#open .layout-page'), P = page.getBoundingClientRect(), k = P.width / page.offsetWidth;
  const marks = [...page.querySelectorAll('.layout-nav, .layout-page-number')].filter(e => getComputedStyle(e).display !== 'none').map(e => {
    if (!e.classList.contains('layout-page-number')) return [e.dataset.dir || 'nav', e.getBoundingClientRect()];
    const r = document.createRange(); r.selectNodeContents(e); return ['number', r.getBoundingClientRect()]; });
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const found = new Set();
  page.querySelectorAll('.layout-bleed *, .layout-main *').forEach(e => {
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
    const rects = [];
    e.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); rects.push(...r.getClientRects()); } });
    const b = e.getBoundingClientRect();
    const painted = e.tagName === 'IMG' || cs.backgroundImage !== 'none' || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(cs['border' + d + 'Width']) > 0 && cs['border' + d + 'Style'] !== 'none');
    const backdrop = b.width * b.height >= 0.4 * P.width * P.height || (e.closest('.layout-bleed') && b.width >= 0.9 * P.width);
    if (painted && !backdrop && b.width && b.height) rects.push(b);
    for (const r of rects) for (const [name, m] of marks) if (hit(r, m)) found.add(name + ' <- ' + (typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase()));
  });
  return found.size ? [...found].slice(0, 6).join('; ') : 'nothing'; }`;
const OVER = String.raw`() => { const pgE = document.querySelector('#open .layout-page'), P = pgE.getBoundingClientRect(), k = P.width / pgE.offsetWidth, B = pgE.querySelector('.layout-body').getBoundingClientRect();
          let page = 0, body = 0; const who = [];
          pgE.querySelectorAll('.layout-body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
            const o = Math.max(r.right - P.right, r.bottom - P.bottom, P.left - r.left, P.top - r.top) / k; if (o > page) page = o;
            const ob = Math.max(r.right - B.right, r.bottom - B.bottom) / k; if (ob > body) { body = ob; if (ob > 1) who.push((e.className || e.tagName) + ' ' + Math.round(ob)); } });
          return 'past the page ' + Math.round(page) + ', past the content area ' + Math.round(body) + (who.length ? ' (' + who.slice(-2).join('; ') + ')' : ''); }`;
const b = await launch();
const pg = await b.newPage({ viewport: { width: w, height: h } });
const errs: string[] = [];
pg.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text());
});
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
/* The page icon (index.html's <link rel="icon">) is not a fault when its request is cancelled: Chrome asks for it
   late, and the reload between templates cancels it (net::ERR_ABORTED). Any other failed request still counts.
   A missing file is not caught here: the preview server answers every unknown address with the app page. */
pg.on('requestfailed', (r) => {
  const why = r.failure()?.errorText ?? '';
  const icon = r.resourceType() === 'other' && new URL(r.url()).pathname.endsWith('/logo.svg');
  if (!(icon && why === 'net::ERR_ABORTED'))
    errs.push('FAILED ' + r.url().split('/').pop() + ' ' + why);
});
await pg.goto(url);
await drawn(pg);
if (!ids.length) {
  await pg.screenshot({ path: path.join(out, `tpl_${w}_overview.png`), fullPage: true });
  console.log(
    'templates:',
    await pg.evaluate(
      "[...document.querySelectorAll('.tv-item')].map(e => e.dataset.id).join(' ')",
    ),
  );
}
for (const it of ids) {
  const tid = it.split('/')[0];
  await pg.goto(url + '#' + it);
  await pg.reload();
  await drawn(pg);
  const frame: string = await pg.evaluate(
    "document.querySelector('#open .layout-page').dataset.frame",
  );
  await pg.screenshot({ path: path.join(out, `tpl_${w}_${tid}_${frame}.png`) });
  const over: string = await pg.evaluate(call(OVER));
  const under: string = await pg.evaluate(call(UNDER));
  console.log(it, frame, '|', over, '| under a button or the page number:', under);
}
console.log('errors:', JSON.stringify(errs));
await b.close();
