// How parts look on a phone, in the served catalogue opened with touch. Three things:
// 1. A tapped item keeps :hover until the next tap elsewhere, and looks as at rest all the same once the finger is
//    lifted (#441, #488): the button, the heads, the card, and each part where one of several items is chosen, whose
//    hover look can be taken for that mark. The parts do not answer the tap here, so it chooses nothing. That no other
//    part forgets the rule is lint-look.ts's to see.
// 2. A part that may be a link looks the same as a link and as a button (#442, #460).
// 3. A date or time field is a grid, since in a block box WebKit draws its text at the top (#446). This browser draws
//    it in the middle either way, so only the value is held here; and that a project's own class still hides the field.
//   node scripts/check/touch-look.ts
import { launch } from './edge.ts';
import { page as served } from './served.ts';
import { checks, drawn } from './wait.ts';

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
  window.touchLook = {
    draw(id, what, props) {
      const it = UI.items.get(id);
      const p = { ...UI.defaults(it), ...props };
      host.innerHTML = '';
      for (const html of [it.render && (() => it.render(p)), it.stage && (() => it.stage(p))]) {
        if (!html) continue;
        host.innerHTML = html();
        for (const d of host.querySelectorAll('dialog')) d.setAttribute('open', '');
        item = [...host.querySelectorAll(what)].filter((e) => !e.matches(CHOSEN + ', :disabled, [aria-disabled=true]')).find((e) => {
          e.scrollIntoView({ block: 'center' });
          const r = e.getBoundingClientRect();
          return r.width && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        });
        if (item) break;
      }
      if (!item) return null;
      item.scrollIntoView({ block: 'center' });
      rest = look(item);
      const r = item.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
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
    dates: () => ['date', 'time', 'datetime-local', 'month', 'week', 'text'].map((type) => {
      host.innerHTML = ['', ' project-hides'].map((c) => '<input class="ui-input' + c + '" type="' + type + '">').join('');
      return [type, ...[...host.children].map((e) => getComputedStyle(e).display)].join(' ');
    }),
  };
  return matchMedia('(hover: none) and (pointer: coarse)').matches;
})()`;

interface Look {
  draw(id: string, what: string, props?: Record<string, string>): { x: number; y: number } | null;
  lifted(): boolean;
  changed(): string[];
  asLink(id: string, what: string): string[];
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
await c.ok(await page.evaluate(SETUP), 'the page is a phone: no hover, a coarse pointer');
for (const [id, what, props] of PARTS) {
  const name = `${id} ${what}${props ? ' ' + JSON.stringify(props) : ''}`;
  const at = await page.evaluate(([i, w, p]) => touchLook.draw(i, w, p), [
    id,
    what,
    props,
  ] as const);
  if (!at) {
    await c.ok(false, `${name}: an item that is not chosen is on the screen`);
    continue;
  }
  await page.touchscreen.tap(at.x, at.y);
  await c.ok(() => page.evaluate(() => touchLook.lifted()), `${name}: still hovered after the tap`);
  const other = await page.evaluate(() => touchLook.changed());
  await c.ok(!other.length, `${name}: looks as at rest after the tap${but(other)}`);
}
for (const [id, what] of LINKS) {
  const other = await page.evaluate(([i, w]) => touchLook.asLink(i, w), [id, what] as const);
  await c.ok(!other.length, `${id}: a link looks as the button${but(other)}`);
}
const dates = (await page.evaluate(() => touchLook.dates())).join(', ');
await c.ok(
  dates ===
    'date grid none, time grid none, datetime-local grid none, month grid none, week grid none, text block none',
  `a date or time field is a grid, and a project's own class hides it: ${dates}`,
);
await b.close();
process.exit(c.end() ? 0 : 1);
