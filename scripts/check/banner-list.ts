// The split view's place for banners, the grouped list, the popover and the colour picker, used with the keys: each as
// the React component and as the same markup in a plain page, wired by UI.init. Then how parts lie in a plain page.
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
//   popover, color-picker: a control inside pressed with the mouse in a browser that gives it no focus (Safari, played
//     here in Chrome or Edge), Escape still closes the panel, and only the panel in a modal (#413)
//   bottom-sheet, drawer: opened inside a split view in a low window, the foot stays inside and only the body scrolls:
//     the least width of a pane is not their body's least height (#452)
//   number-field: with no script, the digits stop before a unit of several letters that is given 1em a letter (#431)
//   node scripts/check/banner-list.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import './src/lib/ui/topics/navigation.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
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
const inside = <><input aria-label="이름" /><button id="in">안</button></>;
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
let root;
window.show = (name, html, again) => {
  const host = document.querySelector('#app');
  if (!again) { root?.unmount(); root = null; host.innerHTML = ''; }
  if (!html) return flushSync(() => (root ??= createRoot(host)).render(scenes[name] ?? pressed()[name]));
  host.innerHTML = renderToStaticMarkup(scenes[name] ?? pressed(true)[name])
    .replaceAll('role="status"', 'role="status" data-ui="banner"')
    .replaceAll('class="ui-grouped-list"', 'class="ui-grouped-list" data-ui="grouped-list"');
  UI.init(host);
};
const put = (html) => { root?.unmount(); root = null; document.querySelector('#app').innerHTML = html; };
const at = (e) => e.getBoundingClientRect();
window.low = (part) => {
  put(renderToStaticMarkup(<div style={{ height: '100vh' }}><SplitView least={400} start={<SplitPane side="start">
    <dialog className={'ui-layer ' + part}><div className={part + '__body'}>{Array.from({ length: 30 }, (_, i) => <p key={i}>줄</p>)}</div>
      <footer className={part + '__foot'}><button className="ui-button">저장</button></footer></dialog></SplitPane>} /></div>));
  const layer = document.querySelector('dialog'), [body, foot] = layer.children;
  layer.showModal();
  return { past: at(foot).bottom - at(layer).bottom, over: layer.scrollHeight - layer.clientHeight, body: body.scrollHeight - body.clientHeight };
};
window.unit = (word) => {
  put(UI.items.get('number-field').render({ state: 'default' }).replace('㎡', word)
    .replace('<label ', word.length > 1 ? '<label style="--number-field-unit:' + word.length + 'em" ' : '<label '));
  const input = document.querySelector('.ui-input'), s = getComputedStyle(input);
  return at(document.querySelector('.ui-number-field__unit')).left - (at(input).right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight));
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

await pg.setViewportSize({ width: 900, height: 460 });
for (const part of ['ui-bottom-sheet', 'ui-drawer']) {
  const m = await pg.evaluate<{ past: number; over: number; body: number }>(`low('${part}')`);
  await ok(
    m.past < 0.5 && m.over === 0 && m.body > 0,
    `${part} in a split view, 460 high: the foot is inside, only the body scrolls: ${JSON.stringify(m)}`,
  );
}
for (const word of ['㎡', 'mm', '원/㎡·년', '제곱미터']) {
  const room = await pg.evaluate<number>(`unit('${word}')`);
  await ok(room >= 4, `number-field, plain page, ${word}: ${room.toFixed(1)}px from the digits`);
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
