// The look with edges, `neobrutalism`, from a phone to a wide window (issue #640), as React components and as the same
// markup in a plain page, at 390, 820, 1180 and 1600:
//   tab-bar: the current place has the edge and the shadow that it has in the side menu, a finger high, and room round it
//   app-frame topBarIn="phone": the top bar stands in the phone form alone, and the screen takes its room; not asked for,
//   it stands in both
//   bottom-sheet closable: a button that closes it, reached and pressed; the focus does not begin on it; not asked for,
//   there is none
//   side-nav: no name, line or title of a group is cut, however long
//   box of rows: more room to its thick edge
//   tag: one beside another, or under it, stands apart
//   gauge, the ring: its track has an edge, on white and on a coloured box
//   schedule-bars, in every look: no month of the axis hangs out at its end
//   disabled, in every look: a part given it as a property looks as its state of that name does, or, with no such state,
//   otherwise than when it is on
//   photo-viewer: at a phone's width the button that closes it stands beside the name, with one tool or five, and the
//   others under it; where there is room all stand in one line
//   month-view height="fill": the weeks take what is left of a column, and keep their height where that is less
//
// node scripts/check/phone-wide.ts        (about 15 s)
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { useState } from 'react';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { BottomSheet, BottomSheetOption } from './src/components/bottom-sheet/BottomSheet';
import { Box } from './src/components/box/Box';
import { Gauge } from './src/components/gauge/Gauge';
import { BackNavigation } from './src/components/back-navigation/BackNavigation';
import { DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { NumberField } from './src/components/number-field/NumberField';
import { PasswordField } from './src/components/password-field/PasswordField';
import { SearchBar } from './src/components/search-bar/SearchBar';
import { TextArea } from './src/components/text-area/TextArea';
import { TextField } from './src/components/text-field/TextField';
import { GridViewTile } from './src/components/grid-view/GridView';
import { Button } from './src/components/button/Button';
import { MonthView } from './src/components/month-view/MonthView';
import { PhotoViewer } from './src/components/photo-viewer/PhotoViewer';
import { PagePreview } from './src/components/page-preview/PagePreview';
import { ScheduleBars } from './src/components/schedule-bars/ScheduleBars';
import { SideNav, SideNavGroup, SideNavItem } from './src/components/side-nav/SideNav';
import { TabBar } from './src/components/tab-bar/TabBar';
import { Tag } from './src/components/tag/Tag';
import { TopTabs } from './src/components/top-tabs/TopTabs';
import { TreeView } from './src/components/tree-view/TreeView';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const long = '동쪽 정원과 온실을 함께 고치는 긴 이름의 일';
const places = [['home', '홈'], ['folder', '도면'], ['bell', '알림']].map(([icon, label]) => ({ id: icon, icon, label }));
const nav = (lines) => <SideNav lines={lines} mark="정" name={long} note={long}>
  <SideNavGroup aria-label="곳"><SideNavItem href="#a" current>{long}</SideNavItem><SideNavItem href="#b">일정</SideNavItem></SideNavGroup>
  <SideNavGroup label={long + ' 묶음'} action="3"><SideNavItem meta={long} count={12}>{long}</SideNavItem><SideNavItem meta="P-02" count={3}>온실</SideNavItem></SideNavGroup></SideNav>;
const words = ['정원', '온실', '창고', '마당', '울타리', '연못', '온실 지붕', '돌담', '우물', '텃밭', '헛간', '닭장'];
const row = (end) => ({ id: end, title: '도면 ' + end, start: '2026-12-01', end });
function Sheet(p) { const [open, set] = useState(true);
  return <BottomSheet open={open} onClose={() => set(false)} title="공유" {...p}><BottomSheetOption icon="link">링크 복사</BottomSheetOption></BottomSheet>; }
const scenes = {
  frame: ({ lines, ...p }) => <AppFrame form="auto" {...p} side={nav(lines)} topBar={<b>도면</b>} tabBar={<TabBar items={places} />}>
    <Box heading="할 일"><ul className="ui-list"><li><button className="ui-opt">도면 고치기</button></li><li><button className="ui-opt">창 치수</button></li></ul></Box>
    <div id="tags" style={{ maxWidth: 260 }}>{words.map((w, i) => <Tag key={w} category={(i % 6) + 1}>{w}</Tag>)}</div></AppFrame>,
  sheet: (p) => <Sheet {...p} />,
  rings: () => <>{[undefined, 1].map((category) => <Box key={'' + category} content="text" category={category}><Gauge form="ring" value={25} label="진행" /></Box>)}</>,
  /* the second of each is off (issue #660) */
  off: ({ off = true }) => <div data-ui="x">
    <GridViewTile disabled={off}>배치도</GridViewTile><PagePreview name="계약서" disabled={off} />
    <TopTabs data-ui="tabs" tabs={['평면', '단면', '배치'].map((label, i) => ({ id: label, label, tabProps: { disabled: off && i === 1 } }))} />
    <TreeView data-ui="tree-view" aria-label="도면" items={['평면도', '단면도', '배치도'].map((label, i) => ({ label, rowProps: { disabled: off && i === 1 } }))} /></div>,
  photo: ({ tools }) => <PhotoViewer open title={'photo-' + long + '.jpg'} actions={['내려받기', '제자리에 두기', '돌리기', '지우기'].slice(0, tools).map((t) => <Button key={t} variant="ghost" size="s">{t}</Button>)}><img alt="" /></PhotoViewer>,
  month: ({ high, ...p }) => <div style={{ display: 'flex', flexDirection: 'column', height: high, overflow: 'auto' }}><MonthView defaultValue="2026-12-14" today="2026-12-10" {...p} /></div>,
  schedule: ({ to }) => <Box content="text"><ScheduleBars from="2026-12-01" to={to} today="2026-12-28" heading="일정" rows={[row('2027-01-08'), row('2027-01-20')]} /></Box>,
};
/* each of these takes 'disabled' as a property; the first ones have a state of that name too */
const fields = { TextField, TextArea, PasswordField, NumberField, SearchBar };
const buttons = { BottomSheetOption, DropdownMenuItem, BackNavigation };
const drawn = (Part, p) => { const host = document.querySelector('#app'); host.innerHTML = renderToStaticMarkup(<Part {...p} />);
  return [...host.querySelectorAll('*')].map((e) => { const s = getComputedStyle(e); return [s.color, s.opacity, s.cursor, s.backgroundColor, s.borderTopColor].join(); }).join(' '); };
window.notOff = () => { root?.unmount(); root = null; return [
  ...Object.entries(fields).filter(([, F]) => drawn(F, { label: '이름', disabled: true }) !== drawn(F, { label: '이름', state: 'disabled' })),
  ...Object.entries(buttons).filter(([, B]) => drawn(B, { children: '글', disabled: true }) === drawn(B, { children: '글' })),
].map(([name]) => name); };
let root;
window.show = (name, plain, p = {}) => {
  root?.unmount(); root = null;
  const host = document.querySelector('#app'), what = scenes[name](p);
  if (!plain) return flushSync(() => (root = createRoot(host)).render(what));
  let html = renderToStaticMarkup(what);
  if (name === 'sheet') html = html.replace(/<div class="ui-bottom-sheet__scrim.*$/, '').replace(/^<div/, '<dialog').replace(/<.div>$/, '</dialog>')
    .replace('role="dialog" aria-modal="true"', '').replace('aria-label="닫기"', '$& data-close');
  host.innerHTML = html; UI.init(host);
  if (name === 'sheet') UI.open(host.querySelector('dialog'));
};
window.at = (e) => e.getBoundingClientRect();
window.seen = (css) => [...document.querySelectorAll(css)].filter((e) => e.checkVisibility());
window.colour = (role) => { const i = document.body.appendChild(document.createElement('i')); i.style.color = 'var(--color-' + role + ')'; const c = getComputedStyle(i).color; i.remove(); return c; };
`;

const built = await build({
  stdin: { contents: app, resolveDir: ROOT, loader: 'tsx' },
  bundle: true,
  write: false,
  outdir: ROOT,
  jsx: 'automatic',
  external: ['/fonts/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'error',
});
const file = (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
// the fonts are asked for by address, so the page has one
await pg.route('http://page.test/**', (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname.startsWith('/fonts/') && fs.existsSync(path.join(ROOT, 'public', pathname)))
    return route.fulfill({ path: path.join(ROOT, 'public', pathname) });
  return route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><meta charset="utf-8"><div id="app"></div>',
  });
});
await pg.goto('http://page.test/');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const ask = <T>(code: string) => pg.evaluate(`(() => { ${code} })()`) as Promise<T>;

for (const plain of [false, true]) {
  const how = plain ? 'plain page' : 'React';
  const show = async (name: string, p = {}) => {
    await pg.evaluate(`show('${name}', ${plain}, ${JSON.stringify(p)})`);
    await settled(pg);
  };
  await pg.evaluate(`document.documentElement.dataset.theme = 'neobrutalism'`);
  for (const width of [390, 820, 1180, 1600]) {
    const wide = width >= 1024;
    const look = `${how}, ${width}`;
    await pg.setViewportSize({ width, height: 900 });

    await show('frame');
    if (!wide) {
      const tab = await ask<Record<string, number | string | boolean>>(`
        const e = seen('.ui-tab-bar__item[aria-current]')[0], r = at(e), bar = at(e.parentElement), next = at(e.nextElementSibling), s = getComputedStyle(e);
        return { high: r.height, shadow: s.boxShadow, over: r.top - bar.top, under: bar.bottom - r.bottom, beside: next.left - r.right };`);
      await ok(
        (tab.high as number) >= 44 &&
          /1\.75px inset/.test(String(tab.shadow)) &&
          /2px 2px 0px 0px/.test(String(tab.shadow)) &&
          (['over', 'under', 'beside'] as const).every((k) => (tab[k] as number) >= 6),
        `tab bar, ${look}: the current place has an edge, a shadow and room round it ${JSON.stringify(tab)}`,
      );
    } else
      for (const lines of ['one', 'two']) {
        await show('frame', { lines });
        const cut = await ask<string[]>(
          `return seen('.ui-side-nav__name, .ui-side-nav__note, .ui-side-nav__title, .ui-side-nav__meta, .ui-side-nav__label > span:first-child')
            .filter((e) => { const all = document.createRange(); all.selectNodeContents(e); const w = at(all), r = at(e), row = at(e.closest('.ui-side-nav__item, .ui-side-nav__label, .ui-side-nav__head'));
              return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || w.right > row.right + 1 || w.top < row.top - 0.5 || w.bottom > row.bottom + 0.5 || r.width < 20; }).map((e) => e.className);`,
        );
        const [short, least] = await ask<[number, number]>(
          `const r = seen('.ui-side-nav__item'); return [at(r[1]).height, parseFloat(getComputedStyle(r[1]).minHeight)];`,
        );
        await ok(
          !cut.length,
          `side menu, ${look}, lines ${lines}: nothing long is cut (${[...new Set(cut)]})`,
        );
        await ok(short === least, `side menu, ${look}: a short name's row is as high as it was`);
      }

    const inset = await ask<number>(
      `return parseFloat(getComputedStyle(seen('.ui-box__content')[0]).paddingLeft);`,
    );
    await ok(inset >= 8, `box of rows, ${look}: the rows keep off the thick edge (${inset})`);

    const near = await ask<number>(`const r = seen('#tags > .ui-tag').map(at); let least = 99;
      r.forEach((a, i) => r.slice(i + 1).forEach((z) => { least = Math.min(least, Math.max(z.left - a.right, a.left - z.right, z.top - a.bottom, a.top - z.bottom)); }));
      return least;`);
    await ok(near >= 3.5, `tags, ${look}: each stands apart from the next (${near})`);

    /* the top bar in the phone form alone */
    for (const ground of ['page', 'recessed', 'panels']) {
      const tops: [number, number][] = [];
      for (const p of [{}, { topBarIn: 'phone' }]) {
        await show('frame', { ground, ...p });
        tops.push(
          await ask<[number, number]>(
            `return [seen('.ui-app-frame__top').length, Math.round(at(document.querySelector('.ui-app-frame__screen')).top)];`,
          ),
        );
      }
      const [both, phone] = tops as [[number, number], [number, number]];
      await ok(
        both[0] === 1 &&
          (wide
            ? phone[0] === 0 && phone[1] === { page: 0, recessed: 8, panels: 12 }[ground]
            : String(phone) === String(both)),
        `app frame, ${look}, ${ground}: the top bar ${wide ? 'gives its room to the screen' : 'stays'} (${both}; ${phone})`,
      );
    }

    /* the sheet with a button that closes it */
    await show('sheet');
    const none = await ask<number>(
      `return seen('.ui-bottom-sheet button:not(.ui-opt)').length + document.querySelectorAll('.ui-bottom-sheet__head').length;`,
    );
    await show('sheet', { closable: 'true' });
    const close = pg.getByRole('button', { name: '닫기' });
    const there = await close.count();
    const first = await ask<string>(`return document.activeElement.textContent;`);
    const line = there
      ? await ask<number[]>(
          `const t = at(seen('.ui-bottom-sheet__title')[0]), c = at(seen('[aria-label="닫기"]')[0]), s = at(seen('.ui-bottom-sheet')[0]);
           return [t.right - c.left, Math.abs((c.top + c.bottom) / 2 - (t.top + t.bottom) / 2), s.right - c.right].map(Math.round);`,
        )
      : [];
    if (there) await close.click();
    await pg.waitForFunction(`!seen('.ui-bottom-sheet').length`, null, { timeout: 2000 }).then(
      () => ok(true, `bottom sheet, ${look}: its button closes it`),
      () => ok(false, `bottom sheet, ${look}: its button closes it`),
    );
    await ok(
      none === 0 && there === 1 && line[0]! <= 0 && line[1]! <= 4 && line[2]! >= 0,
      `bottom sheet, ${look}: the button only where asked for, beside the title (${none}, ${there}; ${line})`,
    );
    // a <dialog> gives the focus to its first control by itself
    if (!plain)
      await ok(
        first === '링크 복사',
        `bottom sheet, ${look}: the focus begins on the first choice (${first})`,
      );
  }

  /* what can be done with a photo, and the button that closes it */
  for (const width of [320, 390, 1180]) {
    await pg.setViewportSize({ width, height: 900 });
    const lost: string[] = [];
    for (const tools of [0, 1, 2, 3, 4]) {
      await show('photo', { tools });
      const [beside, last, over, lines] = await ask<[boolean, boolean, number, number]>(
        `const all = [...document.querySelectorAll('.ui-photo-viewer__actions > *')].map(at), close = all.pop(), t = at(document.querySelector('.ui-photo-viewer__title')), box = at(document.querySelector('.ui-photo-viewer'));
         return [t.right <= close.left && t.top < close.bottom && close.top < t.bottom && t.width > 60, all.every((r) => r.right <= close.right + 0.5),
           Math.max(...all.map((r) => r.right), close.right) - box.right, new Set([close, ...all].map((r) => Math.round(r.top))).size];`,
      );
      if (!beside || !last || over > 0 || (width > 1000 && lines !== 1)) lost.push(`${tools} more`);
    }
    await ok(
      !lost.length,
      `photo viewer, ${how}, ${width}: its close button stands beside the name (${lost})`,
    );
  }

  /* a month in a column with height to spare, and in one with less than it needs */
  for (const [width, ground] of [
    [390, 'page'],
    [1180, 'page'],
    [1180, 'recessed'],
  ] as const) {
    await pg.setViewportSize({ width, height: 900 });
    const seen: number[][] = [];
    for (const p of [
      { high: 1200 },
      { high: 1200, height: 'fill' },
      { high: 300, height: 'fill' },
    ]) {
      await show('month', { ground, ...p });
      seen.push(
        await ask<number[]>(
          `const g = document.querySelector('.ui-month-view__grid'), d = [...g.children].map((e) => at(e).height); return [at(g).height, at(g.closest('.ui-month-view').parentElement).bottom - at(g).bottom, Math.min(...d), Math.max(...d)].map(Math.round);`,
        ),
      );
    }
    const [own, fill, tight] = seen as [number[], number[], number[]];
    await ok(
      own[1]! > 100 &&
        fill[1] === 0 &&
        fill[3]! - fill[2]! <= 1 &&
        fill[2]! > own[2]! &&
        tight[0] === own[0],
      `month view, ${how}, ${width}, ${ground}: asked to fill, it reaches the foot, its weeks as high as each other (${seen.join('; ')})`,
    );
  }

  /* the end of the axis, in a place of any width */
  for (const theme of ['', 'dark', 'neobrutalism']) {
    await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    for (const to of ['2027-02-02', '2027-02-20', '2027-04-03']) {
      await show('schedule', { to });
      const out = await ask<string[]>(
        `const host = document.querySelector('#app'), bad = []; for (let w = 240; w <= 1600; w += 20) { host.style.width = w + 'px';
          const end = at(document.querySelector('.ui-schedule-bars__axis')).right;
          for (const e of seen('.ui-schedule-bars__axis > [data-kind="month"]')) if (at(e).width > 0 && at(e).right > end + 0.5) bad.push(w + ': ' + e.textContent + ' ' + Math.round(at(e).right - end)); }
        host.style.width = ''; return bad;`,
      );
      await ok(
        !out.length,
        `schedule bars, ${how}, ${theme || 'light'}, to ${to}: no month hangs out at the end (${out.slice(0, 3)})`,
      );
    }
  }

  await show('rings');
  for (const i of [0, 1]) {
    const box = (await pg.locator('.ui-gauge').nth(i).boundingBox())!;
    const shot = await pg.screenshot({
      clip: { x: box.x, y: box.y + box.height / 2, width: box.width / 2, height: 1 },
    });
    // from outside to the middle, on the side that is not filled: the box, an edge, the track, an edge, the box
    const dark = (await pg.evaluate(`(async () => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,${shot.toString('base64')}')).blob());
      const paint = new OffscreenCanvas(image.width, 1).getContext('2d'); paint.drawImage(image, 0, 0);
      const d = paint.getImageData(0, 0, image.width, 1).data; let runs = 0, was = false;
      for (let x = 0; x < image.width * 0.4; x++) { const now = d[x * 4] < 90 && d[x * 4 + 1] < 90 && d[x * 4 + 2] < 90; if (now && !was) runs++; was = now; }
      return runs; })()`)) as number;
    await ok(
      dark === 2,
      `gauge, ${how}, ${i ? 'on a coloured box' : 'on white'}: the track of the ring has its two edges (${dark})`,
    );
  }
}

for (const theme of ['', 'dark', 'neobrutalism']) {
  await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  const on = (await pg.evaluate('notOff()')) as string[];
  await ok(!on.length, `disabled, ${theme || 'light'}: each part shows that it is off (${on})`);
}

const drawnOff = `[...document.querySelectorAll('.ui-grid-view__tile, .ui-page-preview, [role=tab]:nth-child(2), li:nth-child(2) > .ui-tree-view__row')]
  .map((e) => { const s = getComputedStyle(e), p = getComputedStyle(e.firstElementChild ?? e); return [s.opacity, s.cursor, s.color, s.backgroundColor, p.borderTopColor].join(' '); })`;
for (const theme of ['', 'dark', 'neobrutalism']) {
  await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'; show('off', true)`);
  const still = (await pg.evaluate(drawnOff)) as string[];
  const over: string[] = [];
  for (const [i, css] of [
    '.ui-grid-view__tile',
    '.ui-page-preview',
    '[role=tab]:nth-child(2)',
    'li:nth-child(2) > .ui-tree-view__row',
  ].entries()) {
    await pg.locator(css).hover({ force: true });
    await pg.waitForTimeout(250); // the ground fades in
    over.push(((await pg.evaluate(drawnOff)) as string[])[i]!);
  }
  await ok(
    still.length === 4 &&
      still.every((s) => s.startsWith('0.5 default')) &&
      `${still}` === `${over}`,
    `tile, page, tab and tree row given disabled, ${theme || 'light'}: faded, and the pointer changes nothing (${still.map((s) => s.slice(0, 11))})`,
  );
}
for (const plain of [false, true]) {
  await pg.evaluate(`show('off', ${plain})`);
  const reached: string[] = [];
  for (const [css, key] of [
    ['[role=tab]', 'ArrowRight'],
    ['.ui-tree-view__row', 'ArrowDown'],
  ] as const) {
    await pg.locator(css).first().focus();
    await pg.keyboard.press(key);
    reached.push((await pg.evaluate('document.activeElement.textContent')) as string);
  }
  await ok(
    `${reached}` === '배치,배치도',
    `${plain ? 'plain page' : 'React'}: the arrow keys pass over a tab and a tree row that are off (${reached})`,
  );
}

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
