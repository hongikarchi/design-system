// The split view's place for banners, the grouped list, and what opens a panel, used with the keys: each as the React
// component and, where it says so, as the same markup in a plain page, wired by UI.init. Then how parts lie in a plain
// page.
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
//   grouped-list: the check before a row and the row are two stops for Tab, and each key does its own thing: the check
//     asks for the other state and opens nothing, the row opens and closes its card and keeps the focus; a check that
//     waits asks for nothing (#519)
//   popover, color-picker: a control inside pressed with the mouse in a browser that gives it no focus (Safari, played
//     here in Chrome or Edge), Escape still closes the panel, and only the panel in a modal (#413)
//   date-range-picker, color-picker, popover, select, sort-control, dropdown-menu, in a modal, a bottom sheet and a
//     <dialog>: Escape closes the open panel alone, the next one what is around it, wherever a press or Tab has left the
//     focus, or a mouse that gave it none (#455, #467); so do the popover, the colour picker, the select, the sort
//     control and the export menu of a plain page. A field that has the focus keeps it. A panel in the popover closes
//     before it, a field in it may keep the key, and a dialog that has the focus closes before a panel, in it or not.
//     A panel hidden or taken out without being closed takes no key, and while a syllable is composed nothing closes
//   the same and the autocomplete, in a shadow root: a press in the open panel leaves it open, one beside it closes it;
//     with that root in a <dialog> or a popover, Escape in the field beside it closes the panel alone (#479)
//   date-field, copy-link: the first press on a field selects all of it, also when the mouse moves meanwhile, with the
//     browser dragging the text (Windows) and without (a Mac, played by holding the drag back), so the digits typed next
//     go into that box; so does the first press on a box the focus came to by itself. A second press places the caret,
//     in a shadow root too, and drags no digits into the next box; one at the same spot after the focus was elsewhere
//     selects all again, and a press whose end never came holds back no other (#413)
//   bottom-sheet, drawer: opened inside a split view in a low window, the foot stays inside and only the body scrolls:
//     the least width of a pane is not their body's least height (#452)
//   number-field: with no script, the digits stop before a unit of several letters that is given 1em a letter (#431)
//   inline-error: the button stands a gap after the words, and under them where the line is too narrow; under a finger
//     it takes no press from the field above it (#437)
//   search-row: opened, searched and closed with the keys alone; in a <dialog>, a modal, a bottom sheet, a popover and a
//     menu Escape takes the word, then closes the row, and leaves what is around it; while a syllable is composed it does
//     neither; what is not seen is no stop for Tab; the cross and Escape in the empty field give the focus back to the
//     button, leaving it empty does not; a word keeps it open, and one the page sets or takes opens or closes it, also
//     later, or with the focus on a filter; a search among the filters is not its own; only a press moves it (#532)
//     the button shows its name when it is pointed at or the focus comes to it, once for a screen reader and inside the
//     window, and not to who comes back to it from the field (#581)
//   card: a chosen one that has a picture draws its whole edge over the picture (#424)
// A key-value list in a box draws only the lines between its rows; outside a box, or with words over it, its outer
// lines stay. In a box of rows its words start where a list's do.
// A horizontal card's title ends before what ends the card, a button or an icon alone, and an icon alone stands in the
// middle of its height; with title-lines=all a long title is not cut. A button of the project's own under the title's
// link, with `all: unset`, is pressed itself, in a card and in a product card.
// The figures of a strip of stat tiles stand on one line, whatever the lines of their names and what is under them; a
// long time runs over more lines, and a change and a time in one row leave no room under the next. A long figure goes on
// after a comma, in as many tiles a row (#494); one that fits its tile lies as it does with no place to break in it.
// Five tiles stand as many a row as `columns` says, with no hole at the end (#504). An icon before a tile's name stands
// beside its first line, in a strip and in a tile alone, and a second line starts under the first; one after the name,
// alone or larger, and from right to left, is whole too, with its room beside the name (#543).
// A browser's own select, date and time fields with `.ui-input` have a text field's edge, ground and height; a
// read-only field stays grey. Each has its mark, on another ground, read-only, right to left and in forced colours
// too; those of the date and the time field are the icons of icons.ts, dot by dot (#800). A text field with a list has
// none, and a select whose page draws the arrow has that one alone.
// A timeline's entries that are pressed are chosen with a key, in React and in a plain page; its nodes, with an icon or
// without, stand on one line that runs over each entry to the next, down the page and across it.
// look=quiet: a status tag as a group's heading has no pill, starts where the rows' words do and is heavier than they
// are; a status count has no outline, and its ground, a share of the ink, still says hovered and chosen; a comment's
// author is no heavier than its words. Without it none of the three writes the attribute.
// filter-chips, overflow=columns: in a place narrower than 32rem, in a wide window, the filters are tiles of one width,
// as high as a finger needs, the number over the name and the numbers of a line level; five stand on one line in 358
// and 426 px, the rest go under them in the same columns, and no name is cut, however long. From 32rem on it is the row
// that wraps, to the last computed style (#356). It leaves a text beside it whole, keeps its side margin inside the
// place, keeps its height beside something tall, stands where the place gives it no width, counts what is shown only,
// and gives way to a padding of the project's own; a chip's sign is as large as a status count's (#499).
//   grouped-list: a row and the button beside it are two stops, a row that gets that button at its press keeps the
//     focus, one that opens a new window chooses nothing, and one that is only read is no stop. Files dragged over a
//     row that takes them mark that row alone, also over its button, are refused beside it and are told with the row
//     when they are dropped; a dragged text is left alone. In a plain page a row that says only `aria-expanded` opens
//     too, and one without a card does nothing
//   node scripts/check/banner-list.ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { iconDefs } from '../../src/lib/ui/icons.ts';
import { checks, settled } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import './src/lib/ui/topics/checkout.css';
import './src/lib/ui/topics/content.css';
import './src/lib/ui/topics/navigation.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { CopyLink } from './src/components/copy-link/CopyLink';
import { DateField } from './src/components/date-field/DateField';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { FilterChips } from './src/components/filter-chips/FilterChips';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { Select } from './src/components/select/Select';
import { SearchBar } from './src/components/search-bar/SearchBar';
import { SearchRow } from './src/components/search-row/SearchRow';
import { SortControl } from './src/components/sort-control/SortControl';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { Timeline } from './src/components/timeline/Timeline';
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
/* a row with a check and a card, open at first; what is asked for is kept in window.asked */
window.asked = [];
document.addEventListener('ui-check', (e) => asked.push(e.detail.done));
function Checks() {
  const [open, setOpen] = useState(true);
  const [waiting, setWaiting] = useState(false);
  window.wait = () => flushSync(() => setWaiting(true));
  return <GroupedList fold="false" scroll="page" onCheck={(id, done) => asked.push(done)} onSelectedChange={() => setOpen((o) => !o)}
    groups={[{ id: 'g', title: '오늘', rows: [
      { id: 'a', title: '배치도', check: { label: '배치도 완료', waiting }, card: open ? <a href="#">열기</a> : null }, { id: 'b', title: '정면도' }] }]} />;
}
/* rows of other kinds among the pressed ones; what is pressed and dropped is kept in window.asked too */
document.addEventListener('ui-files', (e) => asked.push(e.target.textContent[0] + ' ' + e.detail.files.map((f) => f.name)));
document.addEventListener('click', (e) => e.target.closest('[target=_blank]') && e.preventDefault());
const kinds = <GroupedList fold="false" scroll="page" onSelectedChange={(id) => asked.push(id)} onFiles={(id, files) => asked.push(id + ' ' + files.map((f) => f.name))}
  groups={[{ id: 'g', title: '오늘', rows: [
    { id: 'A', title: 'A', drop: true, action: <button id="more" onClick={() => asked.push('more')}>더</button> },
    { id: 'B', title: 'B', href: '#b', newWindow: true }, { id: 'C', title: 'C', plain: true }, { id: 'D', title: 'D', drop: true }] }]} />;
/* a button on the current row only, none at first */
function Gains() {
  const [current, setCurrent] = useState('');
  return <GroupedList fold="false" scroll="page" selected={current} onSelectedChange={setCurrent} groups={[{ id: 'g', title: '오늘',
    rows: ['A', 'B'].map((id) => ({ id, title: id, action: id === current && <button>더</button> })) }]} />;
}
/* a file, or a text, dragged on what is named, or on its words: whether the page takes the event, the rows that say so,
   what was dropped */
window.drag = (type, css, to, text, words) => {
  const dataTransfer = new DataTransfer();
  if (text) dataTransfer.setData('text/plain', text);
  else dataTransfer.items.add(new File(['x'], 'a.pdf'));
  const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer, relatedTarget: to ? document.querySelector(to) : null });
  const on = document.querySelector(css);
  (words ? on.firstChild : on).dispatchEvent(e);
  return [e.defaultPrevented ? 'taken' : 'left', ...[...document.querySelectorAll('[data-drop=over]')].map((r) => 'over ' + r.textContent[0]), ...asked.splice(0)].join(', ');
};
const inside = <><p id="text">글</p><input aria-label="이름" /><button id="in">안</button></>;
function Pop({ children = inside }) {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor><button aria-haspopup="dialog" onClick={() => setOpen(!open)}>열기</button>
    <Popover open={open} onClose={() => setOpen(false)}>{children}</Popover></PopoverAnchor>;
}
const PlainPop = ({ html }) => <span className="ui-popover-anchor" data-ui="popover"><button aria-haspopup="dialog">열기</button>
  <div className="ui-popover ui-float" hidden {...(html ? { dangerouslySetInnerHTML: { __html: html } } : { children: inside })} /></span>;
const pick = <ColorPicker data-ui="color-picker" label="색" defaultValue="#2F5D8A" />;
const pressed = (html) => ({ popover: <>{html ? <PlainPop /> : <Pop />}<button id="out">밖</button></>, 'color-picker': pick,
  'popover, in a modal': <Modal open><Pop /></Modal>, 'color-picker, in a modal': <Modal open>{pick}</Modal> });
const scenes = {
  one: view(<Note />), 'one pane': view(<Note />, 'one'), two: view(<><Note /><Note type="warn" /></>), words: view('알림'),
  checks: <Checks />, kinds, gains: <Gains />, own: list('own'), page: list('page'), more: list('own', 3),
  timeline: <Timeline row="button" defaultSelected="1" items={['올림', '회의', '착수'].map((content) => ({ time: '12.10', content }))} />,
};
const openers = { popover: <Pop />, 'search-row': <SearchRow placeholder="도면 찾기" />, 'color-picker': pick, 'sort-control': <SortControl options={['이름', '날짜']} />,
  select: <Select label="단계" options={['계획', '실시']} />, 'date-range-picker': <DateRangePicker label="기간" today="2026-12-10" />,
  'dropdown-menu': <DropdownMenu trigger={<button>더</button>}><DropdownMenuItem>복사</DropdownMenuItem></DropdownMenu> };
function Around({ box, part }) {
  const [open, setOpen] = useState(true);
  const how = { open, onClose: () => setOpen(false) };
  const what = <>{openers[part]}<input id="next" aria-label="다음" /></>;
  return box === 'modal' ? <Modal {...how}>{what}</Modal>
    : box === 'bottom sheet' ? <BottomSheet type="content" {...how}>{what}</BottomSheet>
    : <dialog ref={(el) => el && !el.open && el.showModal()}>{what}</dialog>;
}
const plain = (part, html) => part === 'popover' ? renderToStaticMarkup(<PlainPop html={html} />) : UI.items.get(part).render({});
let root;
window.around = (part, box, html) => {
  if (html) {
    const kind = { modal: 'ui-layer ui-modal', 'bottom sheet': 'ui-layer ui-bottom-sheet' }[box];
    put('<dialog class="' + (kind ?? '') + '">' + plain(part) + '<input id="next" aria-label="다음"></dialog>');
    const layer = document.querySelector('dialog');
    UI.init(layer);
    return kind ? UI.open(layer) : layer.showModal();
  }
  root?.unmount();
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<Around part={part} box={box} />));
};
/* the search row in a dialog, with a field after it and a plane that takes no focus and leaves it where it is; more:
   among its filters a search in a popover, one that stands open, and a menu */
function SearchRows({ word, how, more }) {
  const [q, setQ] = useState(word);
  window.word = (to) => flushSync(() => setQ(to));
  const chips = <FilterChips overflow="scroll" selection="multi" options={['평면', '단면', '입면', '배치', '상세']} />;
  const filters = !more ? chips : <><Pop><SearchBar placeholder="사람 찾기" /></Pop><SearchBar placeholder="다른 것" /><SortControl options={['이름', '날짜']} /></>;
  const clear = () => setQ('');
  return how === 'React, its own word' ? <SearchRow placeholder="도면 찾기" defaultValue={word}>{filters}</SearchRow>
    : <SearchRow placeholder="도면 찾기" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => how === 'React, emptied later' ? setTimeout(clear, 50) : clear()}>{filters}</SearchRow>;
}
window.typed = (to) => {
  const input = document.querySelector('#row .ui-search-row > .ui-search-bar input');
  input.value = to;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
window.searching = (how, word = '', more = false) => {
  put('<dialog style="width: 300px"><form id="row"></form><input id="next" aria-label="다음"><p id="plane">글</p></dialog>');
  const host = document.querySelector('#row');
  document.querySelector('#plane').onmousedown = host.onsubmit = (e) => e.preventDefault();
  if (how === 'plain page') {
    host.innerHTML = UI.items.get('search-row').render({ expanded: String(!!word) });
    if (more) host.querySelector('.ui-search-row__filters').innerHTML = plain('search-bar') + plain('sort-control');
    UI.init(host);
  } else {
    root = createRoot(host);
    flushSync(() => root.render(<SearchRows word={word} how={how} more={more} />));
  }
  document.querySelector('dialog').showModal();
};
/* the search row in a menu; and a search bar that is only read */
window.inMenu = () => {
  put('');
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<DropdownMenu trigger={<button>더</button>}>{openers['search-row']}</DropdownMenu>));
};
window.read = (html) => {
  put(html ? plain('search-bar').replace('value=""', 'value="평면" readonly') : '');
  if (html) return UI.init(document.querySelector('#app'));
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<SearchBar readOnly defaultValue="평면" />));
};
/* an open popover with one of the others in it, or with a field that keeps Escape, on the page or in a shadow root; or
   one of them on the page, and a dialog */
window.nested = (part, html, shadow) => {
  put('');
  const app = document.querySelector('#app');
  const host = shadow ? app.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }) : app;
  if (html) {
    host.innerHTML = plain('popover', '<input id="own" aria-label="이름"><span id="inner">' + plain(part) + '</span>') + '<input id="next" aria-label="다음">';
    return UI.init(host);
  }
  root = createRoot(host);
  flushSync(() => root.render(<><Pop><input id="own" aria-label="이름" onKeyDown={(e) => part === 'field' && e.preventDefault()} />
    <span id="inner">{openers[part]}</span></Pop><input id="next" aria-label="다음" /></>));
};
/* the date field and the copy link, on the page or in a shadow root */
window.fields = (html, shadow) => {
  put('');
  const app = document.querySelector('#app');
  const host = shadow ? app.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }) : app;
  if (html) {
    host.innerHTML = UI.items.get('date-field').render({}) + UI.items.get('copy-link').render({});
    return UI.init(host);
  }
  root = createRoot(host);
  flushSync(() => root.render(<><DateField label="제출일" defaultValue="2026-12-10" /><CopyLink url="https://share.example/a1b2" /></>));
};
/* what a copy link without an address says when it is pressed, with a clipboard that takes everything (#524) */
window.copyNothing = async () => {
  put('');
  const said = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<CopyLink url="" onCopied={(ok) => said.push(ok)} />));
  document.querySelector('.ui-copy-link__button').click();
  await new Promise((done) => setTimeout(done, 50));
  delete navigator.clipboard;
  return said.join() + ' ' + document.querySelector('.ui-copy-link').dataset.state;
};
/* what is selected in the field that has the focus, if it is that one */
window.chosen = (css) => {
  let el = document.activeElement;
  if (el.shadowRoot) el = el.shadowRoot.activeElement;
  const { selectionStart: from, selectionEnd: to, value } = el;
  return !el.matches(css) ? 'nothing' : from === to ? 'a caret' : to - from === value.length ? 'all' : 'a part';
};
document.addEventListener('dragstart', (e) => window.held && e.preventDefault());
/* whether a press on the field that never ends there holds back the end of another one */
window.lost = (css) => ['mouse', 'touch'].some((pointerType) => {
  const send = (to, type) => !to.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: true, cancelable: true }));
  document.activeElement.blur();
  send(document.querySelector(css), 'pointerdown');
  send(document.querySelector(css), 'mousedown');
  return send(document.body, 'mouseup');
});
/* a dialog or a popover of the page that holds a shadow root with one of them in it */
window.rooted = (part, box, html) => {
  put((box === 'popover' ? plain(box, '<div id="inner"></div>') : '<dialog><div id="inner"></div></dialog>') + '<input id="out" aria-label="밖">');
  UI.init(document.querySelector('#app'));
  document.querySelector('dialog')?.showModal();
  const host = document.querySelector('#inner').attachShadow({ mode: 'open' }), next = <input id="next" aria-label="다음" />;
  if (html) {
    host.innerHTML = plain(part) + renderToStaticMarkup(next);
    return UI.init(host);
  }
  root = createRoot(host);
  flushSync(() => root.render(<>{openers[part]}{next}</>));
};
/* Escape as the browser tells it while a syllable is composed: Chrome's way and Safari's; whether it was left to the browser */
window.composing = (css) => [{ isComposing: true }, { keyCode: 229 }].map((how) =>
  document.querySelector(css).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, composed: true, ...how })));
/* what listens on the document, for keys and for presses */
window.ears = new Set();
window.hands = new Set();
const kept = { keydown: ears, pointerdown: hands };
const { addEventListener: hear, removeEventListener: unhear } = document;
document.addEventListener = (type, f, how) => { kept[type]?.add(f); hear.call(document, type, f, how); };
document.removeEventListener = (type, f, how) => { kept[type]?.delete(f); unhear.call(document, type, f, how); };
window.beside = (part) => {
  root?.unmount();
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<>{openers[part]}<dialog><input /></dialog></>));
};
/* a panel with a dialog of the page in it */
window.within = (part, html) => {
  if (html) {
    put(plain(part, '<button>안</button><dialog class="ui-layer ui-modal"><input></dialog>'));
    return UI.init(document.querySelector('#app'));
  }
  const inner = <dialog className="ui-layer ui-modal"><input /></dialog>;
  put('');
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(part === 'popover' ? <Pop><button>안</button>{inner}</Pop>
    : <DropdownMenu trigger={<button>더</button>}><DropdownMenuItem>복사</DropdownMenuItem>{inner}</DropdownMenu>));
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
window.UI = UI;
const put = window.put = (html) => { root?.unmount(); root = null; document.querySelector('#app').innerHTML = html; };
const at = window.at = (e) => e.getBoundingClientRect();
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
window.act = (type, width, high = 0) => {
  put('<div style="display:grid;width:' + width + 'px;min-height:' + high + 'px">' + UI.items.get('inline-error').render({ type, 'has-action': 'true' }) + '</div>');
  const button = document.querySelector('.ui-inline-error__action');
  if (!button) return null;
  const [w, b, sign] = [at(button.previousSibling), at(button), document.querySelector('.ui-inline-error .ui-icon')];
  return { right: b.left - w.right, under: b.top - w.bottom, indent: b.left - w.left, sign: sign ? (at(sign).top + at(sign).bottom) / 2 - w.top - parseFloat(getComputedStyle(button.previousSibling).lineHeight) / 2 : 0, middle: (w.top + w.bottom) / 2 - at(document.querySelector('.ui-inline-error')).top };
};
`;

const file = await bundled(app);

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
    await settled(pg); // Safari scrolls to what got the focus a moment later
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

  /* its check and its card */
  await show('checks');
  const now = () =>
    pg.evaluate<string>(`(() => {
      const card = document.querySelector('.ui-grouped-list__card:not([hidden])');
      const row = document.querySelector('.ui-grouped-list__row');
      return [document.activeElement.className.replace('ui-grouped-list', '') || document.activeElement.localName,
        row.getAttribute('aria-expanded'), card ? 'card' : 'no card', 'asked ' + asked.splice(0).join(' ')].join(', ');
    })()`);
  const press = async (key: string, want: string, what: string) => {
    await pg.keyboard.press(key);
    const got = await now();
    await ok(got === want, `grouped-list, ${how}: ${what} (${got})`);
  };
  await pg.locator('.ui-grouped-list__check').focus();
  await press('Space', '__check, true, card, asked true', 'Space on the check asks, opens nothing');
  await press('Enter', '__check, true, card, asked true', 'so does Enter');
  await press('Tab', '__row, true, card, asked ', 'the row is the next stop');
  await press('Enter', '__row, false, no card, asked ', 'Enter on the row closes its card');
  await press('Space', '__row, true, card, asked ', 'Space opens it again');
  if (html) {
    // a page writes aria-controls on an open row only, and may take the card away and bring it itself
    const row = "document.querySelector('.ui-grouped-list__row')";
    await pg.evaluate(`${row}.removeAttribute('aria-controls')`);
    await press('Enter', '__row, false, no card, asked ', 'without aria-controls it closes');
    await press('Enter', '__row, true, card, asked ', 'and opens');
    await pg.evaluate(`window.card = ${row}.parentElement.querySelector('.ui-grouped-list__card');
      card.remove(); ${row}.setAttribute('aria-expanded', 'false')`);
    await press('Enter', '__row, false, no card, asked ', 'without a card it is left to the page');
    await pg.evaluate(`${row}.after(card); ${row}.setAttribute('aria-expanded', 'true')`);
  }
  await press('Tab', 'a, true, card, asked ', 'what the card holds comes after its row');
  if (html)
    await pg.evaluate(
      "document.querySelector('.ui-grouped-list__check').setAttribute('aria-disabled', 'true')",
    );
  else await pg.evaluate('wait()');
  await pg.locator('.ui-grouped-list__check').focus();
  await press('Space', '__check, true, card, asked ', 'a check that waits asks for nothing');

  /* its rows of other kinds: a button beside a row, a row that leaves, one that is only read, one that takes files */
  await show('kinds');
  await pg.locator('.ui-grouped-list__row').first().focus();
  const stops: string[] = [];
  for (const key of ['', 'Tab', 'Tab', 'Tab']) {
    if (key) await pg.keyboard.press(key);
    await pg.keyboard.press('Enter');
    stops.push(
      await pg.evaluate<string>(
        "[document.activeElement.textContent[0], ...asked.splice(0)].join(' asks ')",
      ),
    );
  }
  const want = html ? 'A, 더, B, D' : 'A asks A, 더 asks more, B, D asks D';
  await ok(
    stops.join(', ') === want,
    `grouped-list, ${how}: a row and its button are two stops, one that leaves chooses nothing, one that is read is none (${stops.join(', ')})`,
  );
  const title = '.ui-grouped-list__item .ui-grouped-list__title';
  const plainRow = 'div.ui-grouped-list__row';
  for (const [what, args, says] of [
    ['over a row that takes them, it says so', ['dragover', title], 'taken, over A'],
    ['from its words to its button, still', ['dragleave', title, '#more'], 'left, over A'],
    ['over its button too', ['dragover', '#more'], 'taken, over A'],
    [
      'on to another row, that one',
      ['dragover', '.ui-grouped-list__item:last-child .ui-grouped-list__row'],
      'taken, over D',
    ],
    ['over one that takes none, refused', ['dragover', plainRow], 'taken'],
    ['over the first again', ['dragover', title], 'taken, over A'],
    ['out of the list, none', ['dragleave', title], 'left'],
    ['dropped on its button, told with the row', ['drop', '#more'], 'taken, A a.pdf'],
    [
      'dropped on a row without one',
      ['drop', '.ui-grouped-list__item:last-child .ui-grouped-list__row'],
      'taken, D a.pdf',
    ],
    ['a text is not for a row', ['dragover', title, '', 'x'], 'left'],
    [
      'over its words, as some browsers name them',
      ['dragover', title, '', '', true],
      'taken, over A',
    ],
  ] as const) {
    const got = await pg.evaluate<string>(`drag(...${JSON.stringify(args)})`);
    await ok(got === says, `grouped-list, ${how}, files: ${what} (${got})`);
  }

  /* a row that gets a button at its press, and loses it to the next one */
  if (!html) {
    await show('gains');
    for (const [k, id] of ['A', 'B'].entries()) {
      await pg.locator('.ui-grouped-list__row').nth(k).press('Enter');
      const has = await pg.evaluate<string>(
        "[document.activeElement, document.activeElement.nextElementSibling, ...document.querySelectorAll('.ui-grouped-list__action')].map((e) => e?.textContent).join()",
      );
      await ok(
        has === `${id},더,더`,
        `grouped-list: the focus stays on a row that gets a button (${has})`,
      );
    }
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
const MOUSE = 'opened with the mouse, as in Safari';
const left: Record<string, () => Promise<void>> = {
  'just opened': async () => {},
  [MOUSE]: async () => {},
  'the focus back on what opened it': () => pg.locator('[aria-haspopup]').first().focus(),
  'the focus in the next field': () => pg.locator('#next').focus(),
  'a control in it pressed': () => press('.ui-inline-calendar__step, #in, .ui-color-picker__hue'),
  'text or a plane in it pressed': () =>
    press('.ui-date-range-picker__note, #text, .ui-color-picker__plane'),
};
const open = async (css: string, mouse = false) => {
  if (mouse) return pg.locator(css).first().click();
  await pg.locator(css).first().focus();
  await pg.keyboard.press('Enter');
};
const AROUND = ':is(.ui-modal, .ui-bottom-sheet, dialog)';
const focused = (css: string) => pg.evaluate<boolean>(`document.activeElement.matches('${css}')`);
const PANELS = [
  ['date-range-picker', Object.keys(left)],
  ['color-picker', Object.keys(left)],
  ['popover', Object.keys(left)],
  ['select', Object.keys(left).slice(0, 4)],
  ['sort-control', Object.keys(left).slice(0, 4)],
  ['dropdown-menu', Object.keys(left).slice(0, 4)],
  ['color-picker', Object.keys(left), true],
  ['popover', Object.keys(left), true],
  ['select', Object.keys(left).slice(0, 4), true],
  ['sort-control', Object.keys(left).slice(0, 4), true],
  ['export-menu', Object.keys(left).slice(0, 4), true],
] as const;
for (const [part, ways, html] of PANELS)
  for (const box of ['modal', 'bottom sheet', '<dialog>'])
    for (const way of ways) {
      const what = `${part}${html ? ', plain page,' : ''} in a ${box}, ${way}`;
      await pg.evaluate(`around('${part}', '${box}', ${html})`);
      await settled(pg); // a panel opened while the sheet still rises stands where the sheet was
      await open('[aria-haspopup]', way === MOUSE);
      await ok(async () => (await shown('.ui-float')) === 1, `${what}: it is open`);
      await left[way]!();
      if (way === 'text or a plane in it pressed')
        await ok(
          async () =>
            (await pg.evaluate(
              "getComputedStyle(document.querySelector('.ui-float')).outlineStyle",
            )) === 'none',
          `${what}: no focus ring around the panel`,
        );
      await pg.keyboard.press('Escape');
      await ok(
        async () => (await shown('.ui-float')) === 0 && (await shown(AROUND)) === 1,
        `${what}: Escape closes it alone (#455, #467)`,
      );
      const has = way === 'the focus in the next field' ? '#next' : '[aria-haspopup]';
      if (part !== 'popover' || html || way !== MOUSE)
        // it gives the focus back to what had it: nothing
        await ok(() => focused(has), `${what}: then ${has} has the focus`);
      await pg.keyboard.press('Escape');
      await ok(async () => (await shown(AROUND)) === 0, `${what}: the next closes the ${box}`);
    }
/* what hides a panel without closing it: the key is not its own any more */
const HID = 'its own hidden set by the page';
const hides: Record<string, string> = {
  [HID]: "document.querySelector('.ui-float').hidden = true",
  'the row around it hidden':
    "document.querySelector('.ui-float').parentElement.style.display = 'none'",
  'the row around it taken out': "document.querySelector('.ui-float').parentElement.remove()",
};
for (const [part, , html] of PANELS) {
  const name = `${part}${html ? ', plain page,' : ''} in a modal`;
  for (const [how, code] of Object.entries(hides).slice(html ? 0 : 1)) {
    await pg.evaluate(`around('${part}', 'modal', ${html})`);
    await pg.keyboard.press('a'); // what the panel before this one left ends here
    const before = await pg.evaluate<number>('ears.size');
    await open('[aria-haspopup]');
    if (how === HID) await pg.locator('#next').focus();
    else await pg.locator('.ui-float').locator('button, input, [tabindex]').first().focus(); // as pressed there
    await pg.evaluate(code);
    await settled(pg);
    if (how === HID) {
      await pg.keyboard.press('a');
      await ok((await pg.evaluate('ears.size')) === before, `${name}, ${how}: it listens no more`);
      await open('[aria-haspopup]');
      await pg.keyboard.press('Escape');
      await ok(
        async () => (await shown('.ui-float')) === 0 && (await shown(AROUND)) === 1,
        `${name}, ${how}, opened again: Escape closes it alone`,
      );
    }
    await pg.keyboard.press('Escape');
    await ok(async () => (await shown(AROUND)) === 0, `${name}, ${how}: Escape closes the modal`);
  }
  await pg.evaluate(`around('${part}', 'modal', ${html})`);
  await open('[aria-haspopup]');
  for (const at of ['.ui-float :is(button, input, [tabindex])', '#next']) {
    const left = await pg.evaluate<boolean[]>(`composing('${at}')`);
    await settled(pg);
    await ok(
      !left.includes(true) && (await shown('.ui-float')) === 1 && (await shown(AROUND)) === 1,
      `${name}, a syllable composed in ${at}: Escape closes neither`,
    );
  }
}
for (const [name, html] of [
  ['date-range-picker'],
  ['color-picker'],
  ['select'],
  ['sort-control'],
  ['dropdown-menu'],
  ['color-picker', true],
  ['select', true],
] as const) {
  const part = html ? `${name}, plain page,` : name;
  await pg.evaluate(`nested('${name}', ${html})`);
  await open('[aria-haspopup]');
  await open('#inner [aria-haspopup]');
  await ok(async () => (await shown('.ui-float')) === 2, `${part} in a popover: both are open`);
  await pg.locator('#own').focus();
  await pg.keyboard.press('Escape');
  await ok(
    async () => (await shown('.ui-float')) === 1 && (await shown('#own')) === 1,
    `${part} in a popover, the focus in a field of that: Escape closes the inner one alone`,
  );
  await pg.keyboard.press('Escape');
  await ok(async () => (await shown('.ui-float')) === 0, `${part} in a popover: the next that`);
  for (const shadow of [false, true]) {
    const where = `${part} in a popover${shadow ? ', in a shadow root' : ''}`;
    for (const focus of ['in the inner one', 'outside both']) {
      await pg.evaluate(`nested('${name}', ${html}, ${shadow})`);
      await open('[aria-haspopup]');
      await open('#inner [aria-haspopup]');
      if (focus === 'outside both') await pg.locator('#next').focus();
      await pg.keyboard.press('Escape');
      await ok(
        async () => (await shown('.ui-float')) === 1 && (await shown('#own')) === 1,
        `${where}, the focus ${focus}: Escape closes the inner one alone`,
      );
      await pg.keyboard.press('Escape');
      await ok(
        async () => (await shown('.ui-float')) === 0,
        `${where}, the focus ${focus}: the next that`,
      );
    }
  }
}
for (const [name, , html] of PANELS) {
  const part = `${name}${html ? ', plain page,' : ''} in a shadow root`;
  await pg.evaluate(`nested('${name}', ${html}, true)`);
  await open('[aria-haspopup]');
  await open('#inner [aria-haspopup]');
  await pg.locator('#inner .ui-float').locator('button, input, [tabindex]').first().hover();
  await pg.mouse.down();
  await settled(pg);
  await ok(
    async () => (await shown('.ui-float')) === 2,
    `${part}: a press in it leaves it open, and the popover around it (#479)`,
  );
  await pg.mouse.up();
  await pg.locator('#next').click();
  await ok(async () => (await shown('.ui-float')) === 0, `${part}: a press beside it closes both`);
  for (const [box, at] of [
    ['<dialog>', '#next'],
    ['popover', '#next'],
    ['popover', '#out'],
  ] as const) {
    const where = `${part} in a ${box}, the focus in ${at}`;
    await pg.evaluate(`rooted('${name}', '${box}', ${html})`);
    if (box === 'popover') await open('[aria-haspopup]');
    await open('#inner [aria-haspopup]');
    await pg.locator(at).focus();
    await pg.keyboard.press('Escape');
    await ok(
      async () => (await shown('#inner .ui-float')) === 0 && (await shown('#next')) === 1,
      `${where}: Escape closes it alone (#479)`,
    );
    await pg.keyboard.press('Escape');
    await ok(async () => (await shown('#next')) === 0, `${where}: the next the ${box}`);
  }
}
await pg.evaluate("rooted('autocomplete', '<dialog>', true)");
await pg.locator('#inner [role=combobox]').click();
await pg.locator('#inner [role=option]').first().hover();
await pg.mouse.down();
await settled(pg);
await ok(
  async () => (await shown('#inner [role=listbox]')) === 1,
  'autocomplete, plain page, in a shadow root: a press in its list leaves it open (#479)',
);
await pg.mouse.up();
await pg.locator('#inner [role=combobox]').click();
await pg.locator('#next').click();
await ok(
  async () => (await shown('#inner [role=listbox]')) === 0,
  'autocomplete, plain page, in a shadow root: a press beside it closes it',
);
await pg.evaluate("nested('field')");
await open('[aria-haspopup]');
await pg.locator('#own').focus();
await pg.keyboard.press('Escape');
await ok(await shown('#own'), 'popover: a field in it that keeps Escape has it');
for (const part of ['date-range-picker', 'color-picker', 'popover', 'select', 'sort-control']) {
  await pg.evaluate(`beside('${part}')`);
  await open('[aria-haspopup]');
  await pg.evaluate("document.querySelector('dialog').showModal()");
  await pg.keyboard.press('Escape');
  await ok(
    async () => (await shown('dialog')) === 0 && (await shown('.ui-float')) === 1,
    `${part}, a dialog over it has the focus: Escape closes that alone`,
  );
}
for (const [name, html] of [['popover', true], ['popover'], ['dropdown-menu']] as const) {
  const part = html ? `${name}, plain page,` : name;
  await pg.evaluate(`within('${name}', ${html})`);
  await open('[aria-haspopup]');
  await pg.evaluate("UI.open(document.querySelector('dialog'))");
  await pg.keyboard.press('Escape');
  await ok(
    async () => (await shown('dialog')) === 0 && (await shown('.ui-float')) === 1,
    `${part} with a dialog open in it: Escape closes the dialog alone`,
  );
  await pg.keyboard.press('Escape');
  await ok(async () => (await shown('.ui-float')) === 0, `${part}: the next that`);
}
await pg.evaluate(
  "put(UI.items.get('mega-menu').stage({ state: 'closed' })), UI.init(document.querySelector('#app'))",
);
await open('.ui-mega-menu__trigger');
await pg.locator('.ui-mega-menu__panel a').first().focus();
await ok(
  () => focused('.ui-mega-menu__panel a'),
  'mega-menu, its panel no .ui-float: open, the focus in it',
);
await pg.keyboard.press('Escape');
await ok(async () => (await shown('.ui-mega-menu__panel')) === 0, 'mega-menu: Escape closes it');
/* a press on a field of the date field or on the copy link, the mouse moving meanwhile (#413) */
const YEAR = '[data-seg=y]';
const MONTH = '[data-seg=m]';
const LINK = '.ui-copy-link__url';
const drag = async (css: string, dx: number) => {
  const { x, y, width, height } = (await pg.locator(css).boundingBox())!;
  const from = x + Math.min(width / 2, 30); // on the text
  await pg.mouse.move(from, y + height / 2);
  await pg.mouse.down();
  if (dx) await pg.mouse.move(from + dx, y + height / 2, { steps: 6 });
  await pg.mouse.up();
  await settled(pg);
};
const chosen = (css: string) => pg.evaluate<string>(`chosen('${css}')`);
const dated = () =>
  pg.evaluate<string>(
    "[...document.querySelectorAll('.ui-date-field input')].map((el) => el.value).join('-')",
  );
const nothing = await pg.evaluate<string>('copyNothing()');
await ok(
  nothing === 'false default',
  `copy-link, React: without an address it says that nothing was copied (#524): ${nothing}`,
);
for (const html of [false, true]) {
  const how = html ? 'plain page' : 'React';
  for (const held of [true, false])
    for (const dx of [0, -6, 6, 30, 60]) {
      const what = `${how}, a press that moves ${dx}px${held ? ', as on a Mac' : ''}`;
      await pg.evaluate(`held = ${held}, fields(${html})`);
      await drag(MONTH, dx);
      const month = await chosen(MONTH);
      await ok(month === 'all', `date-field, ${what}: all of the month is selected: ${month}`);
      await pg.keyboard.type('05');
      const date = await dated();
      await ok(/-05-(?!05)\d\d$/.test(date), `date-field, ${what}: 05 typed is the month: ${date}`);
      await drag(LINK, dx);
      const link = await chosen(LINK);
      await ok(link === 'all', `copy-link, ${what}: all of the address is selected: ${link}`);
      await drag(YEAR, 0);
      await pg.keyboard.type('2027'); // the focus goes on to the month
      await drag(MONTH, dx);
      await pg.keyboard.type('07');
      const next = await dated();
      await ok(
        /^2027-07-(?!07)\d\d$/.test(next),
        `date-field, ${what}, on the month after the year was typed: 07 typed is the month: ${next}`,
      );
    }
  await pg.evaluate(`held = false, fields(${html})`);
  for (const dx of [0, 30, 30]) {
    await drag(MONTH, dx);
    await pg.waitForTimeout(600); // Edge drags the text at the second press or at the third
  }
  const same = await dated();
  await ok(
    /^2026-12-\d\d$/.test(same),
    `date-field, ${how}, a second and a third press that move 30px: the date is as it was: ${same}`,
  );
  for (const shadow of [false, true])
    for (const css of [MONTH, LINK]) {
      await pg.evaluate(`fields(${html}, ${shadow})`);
      await drag(css, 0);
      await pg.waitForTimeout(600); // no double click, which selects a word
      await drag(css, 0);
      const second = await chosen(css);
      await ok(
        second === 'a caret',
        `${css}, ${how}${shadow ? ', in a shadow root' : ''}: a second press places the caret: ${second}`,
      );
      await pg.keyboard.press('Tab');
      await pg.waitForTimeout(600);
      await drag(css, 0);
      const again = await chosen(css);
      await ok(
        again === 'all',
        `${css}, ${how}${shadow ? ', in a shadow root' : ''}: after Tab, a press at the same spot selects all: ${again}`,
      );
      if (!shadow)
        await ok(
          !(await pg.evaluate<boolean>(`lost('${css}')`)),
          `${css}, ${how}: a press that never ended holds back no other's end`,
        );
    }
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
type Beside = Record<'right' | 'under' | 'indent' | 'sign' | 'middle', number> | null;
for (const type of ['error', 'success', 'hint']) {
  const wide = await pg.evaluate<Beside>(`act('${type}', 358)`);
  await ok(
    !!wide && Math.abs(wide.right - 8) < 0.5 && wide.under < 0 && Math.abs(wide.sign) < 1,
    `inline-error, ${type}: the button stands 8px after the words: ${JSON.stringify(wide)}`,
  );
  const narrow = await pg.evaluate<Beside>(`act('${type}', 150)`);
  await ok(
    !!narrow && narrow.under >= 0 && Math.abs(narrow.indent) < 0.5 && Math.abs(narrow.sign) < 1,
    `inline-error, ${type}, too narrow: the button stands under the words: ${JSON.stringify(narrow)}`,
  );
  const high = await pg.evaluate<Beside>(`act('${type}', 358, 36)`);
  await ok(
    !!high && Math.abs(high.middle - 18) < 0.5 && Math.abs(high.sign) < 1,
    `inline-error, ${type}, as high as a button beside it: the words and the sign stay in the middle: ${JSON.stringify(high)}`,
  );
}
const phone = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const touch = await phone.newPage();
await touch.setContent('<!doctype html><div id="app"></div>');
await touch.addStyleTag({ content: file('.css') });
await touch.addScriptTag({ content: file('.js') });
const taken = await touch.evaluate<string>(`(() => {
  put('<label class="ui-text-field"><span class="ui-label">글</span><input class="ui-input">'
    + UI.items.get('inline-error').render({ type: 'error', 'has-action': 'true' }) + '</label>');
  const button = document.querySelector('.ui-inline-error__action'), input = at(document.querySelector('.ui-input'));
  if (!button) return 'no button';
  const x = (at(button).left + at(button).right) / 2, hit = (y) => document.elementFromPoint(x, y).className;
  return hit(input.bottom - 1) + ', ' + hit(at(button).top - 6);
})()`);
await ok(
  taken === 'ui-input, ui-inline-error__action',
  `inline-error, under a finger: the field above the button, then the button's area: ${taken}`,
);

/* how parts of the basics lie in a plain page */
const chosenCard = await pg.evaluate<string[]>(`(() => {
  put(UI.items.get('card').render({ layout: 'horizontal', state: 'selected' }));
  const card = document.querySelector('.ui-card'), over = getComputedStyle(card, '::after');
  return [getComputedStyle(card).boxShadow, over.boxShadow, over.inset, over.pointerEvents];
})()`);
await ok(
  chosenCard[0] !== 'none' &&
    chosenCard[1] !== 'none' &&
    chosenCard[0]!.startsWith(chosenCard[1]!) && // after it the card's own shadow, which the picture does not cover
    chosenCard[2] === '0px' &&
    chosenCard[3] === 'none',
  `card, chosen, with a picture: its inner hairline lies over the picture too: ${chosenCard}`,
);

const lined = await pg.evaluate<Record<string, string>>(`(() => {
  const kv = (columns) => UI.items.get('key-value-list').render({ columns, rules: 'hair' });
  const list = '<ul class="ui-list" data-row="plain"><li><div class="ui-list__row"><span class="ui-list__title">줄</span></div></li></ul>';
  const box = (content, inner) => '<section class="ui-box" data-content="' + content + '"><div class="ui-box__content">' + inner + '</div></section>';
  const outer = (html) => {
    put(html);
    const line = (el, side) => parseFloat(getComputedStyle(el)['border' + side + 'Width']) > 0;
    const rows = [...document.querySelectorAll('.ui-key-value-list__row')], y = (el) => Math.round(at(el).top);
    const top = Math.min(...rows.map(y)), low = Math.max(...rows.map(y));
    return rows.filter((r) => y(r) === top && line(r, 'Top')).length + ' over, ' + rows.filter((r) => y(r) === low && line(r, 'Bottom')).length + ' under';
  };
  const left = (what) => Math.round(at(document.querySelector(what)).left);
  const got = {};
  for (const columns of ['1', '2']) {
    got['alone, ' + columns] = outer(kv(columns));
    got['box, ' + columns] = outer(box('rows', kv(columns)));
    got['words over it, ' + columns] = outer(box('text', '<p>글</p>' + kv(columns)));
  }
  put(box('rows', kv('1')) + box('rows', list));
  got.words = String(left('.ui-key-value-list__key') - left('.ui-list__title'));
  return got;
})()`);
await ok(
  JSON.stringify(lined) ===
    JSON.stringify({
      'alone, 1': '1 over, 1 under',
      'box, 1': '0 over, 0 under',
      'words over it, 1': '1 over, 0 under',
      'alone, 2': '2 over, 2 under',
      'box, 2': '0 over, 0 under',
      'words over it, 2': '2 over, 0 under',
      words: '0',
    }),
  `key-value-list: no outer line in a box, and its words where a list's are: ${JSON.stringify(lined)}`,
);

const ends = await pg.evaluate<Record<string, string>>(`(() => {
  const card = (props, end) => {
    put(UI.items.get('card').render({ layout: 'horizontal', state: 'default', ...props }));
    const [root, title, action] = ['', '__title', '__action'].map((n) => document.querySelector('.ui-card' + n));
    document.querySelector('.ui-card').style.width = '18rem';
    title.textContent = '1층 평면도와 천장 평면도, 방화 구획과 피난 거리를 함께 적은 도면';
    if (end) action.innerHTML = end;
    const [c, t, a] = [root, title, action].map(at), middle = (r) => (r.top + r.bottom) / 2;
    return (t.right <= a.left ? 'apart' : 'over it') + ', ' + (Math.abs(middle(a) - middle(c)) < 1 ? 'in the middle' : 'in the corner')
      + ', ' + (title.scrollWidth > title.clientWidth ? 'cut' : 'whole');
  };
  const pressed = (id, title) => {
    put(UI.items.get(id).render({ layout: 'horizontal', state: 'default' }));
    const own = document.createElement('button');
    own.style.cssText = 'all: unset';
    own.textContent = '내 단추';
    document.querySelector(title).parentElement.append(own);
    const r = at(own);
    return document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2) === own ? 'pressed' : 'under the link';
  };
  return {
    button: card({ 'title-lines': 'one' }),
    icon: card({ 'title-lines': 'one' }, UI.icon('chevron-right')),
    lines: card({ 'title-lines': 'all' }),
    unset: pressed('card', '.ui-card__title'),
    product: pressed('product-card', '.ui-product-card__name'),
  };
})()`);
await ok(
  JSON.stringify(ends) ===
    JSON.stringify({
      button: 'apart, in the corner, cut',
      icon: 'apart, in the middle, cut',
      lines: 'apart, in the corner, whole',
      unset: 'pressed',
      product: 'pressed',
    }),
  `card: what ends it, its title, and a project's own button in it: ${JSON.stringify(ends)}`,
);

const strips = await pg.evaluate<string[]>(`(() => {
  const tile = (label, delta, time) => {
    const box = document.createElement('div');
    box.innerHTML = UI.items.get('stat-tile').render({ size: 's', delta: delta ? 'up' : 'none', frame: 'none' });
    box.querySelector('.ui-stat-tile__label').textContent = label;
    const foot = box.querySelector('.ui-stat-tile__time');
    if (time) foot.textContent = time;
    else foot.remove();
    return box.innerHTML;
  };
  const long = '구조 검토에서 고칠 도면', short = '남은 날', time = '오늘 오전 9시에 센 값과 견줌';
  const rows = {
    names: [tile(long), tile(short), tile(short)],
    'a change, a time, neither': [tile(long, true), tile(short, false, time), tile(short)],
    'both, one, neither': [tile(short, true, time), tile(long, false, time), tile(short)],
    'one line': [tile(short, true), tile(short, false, '12.18까지'), tile(short)],
  };
  return Object.entries(rows).map(([name, tiles]) => {
    put('<div style="width: 22.5rem"><div class="ui-stat-row" data-type="strip" data-columns="auto">' + tiles.join('') + '</div></div>');
    const of = (part) => [...document.querySelectorAll('.ui-stat-tile__' + part)];
    const low = of('figure').map((el) => at(el).bottom), cut = of('label').filter((el) => el.scrollHeight > el.clientHeight + 1);
    return name + ': ' + (Math.max(...low) - Math.min(...low) < 0.5 ? 'on one line' : low.join(' ')) + (cut.length ? ', a name is cut' : '');
  });
})()`);
await ok(
  strips.every((s) => s.endsWith(': on one line')),
  `stat-row, a strip at 360: ${strips.join('; ')}`,
);

const lines = await pg.evaluate<Record<string, string>>(`(() => {
  const strip = (width, tiles) => {
    put('<div style="' + width + '"><div class="ui-stat-row" data-type="strip" data-columns="auto">' + tiles.map((time) => {
      const box = document.createElement('div');
      box.innerHTML = UI.items.get('stat-tile').render({ size: 's', delta: time === 'both' ? 'up' : 'none', frame: 'none' });
      box.querySelector('.ui-stat-tile__label').textContent = '남은 날';
      const foot = box.querySelector('.ui-stat-tile__time');
      if (time) foot.textContent = time === 'both' ? '12.14 기준' : time;
      else foot.remove();
      return box.innerHTML;
    }).join('') + '</div></div>');
    return [...document.querySelectorAll('.ui-stat-tile')].map(at);
  };
  const got = {};
  strip('width: 22.375rem', ['오늘 오전 9시에 센 값과 견줌', '아직 한 번도 센 값이 없어서 비어 있음', '']);
  const times = [...document.querySelectorAll('.ui-stat-tile__time')];
  got['a long time'] = times.every((el) => el.scrollWidth <= el.clientWidth && at(el).height > 24) ? 'on more lines' : 'cut';
  const bare = strip('width: 22.375rem', ['', '', '', '']), foot = strip('width: 22.375rem', ['both', '', '', '']);
  got['four in two rows'] = foot[0].top === foot[1].top && foot[2].top > foot[0].bottom - 2 ? 'yes' : 'no';
  got['room left under the second row'] = Math.round(foot[2].height - bare[2].height) + '';
  got['in a holder as wide as it'] = strip('display: inline-block', ['', '', '']).every((r) => r.width > 64) ? 'as wide as its words' : 'squeezed';
  return got;
})()`);
await ok(
  JSON.stringify(lines) ===
    JSON.stringify({
      'a long time': 'on more lines',
      'four in two rows': 'yes',
      'room left under the second row': '0',
      'in a holder as wide as it': 'as wide as its words',
    }),
  `stat-row, a strip at 358, what stands under the figures: ${JSON.stringify(lines)}`,
);

const figures = await pg.evaluate<Record<string, string>>(`(() => {
  /* a strip of these figures; how many of them, with their unit, run over their tile */
  const strip = (width, size, columns, figures, may = ',<wbr>', time) => {
    put('<div style="width: ' + width + 'px"><div class="ui-stat-row" data-type="strip" data-columns="' + columns + '">' + figures.map(([figure, unit]) => {
      const box = document.createElement('div');
      box.innerHTML = UI.items.get('stat-tile').render({ size, delta: 'none', frame: 'none' });
      box.querySelector('.ui-stat-tile__figure').innerHTML = figure.replaceAll(',', may);
      box.querySelector('.ui-stat-tile__unit').textContent = unit;
      if (!time) box.querySelector('.ui-stat-tile__time').remove();
      return box.innerHTML;
    }).join('') + '</div></div>');
    const range = document.createRange();
    return [...document.querySelectorAll('.ui-stat-tile')].filter((tile) =>
      [...tile.querySelector('.ui-stat-tile__value').children].some((e) => {
        range.selectNodeContents(e);
        return range.getBoundingClientRect().right > at(tile).right;
      })).length;
  };
  const boxes = () => [...document.querySelectorAll('.ui-stat-tile, .ui-stat-tile__figure, .ui-stat-tile__unit')].map(at).flatMap((r) => [r.left, r.top, r.width, r.height]);
  const lines = () => Math.max(...[...document.querySelectorAll('.ui-stat-tile__figure')].map((e) => Math.round(at(e).height / (parseFloat(getComputedStyle(e).fontSize) * 1.2))));
  const long = Array(3).fill(['1,234,567,890', '원']), got = {};
  for (const time of [false, true]) {
    const over = strip(358, 's', 'auto', long, ',<wbr>', time), tiles = [...document.querySelectorAll('.ui-stat-tile')];
    got[time ? 'long, over a time' : 'long'] = over + ' over its tile, ' + tiles.filter((tile) => at(tile).top === at(tiles[0]).top).length + ' a row, ' + (lines() > 1 ? 'broken' : 'whole');
  }
  strip(260, 'm', '4', [['128', '건'], ['100.5', ''], ['7', '장'], ['38', '%']], ',<wbr>', true);
  got['no comma'] = lines() + ' line';
  /* where a figure fits, up to the edge of its tile, a <wbr> in it moves nothing */
  let fit = 0, moved = [];
  for (const size of ['m', 's'])
    for (const columns of ['auto', '4'])
      for (let width = 280; width < 560; width += 10) {
        const four = [['1,250', '건'], ['12,480', '장'], ['1,250', '/ 2,000 건'], ['3', '일']];
        if (strip(width, size, columns, four, ',', true)) continue;
        const plain = boxes();
        strip(width, size, columns, four, ',<wbr>', true);
        fit++;
        if (boxes().some((v, i) => Math.abs(v - plain[i]) > 0.1)) moved.push(size + ' ' + columns + ' ' + width);
      }
  got['one that fits'] = fit ? (moved.length ? 'moved at ' + moved.join(', ') : 'as without a <wbr>') : 'none fits';
  return got;
})()`);
await ok(
  JSON.stringify(figures) ===
    JSON.stringify({
      long: '0 over its tile, 3 a row, broken',
      'long, over a time': '0 over its tile, 3 a row, broken',
      'no comma': '1 line',
      'one that fits': 'as without a <wbr>',
    }),
  `stat-row, a strip, its figures: ${JSON.stringify(figures)}`,
);

/* an icon before the name: beside its first line, in its middle, whatever lines the name has; the tile as high as without */
const beside = await pg.evaluate<string[]>(`(() => {
  const draw = (type, size, name, icon) => {
    const box = document.createElement('div');
    box.innerHTML = UI.items.get('stat-tile').render({ size, icon, delta: 'none', frame: type === 'strip' ? 'none' : 'box' });
    box.querySelector('.ui-stat-tile__label').lastChild.data = name;
    put('<div style="width: 7rem">' + (type ? '<div class="ui-stat-row" data-type="' + type + '" data-columns="auto">' + box.innerHTML + '</div>' : box.innerHTML) + '</div>');
    const label = document.querySelector('.ui-stat-tile__label'), range = document.createRange();
    range.selectNodeContents(label.lastChild);
    const line = parseFloat(getComputedStyle(label).lineHeight), { top, right } = at(label);
    return { label, line, top, right, words: [...range.getClientRects()], high: Math.round(at(label).height / line), icon: label.querySelector('.ui-icon') };
  };
  const bad = [];
  for (const type of ['', 'tiles', 'strip'])
    for (const size of ['m', 's'])
      for (const name of ['남은 날', '구조 검토에서 고칠 도면']) {
        const { label, line, top, right, words, high, icon } = draw(type, size, name, 'true'), sign = at(icon);
        const lines = name.length < 6 ? 1 : type === 'strip' ? 2 : Math.max(2, high), left = Math.min(...words.map((r) => r.left));
        const said = [
          high !== lines && high + ' lines',
          Math.abs((sign.top + sign.bottom) / 2 - top - line / 2) > 0.6 && 'the icon is not on the first line',
          !(sign.width > 8 && left - sign.right > 2 && left - sign.right < 8) && 'the name is not beside it',
          words.some((r) => r.left - left > 0.5 && r.top > words[0].top + 2) && 'its second line starts elsewhere',
          high !== draw(type, size, name, 'false').high && lines === 1 && 'higher than without',
        ].filter(Boolean);
        if (said.length) bad.push([type || 'alone', size, name].join(' ') + ': ' + said.join(', '));
      }
  return bad;
})()`);
await ok(
  !beside.length,
  `stat-tile, an icon before the name (#543): ${beside.join('; ') || 'beside its first line'}`,
);

/* the ways a project writes an icon into the name: where it stands, that nothing cuts it, and the room beside it */
const signs = await pg.evaluate<string[]>(`(() => {
  const icon = (style = '') => UI.icon('clock').replace('<svg ', '<svg style="' + style + '" ');
  const ways = {
    before: icon() + '남은 날',
    'before, on a line of its own': '\\n  ' + icon() + '\\n  남은 날\\n',
    'before, 18px': icon('width: 18px; height: 18px') + '남은 날',
    after: '남은 날 ' + icon(),
    alone: icon(),
    'with hidden words': icon() + '<span class="ui-vh">남은 날</span>',
  };
  const bad = [];
  for (const dir of ['ltr', 'rtl'])
    for (const type of ['', 'tiles', 'strip'])
      for (const [way, html] of Object.entries(ways)) {
        const box = document.createElement('div');
        box.innerHTML = UI.items.get('stat-tile').render({ size: 'm', delta: 'none', frame: type === 'strip' ? 'none' : 'box' });
        box.querySelector('.ui-stat-tile__label').innerHTML = html;
        put('<div dir="' + dir + '" style="width: 12rem">' + (type ? '<div class="ui-stat-row" data-type="' + type + '" data-columns="auto">' + box.innerHTML + '</div>' : box.innerHTML) + '</div>');
        const label = document.querySelector('.ui-stat-tile__label'), sign = at(label.querySelector('svg')), edge = at(label), range = document.createRange();
        const name = [...label.childNodes].find((e) => e.nodeType === 3 && e.data.trim()), said = [];
        if (sign.top < edge.top - 0.5 || sign.bottom > edge.bottom + 0.5 || sign.left < edge.left - 0.5 || sign.right > edge.right + 0.5) said.push('cut away');
        if (name) {
          range.selectNodeContents(name);
          const words = range.getBoundingClientRect(), first = way !== 'after' || type === 'strip', left = first === (dir === 'ltr');
          const room = left ? words.left - sign.right : sign.left - words.right;
          if (room < (first ? 2 : -0.5) || room > 9) said.push('the name is ' + room.toFixed(1) + 'px from it');
          if (Math.abs((sign.top + sign.bottom) / 2 - (words.top + words.bottom) / 2) > 3) said.push('not on its line');
        }
        if (said.length) bad.push([dir, type || 'alone', way].join(' ') + ': ' + said.join(', '));
      }
  return bad;
})()`);
await ok(
  !signs.length,
  `stat-tile, an icon as projects write it (#543): ${signs.join('; ') || "in the name's line, whole"}`,
);

const fives = await pg.evaluate<Record<string, string>>(`(() => {
  const got = {};
  for (const type of ['strip', 'tiles'])
    for (const columns of ['auto', '2', '3', '4'])
      for (const width of [358, 900]) {
        const tile = UI.items.get('stat-tile').render({ size: 's', delta: 'none', frame: type === 'strip' ? 'none' : 'box' });
        put('<div style="width: ' + width + 'px"><div class="ui-stat-row" data-type="' + type + '" data-columns="' + columns + '">' + tile.repeat(5) + '</div></div>');
        const tiles = [...document.querySelectorAll('.ui-stat-tile')].map(at), rows = Object.values(Object.groupBy(tiles, (r) => Math.round(r.top)));
        const even = rows.every((row) => Math.max(...row.map((r) => r.width)) - Math.min(...row.map((r) => r.width)) < 1.5 && Math.abs(row.at(-1).right - tiles[0].left - width) < 3);
        got[type + ' ' + columns + ' ' + width] = rows.map((row) => row.length).join('+') + (even ? '' : ', a hole');
      }
  return got;
})()`);
const wanted = Object.fromEntries(
  ['strip', 'tiles'].flatMap((type) =>
    Object.entries({ auto: ['2+2+1', '5'], 2: ['2+2+1'], 3: ['3+2'], 4: ['4+1'] }).flatMap(
      ([columns, [narrow, wide = narrow]]) => [
        [`${type} ${columns} 358`, narrow],
        [`${type} ${columns} 900`, wide],
      ],
    ),
  ),
);
const strayed = Object.keys(wanted).filter((row) => fives[row] !== wanted[row]);
await ok(
  !strayed.length,
  `stat-row, five tiles stand as many a row as given (#504): ${strayed.map((row) => `${row} ${fives[row]}`).join('; ') || 'all'}`,
);

const wells = await pg.evaluate<string[]>(`(() => {
  put('<input class="ui-input" value="글"><select class="ui-input"><option>A3</option></select><input class="ui-input" type="date"><input class="ui-input" type="time"><select class="ui-input" disabled></select><input class="ui-input" disabled><input class="ui-input" readonly>');
  document.querySelectorAll('.ui-input').forEach((el) => (el.style.transition = 'none'));
  return [...document.querySelectorAll('.ui-input')].map((el) => {
    const c = getComputedStyle(el);
    return [c.backgroundColor, c.borderTopColor, at(el).height].join(' ');
  });
})()`);
await ok(
  wells.slice(1, 4).every((w) => w === wells[0]) && wells[6] !== wells[0],
  `ui-input on a select, a date and a time field is a text field's, a read-only one is not: ${wells.join('; ')}`,
);

// the marks of a browser's own fields, seen: the end of the field is not that of an empty text field
const pictured = async (html: string, side = 'right') =>
  pg.screenshot({
    clip: await pg.evaluate(`(() => {
      put(${JSON.stringify(html)});
      const r = at(document.querySelector('.ui-input'));
      return { x: ${side === 'left' ? 'r.left' : 'r.right - 32'}, y: r.top, width: 32, height: r.height };
    })()`),
  });
const select = (more = '') => `<select class="ui-input" ${more}><option></option></select>`;
const input = (more = '') => `<input class="ui-input" ${more}>`;
const pink = 'style="background: #fdd"';
/** How far two pictures are apart: the largest step of a dot's red, green or blue, of 255. */
const apart = (one: Buffer, two: Buffer) =>
  pg.evaluate<number>(`(async (pictures) => {
    const [a, b] = await Promise.all(pictures.map(async (data) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
      c.drawImage(image, 0, 0);
      return c.getImageData(0, 0, image.width, image.height);
    }));
    if (a.width !== b.width || a.height !== b.height) return 255;
    return a.data.reduce((most, v, i) => Math.max(most, Math.abs(v - b.data[i])), 0);
  })(${JSON.stringify([one, two].map((picture) => picture.toString('base64')))})`);
/** More than this is a mark. A machine of GitHub's draws the round corner of an unchanged field with a dot or two 1
    apart from one picture to the next. */
const NOISE = 8;
for (const forcedColors of ['none', 'active'] as const) {
  await pg.emulateMedia({ forcedColors });
  const blank = await pictured(input());
  const marks = {
    select: await apart(await pictured(select()), blank),
    'on a ground of its own': await apart(
      await pictured(select(pink)),
      await pictured(input(pink)),
    ),
    'size 1': await apart(await pictured(select('size="1"')), blank),
    'read-only': await apart(
      await pictured(`<div data-state="readonly">${select()}</div>`),
      await pictured(input('readonly')),
    ),
    'right to left': await apart(
      await pictured(`<div dir="rtl">${select()}</div>`, 'left'),
      await pictured(input(), 'left'),
    ),
    date: await apart(await pictured(input('type="date"')), blank),
    time: await apart(await pictured(input('type="time"')), blank),
  };
  const list = await apart(
    await pictured(input('list="l"') + '<datalist id="l"><option>1</option></datalist>'),
    blank,
  );
  await ok(
    Object.values(marks).every((far) => far > NOISE) && list <= NOISE,
    `the mark of a browser's own select, date and time field, forced colours ${forcedColors}: ${JSON.stringify(marks)}, none on a text field with a list: ${list}`,
  );
}
await pg.emulateMedia({ forcedColors: null });

/* form.css draws the marks of the date and the time field as gradients: held to the icons, dot by dot */
/** How much of the ink of `icon`, over `blank`, is not where `mark` has it, or is there too much. A step of less than a
    fifth of full ink is left out: a PC with a graphics card and one without smooth the same edge that far apart. */
const astray = (mark: Buffer, icon: Buffer, blank: Buffer) =>
  pg.evaluate<number>(`(async (pictures) => {
    const [a, b, none] = await Promise.all(pictures.map(async (data) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
      c.drawImage(image, 0, 0);
      return c.getImageData(0, 0, image.width, image.height).data;
    }));
    const steps = (x, y) => Array.from(x, (v, i) => Math.abs(v - y[i]));
    const sum = (x) => x.reduce((all, v) => all + v, 0);
    const ink = steps(b, none), least = Math.max(...ink) / 5;
    return sum(steps(a, b).filter((v) => v > least)) / sum(ink);
  })(${JSON.stringify([mark, icon, blank].map((picture) => picture.toString('base64')))})`);
const drawn = (
  icon: string,
) => `<div style="position: relative">${input()}<svg viewBox="0 0 24 24" fill="none"
  stroke="var(--color-ink-3)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="position: absolute;
  width: var(--size-icon); height: var(--size-icon); right: calc(var(--space-3) + 1px); top: 50%; translate: 0 -50%">${iconDefs[icon]}</svg></div>`;
/** The icon itself is off by 0.01 at most, one without its short hand by 0.018, a calendar with days in it by 0.08. */
const ASTRAY = 0.015;
const plainEnd = await pictured(input());
for (const [type, icon, other] of [
  ['date', 'calendar', 'calendar-days'],
  ['time', 'clock', 'calendar'],
] as const) {
  const mark = await pictured(input(`type="${type}"`));
  const [far, wrong] = [
    await astray(mark, await pictured(drawn(icon)), plainEnd),
    await astray(mark, await pictured(drawn(other)), plainEnd),
  ];
  await ok(
    far < ASTRAY && wrong > ASTRAY,
    `the mark of a ${type} field is the icon ${icon} (#800): ${far.toFixed(3)} of its ink astray, ${wrong.toFixed(3)} against ${other}`,
  );
}

const arrows = await pg.evaluate<string[]>(`(() => {
  put('<style>.mine { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2714%27 height=%2714%27/%3E"); } .round select { appearance: none; } .round::after { content: "v"; }</style>'
    + '<select class="ui-input mine"></select><div class="round"><select class="ui-input"></select></div>');
  return [...document.querySelectorAll('select')].map((el) => {
    const c = getComputedStyle(el);
    return [c.appearance, c.backgroundImage.slice(0, 4), c.backgroundSize].join(' ');
  });
})()`);
await ok(
  arrows.join('; ') === 'none url( auto; none none auto',
  `a select whose page draws the arrow, on it or round it, has that one alone: ${arrows.join('; ')}`,
);

for (const how of ['React', 'a plain page']) {
  await pg.evaluate(
    how === 'React'
      ? `show('timeline')`
      : `put(UI.items.get('timeline').render({ orientation: 'vertical', row: 'button', 'has-icon': 'true' })); UI.init(document.querySelector('#app'))`,
  );
  const current = () =>
    pg.evaluate<string>(
      `[...document.querySelectorAll('.ui-timeline__row')].map((r) => r.getAttribute('aria-current') ?? '-').join(' ')`,
    );
  const before = await current();
  await pg.locator('.ui-timeline__row').first().focus();
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('Enter');
  await ok(
    async () => before === '- true -' && (await current()) === '- - true',
    `timeline, ${how}: Tab and Enter choose an entry, and only that one`,
  );
}
const nodes = await pg.evaluate<
  string[]
>(`['vertical', 'horizontal'].flatMap((orientation) => ['plain', 'button'].flatMap((row) => ['true', 'false'].map((icons) => {
  put(UI.items.get('timeline').render({ orientation, row, 'has-icon': icons }));
  const across = orientation === 'horizontal', entries = [...document.querySelectorAll('.ui-timeline li')];
  entries[1].querySelector('.ui-icon')?.remove();
  const mids = entries.map((el) => { const r = at(el.querySelector('.ui-timeline__dot')); return across ? r.top + r.bottom : r.left + r.right; });
  const line = getComputedStyle(entries[1].querySelector('.ui-timeline__row') ?? entries[1], '::before');
  const long = parseFloat(across ? line.width : line.height), next = across ? at(entries[2]).left - at(entries[1]).left : at(entries[2]).top - at(entries[1]).top;
  return orientation + ', ' + row + (icons === 'true' ? ', icons: ' : ', dots: ') + (Math.max(...mids) - Math.min(...mids) < 1 ? 'on one line' : mids.join(' ')) + (long > next - 1 ? '' : ', the line stops at ' + long + ' of ' + next);
})))`);
await ok(
  nodes.every((s) => s.endsWith(': on one line')),
  `timeline, the marks and the line: ${nodes.join('; ')}`,
);

const quiet = await pg.evaluate<Record<string, string>>(`(() => {
  const draw = (id, props) => UI.items.get(id).render(props), of = (el) => getComputedStyle(el), find = (css) => document.querySelector(css);
  const clear = (c) => c === 'transparent' || c === 'rgba(0, 0, 0, 0)';
  const got = {};
  for (const part of ['grouped-list', 'kanban-board']) {
    put(draw(part, UI.defaults(UI.items.get(part))));
    const head = find('.ui-' + part + '__head'), row = find('.ui-grouped-list__title, .ui-kanban-board__open');
    head.innerHTML = draw('status-tag', { status: 'doing', look: 'quiet' });
    const tag = find('.ui-status-tag'), s = of(tag);
    got[part] = [clear(s.borderTopColor) ? 'no pill' : 'a pill', at(tag.firstChild).left - at(tag).left < 1.5 ? 'at the edge' : 'a step in',
      parseFloat(s.fontSize) >= parseFloat(of(row).fontSize) && s.fontWeight > of(row).fontWeight ? 'a title' : s.fontSize + ' ' + s.fontWeight].join(', ');
  }
  const grounds = [{ look: 'default' }, {}, { state: 'hover' }, { selected: 'true' }].map((p) => {
    put(draw('status-count', { status: 'doing', look: 'quiet', ...p }));
    const s = of(find('.ui-status-count'));
    return (clear(s.borderTopColor) ? '' : 'a line, ') + s.backgroundColor;
  });
  got.count = grounds[0].startsWith('a line') && !grounds.slice(1).some((g) => g.startsWith('a line')) && new Set(grounds.slice(1)).size === 3 && / 0?\\.0\\d+\\)$/.test(grounds[1]) ? 'no line, three grounds, a share of the ink' : grounds.join('; ');
  put(draw('comment-thread', { look: 'quiet' }));
  got.author = [...document.querySelectorAll('.ui-comment-item__author')].every((a) => of(a).fontWeight === of(find('.ui-markdown-view p')).fontWeight) ? 'as its words' : 'heavier';
  got['not asked for'] = ['status-tag', 'status-count', 'comment-thread'].filter((id) => draw(id, UI.defaults(UI.items.get(id))).includes('data-look')).join() || 'not written';
  return got;
})()`);
await ok(
  JSON.stringify(quiet) ===
    JSON.stringify({
      'grouped-list': 'no pill, at the edge, a title',
      'kanban-board': 'no pill, at the edge, a title',
      count: 'no line, three grounds, a share of the ink',
      author: 'as its words',
      'not asked for': 'not written',
    }),
  `look=quiet: ${JSON.stringify(quiet)}`,
);

await pg.setViewportSize({ width: 1440, height: 844 });
/* the digits of the real face: how many stand beside a sign hangs on it */
const inter = readFileSync(path.join(ROOT, 'public/fonts/inter/inter-latin-wght-normal.woff2'));
await pg.addStyleTag({
  content: `@font-face { font-family: 'Inter Variable'; font-weight: 100 900; src: url(data:font/woff2;base64,${inter.toString('base64')}) }`,
});
await pg.evaluate(`document.fonts.load('500 14px "Inter Variable"', '1')`);
const tiles = await pg.evaluate<Record<string, string>>(`(() => {
  const names = ['할 일', '설계변경검토', '확인기다리는중', 'Waiting for review', 'Documentation', '보류', '닫힘'];
  const row = (n, width, { digits = 12, names: own, form, overflow = 'columns', plain, place = ['', ''], style = '', hide = [] } = {}) => {
    put('<div' + (form ? ' class="ui-app-frame" data-form="' + form + '"' : '') + '><div style="width:' + width + 'px">' + place[0] + UI.items.get('filter-chips').render({ selection: 'single', overflow: 'columns' }) + place[1] + '</div></div>');
    const group = document.querySelector('.ui-filter-chips'), all = ['todo', 'doing', 'review', 'blocked', 'hold', 'closed', 'todo', 'doing'];
    group.dataset.overflow = overflow;
    group.style.cssText = style;
    group.innerHTML = all.slice(0, n).map((s, i) => UI.statusCount(s, digits[i] ?? digits, { size: 's', selected: String(i === 1) })).join('');
    if (plain) group.innerHTML = all.slice(0, n).map((_, i) => '<button type="button" class="ui-chip" data-type="filter" aria-pressed="false">' + (own ? names[i] : '평면') + '</button>').join('');
    if (own) group.querySelectorAll('.ui-status-count__label').forEach((el, i) => { el.textContent = names[i]; });
    for (const i of hide) group.children[i].hidden = true;
    return group;
  };
  const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const broken = () => { const p = document.querySelector('#app p'); return p && at(p).height > 1.5 * parseFloat(getComputedStyle(p).lineHeight); };
  const stand = (n, width, o) => {
    const group = row(n, width, o), lines = new Map(), wrong = new Set(), shown = [...group.children].filter((el) => !el.hidden), all = shown.map(at);
    shown.forEach((el, i) => {
      const r = all[i], top = Math.round(r.top), name = words(el.querySelector('.ui-status-count__label') ?? el), sign = el.querySelector('svg'), digits = el.querySelector('[aria-hidden]:not(svg)'), number = digits ? at(digits) : { top: r.top, bottom: r.top, right: r.right };
      lines.set(top, [...(lines.get(top) ?? []), { left: Math.round(r.left), number: Math.round(number.top) }]);
      if (Math.abs(r.width - all[0].width) > 0.5) wrong.add('widths differ');
      if (r.height < 43.9) wrong.add('lower than a finger');
      if (r.height > 120) wrong.add('as tall as what stands beside');
      if (parseFloat(getComputedStyle(el).paddingLeft) > 4) wrong.add('the padding of a pill');
      if (sign && number.top > at(sign).bottom) wrong.add('number under its sign');
      if (name.top < number.bottom - 3) wrong.add('name beside number');
      if (name.left < r.left || name.right > r.right || name.bottom > r.bottom || number.right > r.right) wrong.add('words past the tile');
    });
    const [first] = lines.values();
    for (const line of lines.values()) {
      if (line.some((t, i) => t.left !== first[i]?.left)) wrong.add('other columns');
      if (new Set(line.map((t) => t.number)).size > 1) wrong.add('numbers not level');
    }
    if (all.at(-1).right > at(group).right + 0.5 || group.scrollWidth > group.clientWidth) wrong.add('past the group');
    if (at(group).right + parseFloat(getComputedStyle(group).marginRight) > at(document.querySelector('#app > div > div')).right + 0.5) wrong.add('past the place');
    if (broken()) wrong.add('the text beside it broken');
    return [[...lines.values()].map((l) => l.length).join('+'), ...wrong].join(', ');
  };
  const drawn = (width, overflow) => JSON.stringify([...row(5, width, { overflow }).querySelectorAll('*')].map((el) => {
    const s = getComputedStyle(el), { x, y, width, height } = at(el);
    return [x, y, width, height, ...[...s].filter((k) => !k.startsWith('--')).map((k) => s.getPropertyValue(k))];
  }));
  const long = { digits: 128, names: true };
  const text = ['<div style="display: flex; align-items: center; gap: 1rem">', '<p style="margin: 0">검색 결과 6건</p></div>'], tall = '<div style="flex: none; width: 2rem; height: 200px"></div></div>';
  const without = {
    'an auto track': ['<div style="display: grid; grid-template-columns: auto 1fr">', '<b>글</b></div>'],
    'a table cell': ['<table><tr><td>', '</td></tr></table>'],
    'a placed box': ['<div style="position: absolute">', '</div>'],
    'an inline row': ['<div style="display: inline-flex">', '</div>'],
  };
  const chip = (size) => {
    put('<button class="ui-chip" data-type="filter"' + size + '>' + UI.icon('user') + '<span class="ui-chip__label">내 일</span></button>' + UI.statusCount('doing', 3, size ? { size: 's' } : {}));
    return new Set([...document.querySelectorAll('#app svg')].map((el) => at(el).width)).size === 1;
  };
  return {
    '5 in 358': stand(5, 358), '5 in 426': stand(5, 426), '5 long in 358': stand(5, 358, long), '5 long in 426': stand(5, 426, long),
    '5 in 358, phone frame': stand(5, 358, { form: 'phone' }), '5 without numbers in 358': stand(5, 358, { plain: true }), '5 long without numbers in 358': stand(5, 358, { plain: true, names: true }),
    '3 in 288': stand(3, 288), '5 long in 288': stand(5, 288, long), '6 in 358': stand(6, 358), '7 long in 426': stand(7, 426, long), '5 long in 163': stand(5, 163, long),
    '8 in 480': stand(8, 480), '8 in 358': stand(8, 358),
    '6 with one hidden in 358': stand(6, 358, { hide: [2] }),
    '5, one of four digits, in 328': stand(5, 328, { digits: [12, 1284, 3, 4, 5] }),
    '5 beside a text in 500': stand(5, 500, { place: text }),
    '5 beside a long text in 358': stand(5, 358, { place: [text[0], '<b>조건에 맞는 도면을 모두 찾아 아래에 보였습니다. 다시 거르려면 누르세요</b></div>'] }),
    'a text beside it in 1000': (row(5, 1000, { place: text }), broken()) ? 'broken' : 'whole',
    '5 with a side margin in 390': stand(5, 390, { style: 'margin: 0 16px' }),
    '5 beside 200 px in a row': stand(5, 400, { place: ['<div style="display: flex">', tall] }),
    '5 beside 200 px in a grid': stand(5, 400, { place: ['<div style="display: grid; grid-template-columns: 1fr 2rem">', tall] }),
    ...Object.fromEntries(Object.entries(without).map(([where, place]) => ['5 in ' + where, stand(5, 400, { place })])),
    'a padding of its own': ['', 'phone'].map((form) => { const el = row(5, 358, { form }).children[1]; el.style.padding = '9px'; return getComputedStyle(el).paddingLeft; }).join(),
    'the sign of a chip': chip('') && chip(' data-size="s"') ? 'as a status count\\'s' : 'another size',
    'from 512 on': [512, 1000].every((w) => drawn(w, 'columns') === drawn(w, 'wrap')) ? 'the row that wraps' : 'another look',
    'a hair under 512': drawn(511, 'columns') === drawn(511, 'wrap') ? 'the row that wraps' : 'tiles',
  };
})()`);
const stood = {
  '5 in 358': '5',
  '5 in 426': '5',
  '5 long in 358': '5',
  '5 long in 426': '5',
  '5 in 358, phone frame': '5',
  '5 without numbers in 358': '5',
  '5 long without numbers in 358': '5',
  '3 in 288': '3',
  '5 long in 288': '3+2',
  '6 in 358': '3+3',
  '7 long in 426': '4+3',
  '5 long in 163': '2+2+1',
  '8 in 480': '4+4',
  '8 in 358': '4+4',
  '6 with one hidden in 358': '5',
  '5, one of four digits, in 328': '5',
  '5 beside a text in 500': '5',
  '5 beside a long text in 358': '2+2+1',
  'a text beside it in 1000': 'whole',
  '5 with a side margin in 390': '5',
  '5 beside 200 px in a row': '5',
  '5 beside 200 px in a grid': '5',
  '5 in an auto track': '5',
  '5 in a table cell': '5',
  '5 in a placed box': '5',
  '5 in an inline row': '5',
  'a padding of its own': '9px,9px',
  'the sign of a chip': "as a status count's",
  'from 512 on': 'the row that wraps',
  'a hair under 512': 'tiles',
};
for (const [what, want] of Object.entries(stood))
  await ok(tiles[what] === want, `filter-chips, overflow=columns, ${what}: ${tiles[what]}`);

/* search-row: a button at rest, the whole row when pressed (#532) */
await pg.setViewportSize({ width: 390, height: 844 });
const FIELD = '.ui-search-row > .ui-search-bar input';
const field = pg.locator(FIELD);
const glass = pg.locator('.ui-search-row__open');
const chips = pg.locator('.ui-search-row .ui-chip');
const isOpen = async (is: boolean) =>
  (await field.isVisible()) === is &&
  (await glass.isVisible()) !== is &&
  (await chips.first().isVisible()) !== is;
const lies = () =>
  pg.evaluate<string>(`(() => {
    const row = document.querySelector('.ui-search-row').getBoundingClientRect();
    return [row.top, row.height, document.querySelector('#next').getBoundingClientRect().top].join();
  })()`);
for (const how of ['React', 'React, its own word', 'plain page']) {
  const what = `search-row, ${how}:`;
  const start = (word = '') => pg.evaluate(`searching('${how}', '${word}')`);
  await pg.mouse.move(0, 0);
  await start();
  await ok(
    () => isOpen(false),
    `${what} at rest the filters and the button are seen, not the field`,
  );
  const rest = await lies();
  await chips.last().focus();
  while (await focused('.ui-search-row__filters *')) await pg.keyboard.press('Tab');
  await ok(focused('.ui-search-row__open'), `${what} after the filters Tab comes to the button`);
  /** Whether the button's name is seen. */
  const named = () =>
    pg.evaluate<boolean>(`(() => {
      const tip = document.querySelector('.ui-search-row > .ui-tooltip-anchor > .ui-tooltip'), box = tip?.getBoundingClientRect();
      return !!tip && getComputedStyle(tip).opacity === '1' && tip.checkVisibility({ visibilityProperty: true }) && box.left >= 0 && box.right <= innerWidth && tip.textContent === document.querySelector('.ui-search-row__open').ariaLabel;
    })()`);
  await ok(named, `${what} and its name is seen`);
  await ok(
    (await pg.locator('.ui-search-row').ariaSnapshot()).split('찾기').length === 2,
    `${what} the name is read once`,
  );
  await pg.keyboard.press('Tab');
  await ok(focused('#next'), `${what} and then leaves the row, past the field that is not seen`);
  await ok(async () => !(await named()), `${what} the name goes with the focus`);
  await glass.hover();
  await ok(named, `${what} pointed at, its name is seen`);
  await pg.mouse.move(0, 0);
  await pg.keyboard.press('Shift+Tab');
  await pg.keyboard.press('Enter');
  await ok(
    async () => (await isOpen(true)) && (await focused(FIELD)),
    `${what} Enter opens it, and the focus is in the field`,
  );
  await settled(pg);
  await ok(
    (await lies()) === rest &&
      (await pg.evaluate<boolean>(`(() => {
        const [row, field] = ['.ui-search-row', '.ui-search-row input'].map((css) => document.querySelector(css).getBoundingClientRect());
        return ['left', 'right', 'top', 'bottom'].every((side) => field[side] === row[side]);
      })()`)),
    `${what} the field has the whole row, and nothing under it moved`,
  );
  await pg.keyboard.press('Tab');
  await ok(
    async () => (await isOpen(false)) && (await focused('#next')),
    `${what} Tab out of the empty field closes it and goes on`,
  );
  await glass.click();
  await pg.keyboard.type('면');
  await pg.locator('#plane').click();
  await pg.locator('#next').click();
  await ok(
    async () => (await isOpen(true)) && (await field.inputValue()) === '면',
    `${what} left with a word in it, it stays open`,
  );
  await field.focus();
  await pg.keyboard.press('Backspace');
  await ok(
    async () => (await isOpen(true)) && (await focused(FIELD)),
    `${what} emptied with the keys it stays while one is in it`,
  );
  await pg.keyboard.type('면');
  await pg.keyboard.press('Escape');
  await settled(pg);
  await ok(
    (await isOpen(true)) && (await field.inputValue()) === '' && (await focused(FIELD)),
    `${what} Escape with a word in it takes the word alone`,
  );
  await pg.keyboard.type('면');
  await ok(
    (await pg.evaluate<boolean>(`(() => {
      const how = { key: 'Escape', bubbles: true, cancelable: true };
      return !document.querySelector('.ui-search-row input').dispatchEvent(new KeyboardEvent('keydown', how));
    })()`)) &&
      (await isOpen(true)) &&
      (await field.inputValue()) === '',
    `${what} so it does where the browser does not empty a search field, played by a key it does not see`,
  );
  await pg.keyboard.press('Escape');
  await ok(
    async () => (await isOpen(false)) && (await focused('.ui-search-row__open')),
    `${what} Escape in the empty field closes it, and the focus is on the button`,
  );
  await settled(pg);
  await ok(!(await named()), `${what} and its name does not lie over the filters`);
  await ok((await shown('dialog')) === 1, `${what} the dialog around it stays`);
  await pg.keyboard.press('Enter');
  await pg.keyboard.type('면');
  await pg.keyboard.press('Tab');
  await ok(focused('.ui-search-bar__clear'), `${what} from the word Tab comes to the cross`);
  await pg.keyboard.press('Enter');
  await ok(
    async () =>
      (await isOpen(false)) &&
      (await focused('.ui-search-row__open')) &&
      (await field.inputValue()) === '',
    `${what} the cross empties and closes it, and the focus is on the button`,
  );
  await glass.click();
  await ok(() => isOpen(true), `${what} a press opens it`);
  await field.click();
  await settled(pg);
  await ok(await isOpen(true), `${what} and one in the empty field leaves it open`);
  await pg.locator('#plane').click();
  await ok(
    async () => (await isOpen(false)) && !(await focused('.ui-search-row *')),
    `${what} a press beside the empty field closes it, also where the press takes no focus`,
  );
  await glass.click();
  await ok(
    pg.evaluate(`document.querySelector('${FIELD}').parentElement.getAnimations().length > 0`),
    `${what} pressed, it opens with a movement`,
  );
  await start('평면');
  const still = () =>
    pg.evaluate<boolean>(
      `!document.querySelector('${FIELD}').parentElement.getAnimations().length`,
    );
  const atOnce = await still();
  await ok(
    async () => (await isOpen(true)) && (await field.inputValue()) === '평면',
    `${what} with a word from the start it is open`,
  );
  await pg.evaluate("document.querySelector('#row').style.display = 'none'");
  await still();
  await pg.evaluate("document.querySelector('#row').style.display = ''");
  await ok(atOnce && (await still()), `${what} and stands there, also shown again: nothing moves`);
  await pg.evaluate(`composing('${FIELD}')`);
  await settled(pg);
  await ok(
    (await isOpen(true)) && (await field.inputValue()) === '평면',
    `${what} Escape while a syllable is composed leaves the word`,
  );
  /* another search among the filters */
  await pg.evaluate(`searching('${how}', '', true)`);
  const others = pg.locator('.ui-search-row__filters .ui-search-bar');
  if (how !== 'plain page') {
    await pg.locator('.ui-search-row [aria-haspopup="dialog"]').click();
    await others.first().locator('input').fill('가');
    await others.first().locator('.ui-search-bar__clear').click();
    await settled(pg);
    await ok(
      (await focused('.ui-popover input')) && !(await field.isVisible()),
      `${what} the cross of a filter's own search leaves the focus there`,
    );
    await pg.keyboard.press('Escape');
  }
  await glass.click();
  await ok(
    async () => (await field.isVisible()) && (await focused(FIELD)),
    `${what} with another search among the filters the button opens its own`,
  );
}
await pg.evaluate("searching('React, emptied later')");
await glass.click();
await pg.keyboard.type('면');
await pg.locator('.ui-search-bar__clear').click();
await ok(
  async () => (await isOpen(false)) && (await focused('.ui-search-row__open')),
  'search-row, React: a word the page takes away a moment after the cross closes it too',
);
for (const html of [false, true]) {
  await pg.evaluate(`read(${html})`);
  await pg.locator('.ui-search-bar input').press('Escape');
  await settled(pg);
  await ok(
    (await pg.locator('.ui-search-bar input').inputValue()) === '평면',
    `search-bar${html ? ', plain page' : ''}: Escape leaves what is only read`,
  );
}
for (const [what, empty] of [
  ['a form that is reset', "document.querySelector('#row').reset()"],
  ['a value taken away unsaid', `document.querySelector('${FIELD}').value = ''`],
]) {
  await pg.evaluate("searching('plain page')");
  await glass.click();
  await pg.keyboard.type('면');
  await pg.locator('#next').focus();
  await pg.evaluate(empty!);
  await pg.locator('#plane').click();
  await ok(
    () => isOpen(false),
    `search-row, plain page, ${what}: the next press beside it closes it`,
  );
}
await pg.evaluate("put(''), hands.clear()");
for (const word of ['', '평면']) {
  await pg.evaluate(`for (let i = 0; i < 3; i++) searching('plain page', '${word}'), put('')`);
  await pg.mouse.click(5, 5);
}
await ok(
  async () => (await pg.evaluate('hands.size')) === 0,
  'search-row, plain page: taken off the page it leaves nothing that listens for presses',
);
for (const html of [false, true])
  for (const [box, around] of [
    ['modal', '.ui-modal'],
    ['bottom sheet', '.ui-bottom-sheet'],
    ['popover', '.ui-popover'],
    ['menu', '.ui-dropdown-menu > .ui-float'],
  ] as const) {
    if (html && box === 'menu') continue; // a menu's own rows only
    const what = `search-row${html ? ', plain page,' : ''} in a ${box}:`;
    await pg.evaluate(
      box === 'menu'
        ? 'inMenu()'
        : box === 'popover'
          ? `nested('search-row', ${html})`
          : `around('search-row', '${box}', ${html})`,
    );
    if (box === 'popover' || box === 'menu') await pg.locator('[aria-haspopup]').click();
    await settled(pg);
    await glass.click();
    await ok(focused(FIELD), `${what} it is open`);
    await pg.keyboard.type('면');
    await pg.evaluate(`composing('${FIELD}')`);
    await settled(pg);
    await ok(
      (await field.inputValue()) === '면' && (await shown(around)) === 1,
      `${what} Escape while a syllable is composed leaves the word and what is around it`,
    );
    await pg.keyboard.press('Escape');
    await settled(pg);
    await ok(
      (await field.isVisible()) && (await field.inputValue()) === '' && (await shown(around)) === 1,
      `${what} Escape with a word in it takes the word alone`,
    );
    await pg.keyboard.press('Escape');
    await settled(pg);
    await ok(
      !(await field.isVisible()) &&
        (await focused('.ui-search-row__open')) &&
        (await shown(around)) === 1,
      `${what} Escape closes the row alone, and the focus is on the button`,
    );
    await pg.keyboard.press('Escape');
    await ok(async () => (await shown(around)) === 0, `${what} the next one what is around it`);
  }
for (const [how, set] of [
  ['React', 'word'],
  ['plain page', 'typed'],
]) {
  await pg.evaluate(`searching('${how}')`);
  await pg.locator('#next').focus();
  await pg.evaluate(`${set}('평면')`);
  await ok(() => isOpen(true), `search-row, ${how}: a word the page sets opens it`);
  await pg.evaluate(`${set}('')`);
  await ok(() => isOpen(false), `search-row, ${how}: one the page takes away closes it`);
  await chips.nth(1).focus();
  await pg.evaluate(`${set}('평면')`);
  await ok(
    async () => (await isOpen(true)) && (await focused(FIELD)),
    `search-row, ${how}: a word that comes while a filter has the focus takes it to the field`,
  );
  await pg.evaluate(`searching('${how}', '', true)`);
  const sort = pg.locator('.ui-sort-control__button');
  await sort.click();
  const menu = pg.locator('.ui-sort-control .ui-float');
  const wasOpen = await menu.isVisible();
  await pg.evaluate(`${set}('평면')`);
  await ok(
    async () => wasOpen && (await sort.getAttribute('aria-expanded')) === 'false',
    `search-row, ${how}: a menu of a filter that was open then closes`,
  );
  await pg.locator('#next').focus();
  await pg.evaluate(`${set}('')`);
  await settled(pg);
  await ok(
    async () => !(await field.isVisible()) && (await sort.isVisible()) && !(await menu.isVisible()),
    `search-row, ${how}: and does not come back with the filters`,
  );
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
