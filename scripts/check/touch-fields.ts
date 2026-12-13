// Under a finger (pointer: coarse) every field one types into is set at 16px or more (--type-input-touch), since
// iOS Safari zooms the page into a smaller field when it takes the focus. The served catalogue (which loads every
// topic's stylesheet) is opened as a phone, with touch; every UI item is drawn off screen with its defaults, each
// single-prop variant and its stage, and each field that takes typing is measured: an input of a typed kind, a
// textarea, a select, or an element one edits. A disabled or read-only field takes no typing and is left out.
//   node scripts/check/touch-fields.ts
import { launch } from './edge.ts';
import { page as served } from './served.ts';

const MEASURE = `(() => {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const least = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-input-touch'));
  const host = document.createElement('div');
  host.style.cssText = 'position: absolute; left: -10000px; top: 0; width: 390px';
  document.body.append(host);
  const typed = 'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden],' +
    ' [type=button], [type=submit], [type=reset], [type=image]), textarea, select, [contenteditable]:not([contenteditable=false])';
  const small = new Map();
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
      try { box.innerHTML = html(); } catch { continue; }
      host.append(box);
      for (const f of box.querySelectorAll(typed)) {
        if (f.disabled || f.readOnly || f.closest('[inert], fieldset[disabled]')) continue;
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
  return { coarse, least, fields, small: [...small].map(([k, v]) => k + '  (' + [...new Set(v)].slice(0, 4).join(', ') + ')') };
})()`;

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
await page.waitForTimeout(700);
const r = (await page.evaluate(MEASURE)) as {
  coarse: boolean;
  least: number;
  fields: number;
  small: string[];
};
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
console.log(`typed fields measured under touch: ${r.fields}, least size ${r.least}px`);
if (r.small.length) {
  console.log(`below it (${r.small.length}):`);
  for (const s of r.small) console.log('   ', s);
  problems += r.small.length;
}
console.log(problems ? `${problems} problem(s)` : 'OK');
process.exit(problems ? 1 : 0);
