// Draws the look "bento" on the example screens, with the default look and neobrutalism beside it (issue #750). Not to be
// merged.
//   node .scratch/bento/draw.ts [screen ...] [--look=bento] [--width=1440]    writes .shots/bento/<look>-<screen>-<width>.png
//   and, for all looks, a sheet per screen, .shots/bento/sheet-<screen>-<width>.png; says what runs over its side, and
//   measures every word (4.5:1), every sign, bar and field's edge (3:1) against the ground it stands on.
//   `bento`: the chosen row grey, as built; `bento-dark`: the same in the ink of the dark tile (rows.css).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from '../../scripts/check/edge.ts';
import { bundled } from '../../scripts/check/bundled.ts';
import { settled } from '../../scripts/check/wait.ts';

const HERE = path.join(ROOT, '.scratch', 'bento');
const OUT = path.join(ROOT, '.shots', 'bento');
const only = process.argv.find((a) => a.startsWith('--look='))?.slice(7).split(',');
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const width = process.argv.find((a) => a.startsWith('--width='))?.slice(8).split(',').map(Number);
const LOOKS = ['default', 'neobrutalism', 'bento', 'bento-dark'].filter((l) => !only || only.includes(l));
const NAMES = ['overview', 'board', 'list', 'schedule', 'calendar', 'map', 'questions', 'buildings', 'task', 'form', 'focus'];
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
]
  .filter((s) => !width || width.includes(s.width))
  .map((s) => ({ ...s, names: NAMES }));
const drafts = fs.readFileSync(path.join(HERE, 'rows.css'), 'utf8');
const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import './src/tokens/tokens.css';
import { Buildings } from './src/lib/screens/Buildings';
import { NewTask } from './src/lib/screens/NewTask';
import { Overview } from './src/lib/screens/Overview';
import { TaskPage } from './src/lib/screens/TaskPage';
import { Questions } from './src/lib/screens/Questions';
import { Tasks } from './src/lib/screens/Tasks';
const T = ({ ground, view }) => { const [v, set] = useState(view); return <Tasks ground={ground} view={v} onView={set} />; };
const screens = {
  overview: (g) => <Overview ground={g} />,
  board: (g) => <T ground={g} view="board" />, list: (g) => <T ground={g} view="list" />,
  calendar: (g) => <T ground={g} view="calendar" />,
  schedule: (g) => <T ground={g} view="schedule" />, map: (g) => <T ground={g} view="map" />, task: (g) => <TaskPage ground={g} onBack={() => {}} />,
  focus: (g) => <T ground={g} view="board" />,
  questions: (g) => <Questions ground={g} />, form: (g) => <NewTask ground={g} />,
  buildings: (g) => <Buildings ground={g} onAsk={async () => null} />,
};
let root;
window.show = (name, look) => {
  root?.unmount(); document.documentElement.dataset.theme = look.split('-')[0]; document.documentElement.dataset.rows = look.split('-')[1] ?? '';
  flushSync(() => (root = createRoot(document.querySelector('#app'))).render(screens[name](look === 'default' ? 'recessed' : 'panels')));
};
`);
/** Every word seen, against the grounds under it: under 4.5:1 is said. Disabled parts and pictures are left out. */
const WORDS = `(() => {
  const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const low = new Set(); const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) {
    const e = n.parentElement; if (!n.data.trim() || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || e.closest('script,style,.ui-vh,:disabled,[aria-disabled=true],.ui-app-frame__skip')) continue;
    const up = []; for (let p = e; p; p = p.parentElement) up.push(p);
    let g = [255, 255, 255, 1]; for (const p of up.reverse()) g = over(rgba(getComputedStyle(p).backgroundColor), g);
    const ink = over(rgba(getComputedStyle(e).color), g); const [x, y] = [lum(ink), lum(g)].sort((a, b) => b - a);
    const r = (x + 0.05) / (y + 0.05); if (r < 4.5) low.add(r.toFixed(2) + ' ' + e.className + ' "' + n.data.trim().slice(0, 12) + '"');
  }
  return [...low];
})()`;
/** Signs, bars and fields' edges under 3:1. */
const MARKS = WORDS.replace(/const low = new Set\(\);[\s\S]*return \[\.\.\.low\];/, () => `
  const low = new Set();
  const under = (e) => { const up = []; for (let p = e; p; p = p.parentElement) up.push(p); let g = [255, 255, 255, 1]; for (const p of up.reverse()) g = over(rgba(getComputedStyle(p).backgroundColor), g); return g; };
  const say = (what, c, e) => { const g = under(e); if (rgba(c)[3] === 0) return; const [x, y] = [lum(over(rgba(c), g)), lum(g)].sort((a, b) => b - a); const r = (x + 0.05) / (y + 0.05); if (r < 3) low.add(r.toFixed(2) + ' ' + what + ' ' + (e.className.baseVal ?? e.className)); };
  for (const e of document.querySelectorAll('.ui-icon')) if (e.checkVisibility({ checkOpacity: true }) && !e.closest(':disabled,[aria-disabled=true]')) say('sign', getComputedStyle(e).color, e.parentElement);
  for (const e of document.querySelectorAll('input:not([type=hidden]), textarea, .ui-select > button, .ui-input')) if (e.checkVisibility()) { const s = getComputedStyle(e); if (parseFloat(s.borderTopWidth)) say('edge', s.borderTopColor, e.parentElement); }
  for (const e of document.querySelectorAll('.ui-task-card__bar[data-done]')) { const b = getComputedStyle(e, '::before').backgroundColor; if (parseFloat(getComputedStyle(e, '::before').width) > 0) say('done', b, e); }
  for (const e of document.querySelectorAll('#app *')) { const cat = getComputedStyle(e).getPropertyValue('--_cat'); const b = getComputedStyle(e).backgroundColor; if (cat && rgba(cat).join() === rgba(b).join() && e.checkVisibility()) say('bar', b, e.parentElement); }
  return [...low];`);
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch();
const begun = Date.now();
const faults: string[] = [];
const shots = new Map<string, string>();
const open = async (width: number, height: number, touch: boolean) => {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  page.on('pageerror', (e) => faults.push(`${width}: ${e.message}`));
  await page.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await page.goto('http://page.test/');
  return page;
};
try {
  await Promise.all(
    SIZES.map(async ({ width, height, names }) => {
      const page = await open(width, height, width < 1000);
      await page.addStyleTag({ content: file('.css') });
      await page.addStyleTag({ content: drafts });
      await page.addScriptTag({ content: file('.js') });
      for (const look of LOOKS)
        for (const name of names.filter((n) => !asked.length || asked.includes(n))) {
          await page.evaluate(`show('${name}', '${look}')`);
          await page.evaluate('document.fonts.ready');
          if (name === 'focus') {
            await page.keyboard.press('Tab'); // the ring is for the keyboard
            await page.locator('.ui-kanban-board__open').first().focus();
          }
          await settled(page);
          const at = `${look} ${name} ${width}`;
          const over = await page.evaluate<string[]>(
            `[...document.querySelectorAll('html, .ui-app-frame__screen, .ui-split-view__body, .ui-detail-panel__body')].filter((e) => e.scrollWidth > e.clientWidth && e.checkVisibility()).map((e) => (e.className || 'page') + ' ' + (e.scrollWidth - e.clientWidth) + 'px over')`,
          );
          const low = look.startsWith('bento')
            ? [...(await page.evaluate<string[]>(WORDS)), ...(await page.evaluate<string[]>(MARKS))]
            : [];
          [...over, ...low].forEach((o) => faults.push(`${at}: ${o}`));
          const png = await page.screenshot({
            animations: 'disabled',
            path: path.join(OUT, `${look}-${name}-${width}.png`),
          });
          shots.set(at, png.toString('base64'));
        }
      await page.close();
    }),
  );
  if (!only)
    for (const { width, names } of SIZES) {
      const w = Math.min(width, 900);
      const sheet = await open((w + 24) * LOOKS.length + 24, 800, false);
      for (const name of names.filter((n) => !asked.length || asked.includes(n))) {
        const cells = LOOKS.map(
          (l) =>
            `<figure style="margin:0;width:${w}px"><figcaption style="font:600 18px sans-serif;margin-bottom:8px">${l}</figcaption><img width="${w}" src="data:image/png;base64,${shots.get(`${l} ${name} ${width}`)}"></figure>`,
        ).join('');
        await sheet.evaluate(
          `document.body.style.margin = 0; document.body.innerHTML = ${JSON.stringify(`<div style="display:flex;flex-wrap:wrap;gap:24px;padding:24px;background:#c9c9ce">${cells}</div>`)}; Promise.all([...document.images].map((i) => i.decode()))`,
        );
        await sheet.screenshot({ path: path.join(OUT, `sheet-${name}-${width}.png`), fullPage: true });
      }
      await sheet.close();
    }
} finally {
  await browser.close();
}
faults.forEach((f) => console.log('FAIL ' + f));
console.log(`.shots/bento: ${shots.size} pictures in ${Math.round((Date.now() - begun) / 1000)} s`);
process.exit(faults.length ? 1 : 0);
