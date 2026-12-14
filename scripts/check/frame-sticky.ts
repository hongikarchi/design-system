// The app frame's screen with a sticky header put first in it: the header stands at the screen's top edge (0) before
// and after the screen scrolls, and the next part follows it a role gap (--space-4) below. Measured on a live frame
// (no data-static) mounted over the served catalogue, which loads the real stylesheets, in the PC form at 1440 and the
// phone form (auto) at 390, with and without a top bar.
//   node scripts/check/frame-sticky.ts
import path from 'node:path';
import { SHOTS, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

const mount = (form: string, top: boolean): string => `(() => {
  document.querySelector('#probe-frame')?.remove();
  const host = document.createElement('div');
  host.id = 'probe-frame';
  host.style.cssText = 'position: fixed; inset: 0; z-index: 9999';
  host.innerHTML = '<div class="ui-app-frame" data-form="${form}" data-aside="none" data-rail="false">' +
    '<nav class="ui-app-frame__side" aria-label="곳">목록</nav>' +
    ${top ? `'<header class="ui-app-frame__top"><b>막대</b></header>' +` : ''}
    '<main class="ui-app-frame__screen"><header class="ui-sticky-header"><b class="ui-sticky-header__title">제목</b></header>' +
    Array.from({ length: 60 }, (_, i) => '<div>줄 ' + (i + 1) + '</div>').join('') + '</main></div>';
  document.body.append(host);
})()`;

const measure = `(() => {
  const screen = document.querySelector('#probe-frame .ui-app-frame__screen');
  const head = screen.querySelector('.ui-sticky-header');
  const gap = parseFloat(getComputedStyle(screen).rowGap);
  const at = () => {
    const s = screen.getBoundingClientRect(), h = head.getBoundingClientRect();
    return { top: Math.round(h.top - s.top), left: Math.round(h.left - s.left), right: Math.round(s.right - h.right) };
  };
  const before = at();
  const next = head.nextElementSibling.getBoundingClientRect();
  const follow = Math.round(next.top - head.getBoundingClientRect().bottom);
  screen.scrollTop = 300;
  const after = at();
  screen.scrollTop = 0;
  return { before, after, follow, gap };
})()`;

const b = await launch();
const errs: string[] = [];
const bad: string[] = [];
for (const [w, h, form] of [
  [1440, 900, 'pc'],
  [390, 844, 'auto'],
] as const) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(await served('catalog'));
  await drawn(pg);
  for (const top of [false, true]) {
    await pg.evaluate(mount(form, top));
    await settled(pg);
    const r = (await pg.evaluate(measure)) as {
      before: { top: number; left: number; right: number };
      after: { top: number; left: number; right: number };
      follow: number;
      gap: number;
    };
    const label = `${w} ${form} ${top ? 'with' : 'without'} a top bar`;
    console.log(`${label}: ${JSON.stringify(r)}`);
    if (r.before.top !== 0)
      bad.push(`${label}: the header starts ${r.before.top} below the screen's top`);
    if (r.after.top !== 0)
      bad.push(`${label}: scrolled, the header sticks ${r.after.top} below the screen's top`);
    if (r.before.left !== 0 || r.before.right !== 0)
      bad.push(
        `${label}: the header leaves ${r.before.left} / ${r.before.right} at the screen's sides`,
      );
    if (r.follow !== r.gap)
      bad.push(`${label}: the next part follows ${r.follow} below, not ${r.gap}`);
    await pg.screenshot({
      path: path.join(SHOTS, `frame-sticky_${w}_${top ? 'top' : 'no-top'}.png`),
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
