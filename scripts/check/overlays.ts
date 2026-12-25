// What opens over the page, as a person presses it: the React components themselves, mounted on a page of their own.
//   modal, bottom-sheet, photo-viewer: while the screen does not take the close (it is saving), a press on the scrim
//     leaves the focus inside, so Tab still goes round and Escape still asks; otherwise the press closes it. Either way
//     a field in it is left first, so what is saved on leaving is saved (#380)
//   alert-dialog: a press on its scrim leaves the focus inside, so Escape still closes it and Tab still goes round (#375)
//   those four and biometric-prompt, in place or in the top layer: Tab goes round also as Safari has it, played in this
//     browser, since Safari's engine is not in the set: a pressed button takes no focus, Tab passes over what has no
//     tabindex and goes on from the place last pressed. The press itself moves neither the focus nor the list, so
//     Escape still closes when the button turned disabled or went away with it (#413)
//   bottom-sheet: with topLayer, opened from a spot that has faded out, it and its scrim are seen and pressed; a press on
//     the scrim closes it; it stays open when the list moves its row; in place or in the top layer it looks the same (#361)
//   bottom-sheet, tooltip: put in a spot with a type of its own (large, bold, centred), they look as anywhere else (#388)
//   tooltip: on each side, a frame that clips does not cut it, by hover and by keys, where in the open it stands at the
//     same place as the stylesheet alone puts it; it goes along with a scroll until its anchor leaves the frame or is
//     covered by a dialog, and leaves with the pointer (#370)
//   node scripts/check/overlays.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const app = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AlertDialog } from './src/components/alert-dialog/AlertDialog';
import { BiometricPrompt } from './src/components/biometric-prompt/BiometricPrompt';
import { BottomSheet, BottomSheetOption } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { Modal } from './src/components/modal/Modal';
import { PhotoViewer } from './src/components/photo-viewer/PhotoViewer';
import { Tooltip, TooltipAnchor } from './src/components/tooltip/Tooltip';

function Ask() {
  const [open, setOpen] = useState(false);
  return <>
    <Button id="ask" onClick={() => setOpen(true)}>지우기</Button>
    <AlertDialog open={open} onClose={() => setOpen(false)} title="지울까요?"
      actions={<><Button id="no">취소</Button><Button id="yes" variant="danger-filled">지우기</Button></>}>
      되돌릴 수 없습니다.
    </AlertDialog>
  </>;
}
const loud = { font: 'italic 700 22px/2 serif', letterSpacing: '0.1em', textAlign: 'center', whiteSpace: 'nowrap' };
function Sheet({ id, topLayer, faded, style }) {
  const [open, setOpen] = useState(false);
  return <div style={{ opacity: open && faded ? 0 : 1, overflow: 'hidden', transform: faded ? 'translateX(0)' : undefined, ...style }}>
    <Button id={id} onClick={() => setOpen(true)}>공유</Button>
    <BottomSheet topLayer={topLayer} open={open} onClose={() => setOpen(false)} title="공유">
      <BottomSheetOption icon="link">링크 복사</BottomSheetOption>
      <BottomSheetOption icon="mail">메일로 보내기</BottomSheetOption>
      <p>{'링크를 아는 사람은 누구나 볼 수 있습니다. '.repeat(6)}</p>
    </BottomSheet>
  </div>;
}
/* a list longer than the screen, whose first options go away, turn disabled, or are hidden or barred by what holds them
   as they are pressed */
function Changing() {
  const [open, setOpen] = useState(false);
  const [did, setDid] = useState('');
  return <>
    <Button id="changing" onClick={() => { setDid(''); setOpen(true); }}>파일</Button>
    <BottomSheet open={open} onClose={() => setOpen(false)} title="파일">
      {did !== 'goes' && <BottomSheetOption id="goes" onClick={() => setDid('goes')}>빼기</BottomSheetOption>}
      <BottomSheetOption id="stops" disabled={did === 'stops'} onClick={() => setDid('stops')}>저장</BottomSheetOption>
      <div hidden={did === 'hides'}><BottomSheetOption id="hides" onClick={() => setDid('hides')}>다음</BottomSheetOption></div>
      <fieldset disabled={did === 'bars'}><BottomSheetOption id="bars" onClick={() => setDid('bars')}>보내기</BottomSheetOption></fieldset>
      {Array.from({ length: 40 }, (_, i) => <BottomSheetOption key={i} className="row">{'줄 ' + i}</BottomSheetOption>)}
    </BottomSheet>
  </>;
}
window.asked = 0;
window.left = [];
/* a dialog whose screen counts the asks to close it, and does not take them while it is busy */
function Busy({ id, of: Part, children, ...rest }) {
  const [open, setOpen] = useState(false);
  const close = () => { window.asked += 1; if (!window.busy) setOpen(false); };
  return <>
    <Button id={id} onClick={() => setOpen(true)}>열기</Button>
    <Part {...rest} open={open} onClose={close}>{children}</Part>
  </>;
}
function Rows() {
  const [rows, setRows] = useState(['a', 'b', 'c']);
  const [open, setOpen] = useState(false);
  window.reorder = () => setRows(['c', 'a', 'b']);
  return rows.map((r) => <div key={r}>{r === 'a' && <>
    <Button id="moving" onClick={() => setOpen(true)}>공유</Button>
    <BottomSheet topLayer open={open} onClose={() => setOpen(false)} title="공유">
      <BottomSheetOption id="first">링크 복사</BottomSheetOption>
    </BottomSheet>
  </>}</div>);
}
function Late() {
  const [on, setOn] = useState(false);
  window.late = () => setOn(true);
  return <div style={{ overflow: 'hidden', width: 60 }}><TooltipAnchor id="late">
    <Button size="s">가</Button>{on && <Tooltip side="right">내려받기</Tooltip>}
  </TooltipAnchor></div>;
}
const Tip = ({ side, id, show }) => <TooltipAnchor id={id}>
  <Button size="s">가</Button><Tooltip side={side} show={show}>내려받기</Tooltip>
</TooltipAnchor>;
const sides = ['top', 'bottom', 'right', 'left'];
createRoot(document.querySelector('#app')).render(<>
  <Ask />
  <Busy id="modal" of={Modal} header="이름 바꾸기" footer={<Button>저장</Button>}><input aria-label="이름" onBlur={() => window.left.push(window.asked)} /></Busy>
  <Busy id="sheet" of={BottomSheet} title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
  <Busy id="top-sheet" of={BottomSheet} topLayer title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
  <Busy id="photo" of={PhotoViewer} title="현장"><img alt="현장" /></Busy>
  <Busy id="bio" of={BiometricPrompt} fallbackAction={<Button>비밀번호 사용</Button>} />
  <Changing />
  <Sheet id="plain" /><Sheet id="lifted" topLayer /><Sheet id="faded" topLayer faded />
  <Sheet id="loud" topLayer style={loud} /><Sheet id="loud-plain" style={loud} />
  <div style={{ display: 'flex', gap: 120, padding: '60px 120px' }}>{sides.map((s) => <Tip key={s} side={s} id={'open-' + s} />)}</div>
  <div style={{ display: 'flex', gap: 120, padding: '60px 120px' }}>
    {sides.map((s) => <div key={s} style={{ overflow: 'hidden' }}><Tip side={s} id={'cut-' + s} /></div>)}
  </div>
  <div style={{ display: 'flex', gap: 120 }}>
    <Rows /><Late /><div style={{ zoom: 0.5 }}><Tip side="right" id="small" /></div><Tip side="right" id="pinned" show />
    <div style={loud}><Tip side="right" id="tip-loud" /></div>
  </div>
  <div id="list" style={{ height: 80, width: 300, overflow: 'auto' }}>
    {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} style={{ height: 60, overflow: 'hidden' }}><Tip side="right" id={'row-' + i} /></div>)}
  </div>
</>);`;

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
const pg = await b.newPage({ viewport: { width: 1000, height: 800 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });

const focused = () => pg.evaluate<string>('document.activeElement.id');
const gone = (css: string) => async () => (await pg.locator(css).count()) === 0;
const press = async (id: string) => {
  await pg.locator('#' + id).click();
  await settled(pg);
};
/** The element of that class is the one a press at the point would reach. */
const at = (x: number, y: number, css: string) => () =>
  pg.evaluate<boolean>(`!!document.elementFromPoint(${x}, ${y})?.closest('${css}')`);

/* alert-dialog */
await press('ask');
await ok(async () => (await focused()) === 'no', 'alert-dialog: the focus is on the first answer');
await pg.mouse.click(5, 795);
await ok((await focused()) === 'no', 'alert-dialog: a press on the scrim leaves it there');
await pg.keyboard.press('Shift+Tab');
await ok((await focused()) === 'yes', 'alert-dialog: then Shift+Tab goes round to the last answer');
await pg.keyboard.press('Tab');
await ok((await focused()) === 'no', 'alert-dialog: and Tab to the first');
await pg.mouse.click(5, 795);
await pg.keyboard.press('Escape');
await ok(gone('.ui-alert-dialog'), 'alert-dialog: and Escape closes it');
await ok(async () => (await focused()) === 'ask', 'alert-dialog: the focus goes back');

/* modal, bottom-sheet, photo-viewer: the screen does not take the close */
const inside = "[...document.querySelectorAll('[role=dialog] :is(button, input)')]";
const place = () => pg.evaluate<number>(`${inside}.indexOf(document.activeElement)`);
const held = () => pg.evaluate<boolean>("!!document.activeElement.closest('[role=dialog]')");
const plain = () =>
  pg.evaluate<boolean>("getComputedStyle(document.activeElement).outlineStyle === 'none'");
const left = () => pg.evaluate<string>('left.join()');
const asked = () => pg.evaluate<number>('asked');
for (const [id, css] of [
  ['modal', '.ui-modal'],
  ['sheet', '.ui-bottom-sheet'],
  ['top-sheet', '.ui-bottom-sheet'],
  ['photo', '.ui-photo-viewer'],
] as const) {
  await pg.evaluate('busy = true');
  await press(id);
  await ok(async () => (await place()) >= 0, `${id}: the focus moves in`);
  const [was, before] = [await place(), await asked()];
  await ok(at(5, 5, `${css}__scrim`), `${id}: its scrim can be pressed`);
  await pg.mouse.click(5, 5);
  await ok((await asked()) === before + 1, `${id}: a press on it asks to close`);
  await ok(await held(), `${id}: not taken, the focus stays inside`);
  const last = (await pg.evaluate<number>(`${inside}.length`)) - 1;
  await pg.evaluate(`${inside}[0].focus()`);
  await pg.mouse.click(5, 5);
  await pg.keyboard.press('Shift+Tab');
  await ok((await place()) === last, `${id}: then Shift+Tab goes round to the last`);
  await pg.mouse.click(5, 5);
  await ok(await plain(), `${id}: a press after a key puts no ring around the dialog`);
  await pg.keyboard.press('Tab');
  await ok((await place()) === 0, `${id}: and Tab to the first`);
  await pg.mouse.click(5, 5);
  await pg.keyboard.press('Escape');
  await ok((await asked()) === before + 5, `${id}: and Escape asks too`);
  await pg.evaluate(`busy = false; ${inside}[${was}].focus()`);
  await pg.mouse.click(5, 5);
  await ok(gone(css), `${id}: taken, a press on the scrim closes it`);
  if (id === 'modal')
    await ok(
      (await left()) === `${before},${before + 5}`,
      'modal: its field was left before each of the two asks',
    );
  await ok(async () => (await focused()) === id, `${id}: the focus goes back`);
}

/* the five as Safari has them, played here: when the mouse button is let go the dialog has the focus, not the button */
await pg.evaluate(`{
  const dialog = () => document.querySelector('[aria-modal]');
  const all = () => [...document.querySelectorAll('[aria-modal] :is(button, input)')];
  addEventListener('mouseup', () => window.safari && dialog()?.focus());
  addEventListener('keydown', () => (window.stops = all().every((el) => el.hasAttribute('tabindex'))));
  addEventListener('focusin', (e) => trail.push(e.target === dialog() ? 'dialog' : all().indexOf(e.target)));
  window.trail = [];
  window.marked = () => all().some((el) => el.hasAttribute('tabindex'));
  window.spot = () => all().indexOf(document.activeElement);
  window.kept = () => document.activeElement === dialog();
}`);
const spot = () => pg.evaluate<number>('spot()');
const kept = () => pg.evaluate<boolean>('kept()');
for (const id of ['ask', 'modal', 'sheet', 'top-sheet', 'photo', 'bio']) {
  await pg.evaluate('busy = true');
  await press(id);
  await pg.evaluate('safari = true');
  const controls = pg.locator('[aria-modal] :is(button, input)');
  const last = (await controls.count()) - 1;
  await controls.nth(last).click();
  await ok(await kept(), `${id}, as in Safari: the press of a button leaves the dialog the focus`);
  await pg.keyboard.press('Shift+Tab');
  await ok((await spot()) === last - 1, `${id}, as in Safari: then Shift+Tab goes one back`);
  await ok(await pg.evaluate('stops'), `${id}, as in Safari: Tab can stop at every control`);
  await ok(async () => !(await pg.evaluate('marked()')), `${id}, as in Safari: only for that key`);
  await controls.nth(last).click();
  await pg.keyboard.press('Tab');
  await ok((await spot()) === 0, `${id}, as in Safari: Tab after a press on the last goes round`);
  await pg.locator('[aria-modal] > :first-child').click({ position: { x: 1, y: 1 } });
  await ok(await kept(), `${id}: a press beside the controls leaves the dialog the focus`);
  await pg.evaluate('trail = []');
  await pg.keyboard.press('Tab');
  const trail = await pg.evaluate<string>('trail.join()');
  await ok(trail === '-1,dialog,0', `${id}, as in Safari: then Tab starts at its head (${trail})`);
  await pg.evaluate('safari = busy = false');
  await pg.keyboard.press('Escape');
  await ok(async () => (await focused()) === id, `${id}: Escape closes it, the focus goes back`);
}
/* the pressed control goes away or turns disabled, or is a row half out of view */
await pg.evaluate('safari = true');
/* one that Escape left open must not stand in the way of the next */
const shut = async () => {
  await pg.evaluate("document.querySelector('.ui-bottom-sheet')?.focus()");
  await pg.keyboard.press('Escape');
};
for (const id of ['goes', 'stops']) {
  await press('changing');
  await pg.locator('#' + id).click();
  await settled(pg);
  await ok(
    await kept(),
    `${id}, as in Safari: the dialog has the focus once the button has changed`,
  );
  await pg.keyboard.press('Tab');
  await ok((await spot()) === 0, `${id}, as in Safari: and Tab starts at its head`);
  await pg.keyboard.press('Escape');
  await ok(gone('.ui-bottom-sheet'), `${id}, as in Safari: and Escape closes it`);
  await shut();
  await press('changing');
  await pg.locator('#' + id).click();
  await settled(pg);
  await pg.keyboard.press('Escape');
  await ok(gone('.ui-bottom-sheet'), `${id}, as in Safari: also right after the press`);
  await shut();
}
/* still in the page, but it can no longer take the focus */
for (const id of ['hides', 'bars']) {
  await press('changing');
  await pg.locator('#' + id).click();
  await settled(pg);
  await pg.keyboard.press('Shift+Tab');
  await ok((await spot()) === 43, `${id}, as in Safari: Shift+Tab right after goes to the last`);
  await shut();
}
await press('changing');
const cutRow = await pg.evaluate<{ x: number; y: number }>(`(() => {
  const sheet = document.querySelector('.ui-bottom-sheet'), top = sheet.getBoundingClientRect().top;
  const cut = sheet.querySelectorAll('.row')[9];
  sheet.scrollTop = cut.offsetTop + cut.offsetHeight / 2;
  const at = cut.getBoundingClientRect();
  return { x: at.left + 40, y: (top + at.bottom) / 2 };
})()`);
const scrolled = () => pg.evaluate<number>("document.querySelector('.ui-bottom-sheet').scrollTop");
const was = await scrolled();
await ok(was > 0 && at(cutRow.x, cutRow.y, '.row'), 'a row half out of view, as in Safari: there');
await pg.mouse.click(cutRow.x, cutRow.y);
await ok(
  (await scrolled()) === was,
  'a row half out of view, as in Safari: its press moves no list',
);
await pg.keyboard.press('Tab');
await ok((await spot()) === 14, 'a row half out of view, as in Safari: Tab goes on from it');
await pg.keyboard.press('Escape');
/* the press is forgotten when the focus goes elsewhere; what a project does to a tabindex stays */
await press('modal');
await pg.evaluate('busy = true');
await pg.locator('.ui-modal__head button').click();
await pg.evaluate("document.querySelector('.ui-modal input').focus()");
await pg.evaluate("document.querySelector('.ui-modal').focus()");
await pg.keyboard.press('Tab');
await ok(
  (await spot()) === 0,
  'modal, as in Safari: a press is forgotten once the focus was elsewhere',
);
await pg.evaluate(`addEventListener('focusin', () => {
  document.querySelector('.ui-modal__foot button').tabIndex = -1;
}, { once: true })`);
await pg.keyboard.press('Tab');
await pg.evaluate('new Promise((done) => setTimeout(done, 20))');
await ok(
  (await pg.locator('.ui-modal__foot button').getAttribute('tabindex')) === '-1',
  'modal: a tabindex the screen sets on that focus stays',
);
await pg.evaluate('safari = busy = false');
await pg.keyboard.press('Escape');
/* what only a script does, or a screen forbids, is no press */
await press('modal');
await pg.locator('.ui-modal__head h2').click();
await pg.evaluate("document.querySelector('.ui-modal input').click()");
await pg.keyboard.press('Tab');
await ok((await spot()) === 0, 'modal: Tab does not go on from a click made by a script');
await pg.locator('.ui-modal__head h2').click();
await pg.evaluate("addEventListener('mousedown', (e) => e.preventDefault(), { once: true })");
await pg.evaluate('busy = true');
await pg.locator('.ui-modal__head button').click();
await pg.keyboard.press('Tab');
await ok((await spot()) === 0, 'modal: nor from a press whose focus the screen holds back');
await pg.evaluate('busy = false');
await pg.keyboard.press('Escape');

/* bottom-sheet */
const shots: Record<string, { all: Buffer; low: Buffer; own: Buffer }> = {};
for (const id of ['plain', 'lifted', 'faded', 'loud', 'loud-plain']) {
  await press(id);
  await ok(async () => (await focused()) !== id, `bottom-sheet: the focus moves in (${id})`);
  shots[id] = {
    all: await pg.screenshot(),
    low: await pg.screenshot({ clip: { x: 0, y: 400, width: 1000, height: 400 } }),
    own: await pg.locator('.ui-bottom-sheet').screenshot(),
  };
  await pg.keyboard.press('Escape');
  await ok(gone('.ui-bottom-sheet'), `bottom-sheet: Escape closes it (${id})`);
  await ok(async () => (await focused()) === id, `bottom-sheet: the focus goes back (${id})`);
}
await ok(
  shots.lifted!.all.equals(shots.plain!.all),
  'bottom-sheet: in the top layer it looks as it does in place',
);
await ok(
  shots.faded!.low.equals(shots.plain!.low),
  'bottom-sheet: a spot that fades and clips does neither to it',
);
for (const id of ['loud', 'loud-plain'])
  await ok(
    shots[id]!.own.equals(shots.plain!.own),
    `bottom-sheet: it takes no type from the spot it stands in (${id})`,
  );
await press('faded');
await ok(at(500, 780, '.ui-bottom-sheet'), 'bottom-sheet: there it can be pressed');
await ok(at(500, 300, '.ui-bottom-sheet__scrim'), 'bottom-sheet: and so can its scrim');
await pg.mouse.click(500, 300);
await ok(gone('.ui-bottom-sheet'), 'bottom-sheet: a press on the scrim closes it');

await press('moving');
await pg.evaluate('reorder()');
await ok(at(500, 780, '.ui-bottom-sheet'), 'bottom-sheet: it stays when the list moves its row');
await ok(async () => (await focused()) === 'first', 'bottom-sheet: and keeps the focus');
await pg.keyboard.press('Escape');
await ok(gone('.ui-bottom-sheet'), 'bottom-sheet: Escape closes it there too');

/* tooltip */
const tip = (id: string) =>
  pg.evaluate<{ up: boolean; seen: string; x: number; y: number }>(`(() => {
    const anchor = document.querySelector('#${id}'), t = anchor.querySelector('.ui-tooltip');
    const a = anchor.getBoundingClientRect(), r = t.getBoundingClientRect();
    return { up: t.matches(':popover-open'), seen: getComputedStyle(t).opacity, x: r.left - a.left, y: r.top - a.top };
  })()`);
const same = (a: { x: number; y: number }, c: { x: number; y: number }) =>
  Math.abs(a.x - c.x) < 0.1 && Math.abs(a.y - c.y) < 0.1;
for (const side of ['top', 'bottom', 'right', 'left']) {
  const rest = await tip(`open-${side}`);
  await ok(!rest.up && rest.seen === '0', `tooltip ${side}: at rest it is hidden, in its place`);
  for (const where of ['open', 'cut']) {
    const id = `${where}-${side}`;
    await pg.locator(`#${id} button`).hover();
    await settled(pg);
    const now = await tip(id);
    await ok(now.up && now.seen === '1', `tooltip ${side}, ${where}: hover lifts it`);
    await ok(same(now, rest), `tooltip ${side}, ${where}: it stands where the stylesheet puts it`);
  }
}
await pg.mouse.move(500, 5);
await ok(async () => !(await tip('cut-left')).up, 'tooltip: it leaves with the pointer');
const small = await tip('small');
await pg.locator('#small button').hover();
await settled(pg);
const zoomed = await tip('small');
await ok(zoomed.up && same(zoomed, small), 'tooltip: in a zoomed frame too');
const type = (id: string) =>
  pg.evaluate<string>(`(() => {
    const t = document.querySelector('#${id} .ui-tooltip'), s = getComputedStyle(t);
    return [s.font, s.letterSpacing, t.offsetWidth, t.offsetHeight].join();
  })()`);
await pg.locator('#tip-loud button').hover();
await settled(pg);
await ok(
  async () => (await tip('tip-loud')).up && (await type('tip-loud')) === (await type('open-right')),
  'tooltip: it takes no type from the spot it stands in',
);
await pg.locator('#late button').hover();
await pg.evaluate('late()');
await ok(async () => (await tip('late')).up, 'tooltip: put in while its anchor is hovered');

await pg.locator('#row-0 button').focus();
await pg.keyboard.press('Tab');
await pg.keyboard.press('Tab');
await settled(pg);
const row = await tip('row-0');
const stands = async () => {
  const now = await tip('row-2');
  return now.up && same(now, row);
};
await ok(stands, 'tooltip: by keys too, also when the focus scrolls the list');
const scroll = (by: number) => pg.evaluate(`document.querySelector('#list').scrollTop += ${by}`);
await scroll(20);
await ok(stands, 'tooltip: it goes along with a scroll');
await scroll(100);
await ok(async () => !(await tip('row-2')).up, 'tooltip: in its place once its anchor has left');
await scroll(-100);
await ok(stands, 'tooltip: and back with it');

await ok(async () => (await tip('pinned')).up, 'tooltip: show lifts it without hover');
await press('ask');
await ok(async () => !(await tip('pinned')).up, 'tooltip: a dialog covers it');

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
