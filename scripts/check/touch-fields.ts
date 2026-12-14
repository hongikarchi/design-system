// Under a finger (pointer: coarse) every field one types into is set at 16px or more (--type-input-touch), since
// iOS Safari zooms the page into a smaller field when it takes the focus. The served catalogue (which loads every
// topic's stylesheet) is opened as a phone, with touch. Every UI item is drawn off screen with its defaults, each
// single-prop variant and its stage, and each field is measured: an input of a typed kind, a textarea, a select, or
// an element one edits; a read-only field too (it still takes the focus), a disabled one not. Then the catalogue
// page's own fields, as loaded and with an item open. Not seen: markup a part's behaviour (UI.part) makes later,
// and combinations of two or more props; neither holds a field of its own today.
//   node scripts/check/touch-fields.ts
import { launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn } from './wait.ts';

const MEASURE = `(() => {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const least = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-input-touch'));
  const host = document.createElement('div');
  host.style.cssText = 'position: absolute; left: -10000px; top: 0; width: 390px';
  document.body.append(host);
  const typed = 'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden],' +
    ' [type=button], [type=submit], [type=reset], [type=image]), textarea, select, [contenteditable]:not([contenteditable=false])';
  const small = new Map();
  const failed = [];
  let fields = 0;
  for (const it of UI.items.values()) {
    if (it.system !== 'ui') continue;
    const shown = [];
    if (it.render) {
      const d = UI.defaults(it);
      shown.push(['', d]);
      for (const [k, vals] of Object.entries(it.props || {}))
        for (const v of vals.slice(1)) shown.push([k + '=' + v, { ...d, [k]: v }]);
    }
    const draw = (p) => it.render(p);
    const all = shown.map(([label, p]) => [label, () => draw(p)]);
    if (it.stage) all.push(['stage', () => it.stage(UI.defaults(it))]);
    for (const [label, html] of all) {
      const box = document.createElement('div');
      try { box.innerHTML = html(); } catch (e) { failed.push(it.id + ' ' + (label || 'default') + ': ' + e.message); continue; }
      host.append(box);
      for (const f of box.querySelectorAll(typed)) {
        if (f.disabled || f.closest('fieldset[disabled]')) continue;
        fields++;
        const size = parseFloat(getComputedStyle(f).fontSize);
        if (size + 0.01 < least) {
          const name = it.topic + ' / ' + it.id + ' ' + (f.className || f.tagName.toLowerCase()) + ' ' + size + 'px';
          small.set(name, (small.get(name) || []).concat(label || 'default'));
        }
      }
      box.remove();
    }
  }
  host.remove();
  return { coarse, least, fields, failed, small: [...small].map(([k, v]) => k + '  (' + [...new Set(v)].slice(0, 4).join(', ') + ')') };
})()`;

/* the catalogue page's own fields (search, the property selects, the values), outside the samples */
const PAGE = `(() => {
  const least = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-input-touch'));
  const typed = 'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden],' +
    ' [type=button], [type=submit], [type=reset], [type=image]), textarea, select';
  const own = [...document.querySelectorAll(typed)].filter((f) => !f.disabled && !f.closest('.cell, .stage, [data-id]'));
  return { fields: own.length, small: own.filter((f) => parseFloat(getComputedStyle(f).fontSize) + 0.01 < least)
    .map((f) => 'catalogue ' + (f.className || f.tagName.toLowerCase()) + ' in .' + (f.parentElement.className || f.parentElement.tagName.toLowerCase()).split(' ')[0] + ' ' + getComputedStyle(f).fontSize)
    .filter((x, i, all) => all.indexOf(x) === i) };
})()`;

/* fewer fields than this means the samples did not draw */
const LEAST_FIELDS = 100;

const b = await launch();
const ctx = await b.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const page = await ctx.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e.message ?? e)));
await page.goto(await served('catalog'));
await drawn(page);
const r = (await page.evaluate(MEASURE)) as {
  coarse: boolean;
  least: number;
  fields: number;
  failed: string[];
  small: string[];
};
const own = { fields: 0, small: [] as string[] };
for (const rest of ['', '?open=button']) {
  if (rest) {
    await page.goto(await served('catalog', rest));
    await drawn(page);
  }
  const o = (await page.evaluate(PAGE)) as { fields: number; small: string[] };
  own.fields += o.fields;
  own.small.push(...o.small.filter((x) => !own.small.includes(x)));
}
await b.close();

let problems = errors.length;
for (const e of errors) console.log('pageerror:', e);
if (!r.coarse) {
  console.log('the page did not take a coarse pointer');
  problems++;
}
if (!(r.least >= 16)) {
  console.log(`--type-input-touch is ${r.least}px, below 16`);
  problems++;
}
console.log(
  `fields measured under touch: ${r.fields} in the parts, ${own.fields} on the catalogue page; least size ${r.least}px`,
);
if (r.fields < LEAST_FIELDS) {
  console.log(
    `only ${r.fields} fields in the parts, fewer than ${LEAST_FIELDS}: the samples did not draw`,
  );
  problems++;
}
for (const [label, list] of [
  ['failed to draw', r.failed],
  ['below it', [...r.small, ...own.small]],
] as [string, string[]][]) {
  if (!list.length) continue;
  console.log(`${label} (${list.length}):`);
  for (const s of list) console.log('   ', s);
  problems += list.length;
}
console.log(problems ? `${problems} problem(s)` : 'OK');
process.exit(problems ? 1 : 0);
