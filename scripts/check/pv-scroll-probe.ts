// Preview scroll: sheet-frame on A1 (and true size) overflows the preview; scrolled fully left and
// up, the sheet's left and top edges must be inside the preview box. Passes when both edges are `true`.
//   node scripts/check/pv-scroll-probe.ts
import path from 'node:path';
import type { Page } from 'playwright';
import { SHOTS as OUT, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

async function edges(page: Page): Promise<string> {
  await page.evaluate(
    "const pv = document.querySelector('#pv'); pv.scrollLeft = 0; pv.scrollTop = 0;",
  );
  await settled(page);
  const r =
    await page.evaluate(`(() => { const pv = document.querySelector('#pv').getBoundingClientRect(),
      s = document.querySelector('#pv svg.draw-sheet').getBoundingClientRect();
      return { leftOk: s.left >= pv.left - 0.5, topOk: s.top >= pv.top - 0.5, sheetW: Math.round(s.width), pvW: Math.round(pv.width), st: Math.round(s.top), pt: Math.round(pv.top), sh: Math.round(s.height), ph: Math.round(pv.height), kids: [...document.querySelector('#pv').children].map(k => k.tagName + '.' + k.getAttribute('class')).join(' '), cs: getComputedStyle(document.querySelector('#pv')).cssText.length, pi: getComputedStyle(document.querySelector('#pv')).placeItems, disp: getComputedStyle(document.querySelector('#pv')).display }; })()`);
  return JSON.stringify(r);
}

const b = await launch();
const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(await served('catalog', '?visit=link&topic=frames'));
await drawn(page);
await page.evaluate("UI.goto('sheet-frame')");
await settled(page);
const sel = page
  .locator("#insp select[data-prop='paper'], #insp [data-prop='paper'] [data-value='a1']")
  .first();
if ((await sel.evaluate((e) => e.tagName)) === 'SELECT') await sel.selectOption('a1');
else await sel.click();
await settled(page);
await page.click('#pvZoom [data-value="big"]');
await settled(page);
console.log('a1:', await edges(page));
await page.screenshot({ path: path.join(OUT, 'pv_a1_1600.png') });
await page.click('#pvZoom [data-value="actual"]');
await settled(page);
console.log('a1 true size:', await edges(page));
console.log('errors:', JSON.stringify(errs));
await b.close();
