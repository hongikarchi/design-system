// Measures every tap target of the UI samples at phone width under a coarse pointer (a finger), as ui.css's
// "touch" block gives them a hit area of --size-hit-touch.
//   node scripts/check/touch-targets.ts [--width 390] [--list]
// The samples of the UI system are taken out of the catalogue's cells and laid one under another in a column as
// wide as the phone, so nothing of the catalogue's own panes lies over them. For each target:
// - from its centre, each of the four rays reaches half of --size-hit-touch on the target's own hit area, stops on
//   another target's (two controls side by side share the room between them), or leaves the box that clips the part
//   (a phone frame, a scrolling list: the edge of the screen); a ray that stops on dead space fails;
// - the middle of its own box, and the points halfway from there to each edge, are its own (no neighbour's enlarged
//   hit area takes them).
// Not measured, each for its reason: catalogue frames (a .demo-* class, or no .ui-* part around it), links in running
// text, disabled controls, scroll regions (they take focus, not taps). A target whose centre lies under something else
// on purpose (a row's actions under its sliding face) is listed with --list, not failed. A text input counts its
// label as its own: a tap on the label focuses it. `--list` also prints every target's measured reach.
// Passes when it prints OK.
import { parseArgs } from 'node:util';
import { call, launch } from './edge.ts';
import { page as served } from './served.ts';

const { values: a } = parseArgs({
  options: {
    width: { type: 'string', default: '390' },
    list: { type: 'boolean', default: false },
    // measure without ui.css's touch block, to see where a part stood before it
    'no-rule': { type: 'boolean', default: false },
  },
});
const width = parseInt(a.width, 10);

/** Targets that fall short and wait for #166's follow-up (growing them under a coarse pointer is a change of look, decided
    apart), as `item|target`. The check fails on any other short target, and on one of these once it passes. */
const WAITING: Record<string, 'touching' | 'field' | 'covered'> = {
  // controls that touch their neighbours; ui.css leaves them out (an invisible area would take the next one's taps)
  'list|button.ui-list__row': 'touching',
  'accordion|summary': 'touching',
  'checkbox|label.ui-checkbox': 'touching',
  'radio|label.ui-radio': 'touching',
  'switch|label.ui-switch': 'touching',
  'number-stepper|button': 'touching',
  'recent-searches|button.ui-recent-searches__clear': 'touching',
  'recent-searches|button.ui-recent-searches__term': 'touching',
  'recent-searches|button.ui-recent-searches__remove': 'touching',
  'month-picker|button.ui-inline-calendar__step': 'touching',
  'month-picker|button': 'touching',
  'wheel-picker|span[option]': 'touching',
  'wheel-picker|span.ui-mono[option]': 'touching',
  'inline-calendar|button.ui-inline-calendar__step': 'touching',
  'inline-calendar|button.ui-inline-calendar__day': 'touching',
  'page-dots|button[tab]': 'touching',
  'strikethrough-done|label.ui-strikethrough-done': 'touching',
  'completion-meter|label.ui-strikethrough-done': 'touching',
  'breadcrumb|button.ui-list__row': 'touching',
  'pagination|button.ui-pagination__page': 'touching',
  'pagination|button.ui-pagination__step': 'touching',
  'back-navigation|button.ui-list__row': 'touching',
  'app-frame|button.ui-opt': 'touching',
  'list-view|button.ui-list-view__row': 'touching',
  'kanban-board|button.ui-kanban-board__card': 'touching',
  'tree-view|button.ui-tree-view__row': 'touching',
  'checklist|label.ui-checkbox': 'touching',
  'consent-list|label.ui-checkbox': 'touching',
  'star-rating|button.ui-star-rating__star[radio]': 'touching',
  'rating-distribution|button.ui-rating-distribution__row': 'touching',
  'rating-prompt|button.ui-star-rating__star[radio]': 'touching',
  'hotspot|button.ui-hotspot__dot': 'touching',
  'otp-input|button.ui-forgot-password-link': 'touching',
  'remember-me|label.ui-checkbox': 'touching',
  'forgot-password-link|a.ui-forgot-password-link': 'touching',
  'terms-consent|label.ui-checkbox': 'touching',
  'terms-consent|button.ui-terms-consent__view': 'touching',
  'option-picker|button[radio]': 'touching',
  'cart-item|button': 'touching',
  'price-summary|button': 'touching',
  'checkout-steps|button.ui-checkout-steps__step': 'touching',
  'regenerate|button.ui-regenerate__act': 'touching',
  'response-feedback|button.ui-response-feedback__btn': 'touching',
  // text fields: an <input> or <textarea> carries no ::after and is not inside a <label>
  'slider|input': 'field',
  'number-stepper|input': 'field',
  'color-picker|input.ui-color-picker__value': 'field',
  'search-bar|input.ui-input': 'field',
  'autocomplete|input.ui-input[combobox]': 'field',
  'suggested-searches|input.ui-input': 'field',
  'match-highlight|input.ui-input': 'field',
  'search-scope|input.ui-input': 'field',
  'date-field|input': 'field',
  'copy-link|input.ui-copy-link__url': 'field',
  'invite-field|input.ui-invite-field__input': 'field',
  'photo-attachment|input.ui-input': 'field',
  'login-form|input.ui-input': 'field',
  'password-field|input.ui-input': 'field',
  'password-strength|input.ui-input': 'field',
  'otp-input|input.ui-input': 'field',
  'cart-item|input': 'field',
  'price-summary|input': 'field',
  'coupon-field|input.ui-input': 'field',
  'prompt-input|textarea': 'field',
  'file-attachment|textarea': 'field',
  // the hit area lies under a later box of the same part, or the control clips itself
  'no-filter-results|button.ui-chip': 'covered',
  'breadcrumb|a': 'covered',
  'breadcrumb|button': 'covered',
  'timeline|button.ui-button': 'covered',
  'utility-nav|a': 'covered',
  'sub-navigation|a.ui-sub-navigation__item': 'covered',
  'logo-strip|div.ui-logo-strip__window[button]': 'covered',
  'product-tour|button.ui-button': 'covered',
};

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
  document.body.append(host);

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
  const ownerOf = (e) => (e.matches('input, textarea, select') && e.closest('label')) || e;
  const skip = (e) =>
    !!e.closest('[hidden], dialog:not([open]), [inert]') ||
    !e.checkVisibility() ||
    e.matches(':disabled, [aria-disabled="true"]') ||
    [...e.classList].some((k) => k.startsWith('demo-')) ||
    !e.closest('[class^="ui-"], [class*=" ui-"]') ||
    !!e.closest('p, .ui-text, .ui-markdown-view');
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
      const f = { id: sec.dataset.id, what: desc(owner), reach: [0, 0, 0, 0], short: [], stolen: false, covered: false };
      out.push(f);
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
      const outside = (x, y) => !!clip && (x < clip.left || x >= clip.right || y < clip.top || y >= clip.bottom);
      [[-1, 0, 'left'], [1, 0, 'right'], [0, -1, 'up'], [0, 1, 'down']].forEach(([dx, dy, name], i) => {
        let n = 0;
        while (n < half && mine(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
        f.reach[i] = n;
        const x = cx + dx * (n + 1), y = cy + dy * (n + 1);
        const there = document.elementFromPoint(x, y);
        if (n < half && !isTarget(there) && !outside(x, y)) f.short.push(name + ' (' + (there ? desc(there) : 'nothing') + ')');
      });
      for (const [px, py] of [[0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) {
        const x = r.left + r.width * px, y = r.top + r.height * py;
        if (mine(x, y)) continue;
        const by = document.elementFromPoint(x, y);
        if (!isTarget(by)) continue; // lying under a part of the sample that is not pressed is its layout, not a steal
        f.stolen = true;
        f.short.push('taken by ' + desc(by));
      }
    }
  }
  return out;
}`;

const b = await launch();
const ctx = await b.newContext({ viewport: { width, height: 844 }, hasTouch: true });
const page = await ctx.newPage();
await page.goto(await served('catalog', '?topic=sys:ui'));
await page.waitForTimeout(800);
const coarse = await page.evaluate("matchMedia('(pointer: coarse)').matches");
if (!coarse) {
  console.log('the page does not see a coarse pointer; nothing measured');
  process.exit(1);
}
if (a['no-rule']) await page.evaluate(call(DROP_RULE));
const found: Found[] = await page.evaluate(call(MEASURE, width));
await b.close();

const shortOf = (f: Found) => !f.covered && (f.short.length > 0 || f.stolen);
const keyOf = (f: Found) => `${f.id}|${f.what}`;
const bad = found.filter((f) => shortOf(f) && !(keyOf(f) in WAITING));
const waiting = found.filter((f) => shortOf(f) && keyOf(f) in WAITING);
const healed = Object.keys(WAITING).filter(
  (k) => found.some((f) => keyOf(f) === k) && !waiting.some((f) => keyOf(f) === k),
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
  `${found.length} targets at ${width}px; ${found.filter(shortOf).length} short, of which ${waiting.length} wait (${count('touching')} kinds touching, ${count('field')} fields, ${count('covered')} covered); ${covered.length} with their centre covered on purpose`,
);
for (const k of healed)
  console.log(`FAIL ${k} now reaches a finger's size: take it out of WAITING`);
const by = new Map<string, Found[]>();
for (const f of bad) by.set(keyOf(f), [...(by.get(keyOf(f)) ?? []), f]);
for (const [k, v] of by)
  console.log(
    `FAIL ${k} x${v.length}: ${[...new Set(v.flatMap((f) => f.short))].join(', ')} (reach ${v[0]!.reach.join(' ')})`,
  );
if (!by.size && !healed.length) {
  console.log('OK');
  process.exit(0);
}
console.log(`${by.size + healed.length} problem(s)`);
process.exit(1);
