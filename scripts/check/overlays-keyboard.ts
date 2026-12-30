// What opens over the page, and the app frame, on a phone whose keyboard comes up, and in low windows.
//   bottom-sheet, drawer, modal and alert-dialog, as components and as plain HTML: while a phone's keyboard is up they stand in what
//     is still seen, with their foot and the field typed in; two fingers, a hardware keyboard and a page's own code for
//     it do not move them, closed they listen to nothing (#432). The keyboard is played: a computer's browser has none.
//     With a form around the body and the foot only the body scrolls (#433), in a large modal too (#445). On a phone on
//     its side the title gives way, so the field and the foot are seen together there too, also when a message makes the
//     foot higher and with a closed dialog written before it; with no button in the foot to leave by, or no foot, it is the
//     close button that stays with the field, unless the title is so long that no field fits under it; a page's own
//     colour on the foot is kept (#545)
//     With two buttons that both save the head goes too, unless the layer says that none leaves (data-footer-exit,
//     footerExit): then the title and the close button stay, at 667 x 375 under a keyboard of 210, in both looks (#736)
//     At the heights where the head and the foot just both stay in a sheet, neither covers the field's edge (#739)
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
//   bottom-sheet, modal, alert-dialog and photo-viewer in a browser whose bars are out, where 100vh is higher than what is
//     seen: the whole of a long one is in sight; and one that does not know dvh keeps a height of its window (#699).
//     The higher 100vh is played
//   toast, snackbar, as components and as plain HTML: over the tab bar of an app-frame and the foot a panel pins there, also
//     when the bar goes for a keyboard or a wide window and comes back; without one they stand as on any page (#572)
//   bottom-sheet, drawer and modal: after a save that is refused, at once or a moment later, the first refused field is
//     seen with its label and its message, with the keyboard up too; a page that scrolls or moves the focus by itself,
//     and a person who has gone on, are not moved a second time (#458)
//   The first refused field comes into view with reduced motion too, and never stands behind the head of a long
//     modal.
//   node scripts/check/overlays-keyboard.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { lastPart, mine } from './part.ts';
import { KEYBOARD } from './phone-keyboard.ts';
import { checks, settled, until, unhurried } from './wait.ts';

/* the sheets of a phone, with a keyboard that is played */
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
import { ResponsiveModal } from './src/components/responsive-modal/ResponsiveModal';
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

${KEYBOARD}
view.held = 0;
for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
  view[name] = (...of) => { view.held += by; EventTarget.prototype[name].apply(view, of); };
}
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
  'React sheet that is a window where it is wide': (p) => <ResponsiveModal title="새 도면" footer={answers} {...p}>{fields}</ResponsiveModal>,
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
  'sheet, one answer': ['ui-bottom-sheet', '<span class="ui-bottom-sheet__handle"></span>' + oneAnswer('ui-bottom-sheet')],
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
// two buttons that both save: as written, and with the word that none of them leaves
const none = { footerExit: 'none' }, both = <><Button>넣고 하나 더</Button><Button variant="primary" data-save="">넣기</Button></>;
const bothPage = (name, more = '') => ['ui-' + name, crossed('ui-' + name) + part('ui-' + name)('').replace('취소', '넣고 하나 더').replace('저장', '넣기'), more];
const saving = {}, savingScenes = {};
for (const [name, more] of [['modal', ''], ['modal', 'data-size="l"'], ['bottom-sheet', ''], ['drawer', '']]) {
  const id = 'both save, ' + name + (more && ' l');
  saving[id] = bothPage(name, more);
  saving[id + ', none leaves'] = bothPage(name, more + ' data-footer-exit="none"');
}
for (const [id, more] of [['', {}], [', none leaves', none]]) {
  savingScenes['both save, React modal' + id] = (p) => <Modal header="새 도면" footer={both} {...more} {...p}>{fields}</Modal>;
  savingScenes['both save, React modal l' + id] = (p) => <Modal size="l" header="새 도면" footer={both} {...more} {...p}>{fields}</Modal>;
  savingScenes['both save, React sheet' + id] = (p) => <BottomSheet type="content" closable="true" title="새 도면" footer={both} {...more} {...p}>{fields}</BottomSheet>;
}
window.saving = [...Object.keys(saving), ...Object.keys(savingScenes)];
const save = <Button variant="primary" data-save="">저장</Button>;
const unledScenes = {
  'React modal without a foot': (p) => <Modal header="새 도면" {...p}>{fields}</Modal>,
  'React modal, one answer': (p) => <Modal header="새 도면" footer={save} {...p}>{fields}</Modal>,
  'React sheet, one answer': (p) => <BottomSheet type="content" closable="true" title="새 도면" footer={save} {...p}>{fields}</BottomSheet>,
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
Object.assign(others, unledScenes, savingScenes);
Object.assign(pages, saving, inPages, unled, titled, bars, twoAnswers, atEdges);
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

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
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
for (const id of mine(await phone.evaluate<string[]>('layers'))) {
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
  for (const id of mine(await cover.evaluate<string[]>('atEdges'))) {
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
  for (const id of mine(await cover.evaluate<string[]>('messages'))) {
    await cover.evaluate(`say(${JSON.stringify(id)})`);
    await settled(cover);
    const rest = await outside(height - bottom);
    await ok(!rest.length, `${id}, ${how}: clear of the safe areas ${rest.join(', ')}`);
    await cover.evaluate('said()');
  }
  await cover.close();
}
/* a phone's browser with its bars out: 100vh is the window without them, 80 higher than what is seen */
for (const [how, css, most] of [
  ['the bars out', (s: string) => s.replaceAll('100vh', 'calc(100vh + 80px)'), 750],
  ['a browser without dvh', (s: string) => s.replaceAll('dvh', 'nodvh'), 750],
] as const) {
  const bars = await b.newPage({ viewport: { width: 390, height: 750 } });
  bars.on('pageerror', (e) => errs.push(e.message));
  await bars.setContent('<!doctype html><div id="app"></div>');
  await bars.addStyleTag({ content: css(phoneFile('.css')) });
  await bars.addScriptTag({ content: phoneFile('.js') });
  for (const id of mine([
    'sheet',
    'modal',
    'modal l',
    'alert dialog',
    'photo viewer',
    'React sheet, footer',
  ])) {
    await bars.evaluate(`show(${JSON.stringify(id)})`);
    if (id === 'alert dialog')
      await bars.evaluate(
        "document.querySelector('.ui-layer h2').insertAdjacentHTML('afterend', '<p>지웁니다</p>'.repeat(40))",
      );
    await settled(bars);
    const [top, bottom] = await bars.evaluate<[number, number]>(
      "(({ top, bottom }) => [top, bottom])(document.querySelector('.ui-layer').getBoundingClientRect())",
    );
    await ok(
      top >= 0 && bottom <= most && bottom - top > 600,
      `${id}, ${how}: a long one is in sight from end to end (#699) ${top} to ${bottom} of ${most}`,
    );
    await bars.evaluate('gone()');
  }
  await bars.close();
}
/* the same phone on its side, 844 x 390, under a finger: over the keyboard there is less room than the title, a field
   and the answers need, and it is the title that gives way. 181: under a keyboard of 209; 152: lower still. (An
   alert dialog asks one question and has no such foot: a field of the page's own in it is looked at in the first alone.) */
const onItsSide = async (width: number, height: number) => {
  const side = await b.newPage({ viewport: { width, height }, hasTouch: true });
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
  return side;
};
const side = await onItsSide(844, 390);
for (const id of mine(await side.evaluate<string[]>('onSide'))) {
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
for (const id of mine(await side.evaluate<string[]>('[...unled, ...titled]'))) {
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
/* a foot whose two buttons both save: only the layer can say that none of them leaves */
const low = await onItsSide(667, 375);
for (const look of ['', 'neobrutalism']) {
  await low.evaluate(`document.documentElement.dataset.theme = '${look}'`);
  for (const id of mine(await low.evaluate<string[]>('saving'))) {
    await low.evaluate(`show(${JSON.stringify(id)})`);
    await settled(low);
    const wrong = await low.evaluate<string[]>(`(async () => {
      const layer = document.querySelector('.ui-layer'), close = layer.querySelector('[aria-label="닫기"]'), all = [...layer.querySelectorAll('input')];
      const title = close.parentElement.firstElementChild, stays = ${id.includes('none leaves')}, out = [];
      for (const i of [all.length >> 1, all.length - 1]) {
        document.activeElement.blur();
        see();
        all[i].focus();
        see({ height: 165 });
        await frames(3);
        if (!whole(all[i])) out.push('the field ' + i);
        if (close.parentElement.matches('[data-stays]') !== stays) out.push('the mark of the head at ' + i);
        // the drawer has so little to scroll here that its head leaves only in part
        if (!stays && layer.matches('.ui-drawer')) continue;
        if (whole(close) !== stays) out.push('the close button at ' + i);
        if (whole(title) !== stays) out.push('the title at ' + i);
      }
      return out;
    })()`);
    await ok(
      !wrong.length,
      `${id}, ${look || 'default'}: over the keyboard the title and the close button ${id.includes('none leaves') ? 'stay' : 'go as before'} (#736) ${wrong.join(', ')}`,
    );
    await low.evaluate('see(), gone()');
  }
}
/* a sheet at the heights where its head and its foot just both stay: neither covers the field, its edge included. The
   keyboard comes after the frames in which the part looks at a field that has got the focus, as on a phone */
for (const [page, keyboards] of [
  [side, [210, 213, 216]],
  [low, [195, 198, 201]],
] as const)
  for (const look of ['', 'neobrutalism']) {
    await page.evaluate(`document.documentElement.dataset.theme = '${look}'`);
    for (const id of mine([
      'sheet, one answer',
      'React sheet, one answer',
      'both save, React sheet, none leaves',
    ])) {
      await page.evaluate(`show(${JSON.stringify(id)})`);
      await settled(page);
      const covered = await page.evaluate<string[]>(`(async () => {
        const part = (name) => document.querySelector('.ui-bottom-sheet__' + name), out = [];
        const all = [...document.querySelectorAll('.ui-layer input')];
        for (const keyboard of ${JSON.stringify(keyboards)})
          for (const i of [all.length >> 1, all.length - 1]) {
            document.activeElement.blur();
            see();
            all[i].focus();
            await frames(3);
            see({ height: document.documentElement.clientHeight - keyboard });
            await frames(3);
            const [field, head, foot] = [all[i], part('head'), part('foot')].map((el) => el.getBoundingClientRect());
            const by = Math.max(head.bottom - field.top, field.bottom - foot.top);
            if (by > 0.1) out.push('the field ' + i + ' by ' + by.toFixed(1) + ' at ' + keyboard);
            if (!part('head').matches('[data-stays]') || foot.bottom > visualViewport.height) out.push('not both stay at ' + keyboard);
          }
        see();
        return out;
      })()`);
      await ok(
        !covered.length,
        `${id}, ${look || 'default'}: between a head and a foot that both stay the field is seen whole (#739) ${covered.join(', ')}`,
      );
      await page.evaluate('gone()');
    }
    await page.evaluate("document.documentElement.dataset.theme = ''");
  }
await low.close();
/* a foot that is written anew while the keyboard is up, and then says why a save is refused */
for (const id of mine(['sheet', 'modal', 'drawer'])) {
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
for (const id of mine(['sheet, form', 'modal l', 'modal l, form', 'drawer', 'drawer, form'])) {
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
for (const [id, size, nth] of mine([
  ['React modal, long', [390, 750], 2],
  ['React sheet, footer', [390, 750], 2],
  ['modal l', [390, 750], 2],
  ['drawer', [390, 750], 2],
  ['modal, a closed dialog in it', [1280, 520], 20],
] as const)) {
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
  for (const id of mine([...(await phone.evaluate<string[]>('unled')), ...long])) {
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
  for (const id of mine(['React modal, long', 'modal, two answers and a close button'])) {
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
for (const [id, pane] of mine([
  ['modal, a sticky header in its body', ''],
  ['modal, a sticky header in a pane in its body', '.pane'],
  ['modal l, a sticky header in its body', '.ui-modal__body'],
] as const)) {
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
for (const [id, space] of mine([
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
] as const)) {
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
for (const id of mine(
  await phone.evaluate<string[]>("layers.filter((id) => id.includes('modal'))"),
)) {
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
for (const [id, css] of mine([
  ['React modal, a menu at its end', '[role="menu"]'],
  ['modal, a menu at its end', '[role="menu"]'],
  ['modal, a menu at the end of its fields', '[role="menu"]'],
  ['modal, the menu of a bar at its end', '[role="menu"]'],
  ['React modal, a colour picker at its end', '.ui-color-picker__panel'],
] as const)) {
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
if (lastPart) {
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
  // a computer's browser has no bars that come and go, so only the rule can be asked
  await ok(
    () =>
      phone.evaluate(`[...document.styleSheets].flatMap((s) => [...s.cssRules])
      .some((r) => r.selectorText === 'dialog.ui-drawer' && r.style.height === '100dvh')`),
    "drawer: no higher than what a phone's bars leave (#445)",
  );
}
await phone.setViewportSize({ width: 390, height: 750 });

/* the same frame on an iPhone, which counts rects from the edge of what is seen: it was put as far under that as the page
   had moved, and nothing of it was seen */
for (const id of mine(
  (await phone.evaluate<string[]>('framed')).filter((id) => !id.includes('sheet')),
)) {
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
for (const id of mine(await phone.evaluate<string[]>('framed'))) {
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
for (const id of mine([
  'frame, a comment box at the end',
  'React frame, a comment box at the end',
  'frame, a panel with a writing line',
  'React frame, a panel with a writing line',
  'React AppFrame, given a ref',
])) {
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
for (const [id, what, still] of mine([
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
] as const)) {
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
if (lastPart) {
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
}
// a field in a popover that hangs from a button in the sheet: the popover closes when what it hangs in scrolls
for (const first of mine([true, false])) {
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
for (const id of mine([
  'React sheet, footer',
  'React sheet, form',
  'React modal, long',
  'React modal l, long',
  'sheet, form, parts of the drawer',
  'drawer',
]))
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
for (const id of mine(['React sheet, form', 'sheet, form'])) {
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

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
