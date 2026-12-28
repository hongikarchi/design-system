// Every part of the catalogue as the plain markup of public/figma/components.json. In every look (issue #645):
//   the ring of the focus, that of a wrong field too, reaches 3:1 on what it stands on: each thing the keys reach is
//   focused, one after another
// and in the look with edges, `neobrutalism` (issue #642):
//   what is chosen, and the page or the place where one is, is never grey, which reads as switched off
//   the scrollbar beside a panel is told from the panel's black shadow, and from the ground
//   the last line of a list, alone in its place, has no edge: it is not a button
//   a tag of any kind and the track of a linear meter have an edge that shows on the page (issue #649)
//   the chevron of an accordion is as strong as an icon: ink, two pixels
//   a line parts two segments of a segmented control that are not chosen
//   the edge of a status dot is whole on the second line of a list's row, which cuts what hangs out (issue #657)
//   a category colour thinner than 3:1 has the dark edge: a tinted face, the lines and dots of the git graph
// and under a finger a segment takes a press over 44 px, and a row of the side menu and its head that is a button are
// as high, in either look of the menu; a number field without a unit keeps no room for one;
// the line of a timeline runs on beside what is opened under an entry; four figures stay on one line in a narrow
// box when the row says so (issue #649); a title that opens its whole row or card does so under a finger too, and a filled
// answer has the shadow of a button (issue #669)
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

const of = (id: string) => components.find((c) => c.id === id)!.variants.map((v) => v.html);
const bare = (await pg.evaluate(`(() => { const out = [];
  const edged = (e, c) => measure.ratio(measure.rgba(c), measure.ground(e.parentElement)) >= 3 && measure.rgba(c)[3] === 1;
  for (const html of ${JSON.stringify([...of('tag'), ...of('linear-meter')])}) {
    document.querySelector('#app').innerHTML = html;
    for (const e of document.querySelectorAll('.ui-tag')) {
      const s = getComputedStyle(e);
      if (!(parseFloat(s.borderTopWidth) >= 1 && edged(e, s.borderTopColor))) out.push(e.outerHTML.slice(0, 80)); }
    for (const e of document.querySelectorAll('.ui-linear-meter__track')) {
      const m = /^(.*\\)) 0px 0px 0px ([\\d.]+)px/.exec(getComputedStyle(e).boxShadow);
      if (!(m && Number(m[2]) >= 1 && edged(e, m[1]))) out.push('linear-meter'); } }
  return out; })()`)) as string[];
await ok(!bare.length, `tags and tracks have an edge ${[...new Set(bare)].join('; ')}`);

const mark = (await pg.evaluate(`(() => {
  document.querySelector('#app').innerHTML = ${JSON.stringify(of('accordion')[0])};
  const s = getComputedStyle(document.querySelector('.ui-accordion summary'), '::after');
  return [parseFloat(s.borderRightWidth), measure.ratio(measure.rgba(s.borderRightColor), measure.rgba('#111111'))]; })()`)) as number[];
await ok(
  mark[0]! >= 2 && mark[1] === 1,
  `the chevron of an accordion is two pixels of ink (${mark})`,
);

// the line is looked for in the picture, pixel by pixel, from the first dot to the last; the sides of the dot between
// them are round, so a computer draws them as a middle grey (119 or a little over 128)
for (const row of ['plain', 'button']) {
  const html = of('timeline').find(
    (h) => h.includes('data-orientation="vertical"') && h.includes(`data-row="${row}"`),
  )!;
  await pg.evaluate(`(() => { const app = document.querySelector('#app');
    app.innerHTML = ${JSON.stringify(html)};
    for (const li of app.querySelectorAll('li')) li.insertAdjacentHTML('beforeend', '<div class="ui-timeline__detail">1<br>2<br>3</div>'); })()`);
  const [x, top, foot] = (await pg.evaluate(`(() => {
    const r = [...document.querySelectorAll('.ui-timeline__dot')].map((d) => d.getBoundingClientRect());
    return [r[0].x, r[0].bottom, r.at(-1).top, r[0].width]; })()`)) as number[];
  const shot = await pg.screenshot({
    clip: { x: Math.floor(x!), y: Math.ceil(top!), width: 9, height: Math.floor(foot! - top!) },
  });
  const gaps = (await pg.evaluate(`(async () => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,${shot.toString('base64')}')).blob());
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d'); c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data; let gaps = 0;
    for (let y = 0; y < img.height; y++) { let dark = false;
      for (let i = 0; i < img.width; i++) dark ||= d[(y * img.width + i) * 4] < 200;
      if (!dark) gaps++; }
    return gaps; })()`)) as number;
  await ok(
    gaps === 0,
    `timeline, ${row}: the line runs on beside what is opened (${gaps} px bare)`,
  );
}

const strip = of('stat-row').find((h) => h.includes('data-type="strip"'))!;
for (const width of [300, 360]) {
  const [rows, over] = (await pg.evaluate(`(() => { const app = document.querySelector('#app');
    app.innerHTML = '<div style="width:${width}px">' + ${JSON.stringify(strip)} + '</div>';
    const e = app.querySelector('.ui-stat-row'); e.dataset.columns = '4';
    while (e.children.length < 4) e.append(e.firstElementChild.cloneNode(true));
    return [new Set([...e.children].map((t) => Math.round(t.getBoundingClientRect().top))).size, e.scrollWidth - e.clientWidth]; })()`)) as number[];
  await ok(
    rows === 1 && over! <= 0,
    `stat-row, ${width} wide, four a row: ${rows} line, ${over} px over`,
  );
}

const segments = of('segmented-control').filter((h) => !h.includes('disabled'));
const parted =
  (await pg.evaluate(`(() => { document.querySelector('#app').innerHTML = ${JSON.stringify(segments[0])};
  return [...document.querySelectorAll('[role=radio]')].map((e) => getComputedStyle(e).backgroundImage !== 'none'); })()`)) as boolean[];
await ok(
  String(parted) === 'false,false,true',
  `a line stands between two segments that are not chosen, and there alone (${parted})`,
);

const ends = (await pg.evaluate(`(() => { const app = document.querySelector('#app'), out = [];
  for (const cut of [(u) => {}, (u) => u.remove(), (u) => (u.textContent = '')]) {
    app.innerHTML = ${JSON.stringify(of('number-field')[0])}; cut(app.querySelector('.ui-number-field__unit'));
    out.push(parseFloat(getComputedStyle(app.querySelector('input')).paddingRight)); }
  app.innerHTML = '<input class="ui-input">'; out.push(parseFloat(getComputedStyle(app.firstElementChild).paddingRight));
  return out; })()`)) as number[];
await ok(
  ends[0]! > ends[3]! && ends[1] === ends[3] && ends[2] === ends[3],
  `number field: room for a unit only where there is one (with, without, empty; a text field: ${ends})`,
);

const room = (await pg.evaluate(`(() => { const app = document.querySelector('#app');
  app.innerHTML = '<ul class="ui-list" data-lines="two"><li><button class="ui-list__row"><span class="ui-list__text"><span class="ui-list__title">가</span><span class="ui-list__meta"></span></span></button></li></ul>';
  const meta = app.querySelector('.ui-list__meta');
  return ${JSON.stringify(of('status-dot'))}.map((html) => { meta.innerHTML = html; const dot = meta.querySelector('i');
    const edge = getComputedStyle(dot).boxShadow.includes('inset') ? 0 : parseFloat(getComputedStyle(dot).boxShadow.split('px ')[3]);
    return dot.getBoundingClientRect().left - edge - meta.getBoundingClientRect().left; }); })()`)) as number[];
await ok(
  Math.min(...room) >= 0,
  `status dot at the start of a row's second line: its edge is not cut (${room} px of room)`,
);

const faces = (await pg.evaluate(`(() => { const app = document.querySelector('#app'), out = [];
  for (const html of ${JSON.stringify([...of('avatar'), ...of('git-graph')])}) { app.innerHTML = html;
    for (const e of app.querySelectorAll('.ui-avatar[data-tone^=tint-], .ui-git-graph__dot')) { const s = getComputedStyle(e);
      const edge = e.matches('.ui-avatar') ? s.borderTopColor : /0px 0px 0px 1.5px/.test(s.boxShadow) ? s.boxShadow.split(')')[0] + ')' : 'transparent';
      out.push([e.className + ' ' + (e.dataset.tone ?? e.dataset.cat), measure.ratio(measure.rgba(edge), [255, 255, 255, 1]), measure.rgba(edge)[3]]); } }
  return out; })()`)) as [string, number, number][];
const thin = faces.filter(([, r, a]) => r < 3 || a < 0.9).map(([name]) => name);
await ok(
  faces.length > 6 && !thin.length,
  `a tinted face and the dot of a branch have the dark edge (${[...new Set(thin)]})`,
);

// each run of a line's colour, across the row, has ink at both ends
await pg.evaluate(
  `document.querySelector('#app').innerHTML = ${JSON.stringify(of('git-graph')[0])}`,
);
let runs = 0;
let unedged = 0;
for (const graph of await pg.locator('.ui-git-graph__graph').all()) {
  const [all, open] = (await pg.evaluate(`(async () => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,${(await graph.screenshot()).toString('base64')}')).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d'); c.drawImage(image, 0, 0);
    let all = 0, open = 0;
    for (let y = 0; y < image.height; y++) { const d = c.getImageData(0, y, image.width, 1).data;
      const at = (x) => [d[x * 4], d[x * 4 + 1], d[x * 4 + 2]];
      const vivid = (x) => { const p = at(x); return Math.max(...p) > 150 && Math.max(...p) - Math.min(...p) > 90; };
      const ink = (x, way) => [1, 2, 3].some((n) => Math.max(...at(x + way * n)) < 110);
      for (let x = 4; x < image.width - 4; x++) if (vivid(x) && !vivid(x - 1)) { let to = x; while (to < image.width - 4 && vivid(to + 1)) to++;
        all++; if (!ink(x, -1) || !ink(to, 1)) open++; x = to; } }
    return [all, open]; })()`)) as [number, number];
  runs += all;
  unedged += open;
}
await ok(
  runs > 100 && unedged < runs / 50,
  `git graph: a line has an edge on both sides (${unedged} of ${runs} places without)`,
);

const finger = await b.newPage({
  viewport: { width: 390, height: 800 },
  hasTouch: true,
  isMobile: true,
});
await finger.setContent(
  '<!doctype html><meta name="viewport" content="width=device-width"><div id="app" style="padding: 20px"></div>',
);
await finger.addStyleTag({ content: css });
for (const theme of ['', THEME]) {
  const high = (await finger.evaluate(`(() => { document.documentElement.dataset.theme = '${theme}';
    return ${JSON.stringify(segments)}.map((html) => { const app = document.querySelector('#app'); app.innerHTML = html;
      return Math.min(...[...app.querySelectorAll('[role=radio]')].map((e) => { const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2; let n = 0;
        for (let y = r.top - 10; y < r.bottom + 10; y += 0.25) if (document.elementFromPoint(x, y)?.closest('[role=radio]') === e) n++;
        return n / 4; })); }); })()`)) as number[];
  await ok(
    Math.min(...high) >= 43.75,
    `${theme || 'light'}: a segment takes a finger's press over 44 px (${[...new Set(high)]})`,
  );
}

// a row or a card that one title opens: with the mouse the title's own ::after lies over all of it, and the touch block of
// ui.css must leave that title where it stands (issue #669)
const opens = of('schedule-bars').map((html) =>
  html.replace(
    /<span class="ui-schedule-bars__title">([^<]*)<\/span>(?=<span class="ui-schedule-bars__note">)/g,
    '<button type="button" class="ui-schedule-bars__title">$1</button>',
  ),
);
const COVERS = `((all) => all.flatMap(([id, html]) => { document.querySelector('#app').innerHTML = html;
  return [...document.querySelectorAll('#app :is(a, button, summary, label)')].map((e) => {
    const s = getComputedStyle(e, '::after');
    return [id + ' ' + e.className, s.content !== 'none' && s.position === 'absolute' && getComputedStyle(e).position === 'static']; }); }))`;
const every = [
  ...components.flatMap((c) => c.variants.map((v) => [c.id, v.html])),
  ...opens.map((html) => ['schedule-bars', html]),
];
const [mouse, touch] = (await Promise.all(
  [pg, finger].map((p) => p.evaluate(`${COVERS}(${JSON.stringify(every)})`)),
)) as [string, boolean][][];
const covering = mouse!.filter(([, over]) => over).map(([who]) => who);
const moved = mouse!.filter(([, over], i) => over && !touch![i]![1]).map(([who]) => who);
await ok(
  new Set(covering).size >= 3 && !moved.length,
  `a title that opens its whole row or card does so under a finger too (${[...new Set(moved)].join('; ') || [...new Set(covering)].join('; ')})`,
);
await pg.setViewportSize({ width: 390, height: 800 });
const [byMouse, byFinger] = (await Promise.all(
  [pg, finger].map((p) =>
    p.evaluate(`(() => { document.documentElement.dataset.theme = ''; const app = document.querySelector('#app'); app.innerHTML = ${JSON.stringify(opens[0])};
    return [...app.querySelectorAll('.ui-schedule-bars__row:has(button)')].map((row) => { const r = row.getBoundingClientRect(); let all = 0, open = 0;
      for (let x = r.left + 2; x < r.right; x += 6) for (let y = r.top + 2; y < r.bottom - 1; y += 4) { all++;
        if (document.elementFromPoint(x, y)?.closest('button')?.parentElement.parentElement === row) open++; }
      return [r.height, Math.round((open / all) * 100)]; }); })()`),
  ),
)) as [number, number][][];
await pg.setViewportSize({ width: 1200, height: 800 });
await ok(
  byFinger!.length > 1 && [...byMouse!, ...byFinger!].every(([, open]) => open === 100),
  `schedule bars at 390: a press anywhere on a row opens it (% of the row, mouse ${byMouse!.map((r) => r[1])}, finger ${byFinger!.map((r) => r[1])})`,
);
await ok(
  String(byMouse!.map((r) => r[0])) === String(byFinger!.map((r) => r[0])),
  `schedule bars: a row is as high under a finger (${byMouse!.map((r) => r[0])}; ${byFinger!.map((r) => r[0])})`,
);

// the one answer of a card, filled, is the main button: it has the shadow of the button beside it, pressed and switched
// off too, and none where the look has none (issue #669)
for (const theme of ['', 'dark', THEME]) {
  const [button, answers] =
    (await pg.evaluate(`(() => { document.documentElement.dataset.theme = '${theme}'; const app = document.querySelector('#app');
    const shadow = (html) => { app.innerHTML = html; return getComputedStyle(app.firstElementChild).boxShadow; };
    return [shadow('<button class="ui-button" data-variant="primary">가</button>'), ['default', 'hover', 'focus', 'pressed', 'disabled', 'sending'].flatMap((state) => ['true', 'false'].map((advised) =>
      [state + (advised === 'true' ? ', advised' : ''), shadow('<button class="ui-answer-button" data-filled="true" data-recommended="' + advised + '" data-state="' + state + '"' + (state === 'disabled' ? ' disabled' : '') + '>가</button>')]))]; })()`)) as [
      string,
      [string, string][],
    ];
  const other = answers.filter(([, shadow]) => shadow !== button).map(([which]) => which);
  await ok(
    button.startsWith('rgba(0, 0, 0, 0)') === (theme !== THEME) && !other.length,
    `${theme || 'light'}: a filled answer has the shadow of a button in every state (${button}) ${other.join('; ')}`,
  );
}

await finger.setViewportSize({ width: 1180, height: 820 });
const low = (await finger.evaluate(`(() => { const out = [];
  for (const html of ${JSON.stringify(of('side-nav'))}) { document.querySelector('#app').innerHTML = html;
    for (const look of ['plain', 'framed']) { document.querySelector('.ui-side-nav').dataset.look = look;
      for (const e of document.querySelectorAll('.ui-side-nav__item, button.ui-side-nav__head')) {
        const high = e.getBoundingClientRect().height;
        if (e.checkVisibility() && high < 44) out.push(look + ' ' + e.className + ' ' + high); } } }
  return out; })()`)) as string[];
await ok(!low.length, `side menu under a finger: nothing under 44 px (${[...new Set(low)]})`);

await b.close();
process.exit(end() ? 0 : 1);
