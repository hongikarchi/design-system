// The banner closed by a key: the React component and the same markup in a plain page, wired by UI.init.
//   banner: closed by a key, the focus goes to the next control after it, or the last one before it, and stays in the
//     dialog it is in; when that control is out of view the page stays where it is, and what follows the banner has
//     it; not when the page moves it itself, and not after a press of the mouse; Enter held on does not press what has
//     it then
//   node scripts/check/banner-focus.ts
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
const scenes = {
  next: <><B id="before" /><Note /><button hidden>숨음</button><button inert>쉼</button><button disabled>못 누름</button><a href="#x" tabIndex={-1}>건너뜀</a><B id="next" /></>,
  last: <><B id="first" /><B id="before" /><Note /></>,
  stacked: <><Note /><Note /><B id="next" /></>,
  dialog: <><div role="dialog"><B id="inside" /><Note /></div><B id="next" /></>,
  far: <><Note />{text}<B id="next" /></>,
  'far up': <><B id="before" />{text}<div id="foot" style={{ paddingBottom: 900 }}><Note /></div></>,
  'far, in a frame': <AppFrame style={{ height: 500 }}><Note />{text}<B id="next" /></AppFrame>,
  'far control': <><Note /><button id="next" style={{ marginTop: 3000 }}>멀리</button></>,
  'far, in a pane': <div style={{ height: 600 }}><SplitView panes="one" heading="업무" banner={<Note />}
    start={<SplitPane side="start">{text}<B id="next" /></SplitPane>} /></div>,
  alone: <Note />,
  radios: <><Note /><input type="radio" name="r" /><input type="radio" name="r" id="chosen" defaultChecked /><B id="next" /></>,
  field: <><Note /><textarea id="next" /></>,
  asks: <Asks />, anew: <Anew />, away: <Away />, moves: <Moves />, late: <Moves late />,
};
let root;
window.pressed = [];
document.addEventListener('click', (e) => window.pressed.push(e.target.id));
window.show = (name, html) => {
  const host = document.querySelector('#app');
  root?.unmount(); root = null; host.innerHTML = '';
  window.pressed = [];
  if (!html) return flushSync(() => (root ??= createRoot(host)).render(scenes[name]));
  host.innerHTML = renderToStaticMarkup(scenes[name])
    .replaceAll('role="status"', 'role="status" data-ui="banner"');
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
for (const html of [false, true]) {
  const how = html ? 'plain page' : 'React';
  const show = (name: string) => pg.evaluate(`show('${name}', ${html})`);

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
    ['far control', 'app', 'next'],
    ['far, in a pane', 'SECTION', 'next'],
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
  await show('far, in a pane');
  await close('Enter');
  await pg.locator('#p1').click();
  await pg.keyboard.press('PageDown');
  await ok(
    async () => (await scrolled()) !== '',
    `banner, ${how}: the text of the pane clicked, PageDown scrolls it`,
  );
  if (html) {
    await show('alone');
    await pg.evaluate("document.body.append(document.querySelector('.ui-banner'))");
    await close('Enter');
    await ok(
      async () => (await focused()) === 'BODY',
      'banner, plain page: alone in the page, it leaves the focus to the page',
    );
    await pg.evaluate("document.querySelector('body > .ui-banner').remove()");
  } else {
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

/* a browser without checkVisibility (Safari before 17.4) */
await pg.evaluate('delete Element.prototype.checkVisibility');
await pg.evaluate("show('next', false)");
await close('Enter');
await ok(async () => (await focused()) === 'next', 'banner, React, an older browser: the same');

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
