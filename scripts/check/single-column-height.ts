// The single-column frame with a short screen in it (the sign-in sample of the login topic) is no taller than the
// window, so the page shows no scroll bar, and the column still starts --_top of the window's height down (12% in the
// PC form, 6% in the phone form). Measured on a live frame (no data-static) that takes the whole served catalogue
// page, which loads the real stylesheets, at 1440 x 900 and 390 x 844 in the auto form, without and with a banner over
// the column: the column then starts as far under the banner. On a screen after signing in, a long name at the end of
// the logo's row is cut, the logo keeps its size, and the button beside the name is whole, at the column's edge, and
// can be pressed. Beside a wide logo the name keeps some width and the button its place: the logo gives way.
// The wide logo is five times as wide as high, six times at 390, four at 320.
//   node scripts/check/single-column-height.ts
import path from 'node:path';
import { SHOTS, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

const mount = (banner: boolean): string => `(() => {
  const sample = document.querySelector('.ui-single-column-frame .ui-single-column-frame__column');
  if (!sample) return false;
  const frame = document.createElement('div');
  frame.className = 'ui-single-column-frame';
  frame.dataset.form = 'auto';
  frame.innerHTML = ${banner ? `'<div class="ui-single-column-frame__banner"><div class="ui-banner"><p class="ui-banner__text"><b>알림</b></p></div></div>' + ` : ''}'<main class="ui-single-column-frame__column">' + sample.innerHTML + '</main>';
  for (const el of [document.documentElement, document.body])
    el.style.cssText = 'margin: 0; padding: 0; height: auto; min-height: 0; overflow: visible';
  document.body.replaceChildren(frame);
  return true;
})()`;

const measure = `(() => {
  const frame = document.querySelector('.ui-single-column-frame');
  const column = frame.querySelector('.ui-single-column-frame__column');
  const banner = frame.querySelector('.ui-single-column-frame__banner');
  const top = parseFloat(getComputedStyle(frame).getPropertyValue('--_top'));
  return {
    page: document.documentElement.scrollHeight,
    window: innerHeight,
    frameTop: Math.round(frame.getBoundingClientRect().top),
    banner: banner ? Math.round(banner.getBoundingClientRect().height) : 0,
    columnTop: Math.round(
      column.getBoundingClientRect().top - (banner ? banner.getBoundingClientRect().bottom : 0),
    ),
    wanted: Math.round(top * innerHeight),
  };
})()`;

/** the sample of a screen after signing in, live, with a long name and a logo so many times as wide as high */
const signedIn = (wide: number) => `(() => {
  const sample = document.querySelector('.ui-single-column-frame__top');
  if (!sample) return null;
  const frame = document.createElement('div');
  frame.className = 'ui-single-column-frame';
  frame.dataset.form = 'auto';
  frame.innerHTML = '<main class="ui-single-column-frame__column">' + sample.parentElement.innerHTML + '</main>';
  document.body.replaceChildren(frame);
  const [mark, name, button, column] = ['__logo > *', '__name', '__account > .ui-button', '__heading'].map((part) =>
    frame.querySelector('.ui-single-column-frame' + part),
  );
  mark.setAttribute('viewBox', '0 0 ' + 44 * ${wide} + ' 44');
  name.textContent = '이름이 아주 길어서 한 줄에 다 들어가지 않는 사람, 설계 담당';
  const [m, b, c] = [mark, button, column].map((el) => el.getBoundingClientRect());
  return {
    logo: m.width + ' x ' + m.height,
    size: getComputedStyle(mark).getPropertyValue('--size-logo').trim(),
    name: name.clientWidth,
    cut: name.scrollWidth > name.clientWidth,
    past: Math.round(b.right - c.right),
    pressed: button.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)),
  };
})()`;

const b = await launch();
const errs: string[] = [];
const bad: string[] = [];
for (const [w, wide] of [
  [1440, 1],
  [1440, 5],
  [390, 1],
  [390, 6],
  [320, 4],
] as const) {
  const pg = await b.newPage({ viewport: { width: w, height: 900 } });
  await pg.goto(await served('catalog', '?topic=login'));
  await drawn(pg);
  const top = (await pg.evaluate(signedIn(wide))) as {
    logo: string;
    size: string;
    name: number;
    cut: boolean;
    past: number;
    pressed: boolean;
  } | null;
  console.log(`${w} signed in, a logo ${wide} to 1: ${JSON.stringify(top)}`);
  const side = parseFloat(top?.size ?? '');
  if (!top?.cut || top.name < 48 || top.past || !top.pressed)
    bad.push(`${w}: a logo ${wide} to 1 squeezes the name or the button beside it`);
  if (wide === 1 && top?.logo !== `${side} x ${side}`)
    bad.push(`${w}: a long name squeezes the logo`);
  await pg.close();
}
for (const [w, h] of [
  [1440, 900],
  [390, 844],
] as const) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(await served('catalog', '?topic=login'));
  await drawn(pg);
  for (const banner of [false, true]) {
    const label = `${w}${banner ? ' with a banner' : ''}`;
    if (!(await pg.evaluate(mount(banner)))) {
      bad.push(`${label}: no single-column frame sample on the login topic`);
      break;
    }
    await settled(pg);
    const r = (await pg.evaluate(measure)) as {
      page: number;
      window: number;
      frameTop: number;
      banner: number;
      columnTop: number;
      wanted: number;
    };
    console.log(`${label} x ${h}: ${JSON.stringify(r)}`);
    if (r.page > r.window)
      bad.push(`${label}: the page is ${r.page} high in a ${r.window} window, so it scrolls`);
    if (r.frameTop !== 0)
      bad.push(`${label}: the frame starts ${r.frameTop} below the window's top`);
    if (banner && !r.banner) bad.push(`${label}: the banner has no height`);
    if (Math.abs(r.columnTop - r.wanted) > 1)
      bad.push(`${label}: the column starts ${r.columnTop} down, not ${r.wanted}`);
    await pg.screenshot({
      path: path.join(SHOTS, `single-column-height_${w}${banner ? '_banner' : ''}.png`),
    });
  }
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
