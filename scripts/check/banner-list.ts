// The split view's place for banners, the grouped list, and what opens a panel, used with the keys: each as the React
// component and, where it says so, as the same markup in a plain page, wired by UI.init.
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
//   popover, color-picker: a control inside pressed with the mouse in a browser that gives it no focus (Safari, played
//     here in Chrome or Edge), Escape still closes the panel, and only the panel in a modal (#413)
//   date-range-picker, color-picker, popover, sort-control, in a modal, a bottom sheet and a <dialog>: Escape closes the
//     open panel alone, the next one what is around it, wherever a press or Tab has left the focus (#455)
//   node scripts/check/banner-list.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { SortControl } from './src/components/sort-control/SortControl';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const Note = (p) => <Banner hasAction="false" {...p}>알림</Banner>;
const view = (banner, panes = 'two') => <div style={{ height: 600 }}>
  <SplitView panes={panes} heading="업무" banner={banner} start={<SplitPane side="start">글</SplitPane>}
    end={<SplitPane side="end">글</SplitPane>} /></div>;
const groups = (n) => Array.from({ length: n }, (_, g) => ({ id: 'g' + g, title: '이름이 긴 묶음 '.repeat(g ? 1 : 12),
  rows: Array.from({ length: 12 }, (_, i) => ({ id: g + '-' + i, title: '도면 ' + i })) }));
const list = (scroll, n = 2) => scroll === 'own'
  ? <GroupedList groups={groups(n)} style={{ height: 300, overflow: 'auto' }} />
  : <AppFrame style={{ height: 500 }}><GroupedList groups={groups(n)} scroll="page" /></AppFrame>;
const inside = <><p id="text">글</p><input aria-label="이름" /><button id="in">안</button></>;
function Pop() {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor><button aria-haspopup="dialog" onClick={() => setOpen(!open)}>열기</button>
    <Popover open={open} onClose={() => setOpen(false)}>{inside}</Popover></PopoverAnchor>;
}
const PlainPop = () => <span className="ui-popover-anchor" data-ui="popover"><button aria-haspopup="dialog">열기</button>
  <div className="ui-popover ui-float" hidden>{inside}</div></span>;
const pick = <ColorPicker data-ui="color-picker" label="색" defaultValue="#2F5D8A" />;
const pressed = (html) => ({ popover: <>{html ? <PlainPop /> : <Pop />}<button id="out">밖</button></>, 'color-picker': pick,
  'popover, in a modal': <Modal open><Pop /></Modal>, 'color-picker, in a modal': <Modal open>{pick}</Modal> });
const scenes = {
  one: view(<Note />), 'one pane': view(<Note />, 'one'), two: view(<><Note /><Note type="warn" /></>), words: view('알림'),
  own: list('own'), page: list('page'), more: list('own', 3),
};
const openers = { popover: <Pop />, 'color-picker': pick, 'sort-control': <SortControl options={['이름', '날짜']} />,
  'date-range-picker': <DateRangePicker label="기간" today="2026-12-10" /> };
function Around({ box, part }) {
  const [open, setOpen] = useState(true);
  const how = { open, onClose: () => setOpen(false) };
  const what = <>{openers[part]}<input id="next" aria-label="다음" /></>;
  return box === 'modal' ? <Modal {...how}>{what}</Modal>
    : box === 'bottom sheet' ? <BottomSheet type="content" {...how}>{what}</BottomSheet>
    : <dialog ref={(el) => el && !el.open && el.showModal()}>{what}</dialog>;
}
let root;
window.around = (part, box) => {
  root?.unmount();
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<Around part={part} box={box} />));
};
window.show = (name, html, again) => {
  const host = document.querySelector('#app');
  if (!again) { root?.unmount(); root = null; host.innerHTML = ''; }
  if (!html) return flushSync(() => (root ??= createRoot(host)).render(scenes[name] ?? pressed()[name]));
  host.innerHTML = renderToStaticMarkup(scenes[name] ?? pressed(true)[name])
    .replaceAll('role="status"', 'role="status" data-ui="banner"')
    .replaceAll('class="ui-grouped-list"', 'class="ui-grouped-list" data-ui="grouped-list"');
  UI.init(host);
};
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
const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });

const cross = pg.locator('.ui-banner__close:visible');
const close = async (key: string) => {
  await cross.first().focus();
  await pg.keyboard.press(key);
};
/** How far a row with the focus reaches under the head of its group, the most of all rows, going back from the last. */
const hidden = async (): Promise<number> => {
  await pg.locator('.ui-grouped-list__row').last().focus();
  let most = 0;
  for (;;) {
    const under = await pg.evaluate<number | null>(`(() => {
      const row = document.activeElement.closest('.ui-grouped-list__row');
      if (!row) return document.activeElement.closest('.ui-grouped-list__head') ? 0 : null;
      const head = row.closest('section').querySelector('h3').getBoundingClientRect();
      return head.bottom - row.getBoundingClientRect().top;
    })()`);
    if (under === null) return most;
    most = Math.max(most, under);
    await pg.keyboard.press('Shift+Tab');
  }
};

for (const html of [false, true]) {
  const how = html ? 'plain page' : 'React';
  const show = (name: string, again = false) => pg.evaluate(`show('${name}', ${html}, ${again})`);

  /* split-view: how far the panes start under the bar */
  const gap = () =>
    pg.evaluate<number>(
      "document.querySelector('.ui-split-view__pane').getBoundingClientRect().top - document.querySelector('.ui-split-view__bar').getBoundingClientRect().bottom",
    );
  for (const width of [390, 1440]) {
    await pg.setViewportSize({ width, height: 844 });
    for (const name of ['one', 'one pane', 'two']) {
      await show(name);
      const full = await gap();
      await ok(full > 40, `split-view, ${how}, ${width}, ${name}: the banners have their place`);
      if (name === 'two') {
        await close('Enter');
        await ok(
          async () => (await gap()) > 40 && (await gap()) < full - 40,
          `split-view, ${how}, ${width}: one of two closed, the other keeps its own`,
        );
      }
      await close('Enter');
      await ok(
        async () => (await gap()) === 0,
        `split-view, ${how}, ${width}, ${name}: closed, none`,
      );
      if (html) {
        await pg.evaluate("document.querySelector('.ui-banner').hidden = false");
        await ok(
          async () => (await gap()) > 40,
          `split-view, ${how}, ${width}, ${name}: shown again, it has it back`,
        );
      }
    }
    await show('words');
    await ok((await gap()) > 20, `split-view, ${how}, ${width}: words alone have their place too`);
  }

  /* grouped-list */
  for (const width of [390, 1440])
    for (const name of ['own', 'page']) {
      await pg.setViewportSize({ width, height: 844 });
      await show(name);
      await ok(
        (await hidden()) < 0.5,
        `grouped-list, ${how}, ${width}, scroll ${name}: no row stops under the head`,
      );
    }
  await pg.setViewportSize({ width: 390, height: 844 });
  await ok((await hidden()) < 0.5, `grouped-list, ${how}: nor once the window is narrower`);
  if (!html) {
    await show('own');
    await show('more', true);
    await ok((await hidden()) < 0.5, 'grouped-list, React: nor in a group that came later');
  }
}

/* popover, color-picker: as in Safari, a press gives a control no focus but takes it from where it was */
await pg.evaluate(`document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('button, [type=range]')) return;
  e.preventDefault();
  document.activeElement.blur();
  e.target.closest('.ui-modal')?.focus();
})`);
const shown = (css: string) => pg.locator(`${css}:visible`).count();
for (const html of [false, true]) {
  const how = html ? 'plain page' : 'React';
  for (const [part, control] of [
    ['popover', '#in'],
    ['color-picker', '.ui-color-picker__hue'],
  ] as const)
    for (const where of html ? [''] : ['', ', in a modal']) {
      const what = `${part}${where}, ${how}`;
      await pg.evaluate(`show('${part}${where}', ${html})`);
      await pg.locator('[aria-haspopup]').focus();
      await pg.keyboard.press('Enter');
      await pg.locator(control).click();
      await ok(async () => (await shown('.ui-float')) === 1, `${what}: a control in it pressed`);
      await pg.keyboard.press('Escape');
      await ok(async () => (await shown('.ui-float')) === 0, `${what}: then Escape closes it`);
      await ok(
        () => pg.evaluate("document.activeElement.matches('[aria-haspopup]')"),
        `${what}: and what opened it has the focus`,
      );
      if (where) await ok((await shown('.ui-modal')) === 1, `${what}: the modal stays`);
    }
  await pg.evaluate(`show('popover', ${html})`);
  await pg.locator('[aria-haspopup]').click();
  await pg.evaluate(
    "document.querySelector('#in').addEventListener('click', () => document.querySelector('#out').focus())",
  );
  await pg.locator('#in').click();
  await ok(
    () => pg.evaluate("document.activeElement.id === 'out'"),
    `popover, ${how}: a control that moves the focus out keeps its say`,
  );
}

/* what opens a panel, in what a person may lose something with: one Escape, one of them */
const press = (css: string) => pg.locator(css).first().click();
const left: Record<string, () => Promise<void>> = {
  'just opened': async () => {},
  'a control in it pressed': () => press('.ui-inline-calendar__step, #in, .ui-color-picker__hue'),
  'text or a plane in it pressed': () =>
    press('.ui-date-range-picker__note, #text, .ui-color-picker__plane'),
  'the focus in the next field': () => pg.locator('#next').focus(),
};
const AROUND = '.ui-modal, .ui-bottom-sheet, dialog';
for (const [part, ways] of [
  ['date-range-picker', Object.keys(left)],
  ['color-picker', Object.keys(left).slice(0, 3)],
  ['popover', Object.keys(left).slice(0, 3)],
  ['sort-control', ['just opened']],
] as const)
  for (const box of ['modal', 'bottom sheet', '<dialog>'])
    for (const way of ways) {
      const what = `${part} in a ${box}, ${way}`;
      await pg.evaluate(`around('${part}', '${box}')`);
      await settled(pg); // a panel opened while the sheet still rises stands where the sheet was
      await pg.locator('[aria-haspopup]').focus();
      await pg.keyboard.press('Enter');
      await ok(async () => (await shown('.ui-float')) === 1, `${what}: it is open`);
      await left[way]!();
      if (way === 'text or a plane in it pressed')
        await ok(
          async () =>
            (await pg
              .locator('.ui-float')
              .first()
              .evaluate((el) => getComputedStyle(el).outlineStyle)) === 'none',
          `${what}: no focus ring around the panel`,
        );
      await pg.keyboard.press('Escape');
      await ok(
        async () => (await shown('.ui-float')) === 0 && (await shown(AROUND)) === 1,
        `${what}: Escape closes it alone (#455)`,
      );
      await pg.keyboard.press('Escape');
      await ok(async () => (await shown(AROUND)) === 0, `${what}: the next closes the ${box}`);
    }

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
