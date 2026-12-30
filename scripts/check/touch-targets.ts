// Measures every tap target of the UI samples at phone width under a coarse pointer (a finger), as ui.css's
// "touch" block gives them a hit area of --size-hit-touch.
// Also measured: a grouped list's rows on both grounds, with one line of words and two, and with a button beside
// every row; buttons, a banner's action and its close and the kebab on the grey ground of a frame and of a split
// view, as large there as on the page; the head's buttons of a month. The lines of a task list that nobody can
// tick lie as close as a read-only one's, also where the text does not say so. Targets that wait for a decision
// are listed in WAITING.
//   node scripts/check/touch-targets.ts [--width 390] [--list]
// The samples of the UI system are taken out of the catalogue's cells and laid one under another in a column as
// wide as the phone, so nothing of the catalogue's own panes lies over them; a compact and a regular table with two
// buttons in every row are added, as a page's tables hold them and the table's own sample does not, and the small page
// header with a menu alone, in both places of its actions (it must also be no higher than without the menu, #391),
// a switch by a text (no room is left beside it, and it is pressed a finger wide), close to others and over one another (#700),
// a tick and a switch at the end of a list's rows, alone and with a button or a menu, a menu alone in the rows of either
// density, the values of a compact key-value list that are pressed, and the date field where the month and the day have
// the room to be a finger wide,
// tabs of one letter, in every place and type (each a finger both ways, and seven of them no wider than their place),
// the breadcrumb and the two thin menus of a web page between two buttons (each link a finger high, the buttons whole),
// the tiles of a grid view with a menu each, in both sizes (a ray of the menu that stops on the tile under it says
// nothing, and what the menu takes of its own tile is no steal; its own area is a finger both ways where half the tile
// holds that and 8px more, and on every tile the middle of the picture, and 8px from there to the menu or as far as its
// button leaves, opens the tile, #407; on the content's line it does not scroll the place it stands in sideways, with
// the room at the sides that GridView names), the month on the grey ground (between two weeks too a press is a day's),
// the rows of a grouped list with a round check before each, over one another (#519), its titles that fold and the
// buttons in rows that are not pressed (#573), the search row while its field is
// open (#532), and a tab row that stays and one in a bar (what scrolls in it is itself as high as a finger: it cuts the
// tabs' reach). The back button, which its own sample holds hidden, stands alone, between two buttons and in the header
// of a phone's screen, where the screen's top edge cuts its area: there the whole area is
// measured, both ways (#400). So is that of every kebab of its own sample, between two buttons and at the end of a
// screen's header, and that of a task's box in a markdown text, in each form a renderer writes and both densities, with
// what may stand against it: a link before the list, as a task's first word, in its second line and after a nested list
// (#520). Last, what a project's CSS may do to a control, in a frame, a card, a box and a pane of a
// split view: three controls in a row each keep their own taps, a control of the system reaches no further than a finger
// from its own box when the project took its position away, and a project's own button gets no area at all (#422). That is
// will-change at work, which Safari ignores on anything inline. What holds there is asserted by its numbers: without
// will-change the area of an inline link, label or tab is as before, and without its position too it is shut. That Safari
// then leaves the taps to the others was seen by hand in Playwright's WebKit; this script opens only Edge or Chrome.
// For each target:
// - from its centre, each of the four rays reaches half of --size-hit-touch on the target's own hit area, stops on
//   another target's (two controls side by side share the room between them), or leaves the box that clips the part
//   (a phone frame, a scrolling list: the edge of the screen); a ray that stops on dead space fails;
// - the middle of its own box, the points halfway from there to each edge, and the points just inside each edge are
//   its own (no neighbour's enlarged hit area takes them).
// Not measured, each for its reason: catalogue frames (a .demo-* class, or no .ui-* part around it), links in running
// text (those beside a markdown task have to keep their own taps all the same), disabled controls, scroll regions (they take focus, not taps). A target whose centre lies under something else
// on purpose (a row's actions under its sliding face) is listed with --list, not failed. A text input counts its
// label as its own: a tap on the label focuses it. `--list` also prints every target's measured reach.
// Passes when it prints OK.
import { parseArgs } from 'node:util';
import { call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn } from './wait.ts';

const { values: a } = parseArgs({
  options: {
    width: { type: 'string', default: '390' },
    list: { type: 'boolean', default: false },
    // measure without ui.css's touch block, to see where a part stood before it
    'no-rule': { type: 'boolean', default: false },
  },
});
const width = parseInt(a.width, 10);

/** Targets that are smaller than a finger and wait for a decision or for work of their own, as `item|target`. The check
    fails on any other short target, and on one of these once it passes. */
const WAITING: Record<string, 'covered'> = {};

/** Parts whose own sample draws them smaller than they are. Each is measured at its own size among the extras. */
const SMALL = new Set([
  'wheel-picker|span[option]',
  'inline-calendar|button.ui-inline-calendar__step',
  'inline-calendar|button.ui-inline-calendar__day',
  'app-frame|button.ui-opt',
]);

/** So many in one row that a finger's width for each has no room on a phone: a finger high, and as wide as there is
    room, side by side. The number is the least width each may have at 320, in px. */
const NARROW: Record<string, number> = {
  'inline-calendar (full size)|button.ui-inline-calendar__day': 40,
  'week-strip|button.ui-week-strip__day': 26,
  'week-strip|button.ui-inline-calendar__step': 26,
  'nps-scale|button.ui-nps-scale__n[radio]': 22,
  'date-field|input': 24,
  'cart-item|input': 22,
  'price-summary|input': 32,
  'otp-input|input.ui-input': 40,
  'top-tabs (seven)|button[tab]': 40,
  'month-view|button.ui-month-view__day': 38,
  'month-view (on the grey, auto)|button.ui-month-view__day': 32,
  'month-view (on the grey, narrow)|button.ui-month-view__day': 32,
};

/** How many whole areas are measured: 5 back buttons, 10 kebabs (2 of its own sample), 47 task boxes (2 of its own),
    18 tabs of one letter, 14 links and buttons of thin rows (their height). */
const WHOLE = 5 + 10 + 47 + 18 + 14;

interface Found {
  id: string;
  what: string;
  /** how far each ray reached on the target's own hit area, left, right, up, down, in px */
  reach: [number, number, number, number];
  /** a ray that stopped on dead space, by name */
  short: string[];
  /** a point of its own box that another target takes */
  stolen: boolean;
  /** its centre lies under something that is not a target */
  covered: boolean;
  /** the box one sees, wide, and as high as what is pressed, in px; null where an unseen area of a finger's size lies round it */
  seen: [number, number] | null;
}

/* in the page: take ui.css's touch block out (for --no-rule) */
const DROP_RULE = `() => {
  for (const sh of document.styleSheets) {
    let rules;
    try { rules = sh.cssRules; } catch { continue; }
    for (let i = rules.length - 1; i >= 0; i--) {
      const r = rules[i];
      if (r instanceof CSSMediaRule && r.conditionText.includes('pointer: coarse') && r.cssText.includes('size-hit-touch'))
        sh.deleteRule(i);
    }
  }
}`;

/* in the page: lay the samples in a column as wide as the phone and measure every target (see the head of this file) */
const MEASURE = `(w) => {
  const host = document.createElement('main');
  host.style.cssText = 'position:absolute;left:0;top:0;width:' + w + 'px;z-index:2147483647;background:var(--color-ground)';
  for (const c of document.querySelectorAll('.cell[data-id]:not([hidden])')) {
    const box = document.createElement('section');
    box.dataset.id = c.dataset.id;
    box.style.cssText = 'display:block;padding:1rem';
    const stage = c.querySelector('.cell__stage');
    stage.style.overflow = 'visible'; // the cell clips its corners; a part's hit area may reach past them
    box.append(stage);
    host.append(box);
  }
  // a table's own sample holds no control in its cells; a page's table often does (a row's buttons), so a compact
  // and a regular one are laid out here with two buttons in every row
  const table = [...UI.items.values()].find((it) => it.id === 'table');
  for (const density of ['compact', 'regular']) {
    const box = document.createElement('section');
    box.dataset.id = 'table';
    box.dataset.extra = density + ' table, buttons in cells';
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = table.render({ density, state: 'default', total: 'false', pin: 'none' });
    for (const td of box.querySelectorAll('tbody tr > td:last-child'))
      td.insertAdjacentHTML('beforeend',
        UI.button({ variant: 'ghost', size: 's', label: '보기' }) +
        UI.button({ variant: 'ghost', size: 's', icon: 'only', glyph: 'bookmark', label: '담기' }));
    host.append(box);
  }
  // and one whose rows are named by links in a th, the first column, with no other control
  const named = document.createElement('section');
  named.dataset.id = 'table';
  named.dataset.extra = 'regular table, links naming rows';
  named.style.cssText = 'display:block;padding:1rem';
  named.innerHTML = table.render({ density: 'regular', state: 'default', total: 'false', pin: 'none' });
  for (const td of named.querySelectorAll('tbody tr > td:first-child'))
    td.outerHTML = '<th scope="row"><a href="#">' + td.textContent + '</a></th>';
  host.append(named);
  // the small page header with a menu alone, a button of either size, over the line under the title
  const head = [...UI.items.values()].find((it) => it.id === 'page-header');
  const heads = {};
  for (const place of ['below', 'beside'])
    for (const size of ['', 's', 'm']) {
      const box = document.createElement('section');
      box.dataset.id = 'page-header';
      box.dataset.extra = place + ', ' + (size ? 'a menu alone, ' + size : 'no action');
      box.style.cssText = 'display:block;padding:1rem';
      box.innerHTML = head.render({ size: 's', 'has-line': 'true', scale: 'default', 'actions-place': place });
      box.querySelectorAll('.ui-page-header__marks, .ui-page-header__facts').forEach((e) => e.remove());
      const actions = box.querySelector('.ui-page-header__actions');
      if (size) actions.innerHTML = UI.button({ variant: 'ghost', size, icon: 'only', glyph: 'more-horizontal', label: '더 보기' });
      else actions.remove();
      host.append(box);
      heads[box.dataset.extra] = box.firstElementChild;
    }
  // tiles with a menu each: the menu's button lies on the tile's button, a small one at size s
  const grid = [...UI.items.values()].find((it) => it.id === 'grid-view');
  for (const size of ['m', 's']) {
    const box = document.createElement('section');
    box.dataset.id = 'grid-view';
    box.dataset.extra = 'a menu on each tile, ' + size;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = grid.render({ size, state: 'default', menu: 'true' });
    host.append(box);
  }
  // rows with a round check before them: the check and the row meet, each a finger high and wide, over one another too
  const lists = [...UI.items.values()].find((it) => it.id === 'grouped-list');
  for (const ground of ['quiet', 'recessed'])
    for (const lines of ['one', 'two']) {
      const box = document.createElement('section');
      box.dataset.id = 'grouped-list';
      box.dataset.extra = 'a check before each row, ' + ground + ', lines ' + lines;
      box.style.cssText = 'display:block;padding:1rem';
      box.innerHTML = lists.render({ ...UI.defaults(lists), scroll: 'page', header: 'plain', fold: 'false', ground, lines, 'has-check': 'true', 'has-date': 'true', 'has-card': 'true' });
      host.append(box);
    }
  // rows pressed as a whole with a button beside each: both a finger high and wide, over one another too
  for (const ground of ['quiet', 'recessed'])
    for (const [lines, title] of [['one', 'one'], ['one', 'two'], ['two', 'two']]) {
      const box = document.createElement('section');
      box.dataset.id = 'grouped-list';
      box.dataset.extra = 'a button beside each row, ' + ground + ', lines ' + lines + ', title lines ' + title;
      box.style.cssText = 'display:block;padding:1rem';
      box.innerHTML = lists.render({ ...UI.defaults(lists), scroll: 'page', header: 'plain', fold: 'false', ground, lines, 'title-lines': title, 'has-action': 'true', 'has-new-window': 'true', 'has-check': String(title === 'one') });
      host.append(box);
    }
  // titles that fold their groups, in place and where they stay in view, over rows that are not pressed but for the
  // button in them: each a finger high, over one another too
  for (const header of ['plain', 'sticky']) {
    const box = document.createElement('section');
    box.dataset.id = 'grouped-list';
    box.dataset.extra = 'titles that fold, ' + header;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = lists.render({ ...UI.defaults(lists), row: 'plain', scroll: 'page', fold: 'true', header });
    host.append(box);
  }
  // the search row while its field is open: its sample stands at rest
  const search = document.createElement('section');
  search.dataset.id = 'search-row';
  search.dataset.extra = 'open';
  search.style.cssText = 'display:block;padding:1rem';
  search.innerHTML = [...UI.items.values()].find((it) => it.id === 'search-row').render({ expanded: 'true' });
  search.querySelector('.ui-search-bar__clear').hidden = false;
  host.append(search);
  // parts their own samples draw small, at their size, and controls close together: in a fold, on several lines
  const item = (id) => [...UI.items.values()].find((it) => it.id === id);
  const own = (id) => item(id).render(UI.defaults(item(id)));
  const beside = (label) => UI.button({ variant: 'ghost', size: 's', label });
  const chips = ['평면', '단면', '입면', '배치', '상세', '구조', '설비'].map((t) => '<button type="button" class="ui-chip" data-type="filter" aria-pressed="false">' + t + '</button>').join('');
  const ticks = ['도면 번호 맞추기', '축척 표시', '설명서 1부'].map((t) => '<label class="ui-checkbox"><input type="checkbox"><span class="ui-checkbox__box"></span><span>' + t + '</span></label>').join('');
  const SWITCH = '<label class="ui-switch"><input type="checkbox" role="switch" aria-label="알림"><span class="ui-switch__track"></span></label>';
  const TICK = '<label class="ui-checkbox"><input type="checkbox" aria-label="고르기"><span class="ui-checkbox__box"></span></label>';
  const MENU = '<span class="ui-dropdown-menu">' + item('kebab').render({ size: 's', state: 'default' }) + '</span>';
  for (const [id, place, html] of [
    ['inline-calendar', 'full size', own('inline-calendar')],
    ['wheel-picker', 'full size', own('wheel-picker')],
    ['app-frame', 'rows of a menu', '<div>' + ['개요', '값', '부품'].map((t) => '<button type="button" class="ui-opt" role="menuitem">' + t + '</button>').join('') + '</div>'],
    ['chip', 'on several lines', '<div style="display:flex;flex-wrap:wrap;gap:var(--space-2);width:11rem">' + chips + '</div>'],
    ['checkbox', 'one over another, narrow', '<div style="display:grid;width:9rem">' + ticks + '</div>'],
    ['table', 'a tick before each row', '<div class="ui-table-wrap"><table class="ui-table" data-density="compact"><tbody>' + ['가', '나', '다'].map((t) => '<tr><td><label class="ui-checkbox"><input type="checkbox" aria-label="고르기"><span class="ui-checkbox__box"></span></label></td><td>' + t + '</td></tr>').join('') + '</tbody></table></div>'],
    ['switch', 'alone, after and before a text', '<div class="ui-text" style="display:flex;gap:var(--space-2);align-items:center"><span>알림</span>' + SWITCH + '</div><div class="ui-text" style="display:flex;gap:var(--space-2);align-items:center">' + SWITCH + '<span>알림</span></div>'],
    ['switch', 'after its label', '<div style="display:flex;gap:var(--space-2);align-items:center"><label for="its-switch">알림</label>' + SWITCH.replace('<input', '<input id="its-switch"') + '</div>'],
    ['switch', 'close to others', '<div style="display:flex">' + beside('목록') + SWITCH + SWITCH + beside('저장') + '</div>'],
    ['switch', 'one over another', '<div style="display:grid;justify-items:start">' + SWITCH + SWITCH + SWITCH + '</div>'],
    ...['regular', 'compact'].flatMap((density) => Object.entries({ 'a tick': TICK, 'a switch': SWITCH, 'a menu': MENU, 'a button and a tick': beside('고치기') + TICK, 'a button and a switch': beside('고치기') + SWITCH, 'a tick and a menu': TICK + MENU, 'a switch and a menu': SWITCH + MENU })
      .map(([name, end]) => ['list', name + ' at the end of a row, ' + density, '<ul class="ui-list" data-row="plain" data-density="' + density + '">' + ('<li><div class="ui-list__row"><span class="ui-list__title">도면</span><span class="ui-list__action">' + end + '</span></div></li>').repeat(3) + '</ul>'])),
    ['key-value-list', 'compact, values that are pressed', '<dl class="ui-key-value-list" data-density="compact" data-rules="none">' + '<div class="ui-key-value-list__row"><dt class="ui-key-value-list__key">상태</dt><dd class="ui-key-value-list__value"><button type="button" class="ui-key-value-list__button">진행</button></dd></div>'.repeat(3) + '</dl>'],
    ['date-field', 'with room', own('date-field')],
    ['link', 'alone', '<div>' + '<a class="ui-link" data-type="standalone" href="#">도면 보기</a>' + '</div>'],
    ['accordion', 'controls in it', '<div class="ui-accordion"><details open><summary>조건</summary><div class="ui-accordion__panel"><div style="display:grid;gap:var(--space-2)">' +
      '<select class="ui-input" aria-label="층"><option>1층</option></select><input class="ui-input" aria-label="이름">' + ticks + beside('적용') + '<a class="ui-link" data-type="standalone" href="#">자세히</a></div></div></details></div>'],
  ]) {
    const box = document.createElement('section');
    box.dataset.id = id;
    box.dataset.extra = place;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = html;
    host.append(box);
  }
  // a tab row in the places that clip it: it is as high as a finger itself
  const tabs = [...UI.items.values()].find((it) => it.id === 'top-tabs');
  for (const place of ['sticky', 'bar']) {
    const box = document.createElement('section');
    box.dataset.id = 'top-tabs';
    box.dataset.extra = place;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = tabs.render({ type: 'underline', state: 'default', panel: 'shown', badge: 'true', icon: 'true', place });
    host.append(box);
  }
  // tabs of one letter: the width is the row's to give
  for (const type of ['underline', 'boxed']) for (const place of ['none', 'sticky', 'bar']) {
    const box = document.createElement('section');
    box.dataset.id = 'top-tabs';
    box.dataset.extra = 'one letter, ' + type + ', ' + place;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = tabs.render({ ...UI.defaults(tabs), type, panel: 'none', place });
    box.querySelectorAll('[role=tab]').forEach((t, i) => (t.textContent = i + 1));
    host.append(box);
  }
  const seven = document.createElement('section');
  seven.dataset.id = 'top-tabs';
  seven.dataset.extra = 'seven';
  seven.style.cssText = 'display:block;padding:1rem';
  seven.innerHTML = tabs.render({ ...UI.defaults(tabs), type: 'boxed', panel: 'none' });
  seven.querySelector('[role=tablist]').innerHTML = [...'월화수목금토일'].map((t, i) => '<button type="button" role="tab" aria-selected="' + !i + '">' + t + '</button>').join('');
  host.append(seven);
  // thin rows of links with a button close over and under them
  for (const [id, props] of [['breadcrumb', { type: 'full' }], ['breadcrumb', { type: 'collapsed', separator: 'slash' }], ['utility-nav', {}], ['sub-navigation', {}]]) {
    const box = document.createElement('section');
    box.dataset.id = id;
    box.dataset.extra = 'between two buttons, ' + Object.values(props).join(' ');
    box.style.cssText = 'display:block;padding:1rem';
    const part = document.createElement('div');
    part.innerHTML = item(id).render({ ...UI.defaults(item(id)), ...props });
    box.innerHTML = '<div style="display:grid">' + beside('위') + part.querySelector('.ui-' + id).outerHTML + beside('아래') + '</div>';
    host.append(box);
  }
  // the back button where it stands: its sample shows it only once a row was pressed
  const nav = [...UI.items.values()].find((it) => it.id === 'back-navigation');
  const back = (type) => nav.render({ type, state: 'default' });
  const inScreen = (inner, ground = '') => '<div class="ui-app-frame" data-form="phone" data-aside="none" data-rail="false"' + ground + ' style="height:16rem"><main class="ui-app-frame__screen"><header class="ui-sticky-header">' + inner + '</header>' + beside('아래') + '</main></div>';
  const backs = {
    alone: back('arrow'),
    'between two buttons': '<div style="display:flex;gap:var(--space-2)">' + beside('앞') + back('arrow') + beside('뒤') + '</div>',
    "in a screen's header": inScreen(back('arrow') + '<b class="ui-sticky-header__title">제목</b>'),
    "in the title of a screen's header": inScreen('<b class="ui-sticky-header__title">' + back('arrow') + ' 제목</b>'),
    "named, in the title of a screen's header": inScreen('<b class="ui-sticky-header__title">' + back('arrow-label') + '</b>'),
  };
  for (const [place, html] of Object.entries(backs)) {
    const box = document.createElement('section');
    box.dataset.id = 'back-navigation';
    box.dataset.extra = place;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = html;
    host.append(box);
  }
  // a kebab with a button on either side, and as the last of a screen's header
  const kebab = [...UI.items.values()].find((it) => it.id === 'kebab');
  for (const size of ['m', 's']) {
    const menu = kebab.render({ size, state: 'default' });
    const row = '<div style="display:flex;gap:var(--space-2)">' + beside('목록') + menu + beside('저장') + '</div>';
    for (const [place, html] of [['between two buttons', row], ["in a screen's header", inScreen('<b class="ui-sticky-header__title">제목</b>' + beside('저장') + menu)]]) {
      const box = document.createElement('section');
      box.dataset.id = 'kebab';
      box.dataset.extra = place + ', ' + size;
      box.style.cssText = 'display:block;padding:1rem';
      box.innerHTML = html;
      host.append(box);
    }
  }
  // on the grey ground, in a frame and in a split view with a bar: buttons of every size, a banner's action, a kebab
  const GREY = ' data-ground="recessed" data-sheet="none"';
  const banner = [...UI.items.values()].find((it) => it.id === 'banner').render({ type: 'info', 'has-action': 'true' });
  const plainOnes = '<div style="display:flex;gap:var(--space-5);padding:var(--space-4) 0">' + ['m', 's'].map((size) => UI.button({ variant: 'ghost', size, label: '저장' }) + UI.button({ variant: 'ghost', size, icon: 'only', glyph: 'bookmark', label: '담기' })).join('') + '</div>';
  const greyPane = (inner) => '<div class="ui-split-view" data-form="phone" data-show="start"' + GREY + ' style="height:20rem"><header class="ui-split-view__bar"><b class="ui-split-view__heading">제목</b></header><section class="ui-split-view__pane" data-side="start"><div class="ui-split-view__body">' + inner + '</div></section></div>';
  const menus2 = ['m', 's'].map((size) => kebab.render({ size, state: 'default' }));
  for (const [id, place, html] of [
    ['button', 'on the grey, in a frame', inScreen('<b class="ui-sticky-header__title">제목</b>', GREY).replace('</main>', plainOnes + '</main>')],
    ['button', 'on the grey, in a split view', greyPane(plainOnes)],
    ['banner', 'on the grey, in a frame', inScreen('<b class="ui-sticky-header__title">제목</b>', GREY).replace('</main>', banner + '</main>')],
    ['banner', 'on the grey, in a split view', greyPane(banner)],
    ...menus2.map((menu, i) => ['kebab', "on the grey, in a screen's header, " + 'ms'[i], inScreen('<b class="ui-sticky-header__title">제목</b>' + beside('저장') + menu, GREY)]),
    ...menus2.map((menu, i) => ['kebab', 'on the grey, between two buttons, ' + 'ms'[i], greyPane('<div style="display:flex;gap:var(--space-2);padding:var(--space-4) 0">' + beside('목록') + menu + beside('저장') + '</div>')]),
  ]) {
    const box = document.createElement('section');
    box.dataset.id = id;
    box.dataset.extra = place;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = html;
    host.append(box);
  }
  // the month on the grey, in a frame: its days stand apart there, and its head's buttons are bare
  const months = [...UI.items.values()].find((it) => it.id === 'month-view');
  for (const form of ['auto', 'narrow']) {
    const box = document.createElement('section');
    box.dataset.id = 'month-view';
    box.dataset.extra = 'on the grey, ' + form;
    box.style.cssText = 'display:block;padding:1rem';
    box.innerHTML = inScreen('<b class="ui-sticky-header__title">제목</b>', GREY).replace('height:16rem', 'height:40rem').replace('</main>', months.render({ ...UI.defaults(months), form, ground: 'recessed' }) + '</main>');
    host.append(box);
  }
  // the tasks of a markdown text, as renderers write them: bare, in a label, in the paragraph of a loose list
  const link = '<a href="#">자료 폴더</a>';
  const TASKS = {
    bare: (t) => '<input type="checkbox"> ' + t,
    'in a label': (t) => '<label><input type="checkbox"> ' + t + '</label>',
    loose: (t) => '<p><input type="checkbox"> ' + t + '</p>',
  };
  for (const density of ['regular', 'compact']) for (const [form, box] of Object.entries(TASKS)) {
    const item = (t, more = '') => '<li>' + box(t) + more + '</li>';
    const sec = document.createElement('section');
    sec.dataset.id = 'markdown-view';
    sec.dataset.extra = density + ', ' + form;
    sec.style.cssText = 'display:block;padding:1rem';
    sec.innerHTML = '<div class="ui-markdown-view" data-density="' + density + '" data-tasks="checkable"><p>' + link + '</p><ul>' +
      item('사진 고르기') + item(link + '에서 고르기') + item('두 줄이 되도록 길게 쓴 할 일입니다. 둘째 줄에 고리가 있습니다: ' + link + ', ' + link) +
      item('도면 모으기', '<ul>' + item('평면도') + item('단면도') + '</ul>') + '<li>' + link + '</li>' + item('설명 쓰기') +
      '</ul><p>' + link + '</p></div>';
    host.append(sec);
  }
  // a text whose page wrote the class alone: locked boxes stand as in a read-only one, open ones have the room
  for (const [form, tasks, more] of [['read-only', ' data-tasks="read-only"', ' disabled'], ['unmarked, locked', '', ' disabled'], ['unmarked', '', '']]) {
    const sec = document.createElement('section');
    sec.dataset.id = 'markdown-view';
    sec.dataset.extra = form;
    sec.style.cssText = 'display:block;padding:1rem';
    sec.innerHTML = '<div class="ui-markdown-view"' + tasks + '><ul>' + ['사진 고르기', '도면 모으기', '설명 쓰기'].map((t) => '<li><input type="checkbox"' + more + '> ' + t + '</li>').join('') + '</ul></div>';
    host.append(sec);
  }
  document.body.append(host);
  // moving a sample restarts its entry animations; a box half faded in stacks over its neighbours for a moment,
  // so the samples are measured settled (an endless animation cannot finish and is left running)
  for (const an of document.getAnimations()) {
    try { an.finish(); } catch {}
  }

  const TARGET = 'button, a[href], summary, select, input:not([type=hidden]), textarea, [role=button], [role=tab], ' +
    '[role=radio], [role=checkbox], [role=switch], [role=option], [role=menuitem], [role=menuitemradio], [role=slider]';
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;width:var(--size-hit-touch)';
  host.append(probe);
  const half = probe.getBoundingClientRect().width / 2 - 2; // two pixels less: the centre and the edges fall between pixels
  probe.remove();
  const desc = (e) =>
    e.tagName.toLowerCase() +
    (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '') +
    (e.getAttribute('role') ? '[' + e.getAttribute('role') + ']' : '');
  // what is pressed when the element is tapped: a form field's label, or the element
  // (a task's box in a markdown text is the target itself, in a label or not)
  const ownerOf = (e) => (e.matches('input, textarea, select') && !e.closest('.ui-markdown-view') && e.closest('label')) || e;
  const skip = (e) =>
    !!e.closest('[hidden], dialog:not([open]), [inert]') ||
    !e.checkVisibility() ||
    // the search row's field at rest, and its filters and button while the field is open: not seen, they take no tap
    !!e.closest('.ui-search-row[data-expanded="false"] > .ui-search-bar, .ui-search-row[data-expanded="true"] > :not(.ui-search-bar)') ||
    e.matches(':disabled, [aria-disabled="true"]') ||
    [...e.classList].some((k) => k.startsWith('demo-')) ||
    !e.closest('[class^="ui-"], [class*=" ui-"]') ||
    // a link of running text is not measured, except where a task's box could take its taps
    (e.matches(':is(p, .ui-text, .ui-markdown-view) a[href]') && !e.closest('[data-id="markdown-view"][data-extra]'));
  // a tile's own menu lies on it: what it takes there, its reach too, is on purpose
  const menuOf = (e, by) => !!by && e.matches('.ui-grid-view__tile') && by.closest('.ui-grid-view__menu')?.parentElement === e.parentElement;
  const kinds = new Map([...UI.items.values()].map((it) => [it.id, it.kind || 'component']));
  const out = [];
  for (const sec of host.children) {
    if (kinds.get(sec.dataset.id) !== 'component') continue; // a term's sample illustrates a word, not a part
    const owners = new Set([...sec.querySelectorAll(TARGET)].filter((e) => !skip(e)).map(ownerOf));
    const isTarget = (h) => !!h && [...owners].some((o) => o === h || o.contains(h));
    for (const owner of owners) {
      owner.scrollIntoView({ block: 'center', inline: 'center' });
      const r = owner.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const mine = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === owner || owner.contains(h)); };
      const f = { id: sec.dataset.id + (sec.dataset.extra ? ' (' + sec.dataset.extra + ')' : ''), what: desc(owner), reach: [0, 0, 0, 0], short: [], stolen: false, covered: false, seen: null };
      out.push(f);
      const areas = ['::after', '::before'].map((p) => getComputedStyle(owner, p))
        .filter((o) => o.content !== 'none' && o.position === 'absolute').map((o) => [parseFloat(o.width), parseFloat(o.height)]);
      const area = areas.some((o) => Math.min(...o) >= 2 * half + 2);
      // a link among words needs no finger's size
      f.seen = area || owner.matches(':is(p, .ui-text, .ui-markdown-view) :is(a, label, input)') ? null : [r.width, Math.max(r.height, ...areas.map((o) => o[1]))];
      if (!mine(cx, cy)) {
        const by = document.elementFromPoint(cx, cy);
        f.covered = !isTarget(by);
        if (!f.covered) { f.stolen = true; f.short.push('centre taken by ' + (by ? desc(by) : 'nothing')); }
        continue;
      }
      // the nearest box that clips the part (a phone frame, a scrolling list): past its edge is past the screen's;
      // a box clips at the inside of its border
      let clip = null;
      for (let p = owner.parentElement; p && p !== sec; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (o.overflowX !== 'visible' || o.overflowY !== 'visible') {
          const q = p.getBoundingClientRect();
          const [t, rt, bt, l] = [o.borderTopWidth, o.borderRightWidth, o.borderBottomWidth, o.borderLeftWidth].map(parseFloat);
          clip = { left: q.left + l, top: q.top + t, right: q.right - rt, bottom: q.bottom - bt };
          break;
        }
      }
      const inText = owner.matches('.ui-markdown-view a'); // needs no finger's size, but keeps its own taps
      const outside = (x, y) => !!clip && (x < clip.left || x >= clip.right || y < clip.top || y >= clip.bottom);
      [[-1, 0, 'left'], [1, 0, 'right'], [0, -1, 'up'], [0, 1, 'down']].forEach(([dx, dy, name], i) => {
        let n = 0;
        while (n < half && mine(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
        f.reach[i] = n;
        const x = cx + dx * (n + 1), y = cy + dy * (n + 1);
        const there = document.elementFromPoint(x, y);
        if (n < half && !inText && !isTarget(there) && !outside(x, y)) f.short.push(name + ' (' + (there ? desc(there) : 'nothing') + ')');
      });
      // its own box must stay its own: a quarter in from each side, and just inside each edge, where a neighbour's
      // hit area drawn above it would reach first
      const edge = 1.5;
      for (const [x, y] of [
        [r.left + r.width * 0.25, cy], [r.left + r.width * 0.75, cy], [cx, r.top + r.height * 0.25], [cx, r.top + r.height * 0.75],
        [r.left + edge, cy], [r.right - edge, cy], [cx, r.top + edge], [cx, r.bottom - edge],
      ]) {
        if (mine(x, y)) continue;
        const by = document.elementFromPoint(x, y);
        if (!isTarget(by) || menuOf(owner, by)) continue; // lying under a part of the sample that is not pressed is its layout, not a steal
        // under the other control's own visible box (a card's button over the card's link) the overlap is drawn on
        // purpose; a steal is a point the other one takes with its invisible area only
        // the innermost control that holds the point: a button inside a link card is the thief, not the card
        const holders = [...owners].filter((o) => o === by || o.contains(by));
        const thief = holders.find((o) => !holders.some((h) => h !== o && o.contains(h))).getBoundingClientRect();
        if (x >= thief.left && x < thief.right && y >= thief.top && y < thief.bottom) continue;
        f.stolen = true;
        f.short.push('taken by ' + desc(by));
      }
    }
  }
  const high = Object.entries(heads).map(([k, e]) => [k, e.getBoundingClientRect().height]);
  const rows = [...host.querySelectorAll('.ui-top-tabs[data-place][data-type=underline] > .ui-top-tabs__list')].map((e) => [e.parentElement.dataset.place, e.getBoundingClientRect().height]);
  const menus = [...host.querySelectorAll('.ui-grid-view__menu > .ui-kebab')].map((e) => {
    e.scrollIntoView({ block: 'center' });
    const a = getComputedStyle(e, '::after');
    const cell = e.closest('.ui-grid-view__cell');
    const pic = cell.querySelector('.ui-grid-view__pic').getBoundingClientRect();
    const x = pic.left + pic.width / 2;
    const near = Math.min(x + 8, e.getBoundingClientRect().left) - 1; // a pixel less: the edges fall between pixels
    const free = [x, near].every((at) => document.elementFromPoint(at, pic.top + pic.height / 2)?.closest('.ui-grid-view__tile'));
    const room = cell.getBoundingClientRect().width / 2 >= 2 * (half + 2) + 8;
    return [e.closest('section').dataset.extra, parseFloat(a.width), parseFloat(a.height), room, free];
  });
  // the pictures of a grid on the content's line: how far it scrolls sideways in a holder with the room GridView names
  const rooms = [390, 320].flatMap((wide) => ['m', 's'].flatMap((size) => ['false', 'true'].map((menu) => {
    const box = document.createElement('div');
    box.style.cssText = 'overflow:auto;box-sizing:border-box;width:' + wide + 'px;padding-inline:' + (size === 's' && menu === 'false' ? 0.25 : 0.375) + 'rem';
    box.innerHTML = grid.render({ ...UI.defaults(grid), size, menu, edge: 'picture' });
    host.append(box);
    const over = [size + (menu === 'true' ? ' with menus' : ''), wide, box.scrollWidth - box.clientWidth];
    box.remove();
    return over;
  })));
  // a switch by a text: the room it takes beside its track, and how far a tap reaches across
  const switches = [...host.querySelectorAll('[data-id="switch"]:is([data-extra^="alone"], [data-extra^="after"]) .ui-switch')].map((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(), t = e.querySelector('.ui-switch__track').getBoundingClientRect();
    let n = 0;
    for (let x = r.left - 30; x < r.right + 30; x += 0.25) if (e.contains(document.elementFromPoint(x, r.top + r.height / 2))) n += 0.25;
    return [e.closest('section').dataset.extra, r.width - t.width, n];
  });
  // the month on the grey: what is pressed between two weeks, down the middle of a day, is the day on that side of the line
  const between = [...host.querySelectorAll('[data-id="month-view"][data-extra] .ui-month-view__grid')].map((month) => {
    const days = [...month.children];
    const lost = days.slice(7).flatMap((day, i) => {
      day.scrollIntoView({ block: 'center' });
      const over = days[i].getBoundingClientRect(), r = day.getBoundingClientRect(), out = [];
      const line = r.top + parseFloat(getComputedStyle(day, '::before').top);
      for (let y = over.bottom - 1.25; y < r.top + 1; y += 0.5)
        if (Math.abs(y - line) > 1 && document.elementFromPoint(r.left + r.width / 2, y)?.closest('.ui-month-view__day') !== (y < line ? days[i] : day)) out.push(day.dataset.date);
      return out;
    });
    return [month.closest('section[data-id]').dataset.extra, days.length, new Set(lost).size];
  });
  // the whole area of the back button, a kebab and a task's box, across and down through its middle
  const WHOLE = '[data-id="back-navigation"][data-extra] .ui-back-navigation, [data-id="kebab"] .ui-kebab, [data-id="markdown-view"] input:enabled, [data-extra^="one letter"] [role=tab], [data-extra^="between two buttons, "]:not([data-id="kebab"]) nav :is(a, button:not(.ui-opt))';
  const areas = [...host.querySelectorAll(WHOLE)].filter((e) => e.checkVisibility()).map((e) => {
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect();
    const reach = (dx, dy) => {
      let n = 0;
      while (n < 60 && document.elementFromPoint(r.left + r.width / 2 + dx * (n + 0.25), r.top + r.height / 2 + dy * (n + 0.25)) === e) n += 0.25;
      return n;
    };
    // the area is the button's own; its icon is in the way of the points
    e.querySelectorAll('svg').forEach((icon) => (icon.style.pointerEvents = 'none'));
    const { id, extra } = e.closest('section[data-id]').dataset; // a pane is a section too
    const across = e.matches('nav *') ? Infinity : reach(-1, 0) + reach(1, 0); // a link of a row is as wide as its words
    return [id + (extra ? ' (' + extra + ')' : ''), across, reach(0, -1) + reach(0, 1)];
  });
  const week = host.querySelector('[data-extra="seven"]');
  const spill = week.querySelector('[role=tab]:last-child').getBoundingClientRect().right - week.getBoundingClientRect().right + 16;
  // renderers write a task's box disabled, and the part enables it once the text is drawn: nothing may move then
  const pitch = Object.fromEntries([...host.querySelectorAll('[data-extra="read-only"], [data-extra^="unmarked"]')].map((s) => {
    const [a, b] = [...s.querySelectorAll('li')].map((li) => li.querySelector('input').getBoundingClientRect().top);
    return [s.dataset.extra, b - a];
  }));
  const still = [...host.querySelectorAll('[data-id="markdown-view"][data-extra] .ui-markdown-view[data-tasks="checkable"]')].every((v) => {
    const { height } = v.getBoundingClientRect();
    v.querySelectorAll('input').forEach((box) => (box.disabled = true));
    return v.getBoundingClientRect().height === height;
  });
  // controls whose position a project's CSS took away: how far from its own box each still takes a tap
  const TAKEN = 'main .mine { all: unset } main .kept { position: static }';
  const three = (tag, cls) => '<div style="padding:2rem 0">' + ['가', '나', '다'].map((t) => '<' + tag + (tag === 'a' ? ' href="#"' : '') + ' class="' + cls + '">단추 ' + t + '</' + tag + '>').join(' ') + '</div>';
  const controls = {
    "a project's own button, all: unset": three('button', 'mine'),
    "a project's own button, position: static": three('button', 'kept'),
    'ui-button, all: unset': three('button', 'ui-button mine'),
    'ui-button, position: static': three('button', 'ui-button kept'),
    'ui-link, all: unset': three('a', 'ui-link mine'),
    'ui-link, position: static': three('a', 'ui-link kept'),
  };
  const places = {
    'a frame': (x) => '<div class="ui-app-frame" data-form="phone" data-aside="none" data-rail="false" style="height:16rem"><main class="ui-app-frame__screen">' + x + '</main></div>',
    'a card': (x) => '<article class="ui-card">' + x + '</article>',
    'a box': (x) => '<div class="ui-box">' + x + '</div>',
    'a pane': (x) => '<div class="ui-split-view" data-form="phone" data-show="start" style="height:16rem"><section class="ui-split-view__pane" data-side="start"><div class="ui-split-view__body">' + x + '</div></section></div>',
  };
  const taken = [];
  scrollTo(0, 0);
  for (const [place, wrap] of Object.entries(places)) for (const [what, html] of Object.entries(controls)) {
    host.innerHTML = '<style>' + TAKEN + '</style>' + wrap(html);
    const es = [...host.querySelectorAll('.mine, .kept')];
    const boxes = es.map((e) => [...e.getClientRects()]);
    const own = es.every((e, i) => boxes[i].every((r) => e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))));
    let far = 0;
    for (let y = 1; y < host.getBoundingClientRect().bottom; y += 4) for (let x = 1; x < w; x += 4) {
      const at = document.elementFromPoint(x, y);
      const i = es.findIndex((e) => e.contains(at));
      if (i >= 0) far = Math.max(far, Math.min(...boxes[i].map((r) => Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom))));
    }
    taken.push([what + ', in ' + place, what.startsWith('a project') ? 1 : half + 2, es.length === 3 && own, Math.round(far)]);
  }
  // the same where will-change does nothing: the height of the area with the control's position, and without it
  const inline = ['<a href="#" class="ui-link">글</a>', '<label class="ui-own"><input type="checkbox">글</label>', '<span role="tab" class="ui-own">글</span>'].map((html) => {
    host.innerHTML = '<div style="position:relative;height:8rem">' + html + '</div>';
    const e = host.firstElementChild.firstElementChild;
    const high = () => parseFloat(getComputedStyle(e, '::after').height);
    e.style.setProperty('will-change', 'auto', 'important');
    const kept = high();
    e.style.position = 'static';
    return [e.localName, kept, high()];
  });
  return { half, out, spill, high, rows, menus, switches, rooms, between, areas, pitch, still, taken, inline };
}`;

const b = await launch();
const ctx = await b.newContext({ viewport: { width, height: 844 }, hasTouch: true });
const page = await ctx.newPage();
await page.goto(await served('catalog', '?topic=sys:ui'));
await drawn(page);
const coarse = await page.evaluate("matchMedia('(pointer: coarse)').matches");
if (!coarse) {
  console.log('the page does not see a coarse pointer; nothing measured');
  process.exit(1);
}
if (a['no-rule']) await page.evaluate(call(DROP_RULE));
const {
  half,
  out: found,
  spill,
  high,
  rows,
  menus,
  switches,
  rooms,
  between,
  areas,
  pitch,
  still,
  taken,
  inline,
}: {
  half: number;
  out: Found[];
  spill: number;
  high: [string, number][];
  rows: [string, number][];
  menus: [string, number, number, boolean, boolean][];
  switches: [string, number, number][];
  rooms: [string, number, number][];
  between: [string, number, number][];
  areas: [string, number, number][];
  pitch: Record<string, number>;
  still: boolean;
  taken: [string, number, boolean, number][];
  inline: [string, number, number][];
} = await page.evaluate(call(MEASURE, width));
await b.close();

// nothing measured is no pass: the samples did not draw, or the hit size did not resolve
if (!found.length || !(half > 0)) {
  console.log(`FAIL nothing measured (${found.length} targets, half the hit size ${half}px)`);
  process.exit(1);
}
const keyOf = (f: Found) => `${f.id}|${f.what}`;
// what one sees is a finger's size, or an unseen area is; the two pixels are a field's own edges
const FINGER = 2 * (half + 2);
for (const f of found) {
  if (width < 768 && keyOf(f) in NARROW) f.short = f.short.filter((s) => !/^(left|right) /.test(s));
  // the menu on a small tile leaves the tile its middle: measured by its own rule below
  if (!f.seen || (f.id.startsWith('grid-view (') && f.what === 'button.ui-kebab')) continue;
  const [w, h] = f.seen;
  const wide = width < 768 ? (NARROW[keyOf(f)] ?? FINGER) : FINGER;
  if (Math.min(h - FINGER, w - wide) < -2.1)
    f.short.push(`seen ${Math.round(w)} x ${Math.round(h)}`);
}
const shortOf = (f: Found) =>
  !f.covered && !SMALL.has(keyOf(f)) && (f.short.length > 0 || f.stolen);
// a target whose taps a neighbour takes fails even when it waits: waiting is for one too small, not one robbed
const bad = found.filter(
  (f) => (f.stolen && !SMALL.has(keyOf(f))) || (shortOf(f) && !(keyOf(f) in WAITING)),
);
const waiting = found.filter((f) => !f.stolen && shortOf(f) && keyOf(f) in WAITING);
const healed = Object.keys(WAITING).filter(
  (k) =>
    found.some((f) => keyOf(f) === k) &&
    !waiting.some((f) => keyOf(f) === k) &&
    !found.some((f) => keyOf(f) === k && f.stolen), // a robbed one is reported as such
);
const stale = [...Object.keys(WAITING), ...SMALL, ...Object.keys(NARROW)].filter(
  (k) => !found.some((f) => keyOf(f) === k),
);
const covered = found.filter((f) => f.covered);
if (a.list)
  for (const f of found)
    console.log(
      `${f.id}\t${f.what}\t${f.reach.join(' ')}${f.covered ? '\tcentre under another element' : ''}${f.short.length ? `\t${f.short.join(', ')}` : ''}${f.stolen ? '\tstolen' : ''}`,
    );
const count = (g: string) =>
  new Set(waiting.filter((f) => WAITING[keyOf(f)] === g).map(keyOf)).size;
console.log(
  `${found.length} targets at ${width}px; ${found.filter(shortOf).length} short, of which ${waiting.length} wait (${count('covered')} kinds, covered); ${covered.length} with their centre covered on purpose`,
);
for (const k of healed)
  console.log(`FAIL ${k} now reaches a finger's size: take it out of WAITING`);
for (const k of stale)
  console.log(`FAIL ${k} is in a list of this check but no sample has it: take it out`);
const by = new Map<string, Found[]>();
for (const f of bad) by.set(keyOf(f), [...(by.get(keyOf(f)) ?? []), f]);
for (const [k, v] of by)
  console.log(
    `FAIL ${k} x${v.length}: ${[...new Set(v.flatMap((f) => f.short))].join(', ')} (reach ${v[0]!.reach.join(' ')})`,
  );
// a menu alone hangs out of the title's line: the head is as high as the one without an action
const bare = high.find(([k]) => k === 'below, no action')![1];
const tall = high.filter(([k, h]) => k.includes('a menu alone') && Math.abs(h - bare) > 0.5);
for (const [k, h] of tall)
  console.log(`FAIL page-header (${k}) is ${h}px high, without the menu ${bare}px`);
const thin = [
  ...rows
    .filter(([, h]) => h < 2 * (half + 2) - 0.5)
    .map(([k, h]) => `top-tabs (${k}) is ${h}px high, lower than a finger`),
  ...found
    .filter((f) => f.id.startsWith('grid-view (') && f.what === 'button.ui-kebab')
    .filter((f) => f.reach[1] < half || f.reach[2] < half)
    .map((f) => `${f.id}: the menu reaches ${f.reach.join(' ')}`),
  ...menus
    .filter(([, w, h, room]) => room && !(Math.min(w, h) >= 2 * (half + 2) - 0.5))
    .map(([k, w, h]) => `grid-view (${k}): the menu's area is ${w} x ${h}`),
  ...menus
    .filter(([, , , , free]) => !free)
    .map(([k]) => `grid-view (${k}): the menu takes the middle of its tile's picture`),
  ...switches
    .filter(([, spare, across]) => Math.abs(spare) > 0.1 || across < 2 * (half + 2) - 0.5)
    .map(
      ([k, spare, across]) =>
        `switch (${k}): ${spare}px empty beside it, pressed ${across}px across`,
    ),
  ...rooms
    .filter(([, , over]) => over)
    .map(([k, w, over]) => `grid-view on the content's line, size ${k}: scrolls ${over}px at ${w}`),
  ...between
    .filter(([, days, lost]) => days < 28 || lost)
    .map(
      ([k, days, lost]) => `month-view (${k}): the gap over ${lost} of ${days} days is not theirs`,
    ),
];
// half a pixel less: the points fall between pixels, a quarter at either end
for (const [place, w, h] of areas)
  if (Math.min(w, h) < 2 * (half + 2) - 0.5)
    thin.push(`${place} is pressed at ${w} x ${h}px, less than a finger`);
if (spill > 0.5)
  thin.push(`top-tabs: seven tabs of one letter reach ${spill}px out of their place`);
if (!still) thin.push('markdown-view: the tasks move when their boxes are enabled');
if (pitch['unmarked, locked'] !== pitch['read-only'] || !(pitch.unmarked! >= 2 * (half + 2)))
  thin.push(`markdown-view without data-tasks: its tasks stand apart ${JSON.stringify(pitch)}`);
for (const [what, most, own, far] of taken) {
  if (!own) thin.push(`${what}: another control takes the middle of one`);
  if (far > most) thin.push(`${what}: a tap ${far}px from its own box is still its own`);
}
for (const [what, kept, shut] of inline) {
  if (Math.abs(kept - 2 * (half + 2)) > 1)
    thin.push(`inline ${what} without will-change: its area is ${kept}px high, not a finger`);
  if (shut !== 0)
    thin.push(`inline ${what} without a position too: its area is ${shut}px high, not 0`);
}
if (a.list) for (const [place, w, h] of areas) console.log(`${place}: ${w} x ${h}`);
for (const line of new Set(thin)) console.log(`FAIL ${line}`);
if (areas.length !== WHOLE) console.log(`FAIL ${areas.length} whole areas measured, not ${WHOLE}`);
if (taken.length !== 24) console.log(`FAIL ${taken.length} rows of own controls measured, not 24`);
if (between.length !== 2) console.log(`FAIL ${between.length} months on the grey measured, not 2`);
if (switches.length !== 3)
  console.log(`FAIL ${switches.length} switches by a text measured, not 3`);
if (rows.length !== 4) console.log(`FAIL ${rows.length} placed tab rows measured, not 4`);
if (
  !by.size &&
  !healed.length &&
  !stale.length &&
  !tall.length &&
  !thin.length &&
  switches.length === 3 &&
  rows.length === 4 &&
  between.length === 2 &&
  areas.length === WHOLE &&
  taken.length === 24
) {
  console.log('OK');
  process.exit(0);
}
console.log(`${by.size + healed.length + stale.length + tall.length + thin.length} problem(s)`);
process.exit(1);
