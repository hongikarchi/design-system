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
//   tooltip: on each side, a frame that clips does not cut it, by hover and by keys, where in the open it stands at the
//     same place as the stylesheet alone puts it; it goes along with a scroll until its anchor leaves the frame or is
//     covered by a dialog, and leaves with the pointer (#370)
//   bottom-sheet, drawer, modal and alert-dialog, as components and as plain HTML: while a phone's keyboard is up they stand in what
//     is still seen, with their foot and the field typed in; two fingers, a hardware keyboard and a page's own code for
//     it do not move them, closed they listen to nothing (#432). The keyboard is played: a computer's browser has none.
//     With a form around the body and the foot only the body scrolls (#433), in a large modal too (#445). On a phone on
//     its side the title gives way, so the field and the foot are seen together there too, also when a message makes the
//     foot higher and with a closed dialog written before it; with no button in the foot to leave by, or no foot, it is the
//     close button that stays with the field, unless the title is so long that no field fits under it; a page's own
//     colour on the foot is kept (#545)
//   modal: in a low window on a computer the answers stay in sight at every size, and no field that gets the focus is
//     behind them, by Tab too; in a very low one they leave half of it to the rest. What hangs from the last field of a
//     short one is cut by nothing but the modal's own edge. Content put into it without a body is laid out as on any
//     page, and one that is hidden stays hidden (#488). A long one with fewer than two buttons at its foot keeps the
//     head with its close button in sight at every size, with no field behind it; with two the head goes as before. A
//     sticky header in the body stops under that head, one in a pane of its own at the top of the pane (#561)
//   modal, bottom-sheet: under a title that stays, what passes ends as far below its words as the body began; at the top
//     nothing is marked or drawn, before a scroll and after it (#608)
//   app-frame, as a component and as plain HTML: while the keyboard is up it is as high as what is seen, so the foot of a
//     detail panel, and a comment box at the screen's end with its button, also as it grows, stand over the keyboard; a
//     field of a sheet written in the frame moves the sheet alone. Under a notice it is high from its own place on; one
//     that grows with its page is left to the page's scroll, and one in a frame or in a layer to what it stands in; the
//     caller's ref still gets the element (#445). drawer: no higher than a phone's bars leave (#445)
//   every layer over the page, on a phone whose safe areas the page is told of (viewport-fit=cover), upright and on its
//     side, with the keyboard up and without: its title, its close button and its answers stand clear of the clock, the
//     camera and the home bar, and an app-frame in it, which does so by itself, does not get the space twice (#675)
//   toast, snackbar, as components and as plain HTML: over the tab bar of an app-frame and the foot a panel pins there, also
//     when the bar goes for a keyboard or a wide window and comes back; without one they stand as on any page (#572)
//   bottom-sheet, drawer and modal: after a save that is refused, at once or a moment later, the first refused field is
//     seen with its label and its message, with the keyboard up too; a page that scrolls or moves the focus by itself,
//     and a person who has gone on, are not moved a second time (#458)
//   the same four, under a real finger: the second press of a double press on what closes one does not reach the page
//     under it, also when the answer closes it a moment later; every other place reacts at once, and so does the same one
//     a moment later or after Escape (#461). A mouse press closes one only when it begins and ends on the backdrop (#463)
//   the plain HTML ones, the photo viewer and the biometric prompt too: on closing, the dialog and its backdrop are seen
//     on their way out; it closes when its own movement is over, not with one inside it, nor by the timer behind it (#468);
//     opened again meanwhile it stays, by the page's own close() and showModal() too, with reduced motion as well (#479)
//   node scripts/check/overlays.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled, until, unhurried } from './wait.ts';

const app = `
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AlertDialog } from './src/components/alert-dialog/AlertDialog';
import { BiometricPrompt } from './src/components/biometric-prompt/BiometricPrompt';
import { BottomSheet, BottomSheetOption } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { Modal } from './src/components/modal/Modal';
import { PhotoViewer } from './src/components/photo-viewer/PhotoViewer';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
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
const sides = ['top', 'bottom', 'right', 'left'];
createRoot(document.querySelector('#app')).render(<>
  <Ask />
  <Busy id="modal" of={Modal} header="이름 바꾸기" footer={<Button>저장</Button>}><input aria-label="이름" onBlur={() => window.left.push(window.asked)} /></Busy>
  <Busy id="sheet" of={BottomSheet} title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
  <Busy id="top-sheet" of={BottomSheet} topLayer title="공유"><BottomSheetOption>링크 복사</BottomSheetOption><BottomSheetOption>메일</BottomSheetOption></Busy>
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
  <input id="behind" aria-label="뒤 화면" />
  <dialog id="native"><button id="off" onClick={(e) => { e.currentTarget.disabled = true; }}>저장</button></dialog>
</>);`;

/* the sheets of a phone, with a keyboard that is played: Chrome and Safari on a computer have none, so the page gets a
   visualViewport whose numbers and events the check gives, as a phone's keyboard changes them */
const phoneApp = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AlertDialog } from './src/components/alert-dialog/AlertDialog';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { CommentBox } from './src/components/comment-box/CommentBox';
import { DetailPanel } from './src/components/detail-panel/DetailPanel';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { Snackbar } from './src/components/snackbar/Snackbar';
import { Toast } from './src/components/toast/Toast';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/behaviours';
import './src/lib/ui/topics/content';
import './src/lib/ui/topics/content.css';
import './src/lib/ui/topics/form.css';
import './src/lib/ui/topics/navigation';
import './src/lib/ui/topics/navigation.css';
import './src/lib/ui/topics/share.css';

const view = Object.assign(new EventTarget(), { width: innerWidth, height: innerHeight, offsetTop: 0, scale: 1, held: 0 });
for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
  view[name] = (...of) => { view.held += by; EventTarget.prototype[name].apply(view, of); };
}
Object.defineProperty(window, 'visualViewport', { value: view });
// as an iPhone has it where the page does not scroll: moving what is seen takes from innerHeight, and is told as a scroll
const high = innerHeight;
Object.defineProperty(window, 'innerHeight', { get: () => high - view.offsetTop });
// and rects count from the edge of what is seen there, while what is fixed counts from the window's (issue #445)
window.glass = false;
const { getBoundingClientRect } = Element.prototype;
Element.prototype.getBoundingClientRect = function () {
  const { x, y, width, height } = getBoundingClientRect.call(this);
  return new DOMRect(x, y - (glass ? view.offsetTop : 0), width, height);
};
window.see = (now) => {
  const { height, offsetTop } = view;
  Object.assign(view, { width: innerWidth, height: high, offsetTop: 0, scale: 1 }, now);
  if (view.height !== height) view.dispatchEvent(new Event('resize'));
  if (view.offsetTop !== offsetTop) view.dispatchEvent(new Event('scroll'));
};

const n = Array.from({ length: 30 }, (_, i) => i); // more than the window holds
const fields = n.map((i) => <label key={i} className="ui-text-field"><span className="ui-label">{'칸 ' + i}</span><input className="ui-input" /></label>);
const answers = <><Button>취소</Button><Button variant="primary" data-save="" onClick={() => (window.saved = true)}>저장</Button></>;
const Hung = () => {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor>
    <Button id="hung" aria-haspopup="dialog" onClick={() => setOpen(true)}>더</Button>
    <Popover open={open} onClose={() => setOpen(false)}><input className="ui-input" /></Popover>
  </PopoverAnchor>;
};
const sheet = (type, footer, children) => (p) => <BottomSheet type={type} title="새 도면" footer={footer} {...p}>{children}</BottomSheet>;
const scenes = {
  'React sheet, footer': sheet('content', answers, fields),
  'React sheet, footer, actions': sheet('actions', answers, fields),
  'React sheet, form': sheet('actions', undefined, <form><div className="ui-bottom-sheet__body">{fields}</div>
    <div className="ui-bottom-sheet__foot">{answers}</div></form>),
  'React sheet, one column': sheet('content', undefined, <div>{fields}<div>{answers}</div></div>),
  'React modal': (p) => <Modal header="새 도면" footer={answers} {...p}>{fields[0]}</Modal>,
  'React modal, long': (p) => <Modal header="새 도면" footer={answers} {...p}>{fields}</Modal>,
  'React modal l, a form around it': (p) => <form><Modal size="l" header="새 도면" footer={answers} {...p}>{fields}</Modal></form>,
  'React alert dialog': (p) => <AlertDialog title="새 도면" actions={answers} {...p}><input className="ui-input" /></AlertDialog>,
};
/* what opens beside its button, or is open from the start: the folded steps of a path, and the panel of a colour picker */
const menu = (open) => '<nav class="ui-breadcrumb" aria-label="경로"><ol><li><span class="ui-breadcrumb__more" data-ui="menu"><button type="button" aria-haspopup="menu" aria-expanded="' + open + '" aria-label="가려진 단계">…</button>' +
  '<span class="ui-float" role="menu"' + (open ? '' : ' hidden') + '>' + '<button type="button" class="ui-opt" role="menuitem">도면</button>'.repeat(4) + '</span></span></li></ol></nav>';
const picker = '<div class="ui-color-picker"><span class="ui-label">색</span><div class="ui-color-picker__box"><div class="ui-color-picker__field"><button type="button" class="ui-color-picker__swatch" aria-label="색"></button></div>' +
  '<div class="ui-float ui-color-picker__panel" role="dialog" aria-label="색"><div class="ui-color-picker__plane"></div><div class="ui-color-picker__hue"></div></div></div></div>';
const others = {
  'popover in a sheet': sheet('content', answers, <>{fields}<Hung />{fields}</>),
  'React modal l, long': (p) => <Modal size="l" header="새 도면" footer={answers} {...p}>{fields}</Modal>,
  'React modal, a menu at its end': (p) => <Modal header="새 도면" footer={answers} {...p}>{fields[0]}<div dangerouslySetInnerHTML={{ __html: menu(true) }} /></Modal>,
  'React modal, a colour picker at its end': (p) => <Modal header="새 도면" footer={answers} {...p}>{fields.slice(0, 2)}<div dangerouslySetInnerHTML={{ __html: picker }} /></Modal>,
};
/* a phone's screen in the app frame */
const framed = (children, className) => () => <AppFrame className={className} form="phone" topBar={<b>도면</b>} tabBar={<b>탭</b>}>{children}</AppFrame>;
const line = <><input className="ui-input" /><Button size="s">보내기</Button></>;
const rows = n.map((i) => <p key={i}>{'줄 ' + i}</p>);
const send = () => { window.saved = true; };
const written = <><input className="ui-input" />{rows}<CommentBox onSend={send} /></>;
const panel = <DetailPanel actions={answers}>{fields}</DetailPanel>;
const [Under, Fills, Auto, Fixed] = ['under', 'fills', 'auto', 'fixed'].map((name) => framed(panel, name));
const notice = <p className="notice">알림</p>;
Object.assign(others, {
  'React frame, a panel that is written in': framed(panel),
  'React frame, a panel with a writing line': framed(<DetailPanel actions={answers} write={line}>{rows}</DetailPanel>),
  'React frame, a comment box at the end': framed(written),
  'React frame, under a notice, a panel that is written in': () => <>{notice}<Under /></>,
  'React frame that fills a column, a panel that is written in': () => <div className="column">{notice}<Fills /></div>,
  'React frame that fills a row, a panel that is written in': () => <div className="row">{notice}<Auto /></div>,
  'React frame, fixed, after a page, a panel that is written in': () => <><p className="before">앞</p><Fixed /></>,
  'React frame that may grow, a comment box at the end': framed(<><input className="ui-input" />{rows.slice(0, 9)}<CommentBox onSend={send} /></>, 'least'),
  'React frame in a frame, a comment box at the end': framed(<AppFrame className="inner" form="phone">{written}</AppFrame>),
  'React frame, a sheet in it': framed(<>{rows}<BottomSheet open type="content" title="새 도면" footer={answers}>{fields}</BottomSheet></>),
});
others['React AppFrame, given a ref'] = () => <AppFrame ref={(el) => { window.given = el; }}>{rows}</AppFrame>;
let root;
function Scene({ of: Part }) {
  const [open, setOpen] = useState(true);
  window.shut = () => flushSync(() => setOpen(false));
  return <Part open={open} onClose={() => setOpen(false)} />;
}

const inputs = n.map((i) => '<label class="ui-text-field"><span class="ui-label">칸 ' + i + '</span><input class="ui-input"></label>').join('');
const buttons = '<button type="button" class="ui-button">취소</button><button type="button" class="ui-button" data-variant="primary" data-save onclick="saved = true">저장</button>';
const part = (name) => (body, tag = 'div') => '<' + tag + ' class="' + name + '__body">' + inputs + '</' + tag + '><footer class="' + name + '__foot">' + body + buttons + '</footer>';
const inSheet = part('ui-bottom-sheet'), inDrawer = part('ui-drawer');
const head = '<header class="ui-drawer__head"><h2>새 도면</h2></header>';
const top = '<span class="ui-bottom-sheet__handle"></span><p class="ui-bottom-sheet__title">새 도면</p>';
const form = (html) => '<form>' + html + '</form>';
const alertLine = '<p role="alert" style="flex: 1 0 100%"></p>';
const failed = '<p role="alert">저장하지 못했습니다</p>';
const large = 'data-size="l" role="dialog"', inModal = part('ui-modal');
const modalHead = '<header class="ui-modal__head"><h2>새 도면</h2></header>';
const pages = {
  'sheet': ['ui-bottom-sheet', top + inSheet('')],
  'sheet, form': ['ui-bottom-sheet', top + form(inSheet(''))],
  'sheet, form, parts of the drawer': ['ui-bottom-sheet', form(head + inDrawer(alertLine, 'fieldset'))],
  'sheet, form, an alert line, two fieldsets': ['ui-bottom-sheet', form(head + failed + '<fieldset><input class="ui-input"></fieldset>' + inDrawer('', 'fieldset'))],
  'modal': ['ui-modal', modalHead + inModal('')],
  'modal, a fieldset': ['ui-modal', modalHead + inModal('', 'fieldset')],
  'modal s, form around all': ['ui-modal', form(modalHead + failed + inModal(alertLine, 'fieldset')), 'data-size="s"'],
  'modal l': ['ui-modal', modalHead + inModal(''), large],
  'modal l, form': ['ui-modal', modalHead + form(inModal('')), large],
  'modal l, form around all': ['ui-modal', form(modalHead + failed + inModal(alertLine, 'fieldset')), large],
  'alert dialog': ['ui-alert-dialog', '<h2>새 도면</h2><input class="ui-input"><div class="ui-alert-dialog__foot">' + buttons + '</div>'],
  'drawer': ['ui-drawer', head + inDrawer('')],
  'drawer, form': ['ui-drawer', head + form(inDrawer(''))],
  'drawer, form around all': ['ui-drawer', form(head + inDrawer(alertLine, 'fieldset'))],
  'sheet, a page that moves it itself': ['own ui-bottom-sheet', form(head + inDrawer('', 'fieldset'))],
  'drawer, a page that moves it itself': ['own ui-drawer', form(head + inDrawer('', 'fieldset'))],
};
const said = '두 도면을 <b>하나로</b> 합칩니다. <a href="#">무엇이 달라지나</a> <button class="ui-button">취소</button> <button class="ui-button">합치기</button><p style="margin: 16px 0">가</p><p style="margin: 16px 0">나</p>';
const shut = modalHead + '<div class="ui-modal__body">' + said + '</div>';
const atEnd = (html, fields = 1) => '<dialog class="ui-layer ui-modal" aria-label="새 도면">' + modalHead + '<div class="ui-modal__body">' + inputs.split('</label>').slice(0, fields).join('</label>') + '</label>' + html + '</div><footer class="ui-modal__foot">' + buttons + '</footer></dialog>';
const odd = {
  'modal without a body': '<dialog class="ui-layer ui-modal" aria-label="새 도면">' + said + '</dialog><div id="plain">' + said + '</div>',
  'modals that are hidden': '<style>@layer page { .gone { display: none; } }</style><div popover class="ui-layer ui-modal">' + shut + '</div><div class="ui-layer ui-modal gone">' + shut + '</div>',
  'modal, long answers': '<dialog class="ui-layer ui-modal" aria-label="새 도면">' + modalHead + '<div class="ui-modal__body">' + inputs + '</div><footer class="ui-modal__foot">' +
    ['바꾼 내용 모두 버리기', '지금까지 쓴 것만 저장', '저장하고 다음 도면 열기'].map((t) => '<button type="button" class="ui-button">' + t + '</button>').join('') + '</footer></dialog>',
  'modal, a menu at its end': atEnd(menu(false)),
  'modal, a menu at the end of its fields': atEnd(menu(false), 4),
  'modal, the menu of a bar at its end': atEnd('<div style="position: relative; z-index: 2">' + menu(false) + '</div>'),
};
const framePage = (screen, more = '') => '<div class="ui-app-frame' + more + '" data-form="phone" data-ui="app-frame"><header class="ui-app-frame__top"><b>도면</b></header>' +
  '<main class="ui-app-frame__screen">' + screen + '</main><div class="ui-app-frame__tab-bar"><b>탭</b></div></div>';
const panelPage = (body, write, more) => framePage('<section class="ui-detail-panel" data-foot="pinned"><div class="ui-detail-panel__body">' + body +
  '</div><footer class="ui-detail-panel__foot">' + write + '<div class="ui-detail-panel__actions">' + buttons + '</div></footer></section>', more);
const lines = n.map((i) => '<p>줄 ' + i + '</p>').join('');
const writtenPage = (lines) => '<input class="ui-input">' + lines + '<div class="ui-comment-box" data-state="rest" data-ui="comment-box"><textarea rows="1"></textarea><span aria-live="polite"></span>' +
  '<div class="ui-comment-box__foot"><span class="ui-comment-box__answers"><button type="button" class="ui-button" data-variant="primary" data-size="s" onclick="saved = true">보내기</button></span></div></div>';
const framePages = {
  'frame, a panel that is written in': panelPage(inputs, ''),
  'frame, a panel with a writing line': panelPage(lines, '<form class="ui-detail-panel__write"><input class="ui-input"><button class="ui-button" data-size="s">보내기</button></form>'),
  'frame, a comment box at the end': framePage(writtenPage(lines)),
  'frame, under a notice, a panel that is written in': '<p class="notice">알림</p>' + panelPage(inputs, '', ' under'),
  'frame that fills a column, a panel that is written in': '<div class="column"><p class="notice">알림</p>' + panelPage(inputs, '', ' fills') + '</div>',
  'frame that fills a row, a panel that is written in': '<div class="row"><p class="notice">알림</p>' + panelPage(inputs, '', ' auto') + '</div>',
  'frame, fixed, after a page, a panel that is written in': '<p class="before">앞</p>' + panelPage(inputs, '', ' fixed'),
  'frame that may grow, a comment box at the end': framePage(writtenPage(lines.split('</p>').slice(0, 9).join('</p>') + '</p>'), ' least'),
  'frame in a frame, a comment box at the end': framePage(framePage(writtenPage(lines), ' inner').replace('<b>탭</b>', '')),
  'frame, a sheet in it': framePage(lines + '<dialog class="ui-layer ui-bottom-sheet">' + top + inSheet('') + '</dialog>'),
};
/* what else a layer is written with: a closed dialog before its own foot, a form of the page's own that scrolls round body
   and foot, a foot with no button to leave by or no foot at all */
const crossed = (name) => '<header class="' + name + '__head"><h2>새 도면</h2><button type="button" class="ui-button" data-variant="ghost" data-size="s" data-icon="only" aria-label="닫기">×</button></header>';
const saveOnly = buttons.slice(buttons.indexOf('</button>') + 9);
const closedIn = '<dialog class="ui-layer ui-modal" aria-label="새 층"><footer class="ui-modal__foot">' + buttons.replace(' data-save', '') + '</footer></dialog>';
const bodyOf = (name) => '<div class="' + name + '__body">' + inputs + '</div>';
const oneAnswer = (name) => crossed(name) + bodyOf(name) + '<footer class="' + name + '__foot">' + saveOnly + '</footer>';
const scrolling = (html) => '<form style="overflow: auto; max-height: inherit">' + html + '</form>';
const inPages = {
  'modal, a closed dialog in it': ['ui-modal', modalHead + closedIn + inModal('')],
  'modal l, a closed dialog in it': ['ui-modal', modalHead + closedIn + inModal(''), large],
  'sheet, a closed dialog in it': ['ui-bottom-sheet', top + closedIn + inSheet('')],
  'drawer, a closed dialog in it': ['ui-drawer', head + closedIn + inDrawer('')],
  'modal, a form that scrolls': ['ui-modal', scrolling(modalHead + inModal(''))],
};
const unled = {
  'modal without a foot': ['ui-modal', crossed('ui-modal') + bodyOf('ui-modal')],
  'modal s without a foot, form around all': ['ui-modal', form(crossed('ui-modal') + bodyOf('ui-modal')), 'data-size="s"'],
  'modal without a foot, a closed dialog in it': ['ui-modal', crossed('ui-modal') + closedIn + bodyOf('ui-modal')],
  'modal l without a foot': ['ui-modal', crossed('ui-modal') + bodyOf('ui-modal'), large],
  'drawer without a foot': ['ui-drawer', crossed('ui-drawer') + bodyOf('ui-drawer')],
  'sheet without a foot, parts of the drawer': ['ui-bottom-sheet', crossed('ui-drawer') + bodyOf('ui-drawer')],
  'modal, one answer': ['ui-modal', oneAnswer('ui-modal')],
  'modal, one answer, form around all': ['ui-modal', form(oneAnswer('ui-modal'))],
  'modal l, one answer': ['ui-modal', oneAnswer('ui-modal'), large],
  'drawer, one answer': ['ui-drawer', oneAnswer('ui-drawer')],
  'modal, one answer, a form that scrolls': ['ui-modal', scrolling(oneAnswer('ui-modal'))],
  'modal l, one answer, a form that scrolls': ['ui-modal', scrolling(oneAnswer('ui-modal')), large],
  'drawer, one answer, a form that scrolls': ['ui-drawer', scrolling(oneAnswer('ui-drawer'))],
};
// a title of 200 letters
const long = (html) => html.replace('새 도면', '새 도면을 만들고 '.repeat(20));
const titled = {
  'modal s without a foot, a long title': ['ui-modal', long(crossed('ui-modal') + bodyOf('ui-modal')), 'data-size="s"'],
  'modal, one answer, a long title': ['ui-modal', long(oneAnswer('ui-modal'))],
  'modal l, one answer, a long title': ['ui-modal', long(oneAnswer('ui-modal')), large],
  'drawer, one answer, a long title': ['ui-drawer', long(oneAnswer('ui-drawer'))],
};
const bar = '<header class="ui-sticky-header"><b class="ui-sticky-header__title">칸</b></header>';
const barred = (html, more) => ['ui-modal', crossed('ui-modal') + '<div class="ui-modal__body">' + html + inputs + '</div>', more];
const bars = {
  'modal, a sticky header in its body': barred(bar),
  'modal, a sticky header in a pane in its body': barred('<div class="pane" style="flex: none; height: 160px; overflow: auto">' + bar + lines + '</div>'),
  'modal l, a sticky header in its body': barred(bar, large),
};
const twoAnswers = { 'modal, two answers and a close button': ['ui-modal', crossed('ui-modal') + form(inModal(''))] };
// with a close button in its head, and answers or not: what stands at a phone's edges
const named = (name) => crossed(name).replace('h2>', 'h2 class="' + name + '__title">');
const atEdges = {
  'sheet, two answers and a close button': ['ui-bottom-sheet', named('ui-bottom-sheet') + inSheet('')],
  'share sheet': ['ui-bottom-sheet ui-share-sheet', top + '<button type="button" class="ui-opt" data-save>링크 복사</button>'],
  'drawer on the left, one answer': ['ui-drawer', oneAnswer('ui-drawer'), 'data-side="left"'],
  'photo viewer': ['ui-photo-viewer', named('ui-photo-viewer') + '<div class="ui-photo-viewer__stage"></div><footer class="ui-photo-viewer__foot"><p class="ui-photo-viewer__caption">설명</p></footer>'],
};
const save = <Button variant="primary" data-save="">저장</Button>;
const unledScenes = {
  'React modal without a foot': (p) => <Modal header="새 도면" {...p}>{fields}</Modal>,
  'React modal, one answer': (p) => <Modal header="새 도면" footer={save} {...p}>{fields}</Modal>,
};
window.framed = [...Object.keys(others).filter((name) => name.includes('frame')), ...Object.keys(framePages)];
framePages['a frame that grows with its page'] = framePage(inputs, ' grows');
framePages['a frame in a drawer'] = '<dialog class="ui-layer ui-drawer" data-side="right">' + framePage(inputs, ' inner') + '</dialog>';
// what a page did about the keyboard before the part did: with both, the layer is not moved twice
document.head.append(Object.assign(document.createElement('style'), { textContent: \`
  dialog.own.ui-bottom-sheet { inset: calc(var(--top, 0px) + var(--height, 100dvh)) 0 auto; translate: 0 -100%; max-height: calc(var(--height, 100dvh) - var(--space-5)); }
  dialog.own.ui-drawer { inset: var(--top, 0px) 0 auto auto; height: var(--height, 100dvh); }
  .notice { height: 40px; } .under { height: calc(100dvh - 40px); } .inner { height: 100%; } .grows { height: auto; overflow: visible; }
  .column { display: flex; flex-direction: column; height: 100dvh; } .fills { flex: 1; min-height: 0; }
  .row { display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; } .row > .ui-app-frame.auto { height: auto; }
  .before { height: 300px; } .fixed { position: fixed; inset: 0; } .least { min-height: 100dvh; height: auto; overflow: visible; }\` }));
for (const kind of ['resize', 'scroll']) view.addEventListener(kind, () => {
  if (view.scale > 1.05) return;
  document.documentElement.style.setProperty('--top', view.offsetTop + 'px');
  document.documentElement.style.setProperty('--height', view.height + 'px');
});
view.held = 0;
window.layers = [...Object.keys(scenes), ...Object.keys(pages)];
window.onSide = [...layers.filter((id) => !/one column|itself/.test(id)), ...Object.keys(inPages)];
window.unled = [...Object.keys(unledScenes), ...Object.keys(unled)];
window.titled = [...Object.keys(titled)];
Object.assign(others, unledScenes);
Object.assign(pages, inPages, unled, titled, bars, twoAnswers, atEdges);
window.atEdges = [...Object.keys(atEdges), 'React sheet, footer', 'sheet without a foot, parts of the drawer', 'React modal, one answer', 'modal l, one answer', 'React alert dialog', 'drawer, one answer', 'a frame in a drawer'];
window.show = (name) => {
  window.gone?.();
  window.saved = false;
  const host = document.querySelector('#app');
  const scene = scenes[name] ?? others[name];
  if (scene) {
    root = createRoot(host);
    flushSync(() => root.render(<Scene of={scene} />));
    window.gone = () => root.unmount();
    return;
  }
  const [kind, html, more = ''] = pages[name] ?? [];
  host.innerHTML = framePages[name] ?? odd[name] ?? '<dialog class="ui-layer ' + kind + '" ' + more + ' data-side="right" aria-label="새 도면">' + html + '</dialog>';
  UI.init(host);
  const dialog = host.querySelector('dialog');
  window.shut = () => UI.close(dialog);
  window.gone = () => (host.innerHTML = '');
  if (dialog) UI.open(dialog);
};
/* a message over the page; React's ones are drawn beside it */
const messages = {
  'UI.toast': () => UI.toast('저장했습니다', { duration: 60000 }),
  'UI.snackbar': () => UI.snackbar('지웠습니다', { action: '되돌리기', duration: 60000 }),
  Toast: <Toast>저장했습니다</Toast>,
  Snackbar: <div className="ui-snackbar-region"><Snackbar action="되돌리기">지웠습니다</Snackbar></div>,
};
window.messages = Object.keys(messages);
window.say = (name) => {
  if (typeof messages[name] === 'function') {
    const el = messages[name]();
    window.said = () => el.remove();
    return;
  }
  const beside = createRoot(document.body.appendChild(document.createElement('div')));
  flushSync(() => beside.render(messages[name]));
  window.said = () => beside.unmount();
};`;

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

const bundled = async (contents: string) => {
  const built = await build({
    stdin: { contents, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    outdir: ROOT,
    jsx: 'automatic',
    external: ['/fonts/*'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'error',
  });
  return (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;
};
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

/* bottom-sheet, drawer and modal on a phone 390 x 750 */
const phoneFile = await bundled(phoneApp);
const phone = await b.newPage({ viewport: { width: 390, height: 750 } });
phone.on('pageerror', (e) => errs.push(e.message));
await phone.setContent('<!doctype html><div id="app"></div>');
await phone.addStyleTag({ content: phoneFile('.css') });
await phone.addScriptTag({ content: phoneFile('.js') });
const see = (now = {}) => phone.evaluate(`see(${JSON.stringify(now)})`);
const up = { height: 420 }; // a keyboard of 330
/** Where the layer stands; whether an element of it lies whole in what is seen, with nothing over it. */
const layer = () =>
  phone.evaluate<{ top: number; bottom: number }>(`(() => {
    const { top, bottom } = document.querySelector('.ui-layer').getBoundingClientRect();
    return { top, bottom };
  })()`);
const seen =
  (css: string, around = '.ui-layer') =>
  () =>
    phone.evaluate<boolean>(`(() => {
    const el = document.querySelector('${around} ${css}'), r = el.getBoundingClientRect(), v = visualViewport;
    const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    return el.contains(hit) && r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height;
  })()`);
const into = (nth: 'first' | 'last') =>
  phone.evaluate(`(() => {
    const all = document.querySelectorAll('.ui-layer input');
    all[${nth === 'first' ? 0 : 'all.length - 1'}].focus();
  })()`);
for (const id of await phone.evaluate<string[]>('layers')) {
  const [modal, drawer] = [/modal|alert dialog/.test(id), id.startsWith('drawer')];
  const column = id === 'React sheet, one column';
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  const rest = await layer();
  const back = async () => JSON.stringify(await layer()) === JSON.stringify(rest);
  if (!column) await ok(seen('[data-save]'), `${id}: its foot is seen`);
  await ok(
    () =>
      phone.evaluate(`[...document.querySelector('.ui-layer [data-save]').parentElement.parentElement.children]
        .map((e) => [e.getBoundingClientRect(), getComputedStyle(e).position])
        .every(([r, at], i, all) => !i || at === 'sticky' || r.top >= all[i - 1][0].bottom - 1)`),
    `${id}: its parts stand one under the other`,
  );
  await into('last');
  if (!column) await ok(seen('[data-save]'), `${id}: also at the last field (#433)`);
  await ok(seen('input:focus'), `${id}: and so is that field`);
  await see(up);
  const above = (from: number) => async () => {
    const { top, bottom } = await layer();
    if (drawer) return Math.abs(top - from) < 1 && Math.abs(bottom - from - 420) < 1;
    return top >= from && (modal ? bottom < from + 420 : Math.abs(bottom - from - 420) < 1);
  };
  await ok(above(0), `${id}: the keyboard up, it stands in what is seen (#432)`);
  await ok(seen('input:focus'), `${id}: with the field`);
  if (column) await phone.evaluate("document.querySelector('.ui-layer').scrollTop = 9999");
  await ok(seen('[data-save]'), `${id}: and its last button${column ? ', scrolled to' : ''}`);
  await see({ ...up, offsetTop: 200 });
  await ok(above(200), `${id}: it goes along when what is seen moves`);
  // by hand, so not in the two frames after the focus, in which the part brings the field out from under the answers
  await phone.evaluate(`new Promise((done) => {
    let n = 3;
    const next = () => (n-- ? requestAnimationFrame(next) : done());
    next();
  }).then(() => document.querySelectorAll('.ui-layer, .ui-layer *').forEach((e) => (e.scrollTop = 0)))`);
  await see({ ...up, offsetTop: 310 });
  await ok(above(310), `${id}: and when it moves as far as the keyboard is high`);
  await ok(
    () =>
      phone.evaluate(
        "[...document.querySelectorAll('.ui-layer, .ui-layer *')].every((e) => !e.scrollTop)",
      ),
    `${id}: what a person has scrolled stays there`,
  );
  await see({ height: 150 });
  await ok(seen('input:focus'), `${id}: the phone on its side, the field is still seen`);
  if (id.includes('modal l')) {
    await see({ height: 130 });
    await ok(
      () => phone.evaluate("document.querySelector('.ui-modal__body').offsetHeight >= 72"),
      `${id}: and lower still, the body keeps a field's height`,
    );
  }
  await see({ ...up, offsetTop: 200 });
  await see({ width: 195, height: 210, offsetTop: 300, scale: 2 });
  await ok(above(200), `${id}: two fingers do not move it`);
  await see();
  await ok(back, `${id}: the keyboard gone, it is back`);
  await see({ width: 195, height: 375, offsetTop: 100, scale: 2 });
  await ok(back, `${id}: zoomed in without a keyboard, it stays`);
  if (!id.includes('itself')) {
    await see({ height: 695 });
    await ok(back, `${id}: and with the bar of a hardware keyboard`);
  }
  await see(up);
  await phone.locator('.ui-layer [data-save]').click();
  await ok(() => phone.evaluate('saved'), `${id}: the last button is pressed over the keyboard`);
  await see();
  await ok(back, `${id}: and it is back after that too`);
  await phone.evaluate('shut()');
  await ok(
    () =>
      phone.evaluate(
        "![...document.querySelectorAll('.ui-layer')].some((e) => e.checkVisibility()) && !visualViewport.held",
      ),
    `${id}: closed, it is not seen and nothing listens any more`,
  );
  // in one call: the opening is over in 0.24 s, and a busy PC may take that long between one call and the next
  await ok(
    await phone.evaluate(`(() => {
      show(${JSON.stringify(id)});
      const layer = document.querySelector('.ui-layer');
      layer.querySelector('input').focus();
      see(${JSON.stringify(up)});
      return layer.matches('[data-keyboard]') && layer.getAnimations().length === 1;
    })()`),
    `${id}: a keyboard that comes while it opens leaves the opening alone`,
  );
  await settled(phone);
  await ok(above(0), `${id}: and it ends above the keyboard`);
  await phone.evaluate('gone()');
  await see();
  await ok(() => phone.evaluate('!visualViewport.held'), `${id}: taken off the page, neither`);
}
/* a phone whose safe areas the page is told of, upright and on its side: the browser plays them */
for (const { width, height, top, bottom, sides, keyboard } of [
  { width: 393, height: 852, top: 59, bottom: 34, sides: 0, keyboard: 516 },
  { width: 852, height: 393, top: 0, bottom: 21, sides: 59, keyboard: 181 },
]) {
  const cover = await b.newPage({ viewport: { width, height } });
  cover.on('pageerror', (e) => errs.push(e.message));
  const cdp = await cover.context().newCDPSession(cover);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top, bottom, left: sides, right: sides },
  });
  await cover.setContent('<!doctype html><div id="app"></div>');
  await cover.addStyleTag({ content: phoneFile('.css') });
  await cover.addScriptTag({ content: phoneFile('.js') });
  /** What a person reads or presses at the layer's edges and does not stand in the part between `low` and the safe areas;
      or stands further from the home bar than its own space, which would be the area twice. */
  const outside = (low: number, from = 0) =>
    cover.evaluate<string[]>(`(() => {
      const css = ':is(h2, button, [class*="__title"], [class*="__caption"], .ui-app-frame b)';
      const all = [...document.querySelectorAll('.ui-layer ' + css + ', .ui-toast, .ui-snackbar')];
      const parts = all.filter((e) => e.checkVisibility() && !e.closest('.ui-layer [class*="__body"], .ui-app-frame__screen'));
      const out = parts.flatMap((e) => {
        const r = e.getBoundingClientRect();
        const by = { top: ${from + top} - r.top, bottom: r.bottom - ${low}, left: ${sides} - r.left, right: r.right - ${width - sides} };
        return Object.entries(by).filter(([, n]) => n > 0.5).map(([edge, n]) => (e.className || e.localName) + ' ' + edge + ' ' + Math.round(n));
      });
      if (!parts.length) out.push('nothing to look at');
      const save = document.querySelector(':is(.ui-bottom-sheet, .ui-drawer) [data-save]:not(.ui-app-frame *)');
      if (save && ${low} - save.getBoundingClientRect().bottom > 24) out.push('too far from the lower edge');
      const bar = document.querySelector('.ui-app-frame b');
      if (bar && bar.getBoundingClientRect().top > ${from + top} + 40) out.push('too far from the upper edge');
      return out;
    })()`);
  const how = width < height ? 'upright' : 'on its side';
  for (const id of await cover.evaluate<string[]>('atEdges')) {
    await cover.evaluate(`show(${JSON.stringify(id)})`);
    await settled(cover);
    const rest = await outside(height - bottom);
    await ok(!rest.length, `${id}, ${how}: clear of the safe areas (#675) ${rest.join(', ')}`);
    if (await cover.evaluate("!!document.querySelector('.ui-layer input')")) {
      await cover.evaluate("document.querySelector('.ui-layer input').focus()");
      for (const offsetTop of [0, 100]) {
        await cover.evaluate(`see({ height: ${keyboard}, offsetTop: ${offsetTop} })`);
        const up = await outside(offsetTop + keyboard, offsetTop);
        await ok(
          !up.length,
          `${id}, ${how}, the keyboard up, what is seen from ${offsetTop} on: too ${up.join(', ')}`,
        );
      }
      await cover.evaluate('see()');
    }
    await cover.evaluate('gone()');
  }
  for (const id of await cover.evaluate<string[]>('messages')) {
    await cover.evaluate(`say(${JSON.stringify(id)})`);
    await settled(cover);
    const rest = await outside(height - bottom);
    await ok(!rest.length, `${id}, ${how}: clear of the safe areas ${rest.join(', ')}`);
    await cover.evaluate('said()');
  }
  await cover.close();
}
/* the same phone on its side, 844 x 390, under a finger: over the keyboard there is less room than the title, a field
   and the answers need, and it is the title that gives way. 181: under a keyboard of 209; 152: lower still. (An
   alert dialog asks one question and has no such foot: a field of the page's own in it is looked at in the first alone.) */
const side = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
side.on('pageerror', (e) => errs.push(e.message));
await side.setContent('<!doctype html><div id="app"></div>');
await side.addStyleTag({ content: phoneFile('.css') });
await side.addScriptTag({ content: phoneFile('.js') });
await side.evaluate(`{
  window.whole = (el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return top >= 0 && bottom <= visualViewport.height && [top + 2, bottom - 2].every((y) => el.contains(document.elementFromPoint((left + right) / 2, y)));
  };
  window.frames = (n) => new Promise((done) => { const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); });
}`);
for (const id of await side.evaluate<string[]>('onSide')) {
  await side.evaluate(`show(${JSON.stringify(id)})`);
  await settled(side);
  const hidden = await side.evaluate<string[]>(`(async () => {
    const layer = document.querySelector('.ui-layer'), save = layer.querySelector('[data-save]'), all = [...layer.querySelectorAll('input')];
    const out = [];
    for (const height of layer.matches('.ui-alert-dialog, [role="alertdialog"]') ? [181] : [181, 152])
      for (const [i, field] of new Map([0, all.length >> 1, all.length - 1].map((i) => [i, all[i]]))) {
        document.activeElement.blur();
        see();
        field.focus();
        see({ height });
        const said = (what) => [[field, 'the field'], [save, 'the button']].filter(([el]) => !whole(el)).forEach(([, name]) => out.push(name + ' ' + what + ' ' + i + ' at ' + height));
        said('of');
        all.at(i - 1).focus(); // another one, with the keyboard up
        await frames(3); // a scroller of the page's own does not know the foot: the part brings the field out of it
        if (!whole(all.at(i - 1)) || !whole(save)) out.push('one after the other from ' + i + ' at ' + height);
      }
    see();
    return out;
  })()`);
  await ok(
    !hidden.length,
    `${id}: on a phone on its side the field typed in and the button are seen together (#545) ${hidden.join(', ')}`,
  );
  /* a real iPhone leaves less (Safari 26.5: 50 of 326, its own bars above and a bar on the keyboard): the field alone */
  const cut = await side.evaluate<number[]>(`(async () => {
    const all = [...document.querySelectorAll('.ui-layer input')], out = [];
    for (const i of new Set([0, all.length >> 1, all.length - 1])) {
      document.activeElement.blur();
      see();
      all[i].focus();
      see({ height: 50 });
      await frames(1);
      if (!whole(all[i])) out.push(i);
    }
    see();
    return out;
  })()`);
  await ok(
    !cut.length,
    `${id}: on an iPhone on its side the field is seen whole (#545) ${cut.join(', ')}`,
  );
  /* a save that is refused, pressed as in Safari, where the focus stays in the field, writes why in the foot */
  if (!id.includes('alert dialog')) {
    const under = await side.evaluate<string[]>(`(async () => {
      const layer = document.querySelector('.ui-layer'), save = layer.querySelector('[data-save]'), all = [...layer.querySelectorAll('input')];
      const foot = save.parentElement, why = Object.assign(document.createElement('p'), { role: 'alert', textContent: '저장하지 못했습니다', style: 'flex: 1 0 100%' });
      const out = [];
      for (const i of new Set([0, all.length >> 1, all.length - 1])) {
        document.activeElement.blur();
        see();
        all[i].focus();
        see({ height: 181 });
        await frames(3);
        foot.prepend(why);
        await frames(3);
        if (!whole(all[i])) out.push('the field ' + i);
        if (!whole(save)) out.push('the button at ' + i);
        if (layer.style.getPropertyValue('--_answers') !== foot.offsetHeight + 'px') out.push('the height of the foot');
        why.remove();
        await frames(3);
      }
      if (getComputedStyle(layer).scrollPaddingBottom === 'auto') out.push('where a field stops');
      see();
      return out;
    })()`);
    await ok(
      !under.length,
      `${id}: on a phone on its side the foot grows by a message, and hides nothing (#545) ${under.join(', ')}`,
    );
  }
  await side.evaluate('gone()');
}
/* with no button in the foot to leave by, or no foot, the close button stays with the field, also on the way back up; and
   gives way to it under a title so long that no field has room there */
for (const id of await side.evaluate<string[]>('[...unled, ...titled]')) {
  await side.evaluate(`show(${JSON.stringify(id)})`);
  await settled(side);
  const hidden = await side.evaluate<string[]>(`(async () => {
    const layer = document.querySelector('.ui-layer'), close = layer.querySelector('[aria-label="닫기"]'), all = [...layer.querySelectorAll('input')];
    const out = [], stays = !${id.includes('long title')};
    for (const height of [181, 152])
      for (const i of [0, all.length >> 1, all.length - 1]) {
        document.activeElement.blur();
        see();
        all[i].focus();
        see({ height });
        const up = all.slice(Math.max(i - 6, 0), i).reverse();
        for (const [field, how] of [[all[i], ''], ...(i ? up : [all.at(-1)]).map((field) => [field, ', from the one after it'])]) {
          field.focus();
          await frames(3);
          if (!whole(field)) out.push('the field ' + all.indexOf(field) + ' at ' + height + how);
          if (stays && !whole(close)) out.push('the close button at ' + height + how);
        }
      }
    see();
    return out;
  })()`);
  await ok(
    !hidden.length,
    `${id}: on a phone on its side the field ${id.includes('long title') ? 'is seen' : 'and the close button are seen together'} (#545) ${hidden.join(', ')}`,
  );
  await side.evaluate('gone()');
}
/* a foot that is written anew while the keyboard is up, and then says why a save is refused */
for (const id of ['sheet', 'modal', 'drawer']) {
  await side.evaluate(`show(${JSON.stringify(id)})`);
  await settled(side);
  const under = await side.evaluate<boolean>(`(async () => {
    const all = [...document.querySelectorAll('.ui-layer input')], foot = document.querySelector('.ui-layer [data-save]').parentElement, anew = foot.cloneNode(true);
    all.at(-1).focus();
    see({ height: 181 });
    foot.replaceWith(anew);
    all.at(-2).focus();
    await frames(3);
    anew.prepend(Object.assign(document.createElement('p'), { role: 'alert', textContent: '저장하지 못했습니다', style: 'flex: 1 0 100%' }));
    await frames(3);
    const seen = whole(all.at(-2));
    see();
    return seen;
  })()`);
  await ok(under, `${id}: a foot written anew over the keyboard grows, and hides no field (#545)`);
  await side.evaluate('gone()');
}
/* the foot on the layer's own ground, whatever stands between, and a page's own colour on it */
for (const id of ['sheet, form', 'modal l', 'modal l, form', 'drawer', 'drawer, form']) {
  await side.evaluate(`show(${JSON.stringify(id)})`);
  await settled(side);
  const grounds = await side.evaluate<string>(`(() => {
    const layer = document.querySelector('.ui-layer'), foot = layer.querySelector('[data-save]').parentElement;
    const own = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.its-layer { background: rgb(1, 2, 3) } .its-foot { background: rgb(4, 5, 6) }' }));
    const ground = () => getComputedStyle(foot).backgroundColor, got = [];
    layer.querySelector('input').focus();
    see({ height: 181 });
    layer.classList.add('its-layer');
    got.push(ground());
    const between = document.createElement('div');
    foot.replaceWith(between);
    between.append(foot);
    got.push(ground());
    foot.classList.add('its-foot');
    got.push(ground());
    own.remove();
    see();
    return got.join(' ');
  })()`);
  await ok(
    grounds === 'rgb(1, 2, 3) rgb(1, 2, 3) rgb(4, 5, 6)',
    `${id}: the foot stands on the layer's ground, and on a page's own (#545) ${grounds}`,
  );
  await side.evaluate('gone()');
}
await side.close();
/* a field further up is refused while the foot grows: it is the one that is shown. And without a keyboard, on a computer,
   a closed dialog in the layer is not taken for its foot */
for (const [id, size, nth] of [
  ['React modal, long', [390, 750], 2],
  ['React sheet, footer', [390, 750], 2],
  ['modal l', [390, 750], 2],
  ['drawer', [390, 750], 2],
  ['modal, a closed dialog in it', [1280, 520], 20],
] as const) {
  const typing = size[0] === 390;
  await phone.setViewportSize({ width: size[0], height: size[1] });
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  await into(typing ? 'last' : 'first');
  if (typing) await see(up);
  // by a script, as Safari does it: the focus stays in the field
  await phone.evaluate(`(() => {
    const save = document.querySelector('.ui-layer [data-save]'), why = Object.assign(document.createElement('p'), { textContent: '저장하지 못했습니다', style: 'flex: 1 0 100%' });
    save.addEventListener('click', () => {
      document.querySelectorAll('.ui-layer input')[${nth}].ariaInvalid = 'true';
      if (${typing}) save.parentElement.prepend(why);
    }, { once: true });
    save.click();
  })()`);
  await ok(
    seen('[aria-invalid]'),
    `${id}, ${size.join(' x ')}: a save is refused${typing ? ', with a message in the foot too' : ''}: the refused field is seen (#545)`,
  );
  await phone.evaluate('gone()');
  await see();
}
/* without a keyboard, in a dialog longer than the window: with no button to leave by but the close button, that stays,
   unless no field fits under a long title */
for (const [width, height] of [
  [390, 750],
  [1280, 520],
  [1280, 280],
] as const) {
  await phone.setViewportSize({ width, height });
  const low = height === 280;
  // in the large one and the drawer the body scrolls alone, under a title that nothing moves
  const long = (await phone.evaluate<string[]>('titled')).filter(
    (id) => !low || !/ l,|drawer/.test(id),
  );
  for (const id of [...(await phone.evaluate<string[]>('unled')), ...long]) {
    const at = `${id}, ${width} x ${height}`;
    const stays = !low || !long.includes(id);
    await phone.evaluate(`show(${JSON.stringify(id)})`);
    await settled(phone);
    const hidden = await phone.evaluate<string[]>(`(async () => {
      const layer = document.querySelector('.ui-layer'), close = layer.querySelector('[aria-label="닫기"]'), all = [...layer.querySelectorAll('input')];
      const head = close.parentElement, frames = (n) => new Promise((done) => { const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); });
      const whole = (el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight && [top + 2, bottom - 2].every((y) => el.contains(document.elementFromPoint((left + right) / 2, y)));
      };
      const there = () => {
        const { left, right, top, bottom } = close.getBoundingClientRect();
        return close.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
      };
      const out = [];
      layer.style.background = 'rgb(1, 2, 3)';
      for (const el of [layer, ...layer.querySelectorAll('*')]) el.scrollTop = 9999;
      await frames(2);
      if (whole(all[0])) out.push('nothing has scrolled');
      if (there() !== ${stays}) out.push('the close button at the end');
      if (getComputedStyle(head).position === 'sticky' && getComputedStyle(head).backgroundColor !== 'rgb(1, 2, 3)') out.push('the ground of the head');
      for (const i of [...all.keys()].reverse()) {
        all[i].focus();
        await frames(1);
        if (!whole(all[i])) out.push('the field ' + i);
      }
      if (${stays} && !there()) out.push('the close button at the first field');
      const save = layer.querySelector('[data-save]');
      if (save) {
        all.at(-1).focus();
        await frames(2);
        save.addEventListener('click', () => (all[2].ariaInvalid = 'true'), { once: true });
        save.click();
        for (let n = 0; n < 90 && !whole(all[2].labels[0]); n++) await frames(1);
        if (!whole(all[2].labels[0])) out.push('the refused field with its label');
      }
      return out;
    })()`);
    await ok(
      !hidden.length,
      `${at}: scrolled, the field in use is seen, ${stays ? 'and the close button with it' : 'the long title goes'} (#561) ${hidden.join(', ')}`,
    );
    await phone.evaluate('gone()');
  }
  // with two answers there is a way out at the foot: the room is the body's
  for (const id of ['React modal, long', 'modal, two answers and a close button']) {
    await phone.evaluate(`show(${JSON.stringify(id)})`);
    await settled(phone);
    await phone.evaluate("document.querySelector('.ui-layer').scrollTop = 9999");
    await ok(
      () =>
        phone.evaluate(
          "document.querySelector('.ui-modal__head').getBoundingClientRect().bottom <= document.querySelector('.ui-layer').getBoundingClientRect().top",
        ),
      `${id}, ${width} x ${height}: with two answers the head goes along with the body`,
    );
    await phone.evaluate('gone()');
  }
}
/* a sticky header in the body, on the way down in steps: never over the close button, under the head that stays, and the
   space kept there, where the dialog scrolls, and at the top of what scrolls by itself in it, under its padding: a pane, or the body of the large one */
await phone.setViewportSize({ width: 390, height: 750 });
for (const [id, pane] of [
  ['modal, a sticky header in its body', ''],
  ['modal, a sticky header in a pane in its body', '.pane'],
  ['modal l, a sticky header in its body', '.ui-modal__body'],
] as const) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  const wrong = await phone.evaluate<string[]>(`(async () => {
    const layer = document.querySelector('.ui-layer'), pane = layer.querySelector('${pane || 'none'}');
    const close = layer.querySelector('[aria-label="닫기"]'), bar = layer.querySelector('.ui-sticky-header'), title = bar.firstChild;
    const seen = (el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
    };
    const out = new Set(), edge = (el, side) => el.getBoundingClientRect()[side];
    if (pane) pane.scrollTop = 60;
    for (let at = 0; at <= 240; at += 12) {
      layer.scrollTop = at;
      await new Promise(requestAnimationFrame);
      if (!seen(close)) out.add('the close button at ' + at);
      const last = ${pane ? 'at === 0' : 'at === 240'};
      const under = pane ? edge(pane, 'top') + parseFloat(getComputedStyle(pane).paddingTop) : edge(close.parentElement, 'bottom') + 16;
      if (last && (Math.abs(edge(bar, 'top') - under) > 1 || !seen(title))) out.add('the header, ' + (edge(bar, 'top') - under) + ' px off its place');
    }
    if ((pane ?? layer).scrollTop < 60) out.add('nothing has scrolled');
    return [...out];
  })()`);
  await ok(
    !wrong.length,
    `${id}: it stops at its place, and the close button is in sight (#561) ${wrong.join(', ')}`,
  );
  await phone.evaluate('gone()');
}
/* under a title that stays, on the way down in steps: nothing of the body is seen in the space there, on the ground of the
   layer; at the top, before and after, the title is as it is written */
for (const [id, space] of [
  ['modal without a foot', 16],
  ['modal s without a foot, form around all', 16],
  ['modal, one answer, a form that scrolls', 16],
  ['React modal, one answer', 16],
  ['modal l', 16],
  ['modal l, form around all', 16],
  ['React modal l, long', 16],
  ['sheet', 12],
  ['sheet, form', 12],
  ['React sheet, footer', 12],
  ['React sheet, footer, actions', 12],
] as const) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  const wrong = await phone.evaluate<string[]>(`(async () => {
    const layer = document.querySelector('.ui-layer'), title = layer.querySelector('.ui-modal__head, .ui-bottom-sheet__title');
    const field = layer.querySelector('input'), out = new Set();
    const box = [layer, ...layer.querySelectorAll('*')].find((el) => el.scrollHeight > el.clientHeight + 240 && /auto|scroll/.test(getComputedStyle(el).overflowY));
    const to = async (at) => {
      box.scrollTop = at;
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    };
    const asWritten = () => !layer.matches('[data-over]') && !layer.querySelector('[data-over]') && getComputedStyle(title, '::after').content === 'none';
    layer.style.background = 'rgb(1, 2, 3)';
    document.activeElement.blur();
    await to(0);
    if (!asWritten()) out.add('marked before a scroll');
    const { left, width } = field.getBoundingClientRect(), line = title.querySelector('h2') ?? title;
    const from = line.getBoundingClientRect().bottom - parseFloat(getComputedStyle(line).paddingBottom);
    for (let at = 40; at <= 240; at += 8) {
      await to(at);
      if (box.scrollTop !== at) out.add('nothing has scrolled');
      for (let y = 1; y < ${space}; y += 2)
        for (const x of [left + 2, left + width / 2, left + width - 2])
          if (!title.contains(document.elementFromPoint(x, from + y))) out.add(y + ' px under the title');
      if (getComputedStyle(title, '::after').backgroundColor !== 'rgb(1, 2, 3)') out.add('the ground');
    }
    await to(0);
    if (!asWritten()) out.add('still marked at the top');
    return [...out];
  })()`);
  await ok(
    !wrong.length,
    `${id}: scrolled, the ${space} px under the title stay clear, and at the top it is as written (#608) ${wrong.join(', ')}`,
  );
  await phone.evaluate('gone()');
}
// a low window on a computer: no keyboard, and the answers are in sight all the same
/** What has the focus is seen, and all of it above the answers unless it is one of them. */
const clear = async () =>
  (await seen(':focus')()) &&
  phone.evaluate<boolean>(`(() => {
    const it = document.activeElement, foot = document.querySelector('.ui-layer [data-save]').parentElement;
    return foot.contains(it) || it.getBoundingClientRect().bottom <= foot.getBoundingClientRect().top + 1;
  })()`);
await phone.setViewportSize({ width: 1280, height: 560 });
for (const id of await phone.evaluate<string[]>("layers.filter((id) => id.includes('modal'))")) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  await ok(seen('[data-save]'), `${id}: in a window 560 high its foot is seen (#488)`);
  await into('last');
  await ok(clear, `${id}: there the last field too, above it`);
  await ok(seen('[data-save]'), `${id}: with the foot still seen`);
  if (id.includes('modal l'))
    await ok(
      () => phone.evaluate("!document.querySelector('.ui-layer').scrollTop"),
      `${id}: what scrolled is the body`,
    );
  await into('first');
  let behind = 0;
  for (let i = 0; i < 9; i++) {
    await settled(phone);
    if (!(await until(clear, 1000))) behind += 1;
    await phone.keyboard.press('Tab');
  }
  await ok(!behind, `${id}: and all that Tab comes to on the way`);
  await phone.evaluate('gone()');
}
/** Of what opens in a modal, all that lies inside the modal's edge is seen. */
const uncut = (css: string) => () =>
  phone.evaluate<boolean>(`(() => {
    const el = [...document.querySelectorAll('.ui-modal ${css}')].find((e) => e.checkVisibility());
    if (!el) return false;
    const r = el.getBoundingClientRect(), m = document.querySelector('.ui-modal').getBoundingClientRect();
    const end = Math.min(r.bottom, m.bottom);
    for (let y = r.top + 12; y < end - 4; y += 8)
      if (!el.contains(document.elementFromPoint((r.left + r.right) / 2, y))) return false;
    return end - r.top > 40;
  })()`);
for (const [id, css] of [
  ['React modal, a menu at its end', '[role="menu"]'],
  ['modal, a menu at its end', '[role="menu"]'],
  ['modal, a menu at the end of its fields', '[role="menu"]'],
  ['modal, the menu of a bar at its end', '[role="menu"]'],
  ['React modal, a colour picker at its end', '.ui-color-picker__panel'],
] as const) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  if (!id.startsWith('React')) {
    await unhurried(phone); // the last one's press was at the same place
    await phone.locator('.ui-modal [aria-haspopup]').click();
  }
  await ok(uncut(css), `${id}: it is cut by nothing but the modal's edge`);
  await ok(
    () => phone.evaluate("!document.querySelector('.ui-modal').scrollTop"),
    `${id}: and the modal has not moved for it`,
  );
  await phone.evaluate('gone()');
}
await phone.evaluate("show('modal without a body')");
await ok(
  () =>
    phone.evaluate(`(() => {
      const modal = document.querySelector('.ui-modal'), plain = document.querySelector('#plain');
      plain.style.width = modal.clientWidth + 'px';
      const at = (box) => [...box.children].map((e) => {
        const r = e.getBoundingClientRect(), o = box.getBoundingClientRect();
        return [r.left - o.left - box.clientLeft, r.top - o.top - box.clientTop, r.width, r.height].map(Math.round).join();
      }).join(' ');
      return at(modal) === at(plain);
    })()`),
  'modal without a body: its content is laid out as on any page',
);
await phone.evaluate("show('modals that are hidden')");
await ok(
  () =>
    phone.evaluate(
      "[...document.querySelectorAll('.ui-modal')].every((e) => !e.getClientRects().length)",
    ),
  "modal: a closed popover and one hidden in a page's own layer are not shown",
);
await phone.setViewportSize({ width: 390, height: 300 });
await phone.evaluate("show('modal, long answers')");
await settled(phone);
await ok(
  () =>
    phone.evaluate(`(() => {
      const m = document.querySelector('.ui-modal').getBoundingClientRect(), f = document.querySelector('.ui-modal__foot').getBoundingClientRect();
      return f.height > m.height / 2 && f.top - m.top > m.height / 2;
    })()`),
  'modal, long answers: in a window 300 high they leave more than half of it to the rest',
);
await into('last');
await ok(seen('input:focus'), 'modal, long answers: there the last field is seen');
await phone.evaluate('gone()');
await phone.setViewportSize({ width: 390, height: 750 });
// a computer's browser has no bars that come and go, so only the rule can be asked
await ok(
  () =>
    phone.evaluate(`[...document.styleSheets].flatMap((s) => [...s.cssRules])
      .some((r) => r.selectorText === 'dialog.ui-drawer' && r.style.height === '100dvh')`),
  "drawer: no higher than what a phone's bars leave (#445)",
);

/* the same frame on an iPhone, which counts rects from the edge of what is seen: it was put as far under that as the page
   had moved, and nothing of it was seen */
for (const id of (await phone.evaluate<string[]>('framed')).filter((id) => !id.includes('sheet'))) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  const top = () =>
    phone.evaluate<number>("document.querySelector('.ui-app-frame').getBoundingClientRect().top");
  const own = await top();
  await phone.evaluate(
    "void (glass = true, document.querySelector('.ui-app-frame input').focus())",
  );
  for (const offsetTop of [330, 200, 0]) {
    await see({ ...up, offsetTop });
    await ok(
      async () => (await top()) === Math.max(own - offsetTop, 0),
      `${id}: rects counted from what is seen, moved by ${offsetTop}, the frame stands there (#445)`,
    );
  }
  await phone.evaluate('void (glass = false)');
  await phone.evaluate('gone()');
  await see();
}

/* the app frame: what stands at its foot, over the keyboard (#445) */
for (const id of await phone.evaluate<string[]>('framed')) {
  const [sheet, comment] = [id.includes('sheet'), id.includes('comment')];
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await settled(phone);
  const frame = () =>
    phone.evaluate<string>(
      "JSON.stringify(document.querySelector('.ui-app-frame').getBoundingClientRect())",
    );
  const rest = await frame();
  const own = JSON.parse(rest).top as number;
  const field = sheet ? '.ui-layer input' : comment ? 'textarea' : 'input';
  const last = comment ? '.ui-comment-box__answers .ui-button:last-child' : '[data-save]';
  const here = (css: string) => seen(css, '.ui-app-frame');
  await phone.evaluate(`[...document.querySelectorAll('.ui-app-frame ${field}')].at(-1).focus()`);
  await see({ ...up, offsetTop: 200 });
  await ok(here(`${field}:focus`), `${id}: the keyboard up, the field is seen (#445)`);
  await ok(here(last), `${id}: and the last button`);
  if (sheet) {
    await ok(async () => (await frame()) === rest, `${id}: the frame behind the sheet stays`);
    await phone.evaluate('gone()');
    await see();
    continue;
  }
  await ok(async () => {
    const { top, bottom } = JSON.parse(await frame());
    return top === 200 && bottom === 620;
  }, `${id}: the frame stands in what is seen`);
  await ok(async () => !(await here('.ui-app-frame__tab-bar b')()), `${id}: without the tab bar`);
  for (const offsetTop of [330, 100, 0]) {
    await see();
    await see({ ...up, offsetTop });
    await ok(async () => {
      const { top, bottom } = JSON.parse(await frame());
      return top === Math.max(own, offsetTop) && bottom === offsetTop + 420;
    }, `${id}: moved by ${offsetTop}, the frame stands in what is seen, from its own place on`);
    await ok(here(`${field}:focus`), `${id}: moved by ${offsetTop}, the field is seen`);
    await ok(here(last), `${id}: moved by ${offsetTop}, and the last button`);
  }
  await see({ ...up, offsetTop: 200 }); // one event alone: what is put wrong is not put right by the next
  await ok(here(last), `${id}: it goes along when what is seen moves`);
  if (comment) {
    await phone.evaluate("document.querySelector('.ui-app-frame input').focus()");
    await settled(phone);
    await phone.evaluate("document.querySelector('.ui-app-frame textarea').focus()");
    await ok(here(last), `${id}: taken with the keyboard up, the button is seen`);
    await phone.keyboard.type('하나\n둘\n셋\n넷\n다섯\n여섯');
    await ok(here(last), `${id}: six lines on, the button is still seen`);
    await ok(here(`${field}:focus`), `${id}: with all six`);
  } else {
    await see({ height: own + 150 });
    await ok(here(`${field}:focus`), `${id}: the phone on its side, the field is still seen`);
    // a finger on the foot moves the screen, which holds still without the keyboard
    const [x, y] = await phone.evaluate<[number, number]>(`(() => {
      const at = (css) => document.querySelector(css).getBoundingClientRect();
      return [at('.ui-app-frame').width / 2, Math.min(at('.ui-app-frame').bottom, at('.ui-detail-panel__foot').bottom) - 4];
    })()`);
    await phone.mouse.move(x, y);
    await phone.mouse.wheel(0, 9999);
    await ok(here(last), `${id}: and the last button, scrolled to`);
    if (id.includes('written in')) {
      await see({ height: own + 125 });
      await ok(
        () =>
          phone.evaluate(`(() => {
            const [it, body] = ['input:focus', '.ui-detail-panel__body'].map((css) => document.querySelector(css).getBoundingClientRect());
            return it.top >= body.top && it.bottom <= body.bottom;
          })()`),
        `${id}: and lower still, the body holds the whole field`,
      );
    }
    await see(up);
  }
  await phone.locator(`.ui-app-frame ${last}`).click();
  await ok(() => phone.evaluate('saved'), `${id}: it is pressed over the keyboard`);
  await see();
  await ok(async () => (await frame()) === rest, `${id}: the keyboard gone, it is back`);
  await phone.evaluate('gone()');
  await see(up);
  await see();
  await ok(
    () => phone.evaluate('!visualViewport.held'),
    `${id}: taken off the page, nothing listens`,
  );
}
/* a message at the window's bottom: 38 px over the tab bar, or over the foot that a panel pins there; without a tab bar, and
   while it is away, 38 px over the window's end */
for (const id of [
  'frame, a comment box at the end',
  'React frame, a comment box at the end',
  'frame, a panel with a writing line',
  'React frame, a panel with a writing line',
  'React AppFrame, given a ref',
]) {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  const over = id.includes('panel') ? '.ui-detail-panel__foot' : '.ui-app-frame__tab-bar';
  const bar = !id.includes('given');
  for (const message of await phone.evaluate<string[]>('messages')) {
    await phone.evaluate(`say('${message}')`);
    await settled(phone);
    const stands = (css?: string) => () =>
      phone.evaluate<boolean>(`(() => {
        const end = ${css ? `document.querySelector('${css}').getBoundingClientRect().top` : 'document.documentElement.clientHeight'};
        return Math.abs(end - document.querySelector('.ui-toast, .ui-snackbar').getBoundingClientRect().bottom - 38) < 1;
      })()`);
    const at = `${id}: ${message}`;
    if (!bar) {
      await ok(stands(), `${at} stands where it does on any page (#572)`);
      await phone.evaluate('said()');
      continue;
    }
    await ok(stands(over), `${at} stands over what is at the foot (#572)`);
    await phone.evaluate("document.querySelector('.ui-app-frame :is(input, textarea)').focus()");
    await see(up);
    await ok(stands(), `${at}: the keyboard up, there is no tab bar to stand over`);
    await see();
    await ok(stands(over), `${at}: the keyboard gone, it is over it again`);
    await phone.evaluate("document.querySelector('.ui-app-frame').dataset.form = 'auto'");
    await phone.setViewportSize({ width: 1440, height: 750 });
    await ok(stands(), `${at}: in a wide window, which has none, too`);
    await phone.setViewportSize({ width: 390, height: 750 });
    await ok(stands(over), `${at}: and back`);
    await phone.evaluate('said()');
  }
  await phone.evaluate('gone()');
}
for (const [id, what, still] of [
  [
    'a frame that grows with its page',
    'it is as high as it was, and the page where it was scrolled to',
    '[scrollY, frame.offsetHeight]',
  ],
  [
    'a frame in a drawer',
    'the drawer alone is moved',
    "frame.getBoundingClientRect().top - document.querySelector('.ui-drawer').getBoundingClientRect().top",
  ],
] as const) {
  await phone.evaluate(`show('${id}')`);
  await settled(phone);
  await phone.evaluate("[...document.querySelectorAll('.ui-app-frame input')].at(-1).focus()");
  await settled(phone); // WebKit scrolls to the field a frame later
  const now = () =>
    phone.evaluate(
      `(() => { const frame = document.querySelector('.ui-app-frame'); return JSON.stringify(${still}); })()`,
    );
  const rest = await now();
  await see(up);
  await see({ ...up, offsetTop: 200 });
  await ok(async () => (await now()) === rest, `${id}: ${what} (#445)`);
  await phone.evaluate('gone()');
  await see();
}
await phone.evaluate("show('React AppFrame, given a ref')");
await ok(
  () => phone.evaluate("!!given && given === document.querySelector('.ui-app-frame')"),
  "React AppFrame: the caller's ref has the element (#445)",
);
await phone.evaluate('gone()');
await phone.evaluate(`document.querySelector('#app').innerHTML =
  '<div popover class="ui-layer ui-bottom-sheet"><footer class="ui-bottom-sheet__foot">저장</footer></div>'`);
await ok(
  () => phone.evaluate("!document.querySelector('.ui-layer').checkVisibility()"),
  'a sheet that is a popover: closed, it is not seen',
);
// the focus comes back to a field while the keyboard is up, as when a layer over this one closes: nothing is told of it
await phone.evaluate("show('React sheet, footer')");
await settled(phone);
await phone.evaluate('document.activeElement.blur()');
await see(up);
await into('first');
await ok(
  async () => (await layer()).bottom === 420,
  'the focus back in a field: the sheet comes up',
);
await phone.evaluate('gone()');
await see();
// a field in a popover that hangs from a button in the sheet: the popover closes when what it hangs in scrolls
for (const first of [true, false]) {
  const when = first ? 'before the keyboard' : 'the keyboard up';
  await phone.evaluate("show('popover in a sheet')");
  await settled(phone);
  if (!first) await into('first');
  if (!first) await see(up);
  await phone.locator('#hung').scrollIntoViewIfNeeded();
  await phone.waitForTimeout(100); // a scroll is told in the next frame
  await phone.locator('#hung').click();
  const stood = JSON.stringify(await layer());
  await see(up);
  await see({ ...up, offsetTop: 100 });
  await phone.waitForTimeout(100);
  await ok(
    () => phone.evaluate("document.activeElement.matches('.ui-popover:popover-open input')"),
    `a popover opened ${when}: it stays, and is typed in`,
  );
  await ok(
    async () => JSON.stringify(await layer()) === stood,
    `a popover opened ${when}: the sheet stands still under it`,
  );
  await phone.evaluate('gone()');
  await see();
}

/* a save that is refused: the page marks a field and writes why under it, at once or when its server has answered (#458) */
const refused = async (id: string, from: 'first' | 'last') => {
  await phone.evaluate(`show(${JSON.stringify(id)})`);
  await phone.waitForTimeout(400); // sooner than that, the button of the layer before is pressed twice in haste (#461)
  await settled(phone);
  await into(from);
};
/** What the page does at the next press of the button, or when the form is sent; `refuse(nth)` is its answer. */
const answer = (js: string, on = 'click') =>
  phone.evaluate(`{
    const all = [...document.querySelectorAll('.ui-layer input')];
    const refuse = (nth) => {
      const label = all[nth].closest('label');
      label.dataset.refused = '';
      label.insertAdjacentHTML('afterend', '<p id="why">이미 있는 이름입니다</p>');
      all[nth].setAttribute('aria-describedby', 'why');
      all[nth].ariaInvalid = 'true';
    };
    document.querySelector('.ui-layer ${on === 'click' ? '[data-save]' : 'form'}').addEventListener('${on}', (e) => {
      e.preventDefault();
      ${js}
    }, { once: true });
  }`);
const save = () => phone.locator('.ui-layer [data-save]').click();
const told = async (what: string) => {
  await ok(seen('[data-refused] .ui-label'), `${what}: the field's label is seen (#458)`);
  await ok(seen('[data-refused] input'), `${what}: the field too`);
  await ok(seen('#why'), `${what}: and why`);
};
for (const id of [
  'React sheet, footer',
  'React sheet, form',
  'React modal, long',
  'React modal l, long',
  'sheet, form, parts of the drawer',
  'drawer',
])
  for (const typing of [false, true]) {
    const what = `${id}, refused${typing ? ', the keyboard up' : ''}`;
    await refused(id, 'last');
    if (typing) await see(up);
    await answer('refuse(2);');
    await save();
    await told(`${what}, above`);
    await ok(
      () => phone.evaluate("!document.activeElement.matches('[aria-invalid]')"),
      `${what}: the focus is not moved`,
    );
    await phone.evaluate('gone()');
    await see();
    await refused(id, 'first');
    if (typing) await see(up);
    await answer('setTimeout(() => refuse(25), 300);');
    await save();
    await told(`${what}, below, a moment later`);
    await phone.evaluate('gone()');
    await see();
  }
for (const id of ['React sheet, form', 'sheet, form']) {
  const away = async () => {
    await phone.waitForTimeout(700); // a scroll of the part's own would have come by then
    return !(await seen('[data-refused] input')());
  };
  // the marks of the save before are still there, with the sheet at its end: one taken off draws the scroll back
  for (const [when, js] of [
    ['one of two marks goes', 'refuse(2); old.remove();'],
    [
      'the old mark goes, the new one comes later',
      'old.remove(); setTimeout(() => refuse(2), 300);',
    ],
  ] as const) {
    await refused(id, 'last');
    await phone.evaluate(`{
      const field = document.querySelectorAll('.ui-layer input')[20];
      field.ariaInvalid = 'true';
      window.old = Object.assign(document.createElement('p'), { textContent: '비어 있습니다', style: 'height: 60px' });
      field.closest('label').after(old);
      old.closest('.ui-bottom-sheet__body').scrollTop = 9999;
    }`);
    await settled(phone);
    await answer(`all[20].ariaInvalid = null; ${js}`);
    await save();
    await told(`${id}, ${when}`);
  }
  await refused(id, 'last');
  await answer('refuse(2);', 'submit');
  await phone.evaluate("document.querySelector('.ui-layer form').requestSubmit()");
  await told(`${id}, sent without the button`);
  await phone.emulateMedia({ reducedMotion: 'reduce' });
  await refused(id, 'last');
  await answer(`refuse(2);
    const frames = (n) => n ? requestAnimationFrame(() => frames(n - 1)) : (window.at = all[2].getBoundingClientRect().top);
    frames(6);`);
  await save();
  await told(`${id}, reduced motion`);
  await ok(
    () =>
      phone.evaluate(
        "at === document.querySelector('[data-refused] input').getBoundingClientRect().top",
      ),
    `${id}, reduced motion: at once`,
  );
  await phone.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [who, js] of [
    ['scrolls', "all[12].scrollIntoView({ block: 'start' });"],
    ['scrolls slowly', "all[12].scrollIntoView({ block: 'start', behavior: 'smooth' });"],
    ['moves the focus', 'all[27].focus({ preventScroll: true });'],
  ] as const) {
    await refused(id, 'last');
    await answer(`refuse(2); ${js}`);
    await save();
    await ok(away, `${id}, a page that ${who} by itself: the part does not move it again (#458)`);
  }
  await refused(id, 'last');
  await answer('setTimeout(() => refuse(2), 300);');
  await save();
  await phone.locator('.ui-layer input').last().click();
  await ok(away, `${id}, a person who has gone on is not moved (#458)`);
  await phone.evaluate('gone()');
}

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
