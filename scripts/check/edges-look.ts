// Every part of the catalogue as the plain markup of public/figma/components.json. In every look (issue #645):
//   the ring of the focus, that of a wrong field too, reaches 3:1 on what it stands on: each thing the keys reach is
//   focused, one after another
// and in the look with edges, `neobrutalism` (issue #642):
//   what is chosen, and the page or the place where one is, is never grey, which reads as switched off
//   the scrollbar beside a panel is told from the panel's black shadow, and from the ground
//   the last line of a list, alone in its place, has no edge: it is not a button
//
// node scripts/check/edges-look.ts        (about 30 s)
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks } from './wait.ts';

const THEME = 'neobrutalism';
/** Drawn otherwise than with an outline, or no control: the band of the slider's thumb is a shadow, the open palette is
    its field, and a sheet that opens takes the focus as a whole. */
const NO_OUTLINE = ['slider', 'command-palette', 'permission-priming'];

const styles = [
  'src/tokens/tokens.css',
  'src/lib/ui/ui.css',
  ...fs
    .readdirSync(path.join(ROOT, 'src/lib/ui/topics'))
    .filter((f) => f.endsWith('.css'))
    .map((f) => `src/lib/ui/topics/${f}`),
];
const built = await build({
  stdin: { contents: styles.map((f) => `import './${f}';`).join('\n'), resolveDir: ROOT },
  bundle: true,
  write: false,
  outdir: ROOT,
  external: ['/fonts/*'],
  logLevel: 'error',
});
const css = built.outputFiles.find((f) => f.path.endsWith('.css'))!.text;
const { components } = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public/figma/components.json'), 'utf8'),
) as { components: { id: string; variants: { html: string }[] }[] };

const b = await launch();
const pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
await pg.setContent(
  `<!doctype html><html data-theme="${THEME}"><div id="app" style="padding: 20px"></div>`,
);
await pg.addStyleTag({
  content:
    css + '*, *::before, *::after { transition: none !important; animation: none !important }',
});
await pg.addScriptTag({
  content: `
const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
const rgba = (c) => { paint.clearRect(0, 0, 1, 1); paint.fillStyle = c; paint.fillRect(0, 0, 1, 1); const d = paint.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
const over = (a, z) => [...[0, 1, 2].map((i) => a[i] * a[3] + z[i] * (1 - a[3])), 1];
const light = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, z) => { const [x, y] = [light(a), light(z)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/* the ground an element shows: its own, or what lies under it */
const ground = (e) => { const all = []; for (; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) all.push(c); if (c[3] >= 1) break; }
  return all.reverse().reduce((under, c) => over(c, under), [255, 255, 255, 1]); };
const drawn = (e) => { const s = getComputedStyle(e); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; };
const put = (html) => { const app = document.querySelector('#app'); app.innerHTML = html; return app; };
/* each thing the keys reach: how far its ring stands off what lies under the ring */
window.rings = (html) => { const app = put(html), seen = [];
  for (const e of app.querySelectorAll('a[href], button, input, textarea, select, summary, [tabindex]')) {
    if (e.disabled || !e.checkVisibility() || e.closest('[data-drop]')) continue;
    e.focus({ focusVisible: true });
    if (document.activeElement !== e) continue;
    let who = null;
    for (let up = e; up && up !== app && !who; up = up.parentElement) if (drawn(up)) who = up;
    who ??= [...e.parentElement.children].find(drawn);
    if (!who) { seen.push([e.className || e.tagName, 0]); continue; }
    const s = getComputedStyle(who), on = ground(parseFloat(s.outlineOffset) < 0 ? who : who.parentElement);
    seen.push([who.className || who.tagName, Math.round(ratio(over(rgba(s.outlineColor), on), on) * 100) / 100]);
  }
  return seen; };
/* chosen things whose ground is a grey between the page's and the ink; a done one's tick is not a choice, nor is today */
window.greys = (html) => [...put(html).querySelectorAll(":is([aria-pressed='true'], [aria-checked='true'], [data-in], [aria-current]:not([aria-current='date'])):not(.ui-grouped-list__check, .ui-done-button)")]
  .filter((e) => { const [r, g, b, a] = rgba(getComputedStyle(e).backgroundColor); return a === 1 && r === g && g === b && r > 32 && r < 255; }).map((e) => e.className || e.tagName);
window.measure = { rgba, ratio, ground };
`,
});

const { ok, end } = checks();
const grey: string[] = [];
for (const theme of ['', 'dark', THEME]) {
  await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  const faint: string[] = [];
  let rings = 0;
  for (const { id, variants } of components)
    for (const { html } of variants) {
      const seen = (await pg.evaluate(`rings(${JSON.stringify(html)})`)) as [string, number][];
      rings += seen.length;
      for (const [who, r] of seen)
        if (r < 3 && !(r === 0 && NO_OUTLINE.includes(id))) faint.push(`${id} ${who}: ${r}`);
      if (theme === THEME)
        for (const who of (await pg.evaluate(`greys(${JSON.stringify(html)})`)) as string[])
          grey.push(`${id} ${who}`);
    }
  const look = theme || 'light';
  await ok(rings > 2000, `${look}, things the keys reach: ${rings}`);
  await ok(
    !faint.length,
    `${look}: the ring of the focus is 3:1 or more ${[...new Set(faint)].join('; ')}`,
  );
}
await ok(!grey.length, `what is chosen is not grey ${[...new Set(grey)].join('; ')}`);

const bar = (await pg.evaluate(`(() => {
  document.querySelector('#app').innerHTML = '<div class="ui-app-frame" data-ground="panels"></div>';
  const e = document.querySelector('.ui-app-frame'), thumb = measure.rgba(/^(.*?\\)|\\S+)/.exec(getComputedStyle(e).scrollbarColor)[1]);
  return [measure.ground(e), measure.rgba('#111111')].map((c) => measure.ratio(thumb, c)); })()`)) as number[];
await ok(
  bar.every((r) => r >= 3),
  `the scrollbar beside a panel stands off the ground and the panel's shadow (${bar.map((r) => r.toFixed(2))})`,
);

const scroll = components.find((c) => c.id === 'infinite-scroll')!.variants.at(-1)!.html;
const edge = (html: string) =>
  pg.evaluate(`(() => { document.querySelector('#app').innerHTML = ${JSON.stringify(html)};
    const s = getComputedStyle(document.querySelector('.ui-infinite-scroll')); return measure.rgba(s.borderTopColor)[3]; })()`);
const list = await edge(scroll);
const alone = await edge(
  scroll.replace(/(<ul class="ui-infinite-scroll__list">)[\s\S]*?(<\/ul>)/, '$1$2'),
);
await ok(
  list === 1 && alone === 0,
  `the last line of a list without its rows has no edge, the list has (${alone}, ${list})`,
);

await b.close();
process.exit(end() ? 0 : 1);
