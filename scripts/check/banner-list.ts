// The banner, the split view's place for it and the grouped list, used with the keys: each as the React component and as
// the same markup in a plain page, wired by UI.init.
//   banner: closed by a key, the focus goes to the next control after it, or the last one before it, and stays in the
//     dialog it is in; when that control is out of view the page stays where it is, and what follows the banner has
//     it; not when the page moves it itself, and not after a press of the mouse; Enter held on does not press what has
//     it then
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
//   node scripts/check/banner-list.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks } from './wait.ts';

const app = `
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { Button } from './src/components/button/Button';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const B = (p) => <Button {...p}>{p.id}</Button>;
const Note = (p) => <Banner hasAction="false" {...p}>알림</Banner>;
/* a page that takes the banner away itself, and one that moves the focus: at once, or once its own state has changed */
function Away() {
  const [on, setOn] = useState(true);
  return <>{on && <Note onDismiss={() => setOn(false)} />}<B id="next" /></>;
}
function Moves({ late }) {
  const [gone, setGone] = useState(false);
  const to = useRef(null);
  useEffect(() => { if (gone && late) to.current.focus(); }, [gone]);
  return <><Note onDismiss={() => { setGone(true); if (!late) to.current.focus(); }} />
    <B id="next" /><button id="own" ref={to}>여기로</button></>;
}
/* one whose closing opens a dialog, and one whose closing makes what follows anew */
function Asks() {
  const [open, setOpen] = useState(false);
  return <><Note onDismiss={() => setOpen(true)} /><B id="next" />
    <Modal open={open} onClose={() => setOpen(false)} title="묻기"><B id="inside" /></Modal></>;
}
function Anew() {
  const [n, setN] = useState(0);
  return <><Note onDismiss={() => setN(1)} /><div key={n}><B id="next" /></div><B id="after" /></>;
}
const text = Array.from({ length: 80 }, (_, i) => <p key={i} id={'p' + i}>글 {i}</p>);
const view = (banner, panes = 'two') => <div style={{ height: 600 }}>
  <SplitView panes={panes} heading="업무" banner={banner} start={<SplitPane side="start"><B id="next" /></SplitPane>}
    end={<SplitPane side="end">글</SplitPane>} /></div>;
const groups = (n) => Array.from({ length: n }, (_, g) => ({ id: 'g' + g, title: '이름이 긴 묶음 '.repeat(g ? 1 : 12),
  rows: Array.from({ length: 12 }, (_, i) => ({ id: g + '-' + i, title: '도면 ' + i })) }));
const list = (scroll, n = 2) => scroll === 'own'
  ? <GroupedList groups={groups(n)} style={{ height: 300, overflow: 'auto' }} />
  : <AppFrame style={{ height: 500 }}><GroupedList groups={groups(n)} scroll="page" /></AppFrame>;
const scenes = {
  next: <><B id="before" /><Note /><button hidden>숨음</button><button disabled>못 누름</button><a href="#x" tabIndex={-1}>건너뜀</a><B id="next" /></>,
  last: <><B id="first" /><B id="before" /><Note /></>,
  stacked: <><Note /><Note /><B id="next" /></>,
  dialog: <><div role="dialog"><B id="inside" /><Note /></div><B id="next" /></>,
  far: <><Note />{text}<B id="next" /></>,
  'far up': <><B id="before" />{text}<div id="foot" style={{ paddingBottom: 900 }}><Note /></div></>,
  'far, in a frame': <AppFrame style={{ height: 500 }}><Note />{text}<B id="next" /></AppFrame>,
  radios: <><Note /><input type="radio" name="r" /><input type="radio" name="r" id="chosen" defaultChecked /><B id="next" /></>,
  field: <><Note /><textarea id="next" /></>,
  asks: <Asks />, anew: <Anew />, away: <Away />, moves: <Moves />, late: <Moves late />,
  one: view(<Note />), 'one pane': view(<Note />, 'one'), two: view(<><Note /><Note type="warn" /></>), words: view('알림'),
  own: list('own'), page: list('page'), more: list('own', 3),
};
let root;
window.pressed = [];
document.addEventListener('click', (e) => window.pressed.push(e.target.id));
window.show = (name, html, again) => {
  const host = document.querySelector('#app');
  if (!again) { root?.unmount(); root = null; host.innerHTML = ''; }
  window.pressed = [];
  if (!html) return flushSync(() => (root ??= createRoot(host)).render(scenes[name]));
  host.innerHTML = renderToStaticMarkup(scenes[name])
    .replaceAll('role="status"', 'role="status" data-ui="banner"')
    .replaceAll('class="ui-grouped-list"', 'class="ui-grouped-list" data-ui="grouped-list"');
  UI.init(host);
};
window.demo = () => {
  document.querySelector('#app').innerHTML = UI.items.get('banner').stage({}) + '<button>뒤</button>';
  UI.init(document.querySelector('#app'));
};`;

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

const focused = () =>
  pg.evaluate<string>('document.activeElement.id || document.activeElement.tagName');
const cross = pg.locator('.ui-banner__close');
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

  /* banner */
  for (const [name, to, what] of [
    ['next', 'next', 'the next control that can take it has the focus'],
    ['last', 'before', 'nothing follows, so the control before it has it'],
    ['dialog', 'inside', 'it stays in the dialog'],
    ['radios', 'chosen', 'of radio buttons the chosen one has it, as with Tab'],
    ...(html
      ? []
      : ([
          ['away', 'next', 'the same when the page takes the banner away'],
          ['moves', 'own', 'a page that moves the focus itself keeps its say'],
          ['late', 'own', 'and one that does so after its own change'],
          ['anew', 'next', 'what follows was made anew, and has it all the same'],
        ] as const)),
  ] as const)
    for (const key of ['Enter', 'Space']) {
      await show(name);
      await close(key);
      await ok(async () => (await focused()) === to, `banner, ${how}, ${key}: ${what}`);
    }
  /* the next control is out of view: nothing scrolls, and Tab goes on from where the banner was */
  const scrolled = () =>
    pg.evaluate<string>(
      "[scrollY, ...[...document.querySelectorAll('#app *')].map((el) => el.scrollTop)].filter(Boolean).join()",
    );
  for (const [name, to, tab] of [
    ['far', 'p0', 'next'],
    ['far, in a frame', 'p0', 'next'],
    ['far up', 'foot', ''],
  ]) {
    await show(name!);
    await cross.focus();
    const was = await scrolled();
    await pg.keyboard.press('Enter');
    await ok(
      async () => (await focused()) === to,
      `banner, ${how}, ${name}: what is in its place has the focus`,
    );
    await ok((await scrolled()) === was, `banner, ${how}, ${name}: the page stays where it was`);
    await ok(
      () => pg.evaluate("getComputedStyle(document.activeElement).outlineStyle === 'none'"),
      `banner, ${how}, ${name}: with no ring around the text`,
    );
    if (!tab) continue;
    await pg.keyboard.press('Tab');
    await ok(async () => (await focused()) === tab, `banner, ${how}, ${name}: Tab goes on from it`);
  }
  if (!html) {
    await show('asks');
    await close('Enter');
    await ok(async () => (await focused()) === 'inside', 'banner, React: its dialog has the focus');
    await pg.keyboard.press('Escape');
    await ok(
      async () => (await focused()) === 'next',
      'banner, React: the dialog closed, the control after the banner has it',
    );
  }
  await show('field');
  await close('Space');
  await ok(async () => (await focused()) === 'next', `banner, ${how}: a field after it has it`);
  for (let i = 0; i < 3; i++) await pg.keyboard.down('Enter');
  await pg.keyboard.up('Enter');
  await ok(
    () => pg.evaluate("document.activeElement.value === '\\n\\n\\n'"),
    `banner, ${how}: closed with Space, Enter held after it repeats`,
  );
  await show('stacked');
  await close('Enter');
  await ok(
    () => pg.evaluate("document.activeElement.matches('.ui-banner__close')"),
    `banner, ${how}: of two, the other one's cross has it`,
  );
  await show('next');
  await cross.click();
  await ok(cross.isHidden(), `banner, ${how}: a press of the mouse closes it`);
  await ok(
    async () => (await focused()) === 'BODY',
    `banner, ${how}: and moves the focus to nothing`,
  );
  await show('next');
  await cross.focus();
  await pg.keyboard.down('Enter');
  await ok(async () => (await focused()) === 'next', `banner, ${how}: Enter goes down`);
  await pg.keyboard.down('Enter');
  await pg.keyboard.up('Enter');
  const pressed = () => pg.evaluate<string>("pressed.filter((id) => id === 'next').length");
  await ok(Number(await pressed()) === 0, `banner, ${how}: held on, it presses nothing more`);
  await pg.keyboard.press('Enter');
  await ok(Number(await pressed()) === 1, `banner, ${how}: pressed anew, it does`);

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

/* banner: the catalogue's sample moves the focus itself, by key and by mouse */
for (const way of ['Enter', 'mouse']) {
  await pg.evaluate('demo()');
  await (way === 'mouse' ? cross.click() : close(way));
  await ok(
    () => pg.evaluate("document.activeElement.matches('.ui-link')"),
    `banner, the catalogue's sample, ${way}: its own link has the focus`,
  );
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
