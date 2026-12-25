// The split view's place for banners, the grouped list, and what opens a panel, used with the keys: each as the React
// component and, where it says so, as the same markup in a plain page, wired by UI.init. Then how parts lie in a plain
// page.
//   split-view: once every banner in its place is closed, the place takes no room; one shown again brings it back (#386)
//   grouped-list: going back with Shift+Tab, no row stops under the head that stays, however many lines that has, in the
//     list's own scroll and in the page's (#389)
//   popover, color-picker: a control inside pressed with the mouse in a browser that gives it no focus (Safari, played
//     here in Chrome or Edge), Escape still closes the panel, and only the panel in a modal (#413)
//   date-range-picker, color-picker, popover, sort-control, in a modal, a bottom sheet and a <dialog>: Escape closes the
//     open panel alone, the next one what is around it, wherever a press or Tab has left the focus (#455)
//   bottom-sheet, drawer: opened inside a split view in a low window, the foot stays inside and only the body scrolls:
//     the least width of a pane is not their body's least height (#452)
//   number-field: with no script, the digits stop before a unit of several letters that is given 1em a letter (#431)
//   inline-error: the button stands a gap after the words, and under them where the line is too narrow; under a finger
//     it takes no press from the field above it (#437)
//   card: a chosen one that has a picture draws its whole edge over the picture (#424)
// A key-value list in a box draws only the lines between its rows; outside a box, or with words over it, its outer
// lines stay. In a box of rows its words start where a list's do.
// A horizontal card's title ends before what ends the card, a button or an icon alone, and an icon alone stands in the
// middle of its height; with title-lines=all a long title is not cut. A button of the project's own under the title's
// link, with `all: unset`, is pressed itself, in a card and in a product card.
// The figures of a strip of stat tiles stand on one line, whatever the lines of their names and what is under them.
// A browser's own select, date and time fields with `.ui-input` have a text field's edge, ground and height; a
// read-only field stays grey.
// A timeline's entries that are pressed are chosen with a key, in React and in a plain page; its nodes, with an icon or
// without, stand on one line that runs over each entry to the next, down the page and across it.
// look=quiet: a status tag as a group's heading has no pill, starts where the rows' words do and is heavier than they
// are; a status count has no outline, and its ground still says hovered and chosen; a comment's author is no heavier
// than its words. Without it none of the three writes the attribute.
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
import './src/lib/ui/topics/checkout.css';
import './src/lib/ui/topics/content.css';
import './src/lib/ui/topics/navigation.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Banner } from './src/components/banner/Banner';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Modal } from './src/components/modal/Modal';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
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
const inside = <><p id="text">글</p><input aria-label="이름" /><button id="in">안</button></>;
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
  timeline: <Timeline row="button" defaultSelected="1" items={['올림', '회의', '착수'].map((content) => ({ time: '12.10', content }))} />,
};
const openers = { popover: <Pop />, 'color-picker': pick, 'sort-control': <SortControl options={['이름', '날짜']} />,
  'date-range-picker': <DateRangePicker label="기간" today="2026-12-10" /> };
function Around({ box, part }) {
  const [open, setOpen] = useState(true);
  const how = { open, onClose: () => setOpen(false) };
  const what = <>{openers[part]}<input id="next" aria-label="다음" /></>;
  return box === 'modal' ? <Modal {...how}>{what}</Modal>
    : box === 'bottom sheet' ? <BottomSheet type="content" {...how}>{what}</BottomSheet>
    : <dialog ref={(el) => el && !el.open && el.showModal()}>{what}</dialog>;
}
let root;
window.around = (part, box) => {
  root?.unmount();
  root = createRoot(document.querySelector('#app'));
  flushSync(() => root.render(<Around part={part} box={box} />));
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
const left: Record<string, () => Promise<void>> = {
  'just opened': async () => {},
  'a control in it pressed': () => press('.ui-inline-calendar__step, #in, .ui-color-picker__hue'),
  'text or a plane in it pressed': () =>
    press('.ui-date-range-picker__note, #text, .ui-color-picker__plane'),
  'the focus in the next field': () => pg.locator('#next').focus(),
};
const AROUND = '.ui-modal, .ui-bottom-sheet, dialog';
for (const [part, ways] of [
  ['date-range-picker', Object.keys(left)],
  ['color-picker', Object.keys(left).slice(0, 3)],
  ['popover', Object.keys(left).slice(0, 3)],
  ['sort-control', ['just opened']],
] as const)
  for (const box of ['modal', 'bottom sheet', '<dialog>'])
    for (const way of ways) {
      const what = `${part} in a ${box}, ${way}`;
      await pg.evaluate(`around('${part}', '${box}')`);
      await settled(pg); // a panel opened while the sheet still rises stands where the sheet was
      await pg.locator('[aria-haspopup]').focus();
      await pg.keyboard.press('Enter');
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
        `${what}: Escape closes it alone (#455)`,
      );
      await pg.keyboard.press('Escape');
      await ok(async () => (await shown(AROUND)) === 0, `${what}: the next closes the ${box}`);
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
const chosen = await pg.evaluate<string[]>(`(() => {
  put(UI.items.get('card').render({ layout: 'horizontal', state: 'selected' }));
  const card = document.querySelector('.ui-card'), over = getComputedStyle(card, '::after');
  return [getComputedStyle(card).boxShadow, over.boxShadow, over.inset, over.pointerEvents];
})()`);
await ok(
  chosen[0] !== 'none' && chosen[1] === chosen[0] && chosen[2] === '0px' && chosen[3] === 'none',
  `card, chosen, with a picture: its inner hairline lies over the picture too: ${chosen}`,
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
>(`['vertical', 'horizontal'].flatMap((orientation) => ['plain', 'button'].map((row) => {
  put(UI.items.get('timeline').render({ orientation, row, 'has-icon': 'true' }));
  const across = orientation === 'horizontal', entries = [...document.querySelectorAll('.ui-timeline li')];
  entries[1].querySelector('.ui-icon').remove();
  const mids = entries.map((el) => { const r = at(el.querySelector('.ui-timeline__dot')); return across ? r.top + r.bottom : r.left + r.right; });
  const line = getComputedStyle(entries[1].querySelector('.ui-timeline__row') ?? entries[1], '::before');
  const long = parseFloat(across ? line.width : line.height), next = across ? at(entries[2]).left - at(entries[1]).left : at(entries[2]).top - at(entries[1]).top;
  return orientation + ', ' + row + ': ' + (Math.max(...mids) - Math.min(...mids) < 1 ? 'on one line' : mids.join(' ')) + (long > next - 1 ? '' : ', the line stops at ' + long + ' of ' + next);
}))`);
await ok(
  nodes.every((s) => s.endsWith(': on one line')),
  `timeline, with icons: ${nodes.join('; ')}`,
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
  got.count = grounds[0].startsWith('a line') && !grounds.slice(1).some((g) => g.startsWith('a line')) && new Set(grounds.slice(1)).size === 3 ? 'no line, three grounds' : grounds.join('; ');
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
      count: 'no line, three grounds',
      author: 'as its words',
      'not asked for': 'not written',
    }),
  `look=quiet: ${JSON.stringify(quiet)}`,
);

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
