// The single-column frame with a short screen in it (the sign-in sample of the login topic) is no taller than the
// window, so the page shows no scroll bar, and the column still starts --_top of the window's height down (12% in the
// PC form, 6% in the phone form). Measured on a live frame (no data-static) that takes the whole served catalogue
// page, which loads the real stylesheets, at 1440 x 900 and 390 x 844 in the auto form.
//   node scripts/check/single-column-height.ts
import path from 'node:path';
import { SHOTS, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

const mount = `(() => {
  const sample = document.querySelector('.ui-single-column-frame[data-static] .ui-single-column-frame__column');
  if (!sample) return false;
  const frame = document.createElement('div');
  frame.className = 'ui-single-column-frame';
  frame.dataset.form = 'auto';
  frame.innerHTML = '<main class="ui-single-column-frame__column">' + sample.innerHTML + '</main>';
  for (const el of [document.documentElement, document.body])
    el.style.cssText = 'margin: 0; padding: 0; height: auto; min-height: 0; overflow: visible';
  document.body.replaceChildren(frame);
  return true;
})()`;

const measure = `(() => {
  const frame = document.querySelector('.ui-single-column-frame');
  const column = frame.querySelector('.ui-single-column-frame__column');
  const top = parseFloat(getComputedStyle(frame).getPropertyValue('--_top'));
  return {
    page: document.documentElement.scrollHeight,
    window: innerHeight,
    frameTop: Math.round(frame.getBoundingClientRect().top),
    columnTop: Math.round(column.getBoundingClientRect().top),
    wanted: Math.round(top * innerHeight),
  };
})()`;

const b = await launch();
const errs: string[] = [];
const bad: string[] = [];
for (const [w, h] of [
  [1440, 900],
  [390, 844],
] as const) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(await served('catalog', '?topic=login'));
  await drawn(pg);
  if (!(await pg.evaluate(mount))) {
    bad.push(`${w}: no single-column frame sample on the login topic`);
    await pg.close();
    continue;
  }
  await settled(pg);
  const r = (await pg.evaluate(measure)) as {
    page: number;
    window: number;
    frameTop: number;
    columnTop: number;
    wanted: number;
  };
  console.log(`${w} x ${h}: ${JSON.stringify(r)}`);
  if (r.page > r.window)
    bad.push(`${w}: the page is ${r.page} high in a ${r.window} window, so it scrolls`);
  if (r.frameTop !== 0) bad.push(`${w}: the frame starts ${r.frameTop} below the window's top`);
  if (Math.abs(r.columnTop - r.wanted) > 1)
    bad.push(`${w}: the column starts ${r.columnTop} down, not ${r.wanted}`);
  await pg.screenshot({ path: path.join(SHOTS, `single-column-height_${w}.png`) });
  await pg.close();
}
await b.close();
for (const line of bad) console.log('FAIL ' + line);
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
console.log(
  bad.length || errs.length
    ? `FAIL ${bad.length} measurements, ${errs.length} script errors`
    : 'OK',
);
process.exit(bad.length || errs.length ? 1 : 0);
