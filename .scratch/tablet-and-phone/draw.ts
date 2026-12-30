// Draws the example screens at 390, 820, 1180 and 1440 in both looks (issue #678). Not to be merged.
// node .scratch/tablet-and-phone/draw.ts [screen ...]     writes .shots/tablet-and-phone/<look>-<screen>.png, the four
// widths side by side, and says what runs over its side.
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { ROOT, launch } from '../../scripts/check/edge.ts';
import { bundled } from '../../scripts/check/bundled.ts';
import { settled } from '../../scripts/check/wait.ts';

const OUT = path.join(ROOT, '.shots', 'tablet-and-phone');
const SIZES = [[390, 844], [820, 1180], [1180, 820], [1440, 900]] as const;
const LOOKS = ['default', 'neobrutalism'];
const has = (f: string) => fs.existsSync(path.join(ROOT, 'src/lib/screens', f));
const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import './src/tokens/tokens.css';
import { Buildings } from './src/lib/screens/Buildings';
${has('NewTask.tsx') ? "import { NewTask } from './src/lib/screens/NewTask';" : 'const NewTask = () => null;'}
import { Overview } from './src/lib/screens/Overview';
import { Questions } from './src/lib/screens/Questions';
import { TaskPage } from './src/lib/screens/TaskPage';
import { Tasks } from './src/lib/screens/Tasks';
const T = ({ ground, view }) => { const [v, set] = useState(view); return <Tasks ground={ground} view={v} onView={set} />; };
const screens = {
  overview: (g) => <Overview ground={g} />,
  list: (g) => <T ground={g} view="list" />, board: (g) => <T ground={g} view="board" />,
  calendar: (g) => <T ground={g} view="calendar" />, schedule: (g) => <T ground={g} view="schedule" />,
  form: (g) => <NewTask ground={g} />, task: (g) => <TaskPage ground={g} />,
  questions: (g) => <Questions ground={g} />, 'questions-open': (g) => <Questions ground={g} />,
  buildings: (g) => <Buildings ground={g} onAsk={async () => null} />, 'buildings-open': (g) => <Buildings ground={g} onAsk={async () => null} />,
};
let root;
window.show = (name, look) => {
  root?.unmount(); document.documentElement.dataset.theme = look;
  flushSync(() => (root = createRoot(document.querySelector('#app'))).render(screens[name](look === 'neobrutalism' ? 'panels' : 'recessed')));
};
`);
const ALL = ['overview', 'list', 'board', 'calendar', 'form', 'task', 'questions', 'questions-open', 'buildings', 'buildings-open'];
const asked = process.argv.slice(2);
const names = asked.length ? asked : ALL;
fs.mkdirSync(OUT, { recursive: true });
const b = await launch();
const begun = Date.now();
const faults: string[] = [];
const shots = new Map<string, string>();
const page = async (width: number, height: number, touch: boolean) => {
  const pg = await b.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  pg.on('pageerror', (e) => faults.push(`${width}: ${e.message}`));
  await pg.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>' });
  });
  await pg.goto('http://page.test/');
  return pg;
};
const draw = async (pg: Page, width: number) => {
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  for (const look of LOOKS)
    for (const name of names) {
      await pg.evaluate(`show('${name}', '${look}')`);
      await pg.evaluate('document.fonts.ready');
      if (name.endsWith('-open'))
        await pg.locator('.ui-split-view__pane[data-side=start] :is(.ui-list li button, .ui-grouped-list__row)').nth(1).click({ timeout: 3000 }).catch((e: Error) => faults.push(`${name} ${width}: ${e.message.split('\n')[0]}`));
      await settled(pg);
      const over = await pg.evaluate<string[]>(`[...document.querySelectorAll('html, .ui-app-frame__screen, .ui-split-view__body, .ui-detail-panel__body')].filter((e) => e.scrollWidth > e.clientWidth && e.checkVisibility()).map((e) => (e.className || 'page') + ' ' + (e.scrollWidth - e.clientWidth))`);
      over.forEach((o) => faults.push(`${look} ${name} ${width}: ${o}px over`));
      const png = await pg.screenshot({ animations: 'disabled' });
      shots.set(`${look} ${name} ${width}`, png.toString('base64'));
    }
  await pg.close();
};
try {
  await Promise.all(SIZES.map(async ([w, h]) => draw(await page(w, h, w < 1440), w)));
  const sheet = await page(SIZES.reduce((n, [w]) => n + w + 40, 40), 1240, false);
  for (const look of LOOKS)
    for (const name of names) {
      await sheet.evaluate(`document.body.innerHTML = ${JSON.stringify(`<div style="display:flex;gap:40px;padding:40px;align-items:flex-start;background:#d8d8dc">${SIZES.map(([w]) => `<img width="${w}" src="data:image/png;base64,${shots.get(`${look} ${name} ${w}`)}">`).join('')}</div>`)}; Promise.all([...document.images].map((i) => i.decode()))`);
      await sheet.screenshot({ path: path.join(OUT, `${look}-${name}.png`), fullPage: true });
    }
} finally { await b.close(); }
faults.forEach((f) => console.log('FAIL ' + f));
console.log(`${OUT}: ${names.length * LOOKS.length} pictures in ${Math.round((Date.now() - begun) / 1000)} s`);
process.exit(faults.length ? 1 : 0);
