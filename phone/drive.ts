// Throwaway: serves the page of parts to a phone's own browser, presses on the phone's screen, and writes down what is seen.
//   node phone/drive.ts ios|android|desk [scenes that start with, by comma]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');
const [, , kind = 'desk', only = ''] = process.argv;
const OUT = path.join(ROOT, '_check_phone', kind);
fs.mkdirSync(OUT, { recursive: true });
const PORT = 4870;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();

/* the page */
const built = await build({
  entryPoints: [path.join(ROOT, 'phone/page.tsx')], bundle: true, write: false, outdir: ROOT, jsx: 'automatic',
  external: ['/fonts/*'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error',
});
const file = (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;
const html = `<!doctype html><html lang="ko" translate="no"><head><meta charset="UTF-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>parts</title>
<link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/page.css"></head><body>
<div id="app"></div><div id="aim" style="position:fixed;inset:0;background:#eee;z-index:9"></div><script src="/page.js"></script></body></html>`;

/* what the page is asked, and answers */
let visit = 0, asks = 0;
let asking: { id: number; js: string } | null = null;
let answered: ((v: any) => void) | null = null;
let hanging: http.ServerResponse | null = null;
let here: (() => void) | null = null;
const give = () => { if (hanging && asking) { hanging.end(JSON.stringify(asking)); hanging = null; asking = null; } };
const TYPES: Record<string, string> = { '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
http.createServer((q, r) => {
  const u = new URL(q.url!, 'http://x');
  if (u.pathname === '/next') {
    if (u.searchParams.get('n') !== String(visit) && !(asking && u.searchParams.get('n') === String(visit - 1))) return void setTimeout(() => r.writeHead(204).end(), 1000);
    if (u.searchParams.get('n') === String(visit)) here?.();
    hanging?.writeHead(204).end();
    hanging = r;
    const mine = r;
    setTimeout(() => { if (hanging === mine) { hanging = null; r.writeHead(204).end(); } }, 15_000);
    return give();
  }
  if (u.pathname === '/did') {
    let body = '';
    q.on('data', (d) => (body += d)).on('end', () => { r.end(); if (Number(u.searchParams.get('id')) === asks) answered?.(JSON.parse(body)); });
    return;
  }
  if (u.pathname === '/') return void r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html);
  const type = { 'content-type': TYPES[path.extname(u.pathname)] ?? 'application/octet-stream' };
  if (u.pathname === '/page.css') return void r.writeHead(200, type).end(file('.css'));
  if (u.pathname === '/page.js') return void r.writeHead(200, type).end(file('.js'));
  const at = path.join(ROOT, 'public', path.normalize(u.pathname));
  if (!fs.existsSync(at) || !fs.statSync(at).isFile()) return void r.writeHead(404).end();
  r.writeHead(200, type).end(fs.readFileSync(at));
}).listen(PORT);
const page = async <T = any>(js: string): Promise<T> => {
  const v = await Promise.race([
    new Promise<any>((done) => { answered = done; asking = { id: ++asks, js }; give(); }),
    wait(20_000).then(() => { throw new Error(`the page did not answer: ${js}`); }),
  ]);
  if (v?.error) throw new Error(`${js}: ${v.error}`);
  return v;
};

/* the phone. Everything in CSS px of its screen */
interface Keyboard { up: boolean; top: number; more?: unknown }
interface Device {
  open(url: string): Promise<void>; tap(x: number, y: number): Promise<void>; drag(x: number, y: number, x2: number, y2: number): Promise<void>;
  type(text: string): Promise<void>; keyboard(): Promise<Keyboard>; hide(): Promise<unknown>; turn(side: boolean): Promise<void>;
  still(on: boolean): Promise<void>; shot(file: string): Promise<void>; size(): Promise<{ w: number; h: number }>; pinch?(scale: number): Promise<void>; end(): Promise<void>;
}
const sh = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 1e8 });

function ios(): Device {
  const io = '/tmp/phone-io', udid = process.env.UDID!;
  let n = 0;
  const ask = async (what: string, more = {}): Promise<any> => {
    const to = `${io}/do-${n}.json`;
    fs.writeFileSync(`${to}.new`, JSON.stringify({ do: what, ...more }));
    fs.renameSync(`${to}.new`, to);
    const back = `${io}/did-${n++}.json`;
    for (let i = 0; i < 3600; i++) { if (fs.existsSync(back)) return JSON.parse(fs.readFileSync(back, 'utf8')); await wait(30); }
    say(`the simulator did not answer: ${what}`); save(); process.exit(1);
  };
  return {
    open: async (url) => {
      for (let i = 0; ; i++) try { sh('xcrun', 'simctl', 'openurl', udid, url); break; } catch (e) { if (i === 2) throw e; await wait(3000); }
      await ask('activate');
    },
    tap: (x, y) => ask('tap', { x, y }), drag: (x, y, x2, y2) => ask('drag', { x, y, x2, y2 }), type: (text) => ask('type', { text }),
    keyboard: async () => { const k = await ask('keyboard'); const tops = k.up ? [k.frame.y, ...k.bars.filter((b: any) => b.w > 200 && b.y > k.frame.y - 130 && b.y < k.frame.y).map((b: any) => b.y)] : []; return { up: k.up && k.frame.y < k.screen.h - 80, top: Math.min(...tops), more: k }; },
    hide: async () => { const h = await ask('hide'); if (h.tree) { fs.writeFileSync(path.join(OUT, 'tree.txt'), h.tree); return 'no button'; } return h.by; },
    turn: (side) => ask('rotate', { side }), size: async () => { const k = await ask('keyboard'); return { w: k.screen.w, h: k.screen.h }; },
    still: async (on) => { sh('xcrun', 'simctl', 'spawn', udid, 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', String(on)); sh('xcrun', 'simctl', 'terminate', udid, 'com.apple.mobilesafari'); await wait(500); },
    shot: (f) => ask('shot', { file: f }), pinch: (scale) => ask('pinch', { scale }), end: async () => { await ask('end'); },
  };
}

function android(): Device {
  const adb = (...a: string[]) => sh('adb', 'shell', ...a);
  const [pw, ph] = adb('wm', 'size').match(/(\d+)x(\d+)\s*$/)!.slice(1).map(Number) as [number, number];
  const k = Number(adb('wm', 'density').match(/(\d+)\s*$/)![1]) / 160;
  let side = false;
  const px = (x: number) => String(Math.round(x * k));
  return {
    open: async (url) => { adb('am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${url}'`, 'com.android.chrome'); },
    tap: async (x, y) => { adb('input', 'tap', px(x), px(y)); }, drag: async (x, y, x2, y2) => { adb('input', 'swipe', px(x), px(y), px(x2), px(y2), '900'); },
    type: async (text) => { adb('input', 'text', text); },
    keyboard: async () => {
      const all = adb('dumpsys', 'window').split('\n').filter((l) => /type=ime|ITYPE_IME/.test(l) && /visible=true/.test(l));
      const tops = all.map((l) => l.match(/[fF]rame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)).filter((m) => m && Number(m[4]) - Number(m[2]) > 100).map((m) => Number(m![2]) / k);
      const shown = /mInputShown=true/.test(adb('dumpsys', 'input_method'));
      return { up: shown && tops.length > 0, top: Math.min(...tops), more: { shown, lines: all.slice(0, 3).map((l) => l.trim()) } };
    },
    hide: async () => { adb('input', 'keyevent', '4'); return 'back'; },
    turn: async (to) => { side = to; adb('settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('settings', 'put', 'system', 'user_rotation', to ? '1' : '0'); await wait(2500); },
    still: async (on) => { for (const s of ['animator_duration_scale', 'transition_animation_scale', 'window_animation_scale']) adb('settings', 'put', 'global', s, on ? '0' : '1'); adb('am', 'force-stop', 'com.android.chrome'); await wait(500); },
    shot: async (f) => { fs.writeFileSync(f, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })); },
    size: async () => (side ? { w: ph / k, h: pw / k } : { w: pw / k, h: ph / k }), end: async () => {},
  };
}

/* a computer's browser, to try the steps themselves; it has no keyboard */
async function desk(): Promise<Device> {
  const { launch } = await import('../scripts/check/edge.ts');
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 750 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('page error', e.message));
  return {
    open: async (url) => { await p.goto(url); }, tap: (x, y) => p.touchscreen.tap(x, y), drag: async () => {}, type: (t) => p.keyboard.type(t),
    keyboard: async () => ({ up: false, top: Infinity }), hide: async () => 'none', turn: (s) => p.setViewportSize(s ? { width: 844, height: 340 } : { width: 390, height: 750 }),
    still: async () => {}, shot: async (f) => { await p.screenshot({ path: f }); }, size: async () => p.viewportSize()!.width > 500 ? { w: 844, h: 340 } : { w: 390, h: 750 }, end: () => b.close(),
  };
}

const d = kind === 'ios' ? ios() : kind === 'android' ? android() : await desk();
const REAL = kind !== 'desk';

/* the steps */
let from = { x: 0, y: 0 }; // where what is seen of the page begins on the screen
let now = '', count = 0, opened = false;
const results: any[] = [];
const lines: string[] = [];
const say = (s: string) => { lines.push(s); console.log(s); };
const b = (x: any) => (x ? `${x.top}..${x.bottom}${x.seen ? '' : ' HIDDEN'}` : '-');
const save = () => { fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1)); fs.writeFileSync(path.join(OUT, 'results.txt'), lines.join('\n')); };

async function visitTo(scene: string, more = '') {
  now = scene + more.replace(/[&=]/g, '-');
  const arrived = new Promise<void>((r) => { here = r; });
  visit++;
  const url = `/?s=${scene}&n=${visit}${more}`;
  if (opened) { asking = { id: ++asks, js: `void (location.href = ${JSON.stringify(url)})` }; give(); }
  else await d.open(`http://localhost:${PORT}${url}`);
  if (opened && !(await Promise.race([arrived.then(() => true), wait(8000).then(() => false)]))) {
    say('  (the page is opened from outside)');
    asking = null;
    await d.open(`http://localhost:${PORT}${url}`);
  }
  opened = true;
  await Promise.race([arrived, wait(45_000).then(() => { throw new Error(`the page did not open: ${scene}`); })]);
  here = null;
  await wait(700);
  for (let i = 0; more.includes('side') && i < 5 && (await page('innerWidth < innerHeight')); i++) { say('  (turned once more)'); await d.turn(false); await d.turn(true); }
  const { w, h } = await d.size();
  for (let tries = 0; ; tries++) {
    await d.tap(Math.round(w / 2), Math.round(h / 2));
    await wait(200);
    const aim = (await page('log')).findLast((l: any[]) => l[1] === 'pointerdown');
    if (aim) { from = { x: w / 2 - aim[3], y: h / 2 - aim[4] }; break; }
    if (tries === 4) { await d.shot(path.join(OUT, 'no-aim.png')); throw new Error('the press did not reach the page'); }
    await wait(1500);
  }
  await page('start()');
  await wait(300);
}
/** A press on the middle of an element; says where it landed. */
async function press(css: string) {
  let it = await page(`at(${JSON.stringify(css)})`);
  if (it && !it.seen) {
    await page(`bring(${JSON.stringify(css)})`);
    await wait(500);
    it = await page(`at(${JSON.stringify(css)})`);
    say(`  (${css} was not in sight: the body was pushed)`);
  }
  if (!it) { say(`  ! ${css} is not there`); return false; }
  const [x, y] = [(it.left + it.right) / 2, (it.top + it.bottom) / 2];
  await page('void (log.push([0, "mark"]))');
  await d.tap(x + from.x, y + from.y);
  await wait(150);
  const log = await page<any[][]>('log');
  const landed = log.slice(log.findLastIndex((l) => l[1] === 'mark')).find((l) => l[1] === 'pointerdown');
  if (!landed) say(`  ! the press on ${css} did not reach the page (${Math.round(x)}, ${Math.round(y)})`);
  else if (Math.abs(landed[4] - y) > 4) { say(`  ! the press on ${css} landed ${Math.round(landed[4] - y)} px off, on ${landed[2]}`); from.y += y - landed[4]; }
  return !!landed;
}
/** What stands where, against the keyboard on the phone's own screen. */
async function look(step: string, shot = true) {
  let m = await page('settle()'), k = await d.keyboard();
  // the keyboard is still on its way
  for (let i = 0; REAL && i < 4 && k.up !== m.client - m.view * m.scale > 100; i++) { await wait(700); m = await page('settle()'); k = await d.keyboard(); }
  const top = k.up ? k.top - from.y : null; // the keyboard's top edge, from the top of what is seen
  const over = (x: any) => !x || top === null || x.bottom <= top + 1;
  const wrong = [];
  for (const part of ['title', 'field', 'save', 'send', 'list']) {
    if (m[part] && (!m[part].seen || !over(m[part]))) wrong.push(part);
  }
  if (m.away != null && (m.away < -0.5 || m.away > 7)) wrong.push('list away');
  const name = `${String(++count).padStart(3, '0')}-${now}-${step.replace(/[^\w가-힣]+/g, '-')}`;
  if (shot) await d.shot(path.join(OUT, `${name}.png`));
  results.push({ scene: now, step, keyboard: top, from, measured: m, wrong, shot: name, more: k.more });
  say(`${now} | ${step} | kb ${top === null ? 'down' : Math.round(top * 10) / 10} | view ${m.view}+${m.over} fixed ${m.fixed} inner ${m.inner} client ${m.client}${m.scale !== 1 ? ` x${m.scale}` : ''} | layer ${m.layer?.top}..${m.layer?.bottom} dk=${m.keyboard ? m.lengths : 0} | title ${b(m.title)} | ${m.focus} ${b(m.field)} | save ${b(m.save)}${m.send ? ` | send ${b(m.send)}` : ''}${m.opener ? ` | opener ${b(m.opener)} list ${b(m.list)} away ${m.away}` : ''} | scrolled ${m.scrolled} saved ${m.saved} sent ${m.sent} | ${wrong.length ? 'NOT SEEN: ' + wrong.join(', ') : 'ok'}`);
  save();
  return { ...m, up: k.up, keyboardTop: top };
}
const trace = async () => { const log = await page<any[][]>('log'); say('  trace ' + log.slice(-40).map((l) => l.join(' ')).join(' · ')); };

type Job = [string, () => Promise<void>];
const jobs: Job[] = [];
const layered = (scene: string, more = '') => jobs.push([scene + more, async () => {
  await visitTo(scene, more);
  await press('#open');
  await look('opened', false);
  await press('[data-field="3"]');
  const mid = await look('middle field');
  if (REAL && !mid.up) say('  ! no keyboard');
  // the body by hand, up
  if (mid.field) await d.drag(from.x + 60, from.y + mid.view * 0.55, from.x + 60, from.y + mid.view * 0.55 - 90);
  await look('pushed by hand');
  await press('[data-save]');
  const s = await look('save pressed');
  if (s.saved !== 1) say(`  ! saved ${s.saved} times`);
  if (s.up) { say(`  hidden by: ${await d.hide()}`); await look('keyboard gone'); }
  await press('[data-field="0"]');
  await look('first field');
  say(`  hidden by: ${await d.hide()}`);
  await look('keyboard gone again');
  await press(`[data-field="6"]`);
  await look('last field');
  await trace();
}]);
const holding = (scene: string) => jobs.push([scene, async () => {
  await visitTo(scene);
  await press('#open');
  await look('opened', false);
  await press('[data-field="4"]');
  await look('field over the opener');
  await press('#part [aria-haspopup]');
  let m = await look('list opened');
  if (scene.endsWith('popover')) {
    await press('[data-inner]');
    m = await look('field in it');
    if (m.up || !REAL) { await d.type('abc'); await look('typed'); }
  }
  if (m.up) { say(`  hidden by: ${await d.hide()}`); await look('keyboard gone, list open'); }
  await trace();
}]);
const framedJob = (scene: string) => jobs.push([scene, async () => {
  await visitTo(scene);
  if (scene.endsWith('comment')) await page('void (document.querySelector(".ui-app-frame__screen").scrollTop = 1e6)');
  await look('before', false);
  const field = scene.endsWith('comment') ? '.ui-comment-box textarea' : '[data-field="0"]';
  await press(field);
  const taken = await look('field taken');
  if (REAL && !taken.up) return void say('  ! no keyboard');
  await d.type('one');
  await look('typed');
  if (scene.endsWith('comment')) { for (const t of ['\n2', '\n3', '\n4']) if (kind === 'android') { sh('adb', 'shell', 'input', 'keyevent', '66'); await d.type(t.trim()); } else await d.type(t); await look('four lines'); }
  await press(scene.endsWith('comment') ? '.ui-comment-box__answers button' : '[data-save]');
  const s = await look('sent');
  if (s.saved + s.sent !== 1) say(`  ! pressed ${s.saved + s.sent} times`);
  if (s.up) { say(`  hidden by: ${await d.hide()}`); await look('keyboard gone'); }
  await trace();
}]);
const onSide = (scene: string) => jobs.push(['side-' + scene, async () => {
  await d.turn(true);
  try {
    await visitTo(scene, '&side=1');
    await press('#open');
    await wait(2500);
    const o = await look('opened', false);
    const near = [2, 1, 0]; // the lowest field that is in sight
    for (const i of near) { const f = await page(`at('[data-field="${i}"]')`); if (f?.seen || i === 0) { await press(`[data-field="${i}"]`); break; } }
    const m = await look('field taken');
    await press('[data-save]');
    const s = await look('save pressed');
    if (s.saved !== 1) say(`  ! saved ${s.saved} times`);
    await trace();
    void [m, o];
  } finally { await d.turn(false); }
}]);

jobs.push(['fields', async () => { await visitTo('html-fields'); await look('date and time'); say('  sizes ' + (await page(`[...document.querySelectorAll('.ui-input')].map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [e.type, e.style.appearance, r.width + 'x' + r.height, c.boxSizing, c.appearance].join(' '); }).join(' | ')`))); }]);
layered('html-sheet');
layered('react-sheet');
for (const s of ['react-sheet-menu', 'html-sheet-menu', 'react-sheet-popover', 'html-sheet-popover', 'react-sheet-dates', 'html-sheet-date', 'html-sheet-time', 'react-sheet-select']) holding(s);
for (const s of ['html-panel', 'react-panel', 'html-comment', 'react-comment']) framedJob(s);
layered('html-drawer');
layered('html-modal');
layered('html-modal-l');
layered('react-modal');
jobs.push(['long', async () => {
  await visitTo('html-sheet', '&long=1');
  const { w, h } = await d.size();
  await d.drag(w - 40, h * 0.75, w - 40, h * 0.25);
  await d.drag(w - 40, h * 0.75, w - 40, h * 0.25);
  await wait(1500);
  await look('scrolled', false);
  await press('#open');
  await wait(1500);
  if (!(await page(`at('[data-save]')`))) await press('#open');
  await look('opened, bar folded');
  await press('[data-field="3"]');
  await look('middle field');
  say(`  hidden by: ${await d.hide()}`);
  await look('keyboard gone');
}]);
if (d.pinch) jobs.push(['pinch', async () => {
  await visitTo('html-sheet', '&two=1');
  await press('#open');
  await look('opened', false);
  await d.pinch!(1.8);
  await look('two fingers');
}]);
jobs.push(['still', async () => {
  await d.still(true);
  opened = false;
  try {
    for (const s of ['html-sheet', 'react-sheet']) {
      await visitTo(s, '&still=1');
      say(`  reduced motion: ${await page('matchMedia("(prefers-reduced-motion: reduce)").matches')}`);
      await press('#open');
      await look('opened', false);
      await press('[data-field="6"]');
      await look('last field');
    }
  } finally { await d.still(false); }
}]);

for (const s of ['html-sheet', 'html-drawer', 'html-modal', 'react-sheet', 'react-modal', 'html-modal-l']) onSide(s);

let failed = 0;
for (const [name, job] of jobs.filter(([name]) => !only || only.split(',').some((o) => o.endsWith('!') ? name === o.slice(0, -1) : name.startsWith(o)))) {
  if (Date.now() - began > Number(process.env.LONGEST ?? 540) * 1000) { say(`${name}: no time left`); continue; }
  const t = Date.now();
  try { await job(); } catch (e) {
    failed++;
    say(`${name}: FAILED ${String(e).slice(0, 300)}`);
    await d.shot(path.join(OUT, `failed-${name}.png`)).catch(() => {});
    if (results.length < 2) break; // the first scene did not come up: nothing further would
  }
  say(`  (${name}: ${Math.round((Date.now() - t) / 1000)} s)`);
}
save();
await d.end().catch(() => {});
console.log(`${results.length} looks, ${results.filter((r) => r.wrong.length).length} with something not seen, ${failed} failed`);
process.exit(failed && results.length < 2 ? 1 : 0);
