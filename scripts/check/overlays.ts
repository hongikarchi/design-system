// What opens over the page, as a person presses it: the React components themselves, mounted on a page of their own.
//   modal, bottom-sheet, photo-viewer: while the screen does not take the close (it is saving), a press on the scrim
//     leaves the focus inside, so Tab still goes round and Escape still asks; otherwise the press closes it. Either way
//     a field in it is left first, so what is saved on leaving is saved (#380)
//   alert-dialog: a press on its scrim leaves the focus inside, so Escape still closes it and Tab still goes round (#375)
//   those four and biometric-prompt, in place or in the top layer: Tab goes round also as Safari has it, played in this
//     browser, since Safari's engine is not in the set: a pressed button takes no focus, Tab passes over what has no
//     tabindex and goes on from the place last pressed. The press itself moves neither the focus nor the list, so
//     Escape still closes when the button turned disabled or went away with it (#413)
//   the same: the control that has the focus turns disabled, is hidden or goes away. The focus is not moved; Escape
//     closes the layer it was in and no other, and the page does not hear it; Tab goes on from there, inside (#438).
//     While something has the focus Tab goes by that alone: autoFocus, a focus event that is held back, a portal, a
//     closed <details>, a web component, a shadow tree. A dialog that is not shown leaves the page its keys
//   bottom-sheet: with topLayer, opened from a spot that has faded out, it and its scrim are seen and pressed; a press on
//     the scrim closes it; it stays open when the list moves its row; in place or in the top layer it looks the same (#361)
//   bottom-sheet, tooltip: put in a spot with a type of its own (large, bold, centred), they look as anywhere else (#388)
//   responsive-modal: a sheet in a narrow window, in the middle of a wide one; what was typed and the focus stay when the
//     window changes; an answer that does not fit beside the other has a line of its own, and none is cut (#749)
//   date-field: its button opens a calendar on the date typed; a day pressed is written and closes it, Escape only
//     closes; the focus goes back to the button; in a narrow well there is no button (#749)
//   photo-viewer: from one photo to the next by the buttons, the arrow keys and a swipe, the focus inside; at actual size
//     neither the keys on the photo nor a swipe goes on (#749)
//   popover: in a low window with no room under or over its opener it moves up over it and is whole; higher than the
//     window, it scrolls (#824)
//   tooltip: on each side, a frame that clips does not cut it, by hover and by keys, where in the open it stands at the
//     same place as the stylesheet alone puts it; it goes along with a scroll until its anchor leaves the frame or is
//     covered by a dialog, and leaves with the pointer (#370)
// The same over a phone's keyboard: overlays-keyboard.ts; under a finger, and on the way out: overlays-touch.ts.
//   node scripts/check/overlays.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled, until } from './wait.ts';

const app = `
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AlertDialog } from './src/components/alert-dialog/AlertDialog';
import { BiometricPrompt } from './src/components/biometric-prompt/BiometricPrompt';
import { BottomSheet, BottomSheetOption } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { DateField } from './src/components/date-field/DateField';
import { Modal } from './src/components/modal/Modal';
import { PhotoViewer } from './src/components/photo-viewer/PhotoViewer';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { ResponsiveModal } from './src/components/responsive-modal/ResponsiveModal';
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
/* a button between two that loses the focus as it is pressed, in the way window.how says; barred, with all that
   follows it; hidden, with what holds it, a panel that keeps the keys it hears */
function Loses({ after = true }) {
  const [did, setDid] = useState('');
  window.renew = () => setDid('');
  const x = <Button id="x" disabled={did === 'stops'} onClick={() => setDid(window.how)}>저장</Button>;
  return <><Button id="before">앞</Button>
    {did !== 'goes' && <span hidden={did === 'hides'} onKeyDown={(e) => did === 'hides' && e.stopPropagation()}><fieldset disabled={did === 'bars'}>{x}{!after && <Button>뒤</Button>}</fieldset></span>}
    {after && <Button id="after">뒤</Button>}</>;
}
const Loser = ({ slot = 'children', ...rest }) => <Busy {...rest} {...{ [slot]: <Loses after={!rest.id.endsWith('-end')} /> }} />;
function Pop() {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor><Button id="pop" aria-haspopup="dialog" onClick={() => setOpen(true)}>더</Button>
    <Popover open={open} onClose={() => setOpen(false)}><Loses /></Popover></PopoverAnchor>;
}
/* a row whose removal is asked about: the answer closes the question and takes the row, the opener with it */
function Remove() {
  const [open, setOpen] = useState(false), [row, setRow] = useState(true), [ask, setAsk] = useState(false);
  return <><Button id="remove" onClick={() => { setRow(true); setOpen(true); }}>파일</Button>
    <BottomSheet open={open} onClose={() => setOpen(false)} title="파일">
      <BottomSheetOption id="kept">줄</BottomSheetOption>
      {row && <BottomSheetOption id="row" onClick={() => setAsk(true)}>지울 줄</BottomSheetOption>}
    </BottomSheet>
    <AlertDialog open={ask} onClose={() => setAsk(false)} title="지울까요?"
      actions={<Button id="sure" onClick={() => { setRow(false); setAsk(false); }}>지우기</Button>} /></>;
}
/* layers and fields that React draws elsewhere on the page */
function Elsewhere() {
  const [ask, setAsk] = useState(false);
  return <><Button id="ask-there" onClick={() => setAsk(true)}>지우기</Button><input id="under" />
    {createPortal(<AlertDialog open={ask} onClose={() => setAsk(false)} title="지울까요?"
      actions={<><Button id="there-1">취소</Button><Button id="there-2">지우기</Button></>} />, document.body)}
    {createPortal(<div style={{ position: 'fixed', zIndex: 99 }}><input id="far-1" /><input id="far-2" /></div>, document.body)}</>;
}
/* web components, by what is in them; each last in a dialog, first in one, and before a footer */
const own = {
  'two-fields': '<input><input>',
  'field-button': '<input><button>b</button>',
  'field-passed': '<input><button tabindex="-1">b</button>',
  'field-hidden': '<input><button hidden>b</button>',
  'none-inside': '<button tabindex="-1">a</button><button tabindex="-1">b</button>',
  'one-in-one': '<input><two-fields></two-fields>',
};
for (const [name, html] of Object.entries(own)) customElements.define(name, class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = html; }
});
const Own = ({ of: Part }) => {
  const part = <Part class="own" tabIndex={Part === 'none-inside' ? 0 : undefined} />;
  return <><Busy id={Part + '-last'} of={Modal} header="새 도면"><input />{part}</Busy>
    <Busy id={Part + '-foot'} of={Modal} header="새 도면" footer={<><Button id={Part + '-1'}>저장</Button><Button>취소</Button></>}>{part}</Busy>
    <Busy id={Part + '-first'} of={BottomSheet} title="공유">{part}<input /><Button id={Part + '-end'}>보내기</Button></Busy></>;
};
/* one of its own root, in an element that is taken off the page, or in a shadow tree with fields drawn on the page */
window.alone = (into) => (window.root = createRoot(into)).render(
  <Modal open header="새 도면" footer={<Button>저장</Button>} onClose={() => { window.asked += 1; }}><input />
    {into.host && createPortal(<div style={{ position: 'fixed', zIndex: 99 }}><input id="out-1" /><input id="out-2" /></div>, document.body)}</Modal>);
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
function Album() {
  const [at, setAt] = useState(0);
  return <Busy id="album" of={PhotoViewer} title={'사진 ' + (at + 1)} count={3} index={at} onIndexChange={setAt}><div style={{ width: 2000, height: 1500 }} /></Busy>;
}
const sides = ['top', 'bottom', 'right', 'left'];
const Low = ({ high, side }) => <div style={{ position: 'fixed', top: 150, left: 40 }}><PopoverAnchor>
  <Button aria-haspopup="dialog">더</Button><Popover open side={side}><div id="tall" style={{ flex: 'none', height: high }}>판</div></Popover></PopoverAnchor></div>;
window.low = (high, side) => { window.lows?.unmount(); const at = document.createElement('div'); document.body.append(at); (window.lows = createRoot(at)).render(<Low high={high} side={side} />); };
createRoot(document.querySelector('#app')).render(<>
  <Ask />
  <Busy id="modal" of={Modal} header="이름 바꾸기" footer={<Button>저장</Button>}><input aria-label="이름" onBlur={() => window.left.push(window.asked)} /></Busy>
  <Busy id="sheet" of={BottomSheet} title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
  <Busy id="top-sheet" of={BottomSheet} topLayer title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
  <Busy id="either" of={ResponsiveModal} title="새 도면" footer={<><Button>취소</Button><Button>지난달까지 모든 내역을 다시 계산하고 결과를 메일로 함께 보내기</Button></>}><input id="kept-words" aria-label="이름" /></Busy>
  <Busy id="photo" of={PhotoViewer} title="현장"><img alt="현장" /></Busy>
  <Busy id="bio" of={BiometricPrompt} fallbackAction={<Button>비밀번호 사용</Button>} />
  <Changing />
  {['', '-end'].map((end) => <span key={end}>
    <Loser id={'lose-modal' + end} of={Modal} header="새 도면" slot="footer" />
    <Loser id={'lose-alert' + end} of={AlertDialog} title="지울까요?" slot="actions" />
    <Loser id={'lose-sheet' + end} of={BottomSheet} title="공유" />
    <Loser id={'lose-top-sheet' + end} of={BottomSheet} topLayer title="공유" />
    <Loser id={'lose-photo' + end} of={PhotoViewer} title="현장" slot="actions" />
    <Loser id={'lose-bio' + end} of={BiometricPrompt} slot="fallbackAction" />
  </span>)}
  <Busy id="holds-pop" of={Modal} header="새 도면"><Pop /></Busy><Remove />
  <Busy id="auto" of={Modal} header="새 도면"><input id="auto-1" autoFocus /></Busy>
  <Busy id="quiet" of={Modal} header="새 도면"><div onFocus={(e) => e.stopPropagation()}><input id="quiet-1" /><input id="quiet-2" /></div></Busy>
  <Busy id="elsewhere" of={BottomSheet} title="공유"><Elsewhere /></Busy>
  <Busy id="folds" of={Modal} header="새 도면"><input id="folds-1" /><details><summary id="fold">더</summary><input /></details></Busy>
  {Object.keys(own).map((name) => <Own key={name} of={name} />)}
  <div id="veil"><Busy id="veiled" of={Modal} header="새 도면"><input /></Busy></div>
  <Busy id="holds-esc" of={Modal} header="새 도면" onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()}><Loses /></Busy>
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
  <input id="behind" aria-label="뒤 화면" /><Album />
  <div id="day" style={{ width: 300 }}><DateField label="시작하는 날" defaultValue="2026-12-31" /></div>
  <div id="half-day" style={{ width: 160 }}><DateField label="끝나는 날" defaultValue="2026-12-31" /></div>
  <dialog id="native"><button id="off" onClick={(e) => { e.currentTarget.disabled = true; }}>저장</button></dialog>
</>);`;

const file = await bundled(app);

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

/* date-field: the calendar its button opens */
const day = pg.locator('#day');
const typed = () =>
  day
    .locator('.ui-date-field__box input')
    .evaluateAll((all) => (all as unknown as { value: string }[]).map((x) => x.value).join('.'));
const on = (css: string) => () => pg.evaluate<boolean>(`document.activeElement.matches('${css}')`);
const calendar = day.getByRole('button', { name: '달력 열기' });
await ok(
  async () => (await pg.locator('.ui-date-field__open:visible').count()) === 1,
  'date-field: a narrow well has no button for the calendar',
);
await pg.clock.setFixedTime('2026-12-30T12:00:00'); // today stands before the date in its month
await calendar.click();
await settled(pg);
await ok(on('[role=dialog] [data-date="2026-12-31"]'), 'date-field: it opens on the date typed');
await pg.keyboard.press('Escape');
await ok(gone('[role=dialog]'), 'date-field: Escape closes the calendar');
await ok(on('.ui-date-field__open'), 'date-field: the focus goes back to its button');
await ok((await typed()) === '2026.12.31', 'date-field: and the date stays');
await calendar.press('Enter');
await settled(pg);
await pg.locator('[role=dialog] [data-date="2026-12-24"]').click();
await ok(gone('[role=dialog]'), 'date-field: a day pressed closes the calendar');
await ok(async () => (await typed()) === '2026.12.24', 'date-field: and is written in the boxes');
await ok(on('.ui-date-field__open'), 'date-field: then too the focus goes back to its button');

/* photo-viewer: from one photo to the next */
await press('album');
const photo = () => pg.locator('.ui-photo-viewer__place').innerText();
const swipe = (by: number) =>
  pg.evaluate(`{
    const el = document.querySelector('.ui-photo-viewer__stage');
    const send = (type, x) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 });
      el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchstart' ? [t] : [], changedTouches: [t] })); };
    send('touchstart', 500); send('touchend', 500 + ${by});
  }`);
await pg.keyboard.press('ArrowRight');
await ok(async () => (await photo()) === '2 / 3', 'photo-viewer: Right goes on to the next photo');
await swipe(-120);
await ok(async () => (await photo()) === '3 / 3', 'photo-viewer: so does a swipe to the left');
const next = pg.getByRole('button', { name: '다음 사진' });
await next.click({ force: true }); // it can still be pressed: aria-disabled, not disabled
await ok(
  async () => (await photo()) === '3 / 3' && (await next.getAttribute('aria-disabled')) === 'true',
  'photo-viewer: at the last it stays',
);
await ok(on('[role=dialog] .ui-photo-viewer__step'), 'photo-viewer: the focus stays on the button');
await swipe(20);
await ok(async () => (await photo()) === '3 / 3', 'photo-viewer: a small movement is no swipe');
await swipe(120);
await ok(async () => (await photo()) === '2 / 3', 'photo-viewer: a swipe to the right goes back');
await pg.getByRole('button', { name: '실제 크기' }).click();
await pg.locator('.ui-photo-viewer__stage').press('ArrowRight');
await swipe(-120);
await settled(pg);
await ok(
  async () =>
    (await photo()) === '2 / 3' &&
    (await pg.evaluate<number>("document.querySelector('.ui-photo-viewer__stage').scrollLeft")) > 0,
  'photo-viewer: at actual size the arrow keys scroll the photo, and a finger moves it',
);
await pg.keyboard.press('Escape');
await ok(async () => (await focused()) === 'album', 'photo-viewer: closed, the focus goes back');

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
const isOpen = () => pg.evaluate<number>("document.querySelectorAll('[aria-modal]').length");
/* one that Escape left open must not stand in the way of the next */
const shut = async () => {
  for (let n = await isOpen(); n > 0; n -= 1) {
    await pg.evaluate("[...document.querySelectorAll('[aria-modal]')].at(-1)?.focus()");
    await pg.keyboard.press('Escape');
  }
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

/* the control that has the focus loses it (#438); the next key goes on from where it was */
const nobody = () => pg.evaluate<boolean>('document.activeElement === document.body');
await pg.evaluate(`{
  // added while no dialog is open: a listener that is first in the page, and one as most pages have it
  document.addEventListener('keydown', (e) => e.key === 'Escape' && caught++, true);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && heard++);
  window.addEventListener('keydown', (e) => e.isTrusted && (window.real = e), true);
  window.caught = window.heard = 0;
}`);
const lose = async (by: string) => {
  await pg.evaluate('renew(); new Promise((done) => requestAnimationFrame(done))');
  if (by === 'mouse') await pg.locator('#x').click();
  else {
    await pg.locator('#x').focus();
    await pg.keyboard.press('Enter');
  }
  await until(nobody);
};
const dialogs = ['modal', 'alert', 'sheet', 'top-sheet', 'photo', 'bio'];
// the button is the last there; not in the photo viewer, whose close button comes after it
const ends = ['modal-end', 'alert-end', 'sheet-end', 'top-sheet-end', 'bio-end'];
for (const [how, by, ids] of [
  ['stops', 'key', dialogs],
  ['goes', 'key', dialogs],
  ['hides', 'key', dialogs],
  ['bars', 'key', ends],
  ['stops', 'mouse', dialogs],
  ['bars', 'mouse', ['modal-end', 'sheet-end']],
] as const)
  for (const id of ids) {
    const what = `${id}, the focused button ${how}, by ${by}`;
    await pg.evaluate(`how = '${how}'`);
    await press('lose-' + id);
    await lose(by);
    await ok(nobody, `${what}: nothing moves the focus`);
    await pg.keyboard.press('Tab');
    const next = id.endsWith('-end') ? (await spot()) === 0 : (await focused()) === 'after';
    await ok(next, `${what}: Tab goes on${id.endsWith('-end') ? ', round to the first' : ''}`);
    await lose(by);
    await pg.keyboard.press('Shift+Tab');
    await ok((await focused()) === 'before', `${what}: Shift+Tab goes one back`);
    await lose(by);
    await pg.evaluate('heard = caught = 0');
    await pg.keyboard.press('Escape');
    await ok(async () => !(await isOpen()), `${what}: Escape closes it`);
    await ok(async () => (await focused()) === 'lose-' + id, `${what}: the focus goes back`);
    await ok((await pg.evaluate('heard')) === 0, `${what}: the page behind does not hear it`);
    await ok((await pg.evaluate('caught')) === 1, `${what}: one that catches it hears it once`);
    await shut();
  }

/* layers: the one the focus was in closes, and no other */
await pg.evaluate("how = 'stops'");
await press('holds-pop');
await press('pop');
await lose('key');
await pg.keyboard.press('Tab');
await ok((await focused()) === 'after', 'popover in a modal: Tab goes on in the popover');
await lose('key');
await pg.keyboard.press('Escape');
await ok(gone('.ui-popover'), 'popover in a modal: Escape closes the popover');
await ok((await isOpen()) === 1, 'popover in a modal: and leaves the modal');
await ok((await focused()) === 'pop', 'popover in a modal: the focus goes back to its opener');
await pg.evaluate("document.querySelector('#native').showModal()");
await pg.keyboard.press('Enter');
await until(nobody);
await pg.keyboard.press('Escape');
await ok(
  () => pg.evaluate("!document.querySelector('#native').open"),
  'a <dialog> over a modal: Escape closes the <dialog>',
);
await ok((await isOpen()) === 1, 'a <dialog> over a modal: and leaves the modal');
await shut();
for (const key of ['Tab', 'Escape']) {
  for (const id of ['remove', 'row', 'sure']) await press(id);
  await ok(nobody, 'a row gone with the question about it: the focus has nowhere to go back to');
  await pg.keyboard.press(key);
  if (key === 'Escape') await ok(gone('.ui-bottom-sheet'), 'then Escape closes the sheet');
  else await ok((await focused()) === 'kept', 'then Tab starts at the head of the sheet');
  await shut();
}

/* something has the focus: Tab goes by it, not by what was told before. From, the key, to */
const named = () =>
  pg.evaluate<string>('document.activeElement.id || document.activeElement.ariaLabel');
const goes = async (from: string, key: string, to: string, what: string) => {
  await pg.locator('#' + from).focus();
  await pg.keyboard.press(key);
  await ok((await named()) === to, `${what}: ${key} from ${from} goes to ${to}`);
};
await press('auto');
await pg.keyboard.press('Tab');
await ok(async () => (await spot()) === 0, 'autoFocus: Tab goes round to the close button');
await shut();
await press('auto');
await pg.keyboard.press('Shift+Tab');
await ok(async () => (await spot()) === 0, 'autoFocus: Shift+Tab goes back to it');
await shut();
await press('quiet');
await goes('quiet-2', 'Tab', '닫기', 'a focus event held back');
await goes('quiet-2', 'Shift+Tab', 'quiet-1', 'a focus event held back');
await shut();
await press('elsewhere');
await goes('far-1', 'Tab', 'far-2', 'fields in a portal');
await goes('far-2', 'Shift+Tab', 'far-1', 'fields in a portal');
await press('ask-there');
await goes('there-1', 'Tab', 'there-2', 'an alert dialog in a portal');
await goes('there-2', 'Tab', 'there-1', 'an alert dialog in a portal');
await goes('there-1', 'Shift+Tab', 'there-2', 'an alert dialog in a portal');
await pg.keyboard.press('Escape');
await ok((await isOpen()) === 1, 'an alert dialog in a portal: Escape closes it alone');
await shut();
await press('folds');
await goes('folds-1', 'Tab', 'fold', 'a closed <details> at the end');
await goes('fold', 'Tab', '닫기', 'a closed <details> at the end');
await pg.keyboard.press('Shift+Tab');
await ok((await focused()) === 'fold', 'a closed <details> at the end: Shift+Tab goes round to it');
await shut();

/* a web component has the focus: the browser goes on inside it, and no further than the dialog. A place in it is the
   number of the child, and of the child in that one; none is the component itself */
for (const [id, from, key, to] of [
  ['two-fields-last', '0', 'Tab', '1'],
  ['two-fields-last', '1', 'Tab', '닫기'],
  ['two-fields-first', '1', 'Shift+Tab', '0'],
  ['two-fields-first', '0', 'Shift+Tab', 'two-fields-end'],
  ['field-button-last', '0', 'Tab', '1'],
  ['field-button-last', '1', 'Tab', '닫기'],
  ['field-button-foot', '0', 'Tab', '1'],
  ['field-passed-last', '0', 'Tab', '닫기'],
  ['field-passed-foot', '0', 'Tab', 'field-passed-1'],
  ['field-hidden-last', '0', 'Tab', '닫기'],
  ['field-hidden-foot', '0', 'Tab', 'field-hidden-1'],
  ['none-inside-last', '', 'Tab', '닫기'],
  ['none-inside-first', '', 'Shift+Tab', 'none-inside-end'],
  ['one-in-one-last', '0', 'Tab', '1/0'],
  ['one-in-one-last', '1/1', 'Tab', '닫기'],
  ['one-in-one-first', '1/0', 'Shift+Tab', '0'],
] as const) {
  await press(id);
  await until(async () => !(await nobody()));
  await pg.evaluate(
    "((way) => { let el = document.querySelector('.own'); for (const i of way) el = el.shadowRoot.children[i]; el.focus(); })(" +
      `${JSON.stringify(from.split('/').filter(Boolean))})`,
  );
  await pg.keyboard.press(key);
  const at = await pg.evaluate<string>(`(() => {
    let el = document.activeElement;
    const way = [];
    for (let next; (next = el.shadowRoot?.activeElement); el = next) way.push([...next.parentNode.children].indexOf(next));
    return way.join('/') || el.id || el.ariaLabel;
  })()`);
  await ok(at === to, `a web component, ${id}: ${key} from ${from || 'itself'} goes to ${to}`);
  if (id.endsWith('-foot'))
    await ok(
      await pg.evaluate('stops'),
      `a web component, ${id}, as in Safari: Tab can stop after it`,
    );
  await shut();
}

/* Safari before 17.4 cannot say what is shown */
await pg.evaluate(
  'kept174 = Element.prototype.checkVisibility; delete Element.prototype.checkVisibility',
);
await press('modal');
await pg.locator('.ui-modal__foot button').focus();
await pg.keyboard.press('Tab');
await ok((await spot()) === 0, 'without checkVisibility: Tab goes round');
await shut();
await pg.evaluate("how = 'hides'");
await press('lose-modal');
await lose('key');
await pg.keyboard.press('Escape');
await ok(async () => !(await isOpen()), 'without checkVisibility: Escape closes it');
await shut();
await pg.evaluate('Element.prototype.checkVisibility = kept174');

/* the dialog says no to the key: so is the one the browser has */
await pg.evaluate("how = 'stops'");
await press('holds-esc');
await lose('key');
await pg.keyboard.press('Escape');
await ok(
  () => pg.evaluate('real.defaultPrevented'),
  'a dialog that holds Escape back: the browser does nothing with it either',
);
await pg.locator('.ui-modal__head button').click();

/* open, but not shown: the page has its keys */
const unseen = async (what: string) => {
  await until(nobody);
  const before = await asked();
  await pg.evaluate('heard = 0');
  await pg.keyboard.press('Escape');
  await ok((await pg.evaluate('heard')) === 1, `${what}: the page hears Escape`);
  await ok((await asked()) === before, `${what}: the dialog is not asked to close`);
  await pg.keyboard.press('Tab');
  await ok(
    () => pg.evaluate("!nobody() && !document.activeElement.closest('[aria-modal]')"),
    `${what}: Tab goes on in the page`,
  );
};
await pg.evaluate('nobody = () => document.activeElement === document.body');
await press('veiled');
await pg.evaluate("document.querySelector('#veil').hidden = true");
await unseen('a dialog in a hidden part');
await pg.evaluate("document.querySelector('#veil').hidden = false");
await shut();
await pg.evaluate(
  "window.host = document.createElement('div'); document.body.prepend(host); alone(host)",
);
await ok(async () => (await spot()) === 1, 'a dialog of a root of its own: the focus moves in');
await pg.evaluate('host.remove()');
await unseen('a dialog whose root was taken off the page');

/* in a shadow tree: the document sees only its host */
await pg.evaluate(`{
  const host = document.createElement('div');
  host.id = 'shade';
  document.body.prepend(host);
  alone(host.attachShadow({ mode: 'open' }));
}`);
const inShade = () =>
  pg.evaluate<number>(
    "(({ shadowRoot: s }) => [...s.querySelectorAll('button, input')].indexOf(s.activeElement))(document.querySelector('#shade'))",
  );
await ok(async () => (await inShade()) === 1, 'a dialog in a shadow tree: the focus moves in');
for (const [key, to] of [
  ['Tab', 2],
  ['Tab', 0],
  ['Shift+Tab', 2],
  ['Shift+Tab', 1],
] as const) {
  await pg.keyboard.press(key);
  await ok((await inShade()) === to, `a dialog in a shadow tree: ${key} goes to ${to}`);
}
await goes('out-1', 'Tab', 'out-2', 'a dialog in a shadow tree, fields in a portal');
await pg.evaluate("document.querySelector('#shade').shadowRoot.querySelector('input').focus()");
await pg.evaluate("document.querySelector('#shade').shadowRoot.activeElement.disabled = true");
await pg.waitForTimeout(100);
await pg.keyboard.press('Tab');
await ok((await inShade()) === 2, 'a dialog in a shadow tree: the focus lost, Tab goes on');
await pg.evaluate("root.unmount(); document.querySelector('#shade').remove()");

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

/* responsive-modal */
await press('either');
await pg.keyboard.type('1층');
const form = () =>
  pg.evaluate<{
    sheet: boolean;
    middle: boolean;
    kept: boolean;
    cut: boolean;
    wide: number;
  }>(`(() => {
    const r = document.querySelector('.ui-responsive-modal').getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) < 1;
    const field = document.querySelector('#kept-words');
    return {
      sheet: near(r.left, 0) && near(r.right, innerWidth) && near(r.bottom, innerHeight),
      middle: near(r.left, innerWidth - r.right) && near(r.top, innerHeight - r.bottom) && r.width <= 416,
      kept: document.activeElement === field && field.value === '1층',
      cut: [...document.querySelectorAll('.ui-responsive-modal footer button')].some((e) => {
        const at = e.getBoundingClientRect();
        return e.scrollWidth > e.clientWidth || at.left < r.left || at.right > r.right;
      }),
      wide: document.querySelector('.ui-responsive-modal footer button').offsetWidth,
    };
  })()`);
for (const [width, sheet] of [
  [1000, false],
  [320, true],
  [639, true],
  [640, false],
] as const) {
  await pg.setViewportSize({ width, height: 800 });
  await settled(pg);
  const now = await form();
  await ok(sheet ? now.sheet : now.middle, `responsive-modal: its form in a window of ${width}`);
  await ok(now.kept, `responsive-modal: what was typed and the focus stay (${width})`);
  await ok(!now.cut, `responsive-modal: no answer is cut (${width})`);
  if (width === 320) await ok(now.wide > 250, 'bottom-sheet: an answer on its own line fills it');
}
await pg.setViewportSize({ width: 1000, height: 800 });
await pg.keyboard.press('Escape');
await ok(gone('.ui-responsive-modal'), 'responsive-modal: Escape closes it');
await ok((await focused()) === 'either', 'responsive-modal: the focus goes back');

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

await pg.keyboard.press('Escape');
await pg.setViewportSize({ width: 1000, height: 340 });
const inWindow = (scrolls: boolean) => () =>
  pg.evaluate<boolean>(`(() => {
    const p = document.querySelector('#tall')?.closest('.ui-popover'), r = p?.getBoundingClientRect();
    return !!r && r.height > 200 && r.top >= 0 && r.bottom <= innerHeight && p.scrollHeight > p.clientHeight + 1 === ${scrolls};
  })()`);
for (const side of ['bottom', 'top']) {
  await pg.evaluate(`low(220, '${side}')`);
  await ok(
    inWindow(false),
    `popover, ${side}: in a low window it is whole, over its opener (#824)`,
  );
  await pg.evaluate(`low(500, '${side}')`);
  await ok(inWindow(true), `popover, ${side}: higher than the window it scrolls (#824)`);
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
