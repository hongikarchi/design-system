// The app frame's screen with a sticky header put first in it: the header stands at the screen's top edge (0) before
// and after the screen scrolls, and the next part follows it a role gap (--space-4) below. Measured on a live frame
// (no data-static) mounted over the served catalogue, which loads the real stylesheets, in the PC form at 1440 and the
// phone form (auto) at 390, with and without a top bar.
// A sticky header put right in the screen, the side column or the aside has the colour of that column, light and dark,
// and lies on the edges of that column.
// Then what a page places by the roles --screen-pad-top and --screen-pad, in every part that writes them: a row pulled
// over the inner margin and stuck lies on the scroller's edges, at its sides and, scrolled, at its top, or right under
// the head that already stays there. So does a tab row that stays (top-tabs, place=sticky), and such a row right under
// it. And a full-bleed screen: it holds still, and what is last in it, whatever floats
// after it, reaches the screen's edges and scrolls; on a window too low for what stands above it, the screen scrolls.
// First in the side column or the aside, the header lies on that column's edges before and after scrolling.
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

const row =
  '<div data-stay style="position: sticky; top: calc(-1 * var(--screen-pad-top)); margin-inline: calc(-1 * var(--screen-pad))">머리</div>' +
  '<div>줄</div>'.repeat(80);
const panel = (rest: string): string =>
  `<section class="ui-detail-panel"${rest}<div class="ui-detail-panel__body"><div>${row}</div></div></section>`;
const pinned = panel(' data-foot="pinned">');
const panelHead = '<header class="ui-detail-panel__head">어디</header>';
const header =
  '<header class="ui-sticky-header"><b class="ui-sticky-header__title">제목</b></header>';
const tabs = (mark = '', type = 'underline'): string =>
  `<div class="ui-top-tabs"${mark} data-type="${type}" data-panel="none" data-place="sticky"><div class="ui-top-tabs__list" role="tablist"><button type="button" role="tab" aria-selected="true">개요</button><button type="button" role="tab" aria-selected="false">파일</button></div></div>`;
const lines = `<div>${'<div>줄</div>'.repeat(80)}</div>`;
const split = (body: string): string =>
  `<div class="ui-split-view" data-panes="one" data-form="auto"><section class="ui-split-view__pane" data-side="start"><div class="ui-split-view__body">${body}</div></section></div>`;
const floats =
  '<div class="ui-modal ui-layer" role="dialog">창</div><div class="ui-modal__scrim"></div><p class="ui-vh">알림</p>';
interface Place {
  name: string;
  /** what stands in the screen */
  screen: string;
  /** the part that scrolls */
  scroller: string;
  /** what already stays at its top */
  under?: string;
  bleed?: boolean;
  /** the columns beside the screen are not shown in the phone form */
  pcOnly?: boolean;
}
const screenPart = '.ui-app-frame__screen';
const places: Place[] = [
  { name: 'the screen', screen: `<div>${row}</div>`, scroller: screenPart },
  {
    name: 'the screen under a sticky header',
    screen: `${header}<div>${row}</div>`,
    scroller: screenPart,
    under: '.ui-sticky-header',
  },
  {
    name: 'the side column',
    screen: `</main><nav class="ui-app-frame__side"><div>${row}</div></nav><main>`,
    scroller: '.ui-app-frame__side',
    pcOnly: true,
  },
  {
    name: 'the aside',
    screen: `</main><aside class="ui-app-frame__aside"><div>${row}</div></aside><main>`,
    scroller: '.ui-app-frame__aside',
    pcOnly: true,
  },
  ...(['side', 'aside'] as const).flatMap((column): Place[] => {
    const within = (html: string): string =>
      `</main><div class="ui-app-frame__${column}">${html}</div><main>`;
    const scroller = `.ui-app-frame__${column}`;
    return [
      {
        name: `the ${column}, a sticky header`,
        screen: within(header.replace('<header', '<header data-stay') + lines),
        scroller,
        pcOnly: true,
      },
      {
        name: `the ${column} under a sticky header`,
        screen: within(`${header}<div>${row}</div>`),
        scroller,
        under: `${scroller} .ui-sticky-header`,
        pcOnly: true,
      },
    ];
  }),
  { name: 'a pane', screen: split(`<div>${row}</div>`), scroller: '.ui-split-view__body' },
  { name: 'the screen, a tab row', screen: tabs(' data-stay') + lines, scroller: screenPart },
  {
    name: 'the screen, a tab row under a sticky header',
    screen: header + tabs(' data-stay') + lines,
    scroller: screenPart,
    under: '.ui-sticky-header',
  },
  {
    name: 'the screen under a tab row',
    screen: `${tabs()}<div>${row}</div>`,
    scroller: screenPart,
    under: '.ui-top-tabs',
  },
  {
    name: 'the screen under a boxed tab row and a sticky header',
    screen: `${header}${tabs('', 'boxed')}<div>${row}</div>`,
    scroller: screenPart,
    under: '.ui-top-tabs',
  },
  {
    name: 'a pane, a tab row',
    screen: split(tabs(' data-stay') + lines),
    scroller: '.ui-split-view__body',
  },
  {
    name: 'a pane under a tab row',
    screen: split(`${tabs()}<div>${row}</div>`),
    scroller: '.ui-split-view__body',
    under: '.ui-top-tabs',
  },
  { name: 'a detail panel', screen: panel('>'), scroller: screenPart },
  {
    name: 'a detail panel under its head',
    screen: panel(`>${panelHead}`),
    scroller: screenPart,
    under: '.ui-detail-panel__head',
  },
  { name: 'a pinned detail panel', screen: pinned, scroller: '.ui-detail-panel__body' },
  { name: 'a pinned panel in a pane', screen: split(pinned), scroller: '.ui-detail-panel__body' },
  {
    name: 'a full-bleed screen',
    screen: `${header}<div data-last>${row}</div>`,
    scroller: '[data-last]',
    bleed: true,
  },
  {
    name: 'a full-bleed screen after a tab row',
    screen: `${tabs()}<div data-last>${row}</div>`,
    scroller: '[data-last]',
    bleed: true,
  },
  {
    name: 'a full-bleed screen under a dialog',
    screen: `<b>이름</b><div data-last>${row}</div>${floats}`,
    scroller: '[data-last]',
    bleed: true,
  },
];
const place = (form: string, screen: string, bleed = false): string => `(() => {
  document.querySelector('#probe-frame')?.remove();
  const host = document.createElement('div');
  host.id = 'probe-frame';
  host.style.cssText = 'position: fixed; inset: 0; z-index: 9999';
  host.innerHTML = ${JSON.stringify(`<div class="ui-app-frame" data-form="${form}" data-aside="none" data-rail="false"${bleed ? ' data-full-bleed="true"' : ''}><main class="ui-app-frame__screen">${screen}</main></div>`)};
  document.body.append(host);
})()`;
const stays = (scroller: string, under?: string): string => `(() => {
  const screen = document.querySelector('#probe-frame .ui-app-frame__screen');
  const box = document.querySelector('#probe-frame ${scroller}');
  const head = box.querySelector('[data-stay]');
  const s = screen.getBoundingClientRect(), b = box.getBoundingClientRect();
  box.scrollTop = 300;
  const h = head.getBoundingClientRect();
  const from = ${under ? `document.querySelector('#probe-frame ${under}').getBoundingClientRect().bottom` : 'b.top + box.clientTop'};
  return {
    scrolled: box.scrollTop,
    top: Math.round(h.top - from),
    left: Math.round(h.left - b.left - box.clientLeft),
    right: Math.round(b.left + box.clientLeft + box.clientWidth - h.right),
    screenHolds: screen === box || screen.scrollHeight === screen.clientHeight,
    toEdges: Math.round(b.left - s.left) === 0 && Math.round(s.right - b.right) === 0 && Math.round(s.bottom - b.bottom) === 0,
  };
})()`;
const columns = `${header}</main><nav class="ui-app-frame__side">${header}</nav><aside class="ui-app-frame__aside">${header}</aside><main>`;
/** the headers whose colour is not the colour they lie on: the nearest one painted around them */
const strips = `(() => {
  const ground = (el) => {
    const c = getComputedStyle(el).backgroundColor;
    return c === 'rgba(0, 0, 0, 0)' ? ground(el.parentElement) : c;
  };
  const found = [];
  for (const theme of ['light', 'dark']) {
    document.documentElement.dataset.theme = theme;
    for (const head of document.querySelectorAll('#probe-frame .ui-sticky-header')) {
      const [own, under] = [getComputedStyle(head).backgroundColor, ground(head.parentElement)];
      if (own !== under) found.push(theme + ', ' + head.parentElement.className + ': ' + own + ' on ' + under);
    }
  }
  delete document.documentElement.dataset.theme;
  return found;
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
  for (const { name, screen, scroller, under, bleed, pcOnly } of places) {
    if (pcOnly && form !== 'pc') continue;
    await pg.evaluate(place(form, screen, bleed));
    await settled(pg);
    const r = (await pg.evaluate(stays(scroller, under))) as {
      scrolled: number;
      top: number;
      left: number;
      right: number;
      screenHolds: boolean;
      toEdges: boolean;
    };
    const label = `${w} ${form} in ${name}`;
    console.log(`${label}: ${JSON.stringify(r)}`);
    if (r.scrolled !== 300) bad.push(`${label}: it does not scroll`);
    if (r.top || r.left || r.right)
      bad.push(`${label}: the row stays ${r.top} / ${r.left} / ${r.right} off its edges`);
    if (!r.screenHolds) bad.push(`${label}: the screen scrolls as well`);
    if (bleed && !r.toEdges) bad.push(`${label}: what scrolls does not reach the screen's edges`);
  }
  await pg.evaluate(place(form, columns));
  for (const strip of (await pg.evaluate(strips)) as string[])
    bad.push(`${w} ${form}: a sticky header stands out as a strip (${strip})`);
  const low = `<div style="height: ${h}px">위</div><div data-last>${row}</div>`;
  await pg.evaluate(place(form, low, true));
  await settled(pg);
  const last = (await pg.evaluate(`(() => {
    const screen = document.querySelector('#probe-frame ${screenPart}');
    screen.scrollTop = screen.scrollHeight;
    const s = screen.getBoundingClientRect(), l = screen.querySelector('[data-last]').getBoundingClientRect();
    return { height: Math.round(l.height), below: Math.round(l.bottom - s.bottom) };
  })()`)) as { height: number; below: number };
  console.log(`${w} ${form} full-bleed, no room left: ${JSON.stringify(last)}`);
  if (last.height < 100 || last.below)
    bad.push(
      `${w} ${form}: a full-bleed screen without room left does not scroll to its last part`,
    );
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
