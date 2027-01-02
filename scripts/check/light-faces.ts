// The light faces of the charts (--figure-light, issue #829), in five looks, in every chart filled by a category:
//   each mark has the theme's own face of its category, and its swatch the same; its edge is a line of 1px or more that
//   stands out at 3:1 from the face and from the panel, so two faces side by side are parted without a pattern
//   the words on a face read at 4.5:1; what says no category is drawn as without it
//   asked for by the theme, by an element round it or by one chart; high contrast draws as without it
//
// node scripts/check/light-faces.ts        (about 10 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks } from './wait.ts';

const file = await bundled(`
import './src/tokens/tokens.css';
import './src/lib/ui/ui.css';
import './src/lib/ui/topics/basics.css';
import './src/lib/ui/topics/indicators.css';
import './src/lib/ui/topics/charts.css';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';
const all = (s, of = document) => [...of.querySelectorAll(s)];
const given = {
  'mini-chart': [{ category: '6' }, { category: '11', form: 'bars' }, { category: '8', form: 'squares' }],
  'stacked-areas': [{ parts: '6' }],
  'share-tiles': [{ parts: '14' }],
  'split-bar': [{ category: 'true' }],
  'column-chart': [{ series: '3' }],
  'rank-bars': [{ category: '5' }],
};
/* what says no category: a switch for light faces leaves it as it is */
const plain = { 'mini-chart': [{ form: 'bars' }], 'split-bar': [{}], 'column-chart': [{}], 'rank-bars': [{}], 'seat-squares': [{}], 'waterfall-chart': [{}], 'swing-bars': [{}] };
window.show = (theme, which = 'given', own = false) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.innerHTML = Object.entries(which === 'given' ? given : plain).flatMap(([id, list]) => list.map((p) => {
    const item = UI.items[id] ?? UI.topics.flatMap((t) => t.items).find((i) => i.id === id);
    const first = Object.fromEntries(Object.entries(item.props).map(([k, v]) => [k, v[0]]));
    return '<section data-of="' + id + ' ' + JSON.stringify(p).replaceAll('"', '') + '">' + item.render({ ...first, ...p, ...(own && { light: 'true' }) }) + '</section>';
  })).join('');
};
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const rgb = (c) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
const near = (a, b) => rgb(a).every((v, i) => Math.abs(v - rgb(b)[i]) <= 1);
const light = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const MARKS = '.ui-stacked-areas__area, .ui-stacked-areas__swatch, .ui-share-tiles__tile, .ui-share-tiles__sign:not([data-marked]), .ui-split-bar__part, .ui-split-bar__swatch, .ui-column-chart__part, .ui-column-chart__swatch, .ui-rank-bars__bar, .ui-mini-chart__bars > i:not([data-now], [data-unknown]), .ui-mini-chart__squares > i[data-on]';
/* a length or a colour a theme has, as the browser reckons it where the chart stands */
const role = (name, of) => { const i = document.createElement('i'); i.style.backgroundColor = 'var(' + name + ')'; of.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; };
window.faults = () => {
  const out = [];
  for (const s of all('section')) {
    const surface = role('--color-surface', s), marks = all(MARKS, s).filter((e) => (e.closest('[data-category]')?.dataset.category ?? 'rest') !== 'rest');
    const say = (what) => out.push(s.dataset.of + ': ' + what);
    if (!marks.length && !s.querySelector('.ui-mini-chart__ground')) say('nothing to see');
    for (const e of marks) {
      const n = e.closest('[data-category]').dataset.category, bar = e.matches('.ui-mini-chart__bars > i');
      const c = getComputedStyle(e, bar ? '::before' : undefined), face = role('--color-category-' + n + '-face', s);
      if (!near(c.backgroundColor, face)) say(e.className + ' ' + n + ' is ' + c.backgroundColor + ', its face ' + face);
      let edge = [c.borderLeftColor, parseFloat(c.borderLeftWidth)];
      if (e.matches('.ui-stacked-areas__area')) { const line = getComputedStyle(s.querySelector('.ui-stacked-areas__edge')); edge = [line.stroke, parseFloat(line.strokeWidth)]; }
      if (e.matches('.ui-split-bar__part:first-child')) { const b = getComputedStyle(e.parentElement); edge = [b.borderLeftColor, parseFloat(b.borderLeftWidth)]; }
      if (edge[1] < 1 || contrast(edge[0], face) < 3 || contrast(edge[0], surface) < 3) say('edge ' + edge + ' of ' + e.className + ' ' + n);
      if (e.matches('.ui-share-tiles__tile, .ui-share-tiles__sign') && c.color !== 'rgba(0, 0, 0, 0)' && contrast(c.color, c.backgroundColor) < 4.5) say('words on ' + n);
    }
    const ground = s.querySelector('.ui-mini-chart__ground');
    if (ground && !near(getComputedStyle(ground).fill, role('--color-category-' + ground.closest('[data-category]').dataset.category + '-face', s))) say('the ground under the line');
    if (ground && contrast(getComputedStyle(s.querySelector('.ui-mini-chart__line')).stroke, surface) < 3) say('the line');
  }
  return out;
};
/* all that is drawn, in the browser's own values */
window.drawn = () => all('section *').flatMap((e) => [undefined, '::before', '::after'].map((p) => { const c = getComputedStyle(e, p); return [rgb(c.backgroundColor), c.backgroundImage === 'none' ? '' : 'image', c.borderLeftWidth, c.borderTopWidth, rgb(c.borderLeftColor), rgb(c.fill), rgb(c.stroke), c.strokeWidth, rgb(c.color), c.opacity].join(); })).join('|');
`);

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1160, height: 900 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><html lang="ko"><meta charset="utf-8"><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const ask = <T>(what: string) => pg.evaluate(what) as Promise<T>;
const set = (on: string, n: number | null) =>
  ask(`document.querySelector('${on}').style.setProperty('--figure-light', ${n})`);

for (const look of ['default', 'dark', 'neobrutalism', 'bento', 'sample']) {
  await ask(`show('${look}', 'plain')`);
  const before = await ask('drawn()');
  await set('html', 1);
  await ok((await ask('drawn()')) === before, `${look}: what says no category stays as it is`);
  await ask(`show('${look}')`);
  const faults = await ask<string[]>('faults()');
  await ok(
    !faults.length,
    `${look}: faces, their edges and words ${faults.slice(0, 4).join('; ')}`,
  );
  await set('html', null);
}
await ask("show('default')");
await ok((await ask<string[]>('faults()')).length > 5, 'full colours when nothing is asked');
await set('#app', 1);
await ok(!(await ask<string[]>('faults()')).length, 'asked for by an element round them');
await set('#app', null);
await ask("show('default', 'given', true)");
const own = await ask<string[]>('faults()');
await ok(
  own.every((f) => f.startsWith('rank-bars')),
  'asked for by one chart',
);

await pg.emulateMedia({ forcedColors: 'active' });
await ask("show('default')");
const forced = await ask('drawn()');
for (const on of ['html', '#app']) {
  await set(on, 1);
  await ok((await ask('drawn()')) === forced, `high contrast draws as without it (${on})`);
  await set(on, null);
}
await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
