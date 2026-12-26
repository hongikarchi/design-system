// How parts look on a phone, in the served catalogue and a deck, both opened with touch. Four things:
// 1. A tapped item keeps :hover until the next tap elsewhere, and looks as at rest all the same once the finger is
//    lifted (#441, #488): the button, the heads, the card, and each part where one of several items is chosen, whose
//    hover look can be taken for that mark; and what is pressed in a deck, opened from disk (#502). The parts do not
//    answer the tap here, so it chooses nothing. That no other part forgets the rule is lint-look.ts's to see.
// 2. A part that may be a link looks the same as a link and as a button (#442, #460).
// 3. A date or time field is a grid, since in a block box WebKit draws its text at the top (#446). This browser draws
//    it in the middle either way, so only the value is held here; and that a project's own class still hides the field.
// 4. In the bottom bar of a grey app frame the current place is told by its ink alone: in both themes it differs from the
//    quiet ones by 3:1, and those keep 4.5:1 on what the bar stands on, the grey or an opened sheet.
//   node scripts/check/touch-look.ts
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright';
import { launch, ROOT } from './edge.ts';
import { page as served } from './served.ts';
import { checks, drawn, settled } from './wait.ts';

/** What is tapped: the item's id, the element, and props other than the defaults. */
const PARTS: [string, string, Record<string, string>?][] = [
  ['button', '.ui-button'],
  ['button', '.ui-button', { variant: 'primary' }],
  ['card', '.ui-card'],
  ['table', '.ui-table th button'],
  ['grouped-list', 'button.ui-grouped-list__head'],
  ['list', '.ui-list__row'],
  ['table', '.ui-table tbody tr'],
  ['table', '.ui-table tbody tr', { pin: 'first' }],
  ['filter-chips', '.ui-chip'],
  ['status-count', '.ui-status-count'],
  ['status-count', '.ui-status-count', { look: 'quiet' }],
  ['select', '.ui-opt', { expanded: 'true' }],
  ['command-palette', '.ui-opt'],
  ['search-scope', '.ui-search-scope__tabs [role=radio]'],
  ['inline-calendar', '.ui-inline-calendar__day'],
  ['active-indicator', '.ui-active-indicator [role=tab]'],
  ['tab-bar', '.ui-tab-bar__item'],
  ['side-nav', '.ui-side-nav__item'],
  ['top-tabs', '.ui-top-tabs [role=tab]'],
  ['pagination', '.ui-pagination__page'],
  ['list-view', '.ui-list-view__row'],
  ['grid-view', '.ui-grid-view__tile'],
  ['tree-view', '.ui-tree-view__row'],
  ['grouped-list', '.ui-grouped-list__row'],
  ['grouped-list', '.ui-grouped-list__check', { 'has-check': 'true' }],
  ['timeline', '.ui-timeline__row', { row: 'button' }],
  ['thumbs-rating', '.ui-thumbs-rating__btn'],
  ['emoji-reactions', '.ui-emoji-reactions__chip'],
  ['nps-scale', '.ui-nps-scale__n'],
  ['rating-distribution', '.ui-rating-distribution__row'],
  ['git-graph', '.ui-git-graph__row'],
  ['bento-style', '.ui-bento-style__tile'],
  ['gnb', '.ui-gnb__item'],
  ['sub-navigation', '.ui-sub-navigation__item'],
  ['setup-checklist', '.ui-setup-checklist__row'],
  ['template-picker', '.ui-template-picker__card'],
  ['option-picker', '.ui-option-picker [role=radio]'],
  ['payment-method', '.ui-payment-method'],
  ['response-feedback', '.ui-response-feedback__btn'],
  ['citations', ':is(.ui-citations__mark, .ui-citations__chip)'],
  ['citations', '.ui-citations__list li'],
];

/** What is pressed in a deck: the page of DECK it is on, and the element. */
const TURNS: [string, string][] = [
  ['text', ".layout-steps__item[data-state='done']"],
  ['text', '.layout-steps__item:not([data-state])'],
  ['text', ".layout-nav[data-dir='back']"],
  ['text', 'button.layout-card'],
  ['schedule', '.layout-schedule__line > button'],
  ['graph', '.layout-lane-graph__phase-name'],
  ['text', '.layout-viewer__turn'], // last: the opened picture stands over every page
];

/** Parts that may be a link as well: their press leads somewhere. */
const LINKS: [string, string][] = [
  ['back-navigation', '.ui-back-navigation'],
  ['list', '.ui-list__row'],
  ['list-view', '.ui-list-view__row'],
  ['grid-view', '.ui-grid-view__tile'],
  ['tree-view', '.ui-tree-view__row'],
  ['page-preview', '.ui-page-preview'],
  ['floating-action-button', '.ui-floating-action-button'],
  ['scroll-cue', '.ui-scroll-cue'],
  ['tab-bar', '.ui-tab-bar__item'],
  ['side-nav', '.ui-side-nav__item'],
  ['grouped-list', '.ui-grouped-list__row'],
  ['export-menu', '.ui-opt'],
  ['git-graph', '.ui-git-graph__row'],
  ['share-sheet', '.ui-share-sheet__target'],
  ['recent-searches', '.ui-recent-searches__term'],
  ['suggested-searches', '.ui-suggested-searches__term'],
  ['chip', '.ui-chip'],
  ['setup-checklist', '.ui-setup-checklist__row'],
  ['bento-grid', '.ui-bento-grid__tile'],
  ['bento-style', '.ui-bento-style__tile'],
  ['template-picker', '.ui-template-picker__card'],
  ['suggested-prompts', '.ui-suggested-prompts__item'],
];

/* in the page: one sample at a time in a box of its own, and what its parts look like */
const SETUP = `(() => {
  const host = document.createElement('main');
  host.style.cssText = 'position:fixed;inset:0;overflow:auto;padding:4rem 1rem;z-index:2147483647;background:var(--color-ground)';
  for (const type of ['pointerdown', 'click'])
    host.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); }, true); // no behaviour of the part answers
  const still = document.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important } .project-hides { display: none }';
  document.head.append(still);
  document.body.append(host);
  const CHOSEN = '[aria-current], [aria-selected=true], [aria-checked=true], [aria-pressed=true], [data-active=true], [data-on], [data-state=selected], [data-step-state=current] > *';
  const look = (e, boxes = ['', '::before', '::after']) => [e, ...e.querySelectorAll('*')].flatMap((x) => boxes.map((pseudo) => {
    const s = getComputedStyle(x, pseudo);
    return Object.fromEntries([...s].map((k) => [k, s.getPropertyValue(k)]));
  }));
  const changed = (a, b) => [...new Set(a.flatMap((x, i) => Object.keys(x).filter((k) => x[k] !== b[i]?.[k])))];
  let item, rest;
  const take = (what) => {
    item = [...host.querySelectorAll(what)].filter((e) => !e.matches(CHOSEN + ', :disabled, [aria-disabled=true]')).find((e) => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      return r.width && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    if (!item) return null;
    item.scrollIntoView({ block: 'center' });
    rest = look(item);
    const r = item.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  window.touchLook = {
    draw(id, what, props) {
      const it = UI.items.get(id);
      const p = { ...UI.defaults(it), ...props };
      host.innerHTML = '';
      for (const html of [it.render && (() => it.render(p)), it.stage && (() => it.stage(p))]) {
        if (!html) continue;
        host.innerHTML = html();
        for (const d of host.querySelectorAll('dialog')) d.setAttribute('open', '');
        const at = take(what);
        if (at) return at;
      }
      return null;
    },
    turn(id, what) {
      for (const cell of host.querySelectorAll('.layout-deck__cell')) {
        cell.toggleAttribute('inert', cell.id !== id);
        cell.dataset.state = cell.id === id ? 'current' : '';
      }
      const viewer = host.querySelector('.layout-viewer');
      viewer.hidden = !what.includes('viewer');
      viewer.dataset.count = 2;
      return take(what);
    },
    lifted: () => item.matches(':hover') && !item.matches(':active'),
    changed: () => changed(rest, look(item)),
    asLink(id, what) {
      const it = UI.items.get(id);
      host.innerHTML = (it.render ?? it.stage)(UI.defaults(it));
      const b = host.querySelector(what);
      const seen = ['', '::before']; // the ::after is the unseen press area, shut on a link higher than a finger (ui.css, "touch")
      const button = look(b, seen);
      const a = document.createElement('a');
      for (const { name, value } of b.attributes) if (name !== 'type') a.setAttribute(name, value);
      a.setAttribute('href', '#');
      a.append(...b.childNodes);
      b.replaceWith(a);
      return changed(button, look(a, seen)).filter((k) => !/^(appearance|background-position|cursor)$/.test(k));
    },
    bar(theme, sheet) {
      const root = document.documentElement;
      const was = root.dataset.theme;
      root.dataset.theme = theme;
      const it = UI.items.get('app-frame');
      host.innerHTML = it.render({ ...UI.defaults(it), form: 'phone', ground: 'recessed', sheet });
      const draw = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const light = (colour) => {
        draw.fillStyle = colour;
        draw.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...draw.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const apart = (x, y) => Math.floor(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100;
      const bar = '.ui-app-frame__tab-bar .ui-tab-bar__item';
      const [current, quiet] = [bar + '[aria-current]', bar + ':not([aria-current])'].map((q) => light(getComputedStyle(host.querySelector(q)).color));
      const under = light(getComputedStyle(host.querySelector('.ui-app-frame')).backgroundColor);
      root.dataset.theme = was ?? '';
      return [apart(current, quiet), apart(quiet, under)];
    },
    dates: () => ['date', 'time', 'datetime-local', 'month', 'week', 'text'].map((type) => {
      host.innerHTML = ['', ' project-hides'].map((c) => '<input class="ui-input' + c + '" type="' + type + '">').join('');
      return [type, ...[...host.children].map((e) => getComputedStyle(e).display)].join(' ');
    }),
  };
  return matchMedia('(hover: none) and (pointer: coarse)').matches;
})()`;

/* a deck with everything in it that is pressed, on the page of a deck that is opened from disk */
const DECK = `(() => {
  const { words } = Layout.h;
  const text = { title: words.title, lead: words.lead };
  Layout.deck(document.querySelector('main').appendChild(document.createElement('div')), [
    { id: 'first', name: '첫 쪽', group: '하나', template: 'statement' },
    { id: 'text', name: '한 문장', group: '하나', template: 'statement' },
    { id: 'schedule', name: '일정', group: '둘', template: 'schedule', slots: { ...text, schedule: {
      cols: 4, months: ['1월', '2월', '3월', '4월'], rows: [{ name: '설계', bars: [{ a: 0, n: 2, name: '단계' }], lines: [{ x: 3, name: '보고', go: 'first' }] }] } } },
    { id: 'graph', name: '그래프', group: '둘', template: 'schedule', slots: { ...text, graph: {
      first: '2027-01-01', month: '월', lanes: [{ key: 'a', name: '갈래' }], phases: [{ from: '01.01', to: '01.08', name: '시기', go: 'first' }],
      events: [{ date: '01.02', lane: 'a', weight: 1, label: '시작' }, { date: '01.08', lane: 'a', kind: 'head', weight: 1, label: '끝' }] } } },
  ], { frame: 'wide' });
  document.querySelector('#text .layout-body').insertAdjacentHTML('beforeend',
    '<button type="button" class="layout-card"><span class="layout-card__no">01</span><b class="layout-card__name">카드</b></button>');
})()`;

type At = { x: number; y: number } | null;
interface Look {
  draw(id: string, what: string, props?: Record<string, string>): At;
  turn(id: string, what: string): At;
  lifted(): boolean;
  changed(): string[];
  asLink(id: string, what: string): string[];
  bar(theme: string, sheet: string): [number, number];
  dates(): string[];
}
declare const touchLook: Look;

const b = await launch();
const ctx = await b.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const page = await ctx.newPage();
await page.goto(await served('catalog'));
await drawn(page);
const c = checks();
const but = (other: string[]) => (other.length ? `, but for ${other.join(', ')}` : '');
/** Taps what `take` has found, and sees it as at rest once the finger is lifted. */
async function tap(on: Page, name: string, at: At): Promise<void> {
  if (!at) return c.ok(false, `${name}: an item that is not chosen is on the screen`);
  await on.touchscreen.tap(at.x, at.y);
  await c.ok(() => on.evaluate(() => touchLook.lifted()), `${name}: still hovered after the tap`);
  const other = await on.evaluate(() => touchLook.changed());
  await c.ok(!other.length, `${name}: looks as at rest after the tap${but(other)}`);
}
await c.ok(await page.evaluate(SETUP), 'the page is a phone: no hover, a coarse pointer');
for (const [id, what, props] of PARTS) {
  const name = `${id} ${what}${props ? ' ' + JSON.stringify(props) : ''}`;
  const at = await page.evaluate(([i, w, p]) => touchLook.draw(i, w, p), [
    id,
    what,
    props,
  ] as const);
  await tap(page, name, at);
}
const deck = await ctx.newPage();
await deck.setViewportSize({ width: 1180, height: 820 }); // a tablet: a deck's page is small on a phone
await deck.goto(pathToFileURL(path.join(ROOT, 'scripts/pack/sample-deck.html')).href);
await deck.addStyleTag({ path: path.join(ROOT, 'src/lib/layout/schedule.css') }); // the sample deck has no schedule of its own
await deck.evaluate(SETUP);
await deck.evaluate(DECK);
await settled(deck);
for (const [id, what] of TURNS)
  await tap(
    deck,
    `a deck, ${what}`,
    await deck.evaluate(([i, w]) => touchLook.turn(i, w), [id, what] as const),
  );
for (const [id, what] of LINKS) {
  const other = await page.evaluate(([i, w]) => touchLook.asLink(i, w), [id, what] as const);
  await c.ok(!other.length, `${id}: a link looks as the button${but(other)}`);
}
for (const theme of ['default', 'dark'])
  for (const sheet of ['none', 'screen']) {
    const [current, under] = await page.evaluate(([t, s]) => touchLook.bar(t, s), [
      theme,
      sheet,
    ] as const);
    await c.ok(
      current >= 3 && under >= 4.5,
      `the bottom bar ${sheet === 'none' ? 'on the grey' : 'with an open sheet'}, ${theme}: the current place ${current} from a quiet one, that ${under} from what it stands on`,
    );
  }
const dates = (await page.evaluate(() => touchLook.dates())).join(', ');
await c.ok(
  dates ===
    'date grid none, time grid none, datetime-local grid none, month grid none, week grid none, text block none',
  `a date or time field is a grid, and a project's own class hides it: ${dates}`,
);
await b.close();
process.exit(c.end() ? 0 : 1);
