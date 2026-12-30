// What opens over the page and what lies under it: pressed by a finger and by a mouse, and on the way out.
//   bottom-sheet, drawer, modal and alert-dialog, as components and as plain HTML, under a real finger: the second press of a
//     double press on what closes one does not reach the page
//     under it, also when the answer closes it a moment later; every other place reacts at once, and so does the same one
//     a moment later or after Escape (#461). A mouse press closes one only when it begins and ends on the backdrop (#463)
//   the plain HTML ones, the photo viewer and the biometric prompt too: on closing, the dialog and its backdrop are seen
//     on their way out; it closes when its own movement is over, not with one inside it, nor by the timer behind it (#468);
//     opened again meanwhile it stays, by the page's own close() and showModal() too, with reduced motion as well (#479)
//   node scripts/check/overlays-touch.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled, until } from './wait.ts';

/* a page under each layer, which tells in `reached` what a press gets to there: the tabs at its foot under the foot of a
   sheet or a drawer, a field under the answers of a dialog, else a link */
const touchApp = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AlertDialog } from './src/components/alert-dialog/AlertDialog';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { Modal } from './src/components/modal/Modal';
import { ResponsiveModal } from './src/components/responsive-modal/ResponsiveModal';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/behaviours';
import './src/lib/ui/topics/content.css';
import './src/lib/ui/topics/form.css';
import './src/lib/ui/topics/login.css';
import './src/lib/ui/topics/navigation.css';
import './src/lib/ui/topics/onboarding.css';
import './src/lib/ui/topics/search.css';

Object.assign(window, { reached: [], saves: 0, wait: 0 });
const Page = () => <>
  <a id="page" href="#gone" style={{ position: 'fixed', inset: 0 }} onClick={() => reached.push('page')}>뒤 화면</a>
  <input id="field" style={{ position: 'fixed', width: 120, height: 44 }} onFocus={() => reached.push('field')} />
  <nav className="ui-tab-bar" style={{ position: 'fixed', inset: 'auto 0 0' }}>{['홈', '도면', '알림', '설정'].map((t) =>
    <button key={t} className="ui-tab-bar__item" onClick={() => reached.push(t)}><span>{t}</span></button>)}</nav>
</>;
const saved = (close) => { saves += 1; wait ? setTimeout(close, wait) : close(); };
const layer = (Part, title, foot, rest) => () => {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  return <Part {...rest} {...{ [title]: <span data-words="">새 도면을 만듭니다</span> }} open={open} onClose={close}
    {...{ [foot]: <><Button>취소</Button><Button data-save="" onClick={() => saved(close)}>저장</Button></> }}>되돌릴 수 없습니다.</Part>;
};
const react = {
  'React sheet': layer(BottomSheet, 'title', 'footer', { type: 'content' }),
  'React sheet, top layer': layer(BottomSheet, 'title', 'footer', { type: 'content', topLayer: true }),
  'React modal': layer(Modal, 'header', 'footer'),
  'React responsive modal': layer(ResponsiveModal, 'title', 'footer'),
  'React alert dialog': layer(AlertDialog, 'title', 'actions'),
};
const inside = (name) => '<h2><span data-words>새 도면을 만듭니다</span></h2><div class="' + name + '__body">되돌릴 수 없습니다.</div>' +
  '<footer class="' + name + '__foot"><button class="ui-button">취소</button><button class="ui-button" data-save>저장</button></footer>';
const html = { sheet: 'ui-bottom-sheet', drawer: 'ui-drawer', modal: 'ui-modal', 'alert dialog': 'ui-alert-dialog' };
window.names = [...Object.keys(react), ...Object.keys(html)];
createRoot(document.querySelector('#app')).render(<Page />);
let root;
window.show = (name) => {
  root?.unmount();
  root = null;
  document.querySelector('#layer')?.remove();
  document.activeElement.blur(); // what has the focus now gets it back when the layer closes
  reached.length = 0;
  const at = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'layer' }));
  const Layer = react[name];
  if (Layer) {
    root = createRoot(at);
    return flushSync(() => root.render(<Layer />));
  }
  at.innerHTML = '<dialog class="ui-layer ' + html[name] + '" data-side="right" aria-label="새 도면">' + inside(html[name]) + '</dialog>';
  const dialog = at.firstChild;
  dialog.querySelector('[data-save]').onclick = () => saved(() => UI.close(dialog));
  UI.open(dialog);
};
const plain = (kind) => {
  root?.unmount();
  root = null;
  document.querySelector('#layer')?.remove();
  const at = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'layer' }));
  at.innerHTML = '<dialog class="ui-layer ' + kind + '" aria-label="새 도면">' + inside(kind) + '</dialog>';
  UI.open(at.firstChild);
  return at.firstChild;
};
/* a project's own closing movement, written after ours; which one runs */
window.theirs = (kind, selector) => {
  const d = plain(kind), style = document.head.appendChild(document.createElement('style'));
  style.textContent = selector + ' { animation: theirs 1s } @keyframes theirs { to { opacity: 0 } }';
  UI.close(d);
  const name = getComputedStyle(d).animationName;
  style.remove();
  return name;
};
/* an HTML one opened again while it closes: whether it is open once all has run out; then closed again, whether the first
   closing's timer cuts that short */
window.again = async (kind, after) => {
  const d = plain(kind), timer = window.setTimeout, timers = [];
  window.setTimeout = (f) => timers.push(f);
  UI.close(d);
  window.setTimeout = timer;
  await new Promise((r) => setTimeout(r, after));
  UI.open(d);
  const out = () => Promise.allSettled(d.getAnimations().map((a) => a.finished)).then(() => new Promise((r) => requestAnimationFrame(r)));
  await out();
  const stays = d.open && !d.matches('.is-closing');
  UI.close(d);
  timers[0]();
  const whole = d.open;
  await out();
  return { stays, whole, closed: !d.open };
};
/* the same by the page's own close() and showModal() */
window.byPage = async (kind) => {
  const d = plain(kind), past = () => new Promise((r) => setTimeout(r, 300)); // the closing's movement and its timer
  UI.close(d);
  d.close('said');
  d.showModal();
  await past();
  const stays = d.open && !d.matches('.is-closing') && d.returnValue === 'said';
  UI.close(d);
  await past();
  return { stays, closed: !d.open };
};
/* an HTML one told to close: how it stands before, half way and when only a movement inside it is over, and whether it
   closes with its own; without the timer that closes it in any case */
window.leaves = async (kind) => {
  const d = plain(kind), title = d.querySelector('h2');
  const look = () => {
    const { left, top, right } = d.getBoundingClientRect();
    const seen = right > 0 && top < innerHeight ? +getComputedStyle(d).opacity : 0;
    return { left, top, seen, scrim: +getComputedStyle(d, '::backdrop').opacity };
  };
  const moving = () => d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
  await Promise.all(moving().map((a) => a.finished));
  const before = look(), timer = window.setTimeout;
  window.setTimeout = () => 0;
  UI.close(d);
  window.setTimeout = timer;
  const own = moving();
  for (const a of own) {
    a.pause();
    a.currentTime = a.effect.getComputedTiming().endTime / 2;
  }
  const half = look();
  title.style.animation = 'ui-rise 1ms';
  await Promise.allSettled(title.getAnimations().map((a) => a.finished));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const waits = d.open;
  for (const a of own) a.finish();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { before, half, waits, closed: !d.open };
};
window.isOpen = () => [...document.querySelectorAll('#layer .ui-layer')].some((e) => e.checkVisibility());`;

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
/* a layer over a page, 390 x 844, under a finger or a mouse */
const touchFile = await bundled(touchApp);
const overPage = async (hasTouch: boolean) => {
  const context = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch });
  const page = await context.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setContent('<!doctype html><div id="app"></div>');
  await page.addStyleTag({ content: touchFile('.css') });
  await page.addScriptTag({ content: touchFile('.js') });
  await page.waitForSelector('#page');
  const box = async (css: string) => (await page.locator('#layer ' + css).boundingBox())!;
  return {
    page,
    box,
    open: () => page.evaluate<boolean>('isOpen()'),
    reached: () => page.evaluate<string>('reached.join()'),
    /** Shows it, and gives the middle of its button. */
    async show(name: string): Promise<[number, number]> {
      await page.evaluate(`show('${name}')`);
      await settled(page);
      const { x, y, width, height } = await box('[data-save]');
      const field = /modal|alert/.test(name) ? { left: x, top: y } : { left: 0, top: 0 };
      await page.evaluate(
        `Object.assign(document.querySelector('#field').style, { left: '${field.left}px', top: '${field.top}px' })`,
      );
      return [x + width / 2, y + height / 2];
    },
  };
};

/* what closes a layer is pressed twice in haste (#461) */
const finger = await overPage(true);
const cdp = await finger.page.context().newCDPSession(finger.page);
const tap = (at: readonly [number, number]) => finger.page.touchscreen.tap(...at);
const closed = async () => !(await finger.open());
const HOME = [48, 822] as const; // the first tab: under no button pressed here
for (const name of await finger.page.evaluate<string[]>('names')) {
  for (const [gap, wait] of [
    [150, 0], // an HTML one still covers the page
    [300, 0],
    [150, 100],
  ] as const) {
    // on a PC that stood still the second press comes after HASTE (second-press.ts), and is one of its own: pressed anew
    for (let tries = 0, took = Infinity; took >= 400 && tries < 5; tries++) {
      await finger.page.evaluate(`saves = 0; wait = ${wait}`);
      const at = await finger.show(name);
      const start = Date.now();
      await tap(at);
      await finger.page.waitForTimeout(Math.max(0, gap - (Date.now() - start)));
      await tap(at);
      took = Date.now() - start;
    }
    const what = `${name}, its button pressed twice within ${gap} ms${wait ? `, closed after ${wait}` : ''}`;
    await ok(closed, `${what}: it closes`);
    await ok((await finger.reached()) === '', `${what}: the page under it hears nothing`);
    if (!wait)
      await ok((await finger.page.evaluate('saves')) === 1, `${what}: the button acts once`);
  }
  await finger.page.evaluate('wait = 0');
  const [x0, y0] = await finger.show(name);
  await tap([x0, y0]);
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: x0, y: y0 }]);
  await finger.page.waitForTimeout(450);
  await touch('touchEnd', []);
  await finger.page.waitForTimeout(100);
  await ok(
    (await finger.reached()) === '',
    `${name}, the second press held a while: nothing either`,
  );
  await finger.page.evaluate('saves = 0');
  await tap(await finger.show(name));
  await until(closed);
  await tap(HOME);
  await ok((await finger.reached()) === '홈', `${name}, closed: a press elsewhere reacts at once`);
  const again = await finger.show(name);
  await tap(again);
  await ok((await finger.page.evaluate('saves')) === 2, `${name}, open again: its button too`);
  await until(closed);
  await finger.page.waitForTimeout(500);
  await tap(again);
  await ok((await finger.reached()) !== '', `${name}: half a second later the same place does`);
  await finger.show(name);
  const { x, y } = await finger.box('[data-words]');
  await tap([x + 5, y + 5]);
  await finger.page.keyboard.press('Escape');
  await until(closed);
  await tap([x + 5, y + 5]);
  await ok((await finger.reached()) !== '', `${name}, closed by Escape: that place reacts at once`);
}

/* where a press of the mouse begins and ends (#463) */
const mouse = await overPage(false);
for (const name of await mouse.page.evaluate<string[]>('names')) {
  const drag = async (from: string, to: string) => {
    await mouse.show(name);
    const [layer, words, foot] = [
      await mouse.box('.ui-layer'),
      await mouse.box('[data-words]'),
      await mouse.box('[class$=__foot]'),
    ];
    const places: Record<string, [number, number]> = {
      words: [words.x + 10, words.y + words.height / 2],
      foot: [foot.x + 3, foot.y + foot.height - 3],
      margin: [layer.x + 3, layer.y + layer.height - 3],
      backdrop: [5, 5],
    };
    await mouse.page.mouse.move(...places[from]!);
    await mouse.page.mouse.down();
    await mouse.page.mouse.move(...places[to]!, { steps: 3 });
    await mouse.page.mouse.up();
    await settled(mouse.page);
    // an HTML one is seen a while after it was told to close
    return mouse.page.evaluate<boolean>(
      "isOpen() && !document.querySelector('#layer .is-closing')",
    );
  };
  for (const [from, to] of [
    ['words', 'foot'],
    ['words', 'backdrop'],
    ['backdrop', 'words'],
    ['margin', 'margin'],
  ] as const)
    await ok(await drag(from, to), `${name}: a press from its ${from} to its ${to} leaves it open`);
  const strict = name === 'React alert dialog';
  await drag('backdrop', 'backdrop');
  await ok(
    async () => (await mouse.open()) === strict, // it may still be on its way out
    `${name}: a press on its backdrop ${strict ? 'does not close' : 'closes'} it`,
  );
  if (name.startsWith('React')) continue;
  await mouse.show(name);
  await mouse.page.evaluate("document.querySelector('#layer dialog').click()");
  await ok(async () => !(await mouse.open()), `${name}: so does a click() by code`);
}

/* the closing movement of the HTML ones (#468) */
type Look = Record<'left' | 'top' | 'seen' | 'scrim', number>;
for (const kind of [
  'ui-bottom-sheet',
  'ui-drawer',
  'ui-modal',
  'ui-alert-dialog',
  'ui-photo-viewer',
  'ui-biometric-prompt',
  'ui-welcome-modal',
  'ui-command-palette',
]) {
  const { before, half, waits, closed } = await mouse.page.evaluate<{
    before: Look;
    half: Look;
    waits: boolean;
    closed: boolean;
  }>(`leaves('${kind}')`);
  const how = JSON.stringify(half);
  await ok(
    half.seen > 0 && (half.seen < 1 || half.top > before.top + 5 || half.left < before.left - 5),
    `${kind}, half way out: it is seen, and on its way: ${how} (#468)`,
  );
  await ok(half.scrim > 0 && half.scrim < 1, `${kind}, half way out: so is its backdrop`);
  await ok(waits, `${kind}: the end of a movement inside it does not close it`);
  await ok(closed, `${kind}: the end of its own does`);
  const own = /sheet|drawer|biometric/.test(kind); // has a closing rule of its own, with `dialog` in it
  for (const css of [`dialog.${kind}.is-closing`, ...(own ? [] : [`.${kind}.is-closing`])]) {
    const name = await mouse.page.evaluate<string>(`theirs('${kind}', '${css}')`);
    await ok(name === 'theirs', `${css} of a project wins over ours: ${name}`);
  }
  for (const after of [0, 50]) {
    const how = await mouse.page.evaluate<Record<string, boolean>>(`again('${kind}', ${after})`);
    await ok(
      how.stays && how.whole && how.closed,
      `${kind}, opened again ${after} ms into its closing: it stays, and closes whole: ${JSON.stringify(how)}`,
    );
  }
  for (const reducedMotion of [null, 'reduce'] as const) {
    await mouse.page.emulateMedia({ reducedMotion });
    const page = await mouse.page.evaluate<Record<string, boolean>>(`byPage('${kind}')`);
    await ok(
      page.stays && page.closed,
      `${kind}, closed and opened again by the page itself${reducedMotion ? ', reduced motion' : ''}: it stays, and closes later: ${JSON.stringify(page)} (#479)`,
    );
  }
  await mouse.page.emulateMedia({ reducedMotion: null });
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
