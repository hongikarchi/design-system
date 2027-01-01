// What a control opens beside itself, in a bottom sheet on a phone, each as the React component and as the plain page has
// it: popover, menu, date lists, select, sort control, colour picker.
//   When the phone's keyboard goes or comes and the sheet moves with it, the list stays open beside its opener (#447). The
//     keyboard is played, as in overlays-keyboard.ts: a computer's browser has none
//   The field in use comes into view with the keyboard (#453). This and the lists also with reduced motion, where ui.css
//     gives every element a transition of 1 ms and what is measured at once may be the old place
//   Opened over the keyboard, a list that has the room is seen whole, also where an iPhone has moved the page up
//   So it is where the phone tells the keyboard in its own way: Chrome on Android with a resize of a window that is as
//     large as before, an iPhone with rects that count from the edge of what is seen (seen in both, issue #447)
//   A field in a popover is typed in and nothing jumps, also when a line is added under it
//   A day is chosen after the sheet was scrolled by hand, and by a press that holds while the keyboard goes; a press that
//     ends in no click holds the list no longer
//   A list whose opener is gone or scrolled away stays in the window, and what else moves in the sheet moves on
//   select: in a sheet with one field its list is seen whole, over the foot and with the keyboard up too, goes along with
//     the sheet, and an option in it is chosen; in a sheet with the room for it, it hangs in its field's box (#457);
//     in a card on the page its list is seen whole past the card's edge (#494)
//   A menu opened by keys, a row's and a bar's, of one choice, of several ticks and of plain actions: Enter, Space and
//     Down open it at the choice, else at the first row, Up at the choice, else at the last; Enter twice changes
//     nothing (#661)
//   On the page itself, in no sheet: opened over the keyboard, or open when it comes, a list stands beside its opener and
//     inside what is seen, also where the page is moved up; what is too high for either side scrolls there. The keyboard
//     gone, it is as high as before (#795)
//   A person's scroll and a new window size close what they always closed, with and without a keyboard before
//   node scripts/check/open-lists.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { KEYBOARD } from './phone-keyboard.ts';
import { checks, settled, unhurried } from './wait.ts';

/* a sheet on a phone, with a part that floats after so many of its six fields. The keyboard is played */
const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { Kebab } from './src/components/kebab/Kebab';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { Select } from './src/components/select/Select';
import { SortControl } from './src/components/sort-control/SortControl';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';
import './src/lib/ui/topics/menu-icons.css';

${KEYBOARD}
const held = { resize: new Set(), scroll: new Set() };
for (const [name, by] of [['addEventListener', 'add'], ['removeEventListener', 'delete']])
  view[name] = (kind, fn) => { held[kind][by](fn); EventTarget.prototype[name].call(view, kind, fn); };
const told = new Set(), hear = document.addEventListener;
document.addEventListener = (kind, fn, how) => {
  if (how?.signal) { const one = {}; told.add(one); how.signal.addEventListener('abort', () => told.delete(one)); }
  hear.call(document, kind, fn, how);
};
window.listens = () => held.resize.size + held.scroll.size + told.size;
window.see = (now) => {
  const { height, offsetTop } = view;
  Object.assign(view, { width: innerWidth, height: high, offsetTop: 0, scale: 1 }, now);
  // an iPhone moves the page, and moves it back before the keyboard is told to be gone
  if (glass && view.offsetTop !== offsetTop) {
    const to = view.height;
    Object.assign(view, { height });
    document.dispatchEvent(new Event('scroll'));
    Object.assign(view, { height: to });
  }
  if (view.height !== height) view.dispatchEvent(new Event('resize'));
  if (view.offsetTop !== offsetTop) view.dispatchEvent(new Event('scroll'));
  // as Chrome on Android tells it, the window as large as before
  if (view.height !== height) window.dispatchEvent(new Event('resize'));
};
const { elementFromPoint } = Document.prototype;
Document.prototype.elementFromPoint = function (x, y) { return elementFromPoint.call(this, x, y + pan()); };

const words = ['이름 바꾸기', '옮기기', '지우기'];
const menu = words.map((t) => <DropdownMenuItem key={t}>{t}</DropdownMenuItem>);
function Pop({ children }) {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor><button aria-haspopup="dialog" onClick={() => setOpen(!open)}>열기</button>
    <Popover open={open} onClose={() => setOpen(false)}>{children}</Popover></PopoverAnchor>;
}
const parts = {
  popover: <Pop><button>안</button></Pop>,
  'popover, a field': <Pop><input aria-label="이름" /><p id="more"></p></Pop>,
  'row menu': <DropdownMenu trigger={<Kebab size="s" />}>{menu}</DropdownMenu>,
  'dropdown menu': <DropdownMenu trigger="자료">{menu}</DropdownMenu>,
  'date range': <DateRangePicker label="기간" today="2026-12-10" />,
  select: <Select label="종류" options={words} />,
  sort: <SortControl options={words} />,
  colour: <ColorPicker label="색" defaultValue="#2F5D8A" />,
};
const drawn = (id) => UI.items.get(id).render(UI.defaults(UI.items.get(id)));
const plain = {
  popover: '<span class="ui-popover-anchor" data-ui="popover"><button aria-haspopup="dialog">열기</button><div class="ui-popover ui-float" hidden><button>안</button></div></span>',
  'row menu': '<span data-ui="mi-pop"><button class="ui-kebab" popovertarget="row" aria-haspopup="menu">더</button><div class="ui-float demo-mi-pop" id="row" popover role="menu">' +
    words.map((t) => '<button class="ui-opt" role="menuitem">' + t + '</button>').join('') + '</div></span>',
  date: drawn('date-picker'), 'date range': drawn('date-range-picker'), time: drawn('time-picker'),
  select: drawn('select'), colour: drawn('color-picker'),
};
window.names = [Object.keys(parts), Object.keys(plain)];
// a list as high as it gets, in a sheet with one field beside it
const kinds = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => '종류 ' + i);
parts['long select'] = <Select label="종류" options={kinds} />;
plain['long select'] = '<div class="ui-select" data-ui="select"><span class="ui-label">종류</span><div class="ui-select__box">' +
  '<button type="button" class="ui-input ui-select__button" aria-haspopup="listbox" aria-expanded="false"><span class="ui-select__value">종류 1</span></button>' +
  '<ul class="ui-float" role="listbox" hidden>' + kinds.map((t, i) => '<li class="ui-opt" role="option" tabindex="-1" aria-selected="' + !i + '">' + t + '</li>').join('') + '</ul></div></div>';
const six = [0, 1, 2, 3, 4, 5];
/* menus by keys: of one choice (the third row, or none), of ticks (the second and the third), of actions */
const rows = { chosen: ['menuitemradio', 2], 'none chosen': ['menuitemradio'], ticks: ['menuitemcheckbox', 1, 2], actions: ['menuitem'] };
const reactRows = (kind) => {
  const [role, ...on] = rows[kind];
  return words.map((t, i) => <DropdownMenuItem key={t} checked={role === 'menuitemcheckbox' ? on.includes(i) : undefined}
    {...(role === 'menuitemradio' ? { role, 'aria-checked': on.includes(i) } : {})}>{t}</DropdownMenuItem>);
};
const htmlRows = (kind) => {
  const [role, ...on] = rows[kind];
  return words.map((t, i) => '<button type="button" class="ui-opt" role="' + role + '"' + (role === 'menuitem' ? '' : ' aria-checked="' + on.includes(i) + '"') + '>' + t + '</button>').join('');
};
const menus = {
  'row menu': [(kind) => <DropdownMenu trigger={<Kebab size="s" />}>{reactRows(kind)}</DropdownMenu>,
    (kind) => '<span data-ui="mi-pop"><button type="button" class="ui-kebab" popovertarget="row" aria-haspopup="menu">더</button><div class="ui-float demo-mi-pop" id="row" popover role="menu">' + htmlRows(kind) + '</div></span>'],
  'bar menu': [(kind) => <DropdownMenu trigger="자료">{reactRows(kind)}</DropdownMenu>,
    (kind) => '<span class="ui-dropdown-menu" data-ui="menu"><button type="button" class="ui-gnb__item" aria-haspopup="menu" aria-expanded="false">자료</button><span class="ui-float" role="menu" hidden>' + htmlRows(kind) + '</span></span>'],
  'sort control': [(kind) => <SortControl options={words} value={kind === 'chosen' ? words[2] : '없는 순서'} />],
};
window.menus = Object.entries(menus).flatMap(([name, both]) => both.flatMap((_, html) =>
  Object.keys(rows).slice(0, name === 'sort control' ? 2 : 4).map((kind) => [name, !!html, kind])));
window.menu = (name, html, kind) => {
  gone();
  const host = document.querySelector('#app'), draw = menus[name][Number(html)];
  if (!html) {
    root = createRoot(host);
    return flushSync(() => root.render(<div id="part">{draw(kind)}</div>));
  }
  host.innerHTML = '<div id="part">' + draw(kind) + '</div>';
  UI.init(host);
};
/* the row the focus is on, and the rows that are on */
window.stands = () => {
  const all = [...document.querySelectorAll('#part [role^=menuitem]')];
  return { at: all.indexOf(document.activeElement), on: all.flatMap((e, i) => (e.ariaChecked === 'true' ? [i] : [])).join() };
};
let root;
window.gone = () => {
  root?.unmount(); root = null; document.querySelector('#app').innerHTML = '';
  document.dispatchEvent(new Event('ui-keyboard')); // a plain page's list that was drawn away ends with the next keyboard
};
window.show = (name, html, after) => {
  gone();
  const host = document.querySelector('#app');
  if (!html) {
    const part = <div id="part">{parts[name]}</div>;
    const fields = (name === 'long select' ? [0] : six).map((i) => <label key={i} className="ui-text-field"><span className="ui-label">칸</span><input className="ui-input" data-field="" /></label>);
    root = createRoot(host);
    return flushSync(() => root.render(<BottomSheet open type="content" title="새 도면" footer={<button className="ui-button">저장</button>}>
      {fields.slice(0, after)}{part}{fields.slice(after)}</BottomSheet>));
  }
  const part = '<div id="part">' + plain[name] + '</div>';
  const fields = (name === 'long select' ? [0] : six).map(() => '<label class="ui-text-field"><span class="ui-label">칸</span><input class="ui-input" data-field></label>');
  host.innerHTML = '<dialog class="ui-layer ui-bottom-sheet" aria-label="새 도면"><div class="ui-bottom-sheet__body">' +
    [...fields.slice(0, after), part, ...fields.slice(after)].join('') + '</div><footer class="ui-bottom-sheet__foot"><button class="ui-button">저장</button></footer></dialog>';
  UI.init(host);
  UI.open(host.firstChild);
};
/* on the page itself, its opener so far down, with a field at the top */
window.onPage = (name, html, top) => {
  gone();
  const host = document.querySelector('#app'), at = 'position: absolute; left: 20px; top: ' + top + 'px';
  const field = '<input data-field aria-label="칸" style="position: absolute; top: 0">';
  host.innerHTML = field + '<div id="part" style="' + at + '">' + (html ? plain[name] : '') + '</div>';
  if (html) return UI.init(host);
  root = createRoot(host.lastChild);
  flushSync(() => root.render(parts[name]));
};
/* a select in a card, on the page itself */
window.card = (html) => {
  gone();
  const host = document.querySelector('#app');
  if (!html) {
    root = createRoot(host);
    return flushSync(() => root.render(<div id="part"><article className="ui-card"><div className="ui-card__body">{parts.select}</div></article></div>));
  }
  host.innerHTML = '<div id="part"><article class="ui-card"><div class="ui-card__body">' + plain.select + '</div></article></div>';
  UI.init(host);
};
/* the open list: how far it is from its opener, whether a press reaches it, where it and the sheet stand; null when closed */
window.list = () => {
  const panel = [...document.querySelectorAll('#part .ui-float')].find((e) => e.checkVisibility());
  if (!panel) return null;
  const button = document.querySelector('#part [aria-haspopup]');
  // the colour picker's hangs from its field, which holds the button
  const opener = (button.closest('.ui-color-picker__field') ?? button).getBoundingClientRect(), r = panel.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const ends = [r.top + 3, r.bottom - 3].map((y) => document.elementFromPoint(r.left + r.width / 2, y));
  return { away: Math.max(r.top - opener.bottom, opener.top - r.bottom), pressed: panel.contains(hit), top: r.top, bottom: r.bottom,
    whole: ends.every((e) => panel.contains(e)) && r.top >= view.offsetTop - pan() && r.bottom <= view.offsetTop - pan() + view.height, lifted: panel.matches(':popover-open'),
    sheet: document.querySelector('.ui-layer')?.getBoundingClientRect().top };
};
/* the field typed in stands whole over the sheet's button */
window.seen = () => {
  const field = document.activeElement.getBoundingClientRect();
  const sheet = document.querySelector('.ui-layer'), button = [...sheet.querySelectorAll('.ui-button')].at(-1);
  return field.top >= sheet.getBoundingClientRect().top && field.bottom <= button.getBoundingClientRect().top;
};
`;

const file = await bundled(app);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];

/** A phone 390 x 750, whose keyboard takes 330. */
const up = { height: 420 };
interface List {
  away: number;
  pressed: boolean;
  top: number;
  bottom: number;
  sheet: number;
  /** From its first row to its last nothing lies over it, and it is in what is seen. */
  whole: boolean;
  /** In the browser's top layer. */
  lifted: boolean;
}
async function phone() {
  const page = await b.newPage({ viewport: { width: 390, height: 750 } });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setContent(`<!doctype html><style>${file('.css')}</style><div id="app"></div>`);
  await page.addScriptTag({ content: file('.js') });
  const list = () => page.evaluate<List | null>('list()');
  return {
    page,
    list,
    beside: async () => {
      const now = await list();
      return !!now && now.away >= 0 && now.away <= 6.5;
    },
    see: async (now = {}) => {
      await page.evaluate(`see(${JSON.stringify(now)})`);
      await settled(page); // a scroll is told in the next frame, and may close the list
    },
    show: async (name: string, html: boolean, after: number, still = false) => {
      await page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
      await page.evaluate(`show('${name}', ${html}, ${after})`);
      await settled(page);
    },
    /** The focus goes to the first or the last field of the sheet, by no press: that would close the list. */
    field: (nth: 0 | 5) =>
      page.evaluate(
        `document.querySelectorAll('[data-field]')[${nth}].focus({ preventScroll: true })`,
      ),
    open: async () => {
      const opener = page.locator('#part [aria-haspopup]');
      await opener.scrollIntoViewIfNeeded();
      await settled(page); // a scroll told after the press would close the list
      await unhurried(page); // the last one's press was at the same place, in a sheet that is gone
      await opener.click();
      await settled(page);
    },
  };
}
type Phone = Awaited<ReturnType<typeof phone>>;
const jobs: ((on: Phone) => Promise<void>)[] = [];

const first = await phone();
const names = await first.page.evaluate<string[][]>('names');
for (const html of [false, true])
  for (const name of names[Number(html)]!)
    // after all the fields the sheet has scrolled over the keyboard, and scrolls back without it
    for (const after of [0, 6])
      for (const still of [false, true])
        jobs.push(async ({ page, list, beside, see, show, field, open }) => {
          const what = `${name}, ${html ? 'plain page' : 'React'}, after ${after} fields${still ? ', reduced motion' : ''}`;
          const near = after ? 5 : 0;
          await show(name, html, after, still);
          await field(near);
          await see(up);
          await open();
          await ok(beside, `${what}: opened over the keyboard, beside its opener`);
          const over = await list();
          await see();
          const down = await list();
          await ok(beside, `${what}: the keyboard gone, it is still there (#447)`);
          await ok(over && down && down.sheet > over.sheet + 50, `${what}: the sheet has moved`);
          // a list that is not in the top layer may lie under the edge of what scrolls, before and after
          await ok(down && down.pressed >= over!.pressed, `${what}: and a press reaches it`);
          await field(near);
          await see(up);
          await ok(beside, `${what}: the keyboard back, it is beside its opener (#447)`);
          await see({ ...up, offsetTop: 200 });
          await ok(beside, `${what}: and goes along when what is seen moves (#447)`);
          await page.evaluate('gone()');
          await see();
          await ok(
            async () => !(await page.evaluate('listens()')),
            `${what}: gone, nothing listens`,
          );
        });

/* the field in use comes into view with the keyboard, over the sheet's button */
for (const html of [false, true])
  for (const still of [false, true])
    jobs.push(async ({ page, see, show, field }) => {
      await show('popover', html, 0, still);
      await field(5);
      await see(up);
      await ok(
        () => page.evaluate('seen()'),
        `the last field, ${html ? 'plain page' : 'React'}, ${still ? 'reduced motion' : 'motion'}: the keyboard comes, and it is seen over the button (#453)`,
      );
      await see();
    });

/* a select in a sheet that is no higher than its two fields and its foot */
for (const html of [false, true])
  for (const typed of [false, true])
    jobs.push(async ({ page, list, beside, see, show, field, open }) => {
      const what = `select, ${html ? 'plain page' : 'React'}, a short sheet${typed ? ', the keyboard up' : ''}`;
      await show('long select', html, 1);
      if (typed) await field(0);
      if (typed) await see(up);
      await open();
      const was = await list();
      await ok(
        was && was.whole && was.bottom - was.top > 150,
        `${what}: its list is seen whole (#457)`,
      );
      await ok(beside, `${what}: beside its field`);
      // the focus is in the list, so a phone's keyboard goes
      await see();
      await ok(
        async () => (await beside()) && (await list())!.whole,
        `${what}: ${typed ? 'also when the keyboard goes' : 'and it stays so'}`,
      );
      await page.locator('#part [role=option]').nth(2).click();
      await ok(
        async () =>
          !(await list()) &&
          (await page.locator('#part [aria-haspopup]').textContent())!.trim() === '종류 3',
        `${what}: an option in it is chosen, and it closes`,
      );
      await ok(
        () =>
          page.evaluate(
            "[...document.querySelectorAll('#part [role=listbox]')].every((e) => !e.popover && !e.style.cssText)",
          ),
        `${what}: nothing is left on it`,
      );
      await page.evaluate('gone()');
    });
for (const html of [false, true])
  jobs.push(async ({ page, list, show, open }) => {
    await show('select', html, 0);
    await open();
    const now = await list();
    await ok(
      now && now.whole && !now.lifted,
      `select, ${html ? 'plain page' : 'React'}, room in the sheet: its list hangs in the box (#457)`,
    );
    await page.evaluate('gone()');
  });
for (const html of [false, true])
  jobs.push(async ({ page, list, beside, open }) => {
    const what = `select, ${html ? 'plain page' : 'React'}, in a card`;
    await page.evaluate(`card(${html})`);
    await open();
    await ok(
      async () => (await beside()) && (await list())!.whole,
      `${what}: its list is seen whole under its field, past the card's edge (#494)`,
    );
    await page.locator('#part [role=option]').last().click();
    await ok(async () => !(await list()), `${what}: its last option is chosen, and it closes`);
    await page.evaluate('gone()');
  });

/* a field in a popover: the keyboard comes for it, and the sheet stands still */
jobs.push(async ({ page, list, beside, see, show, field, open }) => {
  await show('popover, a field', false, 3);
  await open();
  const stood = await list();
  await see(up);
  await see({ ...up, offsetTop: 200 });
  await page.evaluate("document.querySelector('#more').textContent = '이미 있는 이름입니다'");
  await settled(page);
  await ok(
    async () => (await list())?.top === stood!.top,
    'a field in a popover: the keyboard comes and a line is added under it, the popover stays',
  );
  await ok(
    () => page.evaluate("document.activeElement.matches('.ui-popover input')"),
    'a field in a popover: it is typed in',
  );
  await field(5);
  await settled(page);
  await ok(beside, 'the keyboard goes on to a field of the sheet: the popover goes with it (#447)');
  await see();
});
/* a field lower its foot would be behind the keyboard, and the line added under it all the more */
jobs.push(async ({ page, list, beside, see, show, open }) => {
  await show('popover, a field', false, 4);
  await open();
  await see({ ...up, offsetTop: 200 });
  await page.evaluate("document.querySelector('#more').textContent = '이미 있는 이름입니다'");
  await settled(page);
  await ok(
    async () => (await beside()) && (await list())!.whole,
    'a field in a popover low in a sheet: with its line it is seen whole beside its opener (#795)',
  );
  await see();
});

/* moved up by an iPhone, the page shows its part from 200 to 620 */
for (const [name, html] of [
  ['popover', false],
  ['popover, a field', false],
  ['row menu', false],
  ['row menu', true],
] as const)
  jobs.push(async ({ page, list, see, show, field, open }) => {
    await show(name, html, 6);
    await field(5);
    await see({ ...up, offsetTop: 200 });
    await open();
    const now = await list();
    await ok(
      now && now.top >= 200 && now.bottom <= 620,
      `${name}, ${html ? 'plain page' : 'React'}: opened over the keyboard with the page moved up, it is seen whole`,
    );
    await page.evaluate('gone()');
    await see();
  });

/* on the page itself: nothing but the list hears of the keyboard (#795) */
for (const html of [false, true])
  for (const name of [...names[Number(html)]!, ...(html ? [] : ['popover, a field'])])
    for (const [top, offsetTop, counted] of [
      [20, 0, false],
      [330, 0, false],
      [520, 200, false],
      [230, 200, false],
      [520, 200, true],
      [230, 200, true],
    ] as const)
      for (const first of ['the keyboard', 'the list'])
        jobs.push(async ({ page, list, beside, see, field, open }) => {
          const what = `${name}, ${html ? 'plain page' : 'React'}, on the page at ${top}, seen from ${offsetTop}${counted ? ', rects counted from there' : ''}, ${first} first`;
          await page.evaluate(`void (glass = ${counted})`);
          await page.evaluate(`onPage('${name}', ${html}, ${top})`);
          await field(0);
          if (first === 'the keyboard') await see({ ...up, offsetTop });
          await open();
          const was = await list();
          if (first === 'the list') await see({ ...up, offsetTop });
          await ok(beside, `${what}: beside its opener`);
          // one that hangs in its opener's box scrolls with the page where it is higher than the room on both sides
          const from = counted ? 0 : offsetTop;
          await ok(async () => {
            const now = (await list())!;
            const inside = now.top >= from && now.bottom <= from + up.height;
            return inside || (!now.lifted && now.bottom - now.top > 180);
          }, `${what}: inside what is seen`);
          if (first === 'the list') {
            await see();
            await ok(async () => {
              const now = (await list())!;
              return Math.abs(now.bottom - now.top - (was!.bottom - was!.top)) < 1;
            }, `${what}: the keyboard gone, it is as high as before`);
          }
          await page.evaluate('gone()');
          await see();
          await page.evaluate('void (glass = false)');
        });

/* the same on an iPhone as it counts (issue #447): a list opened there stands beside its opener, and goes along */
for (const html of [false, true])
  for (const name of names[Number(html)]!)
    jobs.push(async ({ page, list, beside, see, show, field, open }) => {
      const what = `${name}, ${html ? 'plain page' : 'React'}, rects counted from what is seen`;
      await page.evaluate('void (glass = true)');
      await show(name, html, 6);
      await field(5);
      await see({ ...up, offsetTop: 200 });
      await open();
      await ok(beside, `${what}: opened with the page moved up, beside its opener`);
      const now = await list();
      // one that hangs in its opener's box may lie under the edge of what scrolls
      await ok(now && (now.pressed || !now.lifted), `${what}: and a press reaches it`);
      await see({ ...up, offsetTop: 150 });
      await ok(beside, `${what}: the page moves, it goes along`);
      await see();
      await ok(beside, `${what}: the keyboard gone, it is still there`);
      await page.evaluate('gone()');
      await page.evaluate('void (glass = false)');
    });

/* the field is left first, so the sheet is back in its place when a list opens over a keyboard that is still going: the
   scroll of the sheet that grew is told only then, on a slow phone after the keyboard too */
for (const html of [false, true])
  for (const name of names[Number(html)]!)
    jobs.push(async ({ page, beside, see, show, field, open }) => {
      const what = `${name}, ${html ? 'plain page' : 'React'}, opened as the keyboard goes`;
      await show(name, html, 6);
      await field(5);
      await see(up);
      await page.evaluate('document.activeElement.blur()');
      await see({ height: 468 });
      await open();
      await ok(beside, `${what}: beside its opener`);
      await see();
      await page.evaluate(
        "void document.querySelector('#part').dispatchEvent(new Event('scroll'))",
      );
      await settled(page);
      await ok(beside, `${what}: a scroll told late leaves it there (#447)`);
      await page.evaluate('gone()');
    });

/* a day is chosen where it is pressed: its list does not leave between the press and the release */
for (const [name, html] of [
  ['date', true],
  ['date range', true],
  ['date range', false],
] as const)
  for (const how of ['the sheet scrolled by hand', 'the keyboard goes while it is pressed'])
    jobs.push(async ({ page, list, beside, see, show, field, open }) => {
      const what = `${name}, ${html ? 'plain page' : 'React'}, ${how}`;
      const scrolled = how.startsWith('the sheet');
      await show(name, html, 3);
      await page.evaluate("document.querySelector('.ui-layer').style.maxHeight = '300px'");
      await field(0);
      await see(up);
      await open();
      const day = page.locator('#part [data-date="2026-12-16"]');
      const chosen = async () => (await day.getAttribute('aria-pressed')) === 'true';
      const before = await chosen();
      if (scrolled) {
        await see();
        await page.evaluate(
          "document.querySelectorAll('.ui-layer *').forEach((e) => (e.scrollTop += 45))",
        );
        await settled(page);
      }
      const { x, y, width, height } = (await day.boundingBox())!;
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      const pressed = await list();
      if (!scrolled) await see();
      await ok(
        async () => pressed && (await list())?.top === pressed.top,
        `${what}: the list stays under the press`,
      );
      await page.mouse.up();
      await ok(async () => !before && (await chosen()), `${what}: the day is chosen`);
      // one day chosen, the list of a range is still open
      if (!scrolled && name === 'date range') await ok(beside, `${what}: then it goes along`);
      await page.evaluate('gone()');
      await see();
    });

/* a press that ends in no click is over all the same: the list goes along, and a scroll closes it */
for (const [name, html] of [
  ['popover', false],
  ['row menu', false],
  ['row menu', true],
] as const)
  for (const how of ['a disabled button tapped', 'a press released outside'])
    jobs.push(async ({ page, list, beside, see, show, field, open }) => {
      const what = `${name}, ${html ? 'plain page' : 'React'}, ${how}`;
      await show(name, html, 3);
      // a finger selects no text, as a mouse that is moved over it does: the browser scrolls then, and closes the menu
      await page.evaluate(
        "Object.assign(document.querySelector('.ui-layer').style, { maxHeight: '300px', userSelect: 'none', webkitUserSelect: 'none' })",
      );
      await field(0);
      await see(up);
      await open();
      const item = page.locator('#part .ui-float button').first();
      if (how.startsWith('a disabled')) await item.evaluate((e) => e.setAttribute('disabled', ''));
      const { x, y, width, height } = (await item.boundingBox())!;
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      if (how.endsWith('outside')) {
        // at the end of the opener's own row: a plain sheet closes at a click on its scrim or its margin
        const row = (await page.locator('#part').boundingBox())!;
        await page.mouse.move(row.x + row.width - 4, row.y + row.height / 2);
      }
      await page.mouse.up();
      await see();
      await ok(beside, `${what}: the keyboard gone, the list is beside its opener`);
      await page.evaluate(
        "document.querySelectorAll('.ui-layer *').forEach((e) => (e.scrollTop += 20))",
      );
      await ok(async () => !(await list()), `${what}: and a scroll closes it`);
      await page.evaluate('gone()');
      await see();
    });

/* the opener is gone, or scrolled out of the window, when the keyboard goes */
for (const [name, html] of [
  ['date range', false],
  ['date', true],
] as const)
  for (const how of ['hidden', 'scrolled away'])
    jobs.push(async ({ page, list, see, show, field, open }) => {
      await show(name, html, 6);
      await field(0);
      await see(up);
      await open();
      const was = await list();
      await page.evaluate(
        how === 'hidden'
          ? "document.querySelector('#part [aria-haspopup]').style.display = 'none'"
          : "document.querySelector('#part [aria-haspopup]').style.translate = '0 -900px'",
      );
      await see();
      await ok(
        async () => was && (await list())?.top === was.top,
        `${name}, ${html ? 'plain page' : 'React'}: its opener ${how}, it stays where it is`,
      );
      await page.evaluate('gone()');
      await see();
    });

/* what a project moves in the sheet by itself is not cut short */
jobs.push(async ({ page, see, show, field }) => {
  await show('popover', false, 3);
  await field(0);
  await see(up);
  await page.evaluate(`{
    const fold = document.querySelector('#part');
    fold.style.cssText = 'height: 160px; overflow: hidden; transition: height 60s';
    fold.offsetHeight;
    fold.style.height = '20px';
  }`);
  await page.evaluate(`see(${JSON.stringify({ ...up, offsetTop: 40 })})`);
  await ok(
    async () => (await page.evaluate<number>("document.querySelector('#part').offsetHeight")) > 100,
    'a fold in the sheet moves on while the keyboard moves the sheet',
  );
  await page.evaluate('gone()');
  await see();
});

/* a person's scroll and a new window size close these, before a keyboard and after it */
for (const [name, html] of [
  ['popover', false],
  ['row menu', false],
  ['row menu', true],
] as const)
  for (const typed of [false, true])
    for (const by of ['scroll', 'resize'])
      jobs.push(async ({ page, list, see, show, field, open }) => {
        const what = `${name}, ${html ? 'plain page' : 'React'}, ${typed ? 'after a keyboard' : 'no keyboard'}`;
        await show(name, html, 3);
        await page.evaluate("document.querySelector('.ui-layer').style.maxHeight = '300px'");
        if (typed) await field(0);
        if (typed) await see(up);
        await open();
        if (typed) await see();
        const was = await list();
        if (by === 'resize') await page.setViewportSize({ width: 380, height: 750 });
        else
          await page.evaluate(
            "document.querySelectorAll('.ui-layer *').forEach((e) => (e.scrollTop += 20))",
          );
        await ok(async () => was && !(await list()), `${what}: a ${by} closes it`);
        await page.setViewportSize({ width: 390, height: 750 });
      });

/* a menu opened by keys stands at the choice (#661) */
for (const [name, html, kind] of await first.page.evaluate<[string, boolean, string][]>('menus'))
  jobs.push(async ({ page, list }) => {
    const what = `${name}, ${html ? 'plain page' : 'React'}, ${kind}`;
    const stands = () => page.evaluate<{ at: number; on: string }>('stands()');
    const opener = page.locator('#part [aria-haspopup]');
    for (const key of ['Enter', 'Space', 'ArrowDown', 'ArrowUp']) {
      await page.evaluate(`menu('${name}', ${html}, '${kind}')`);
      await opener.press(key);
      await settled(page);
      const row = kind === 'chosen' || key === 'ArrowUp' ? 2 : 0;
      await ok(
        async () => !!(await list()) && (await stands()).at === row,
        `${what}: ${key} opens it at the ${kind === 'chosen' ? 'choice' : row ? 'last row' : 'first row'} (#661)`,
      );
    }
    if (kind === 'chosen') {
      const { on } = await stands();
      await page.keyboard.press('Enter');
      await settled(page);
      await ok(
        async () => !(await list()) && (await stands()).on === on,
        `${what}: and Enter there closes it with the same choice (#661)`,
      );
    }
    await page.evaluate('gone()');
  });

/* four phones at a time: each waits for its own frames most of the time */
const work = async (on: Phone) => {
  for (let job; (job = jobs.shift());) await job(on);
};
await Promise.all([work(first), ...[1, 2, 3].map(async () => work(await phone()))]);

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
