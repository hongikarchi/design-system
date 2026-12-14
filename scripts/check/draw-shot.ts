// Picture every drawing item of a topic: the default, then each single-property variant, each at
// the size of a catalogue cell's well, plus the page itself with the topic open.
//
//   node scripts/check/draw-shot.ts <topic> [--theme dark] [--zoom 2]
//
// Writes _check_shots/draw_<topic>[_<theme>].png (variant sheet) and _check_shots/draw_<topic>_page[_<theme>].png.
// Fails on script errors or a variant that throws.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SHOTS as OUT, call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

// The page's own template strings are written as joined strings here, so that this file's template literal holds them.
const SHEET = String.raw`
(topic) => {
  const t = UI.topics.find(x => x.id === topic);
  if (!t) return { error: 'no topic ' + topic };
  const host = document.createElement('div');
  host.id = 'drawshot';
  host.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--color-ground);padding:16px;font:12px/1.3 var(--font-sans);color:var(--color-ink)';
  const errors = [];
  let html = '';
  t.items.forEach(it => {
    const d = UI.defaults(it), list = [{}];
    Object.entries(it.props || {}).forEach(([k, vals]) => vals.slice(1).forEach(v => list.push({ [k]: v })));
    html += '<h3 style="margin:12px 0 6px;font-size:13px">' + it.ko + ' · ' + it.id + '</h3><div style="display:flex;flex-wrap:wrap;gap:8px">';
    list.forEach(ch => {
      let body = '';
      UI.draw.zoomNow = 0;   // cells fit the view whole, as the catalogue does
      try { body = it.render ? it.render({ ...d, ...ch }) : (it.stage ? it.stage(d) : ''); }
      catch (e) { errors.push(it.id + ' ' + JSON.stringify(ch) + ': ' + e.message); }
      const label = Object.keys(ch).length ? Object.entries(ch).map(([k, v]) => k + '=' + v).join(' ') : 'default';
      html += '<figure style="margin:0;width:' + (it.wide ? 535 : 264) + 'px"><div class="cell__stage" style="height:184px;width:100%;display:block;position:relative;overflow:hidden;border-radius:6px;padding:0">' + body + '</div><figcaption style="margin-top:3px;color:var(--color-ink-3)">' + label + '</figcaption></figure>';
    });
    html += '</div>';
  });
  UI.draw.zoomNow = 0;
  host.innerHTML = html;
  document.body.append(host);
  return { errors, h: host.scrollHeight };
}
`;

const { values: a, positionals } = parseArgs({
  allowPositionals: true,
  options: { theme: { type: 'string', default: '' }, zoom: { type: 'string', default: '2' } },
});
const topic = positionals[0];
if (!topic) {
  console.log('usage: node scripts/check/draw-shot.ts <topic> [--theme dark] [--zoom 2]');
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const suffix = a.theme ? `_${a.theme}` : '';
const q = `?topic=${topic}` + (a.theme ? `&theme=${a.theme}` : '');
let problems = 0;
const b = await launch();
const page = await b.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: Number(a.zoom),
});
const logs: string[] = [];
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !m.text().includes('ERR_FILE_NOT_FOUND'))
    logs.push(`${m.type()}: ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(await served('catalog', q));
await drawn(page);
// set on the root, as the menu offers only light and dark: `sample` is there for the checks
if (a.theme) await page.evaluate(`document.documentElement.dataset.theme = '${a.theme}'`);
await page.screenshot({ path: path.join(OUT, `draw_${topic}_page${suffix}.png`) });
const res: { error?: string; errors: string[]; h: number } = await page.evaluate(
  call(SHEET, topic),
);
if (res.error) {
  console.log(res.error);
  await b.close();
  process.exit(1);
}
await page.setViewportSize({ width: 1920, height: Math.min(Math.max(res.h + 40, 400), 6000) });
await settled(page);
const shot = path.join(OUT, `draw_${topic}${suffix}.png`);
await page.screenshot({ path: shot, fullPage: true });
for (const e of [...res.errors, ...logs]) {
  console.log('PROBLEM', e);
  problems += 1;
}
console.log('shot:', shot);
console.log('page:', path.join(OUT, `draw_${topic}_page${suffix}.png`));
await b.close();
console.log(!problems ? 'OK' : `${problems} problem(s)`);
process.exitCode = problems ? 1 : 0;
