// Right-panel preview at rest: every drawing item opens fitted (not zoomed) and every text and
// data-mark shape of its sheet lies inside the preview box. Then "크게" and "실제 크기" give a
// zoomed, scrolling preview.
// "맞춤" fits it again, and each drawing description is one short line.
//   node scripts/check/pv-fit-probe.ts [--size 1600x900]
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SHOTS, call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

const { values: a } = parseArgs({ options: { size: { type: 'string', default: '1600x900' } } });
const [w, h] = a.size.split('x').map(Number) as [number, number];

const JS = String.raw`
(id) => {
  const pv = document.querySelector('#pv'), svg = pv && pv.querySelector('svg.draw-sheet');
  if (!svg) return [id + ' no sheet in the preview'];
  const bad = [];
  if (svg.classList.contains('draw-sheet--zoomed')) bad.push(id + ' opens zoomed');
  const b = pv.getBoundingClientRect();
  const out = r => r.width && (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5);
  svg.querySelectorAll('text').forEach(t => { if (t.closest('svg') === svg && out(t.getBoundingClientRect())) bad.push(id + ' text "' + t.textContent.trim().slice(0, 12) + '" outside the preview'); });
  svg.querySelectorAll('[data-mark] :is(path,circle,rect,line,polygon,polyline,ellipse)').forEach(s => {
    if (s.closest('defs, pattern') || s.closest('svg') !== svg) return;
    if (out(s.getBoundingClientRect())) bad.push(id + ' shape ' + s.getAttribute('class') + ' outside the preview');
  });
  const note = pv.querySelector('.zoom-note');
  if (!note || !/^×/.test(note.textContent)) bad.push(id + ' no fitted zoom note');
  return [...new Set(bad)];
}
`;

const br = await launch();
const page = await br.newPage({ viewport: { width: w, height: h } });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(await served('catalog', '?visit=link&topic=sys:drawing'));
await drawn(page);
const ids: string[] = await page.evaluate(
  "[...UI.items.values()].filter(i => i.system === 'drawing').map(i => i.id)",
);
let bad: string[] = [];
// the description is one plain line: one sentence, short, no measurements (those are in the 값 rows)
const uses: [string, string][] = await page.evaluate(
  "[...UI.items.values()].filter(i => i.system === 'drawing').map(i => [i.id, i.use || ''])",
);
for (const [i, u] of uses) {
  // length in code points, as Python counts it
  if ([...u].length > 60 || u.split('.').length - 1 > 1 || /\d\s*(mm|px|%)/.test(u))
    bad.push(`${i} description is not one short line: ${u}`);
}
for (const i of ids) {
  await page.evaluate(`UI.goto('${i}')`);
  await settled(page);
  bad = bad.concat(await page.evaluate(call(JS, i)));
}
await page.evaluate("UI.goto('title-block')");
await settled(page);
await page.screenshot({ path: path.join(SHOTS, `pv_fit_title-block_${w}.png`) });
await page.click('#pvZoom [data-value="big"]');
await settled(page);
const z = await page.getAttribute('#pv svg.draw-sheet', 'data-zoom');
if (!z || parseFloat(z) <= 1) bad.push('크게 does not zoom');
await page.click('#pvZoom [data-value="actual"]');
await settled(page);
if ((await page.getAttribute('#pv svg.draw-sheet', 'data-zoom')) !== '1')
  bad.push('실제 크기 is not 1');
await page.click('#pvZoom [data-value="fit"]');
await settled(page);
if (await page.locator('#pv svg.draw-sheet--zoomed').count())
  bad.push('맞춤 does not return to the fitted preview');
await br.close();
console.log('items:', ids.length);
for (const b of bad) console.log('  ', b);
console.log('errors:', JSON.stringify(errs));
console.log(!bad.length && !errs.length ? 'OK' : `${bad.length + errs.length} problem(s)`);
