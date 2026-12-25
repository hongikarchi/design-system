// The split view's place for banners, the grouped list, and what opens a panel, used with the keys: each as the React
// component and, where it says so, as the same markup in a plain page, wired by UI.init. Then how parts lie in a plain
// page.
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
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
import './src/lib/ui/topics/navigation.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { CopyLink } from './src/components/copy-link/CopyLink';
import { DateField } from './src/components/date-field/DateField';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { Select } from './src/components/select/Select';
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
  own: list('own'), page: list('page'), more: list('own', 3),
};
const openers = { popover: <Pop />, 'color-picker': pick, 'sort-control': <SortControl options={['이름', '날짜']} />,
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
/* what listens for keys on the document */
window.ears = new Set();
const { addEventListener: hear, removeEventListener: unhear } = document;
document.addEventListener = (type, f, how) => { if (type === 'keydown') ears.add(f); hear.call(document, type, f, how); };
document.removeEventListener = (type, f, how) => { if (type === 'keydown') ears.delete(f); unhear.call(document, type, f, how); };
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

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
