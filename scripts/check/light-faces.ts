// The light faces of the charts (--figure-light, issue #829), in five looks, in every chart filled by a category:
//   each mark has the theme's own face of its category, and its swatch the same; its edge is a line of 1px or more that
//   stands out at 3:1 from the face and from the panel, so two faces side by side are parted without a pattern
//   the edge of a tile is seen all round, over its pattern and the ground of its words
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
  'mini-chart': [{ category: '6' }, { category: '11', form: 'bars' }, { category: '8', form: 'squares' }, { category: 'rest' }, { category: 'rest', form: 'bars' }],
  'stacked-areas': [{ parts: '6' }],
  'share-tiles': [{ parts: '14' }],
  'split-bar': [{ category: 'true' }, { rest: 'true' }],
  'column-chart': [{ series: '3' }, { things: 'weekdays', category: 'true' }],
  'rank-bars': [{ category: '5' }],
  'count-dots': [{ category: 'true' }, { category: 'true', people: '430' }],
  'dot-rows': [{ light: 'true' }, { light: 'true', unknown: 'true' }],
  'share-rings': [{ category: 'true' }, { category: 'true', small: 'true', unknown: 'true' }],
  'dot-map': [{ category: 'true' }, { category: 'true', unsure: 'true' }],
};
/* what says no category: a switch for light faces leaves it as it is */
const plain = { 'mini-chart': [{ form: 'bars' }], 'split-bar': [{}], 'column-chart': [{}, { things: 'weekdays' }], 'count-dots': [{}], 'dot-rows': [{}], 'share-rings': [{}], 'dot-map': [{}, { size: 'true' }], 'rank-bars': [{}], 'seat-squares': [{}], 'waterfall-chart': [{}], 'swing-bars': [{}] };
window.show = (theme, which = 'given', own = false) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.innerHTML = Object.entries(which === 'given' ? given : plain).flatMap(([id, list]) => list.map((p) => {
    const item = UI.items[id] ?? UI.topics.flatMap((t) => t.items).find((i) => i.id === id);
    const first = Object.fromEntries(Object.entries(item.props).map(([k, v]) => [k, v[0]]));
    const html = item.render({ ...first, ...p, ...(own && { light: 'true' }) });
    return '<section data-of="' + id + ' ' + JSON.stringify(p).replaceAll('"', '') + '">' + (own ? html : html.replace(/;?--figure-light:1/, '')) + '</section>';
  })).join('');
};
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const rgb = (c) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
const near = (a, b) => rgb(a).every((v, i) => Math.abs(v - rgb(b)[i]) <= 1);
const light = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const MARKS = '.ui-stacked-areas__area, .ui-stacked-areas__swatch, .ui-share-tiles__tile, .ui-share-tiles__sign:not([data-marked]), .ui-split-bar__part, .ui-split-bar__swatch, .ui-column-chart__part, .ui-column-chart__swatch, .ui-rank-bars__bar, .ui-mini-chart__bars > i:not([data-now], [data-unknown]), .ui-mini-chart__squares > i[data-on], .ui-column-chart__column[data-category]:not([data-mark]), .ui-count-dots__dots:not([data-crossed]) i, .ui-dot-rows__dot:not([data-unknown]), .ui-dot-map__dot:not([data-unsure])';
/* a length or a colour a theme has, as the browser reckons it where the chart stands */
const role = (name, of) => { const i = document.createElement('i'); i.style.backgroundColor = name[0] === '-' ? 'var(' + name + ')' : name; of.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; };
const faceOf = (n, of) => role(n === 'rest' ? 'color-mix(in srgb, var(--color-surface) 60%, var(--color-bar))' : '--color-category-' + n + '-face', of);
window.faults = () => {
  const out = [];
  for (const s of all('section')) {
    const surface = role('--color-surface', s), marks = all(MARKS, s).filter((e) => e.closest('[data-category]'));
    const say = (what) => out.push(s.dataset.of + ': ' + what);
    if (!marks.length && !s.querySelector('.ui-mini-chart__ground, .ui-share-rings__value')) say('nothing to see');
    for (const e of all('.ui-share-rings__ring:not([data-unknown])', s)) {
      const [value, rim] = ['value', 'rim'].map((n) => getComputedStyle(e.querySelector('.ui-share-rings__' + n)));
      const face = role('--color-category-' + e.dataset.category + '-face', s), edge = (parseFloat(rim.strokeWidth) - parseFloat(value.strokeWidth)) / 200 * e.offsetWidth;
      if (!near(value.stroke, face) || !(edge >= 0.99) || contrast(rim.stroke, face) < 3 || contrast(rim.stroke, surface) < 3) say('a ring ' + value.stroke + ' in an edge of ' + edge);
    }
    for (const e of marks) {
      const n = e.closest('[data-category]').dataset.category, bar = e.matches('.ui-mini-chart__bars > i');
      const c = getComputedStyle(e, bar ? '::before' : undefined), face = faceOf(n, s);
      if (!near(c.backgroundColor, face)) say(e.className + ' ' + n + ' is ' + c.backgroundColor + ', its face ' + face);
      let edge = parseFloat(c.borderLeftWidth) ? [c.borderLeftColor, parseFloat(c.borderLeftWidth)] : [c.outlineColor, parseFloat(c.outlineWidth)];
      if (e.matches('.ui-stacked-areas__area')) { const line = getComputedStyle(s.querySelector('.ui-stacked-areas__edge')); edge = [line.stroke, parseFloat(line.strokeWidth)]; }
      if (e.matches('.ui-split-bar__part:first-child')) { const b = getComputedStyle(e.parentElement); edge = [b.borderLeftColor, parseFloat(b.borderLeftWidth)]; }
      if (edge[1] < 1 || contrast(edge[0], face) < 3 || contrast(edge[0], surface) < 3) say('edge ' + edge + ' of ' + e.className + ' ' + n);
      if (e.matches('.ui-share-tiles__tile, .ui-share-tiles__sign') && c.color !== 'rgba(0, 0, 0, 0)' && contrast(c.color, c.backgroundColor) < 4.5) say('words on ' + n);
    }
    for (const e of all('.ui-share-tiles [data-category="rest"]', s)) { const c = getComputedStyle(e); if (rgb(c.backgroundColor)[3] < 255 || contrast(c.color, c.backgroundColor) < 4.5) say('words on the rest'); }
    const ground = s.querySelector('.ui-mini-chart__ground');
    if (ground && !near(getComputedStyle(ground).fill, faceOf(ground.closest('[data-category]').dataset.category, s))) say('the ground under the line');
    if (ground && contrast(getComputedStyle(s.querySelector('.ui-mini-chart__line')).stroke, surface) < 3) say('the line');
  }
  return out;
};
/* where the edge of a tile is not seen in its picture: the middle of each side against the face just inside its corner */
window.openSides = async (url) => {
  const i = new Image(); i.src = url; await i.decode();
  const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0);
  const at = (x, y) => 'rgb(' + [...c.getImageData(x, y, 1, 1).data].slice(0, 3) + ')', [w, h] = [i.width, i.height], face = at(8, 4);
  return Object.entries({ top: [0, 1, 2].map((k) => [w >> 1, k]), left: [0, 1, 2].map((k) => [k, h >> 1]), right: [1, 2, 3].map((k) => [w - k, 20]), bottom: [1, 2, 3].map((k) => [w >> 1, h - k]) })
    .filter(([, points]) => Math.max(...points.map(([x, y]) => contrast(at(x, y), face))) < 3).map(([side]) => side);
};
/* all that is drawn, in the browser's own values */
window.drawn = () => all('section *').flatMap((e) => [undefined, '::before', '::after'].map((p) => { const c = getComputedStyle(e, p); return [rgb(c.backgroundColor), c.backgroundImage === 'none' ? '' : 'image', c.borderLeftWidth, c.borderTopWidth, parseFloat(c.outlineWidth), rgb(c.borderLeftColor), rgb(c.fill), rgb(c.stroke), c.strokeWidth, rgb(c.color), c.opacity].join(); })).join('|');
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
  const tile = await pg.locator('.ui-share-tiles__tile').nth(1).screenshot();
  const open = await ask<string[]>(`openSides('data:image/png;base64,${tile.toString('base64')}')`);
  await ok(!open.length, `${look}: the edge of a tile all round ${open}`);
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
