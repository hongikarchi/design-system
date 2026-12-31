// node probe.mjs <chrome|firefox|webkit> <390|1440> <part k/n> [ids]   -> out/probe-<engine>-<width>-<k>.json
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { pageOf } from './page.mjs';
const [engine, width, part = '1/1', only = '', look = ''] = process.argv.slice(2);
const W = Number(width), touch = W < 600, [k, n] = part.split('/').map(Number);
const { js, css } = await pageOf();
const types = { '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><html lang="ko" data-theme="${look}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/a.css"><body><button id="top">앞</button><div id="app"></div><button id="end">뒤</button><script type="module" src="/a.js"></script>`);
  if (u === '/a.js') return r.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }).end(js);
  if (u === '/a.css') return r.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }).end(css);
  const f = path.join('public', u);
  if (!fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f));
});
await new Promise((d) => srv.listen(0, '127.0.0.1', d));
const url = `http://127.0.0.1:${srv.address().port}/`;
const b = engine === 'chrome' ? await chromium.launch() : await { firefox, webkit }[engine].launch();
const ctx = await b.newContext({ viewport: { width: W, height: 844 }, hasTouch: touch, reducedMotion: 'reduce', ...(engine === 'firefox' ? {} : { isMobile: touch }) });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(url); await page.waitForFunction('window.ready', null, { timeout: 15000 }).catch((e) => { console.log(errors); throw e; });
await page.addStyleTag({ content: `#app { padding: 16px; max-width: 760px; min-height: 300px } *, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; animation-iteration-count: 1 !important; caret-color: transparent !important }` });
await page.evaluate(() => {
  const app = document.querySelector('#app');
  const kids = new Set(document.body.children);
  window.put = async (s) => {
    unmountReact();
    for (const c of [...document.body.children]) if (!kids.has(c)) c.remove();
    document.activeElement?.blur?.();
    app.innerHTML = '';
    document.documentElement.removeAttribute('style'); document.body.removeAttribute('style');
    if (s.react) mountReact(app, s.id, s.i);
    else { const it = UI.items.get(s.id); app.innerHTML = s.stage ? it.stage(UI.defaults(it)) : it.render({ ...UI.defaults(it), ...s.changed }); UI.init(app); }
    scrollTo(0, 0);
    await document.fonts.ready;
    await window.calm();
  };
  window.calm = () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(d, 0))));
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const name = (e) => { let s = ''; for (; e && e !== app && e !== document.body; e = e.parentElement) { const same = [...(e.parentElement?.children ?? [])].filter((x) => x.localName === e.localName && x.classList[0] === e.classList[0]); s = '/' + e.localName + (e.classList[0] ? '.' + e.classList[0] : '') + (same.length > 1 ? same.indexOf(e) : '') + s; } return s.split('/').slice(-4).join('/'); };
  const all = () => [...document.body.querySelectorAll('*')].filter((e) => e.id !== 'app' && e.id !== 'top' && e.id !== 'end' && e.localName !== 'script' && !e.closest('svg svg, svg > *'));
  window.look = () => {
    const o = app.getBoundingClientRect();
    return all().filter(shown).map((e) => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      const t = [...e.childNodes].filter((x) => x.nodeType === 3 && x.data.trim());
      let lines = 0; if (t.length) { const g = document.createRange(); const ys = new Set(); for (const x of t) { g.selectNodeContents(x); for (const c of g.getClientRects()) if (c.width) ys.add(Math.round(c.top / 4)); } lines = ys.size; }
      return [name(e), [r.x - o.x, r.y - o.y, r.width, r.height].map((v) => Math.round(v)), lines, [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight].map((v) => Math.max(0, v)),
        { app: s.appearance, disp: s.display, pos: s.position, col: s.color, bg: s.backgroundColor, img: s.backgroundImage.slice(0, 90), bt: s.borderTopWidth + s.borderTopStyle, bl: s.borderLeftWidth, sh: s.boxShadow, out: s.outlineStyle, op: s.opacity, fs: s.fontSize, lh: s.lineHeight, fw: s.fontWeight, blur: s.backdropFilter ?? s.webkitBackdropFilter, mask: (s.maskImage ?? s.webkitMaskImage ?? '').slice(0, 60), ov: s.overflowX + s.overflowY, cur: s.cursor, clamp: s.webkitLineClamp, trs: s.transform, scr: s.scrollbarWidth, radius: s.borderTopLeftRadius, ws: s.textOverflow }];
    });
  };
  const SEL = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';
  window.controls = () => [...document.body.querySelectorAll(SEL)].filter((e) => !['top', 'end'].includes(e.id) && !e.disabled && shown(e)).slice(0, 14);
  window.aim = (i) => { const e = controls()[i]; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, what: name(e), type: e.type ?? '' }; };
  const A = ['aria-expanded', 'aria-selected', 'aria-checked', 'aria-pressed', 'aria-invalid', 'aria-current', 'aria-disabled', 'aria-valuenow', 'aria-activedescendant', 'hidden', 'open', 'disabled', 'data-state', 'data-open', 'data-in'];
  window.state = () => {
    const a = document.activeElement, out = [];
    for (const e of all()) {
      const at = A.filter((x) => e.hasAttribute(x)).map((x) => x + (x === 'aria-activedescendant' ? '' : '=' + e.getAttribute(x)));
      if ('value' in e && e.localName !== 'button' && e.localName !== 'li') at.push('v=' + e.value);
      if (e.checked) at.push('checked');
      if (!shown(e)) at.push('unseen');
      const words = [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.data.trim()).join('');
      out.push(name(e) + ' ' + at.join(' ') + ' "' + words.slice(0, 40) + '"');
    }
    let sel = ''; try { if (a && 'selectionStart' in a && a.selectionStart !== null) sel = a.selectionStart + '-' + a.selectionEnd; } catch {}
    return { on: a === document.body ? 'body' : a.id === 'top' || a.id === 'end' ? a.id : name(a), sel, y: Math.round(scrollY / 20), out };
  };
});
const samples = await page.evaluate(() => {
  const s = [];
  for (const it of UI.items.values()) {
    if (it.system !== 'ui' && it.system !== undefined) continue;
    if (it.stage) s.push({ id: it.id, stage: true });
    if (!it.render) continue;
    s.push({ id: it.id, changed: {} });
    for (const [p, vs] of Object.entries(it.props ?? {})) for (const v of vs.slice(1)) s.push({ id: it.id, changed: { [p]: v } });
  }
  for (const [id, all] of Object.entries(REACT)) all.slice(0, 24).forEach((_, i) => s.push({ id, react: true, i }));
  return s;
});
const keyOf = (s) => s.id + (s.react ? ' R' + s.i : s.stage ? ' stage' : ' ' + JSON.stringify(s.changed));
const names = [...new Set(samples.map((s) => s.id))].filter((_, i) => i % n === k - 1);
const mine = samples.filter((s) => (only ? only.split(',').includes(s.id) : names.includes(s.id)));
const res = { engine, width: W, testErrors: await page.evaluate(() => window.testErrors), samples: {} };
const began = Date.now(), LIMIT = Number(process.env.LIMIT ?? 600) * 1000;
const count = {};
// what a press or key changed: the lines that are there now and were not before
const state = (base) => page.evaluate(async (base) => { await calm(); const s = state(); const had = new Set(base); return { ...s, out: s.out.filter((l) => !had.has(l)) }; }, base);
for (const s of mine) {
  const key = keyOf(s), r = (res.samples[key] = {});
  try {
    errors.length = 0;
    await page.evaluate((x) => put(x), s);
    r.look = await page.evaluate(() => look());
    if (errors.length) r.errors = [...errors];
    if (process.env.SHOTS) { fs.mkdirSync('.scratch/engines/out/shots', { recursive: true }); await page.screenshot({ path: `.scratch/engines/out/shots/${key.replace(/[^a-zA-Z0-9]+/g, '_')}-${W}${look}-${engine}.png` }); }
    const slot = s.id + (s.react ? 'R' : 'H');
    count[slot] = (count[slot] ?? 0) + 1;
    if (process.env.LOOK_ONLY || count[slot] > (s.react ? 5 : 3) || Date.now() - began > LIMIT) { if (Date.now() - began > LIMIT) res.cut = (res.cut ?? 0) + 1; continue; }
    const many = await page.evaluate(() => controls().length);
    r.act = {};
    for (let i = 0; i < many; i++) {
      errors.length = 0;
      await page.evaluate((x) => put(x), s);
      const base = (await page.evaluate(() => state())).out;
      let at = await page.evaluate((i) => aim(i), i);
      if (!at) continue;
      const steps = (r.act[i + ' ' + at.what] = {});
      await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
      steps.press = await state(base);
      if (!touch) {
        await page.keyboard.press('Escape'); steps.esc = await state(base);
        await page.evaluate((x) => put(x), s);
        await page.mouse.move(1, 1);
        if (!(await page.evaluate((i) => { const e = controls()[i]; e?.focus(); return document.activeElement === e; }, i))) continue;
        const press = async (key) => { await page.keyboard.press(key); steps[key] = await state(base); };
        await press('Tab'); await press('Shift+Tab'); await press('ArrowDown'); await press('ArrowRight');
        if (at.type !== 'file') await press('Enter');
        await press('5'); await press('Backspace'); await press('Escape');
      } else { await page.keyboard.type('57'); steps.type = await state(base); }
      if (errors.length) steps.errors = [...errors];
    }
  } catch (e) { r.failed = String(e).slice(0, 300); await page.keyboard.press('Escape').catch(() => {}); }
}
res.seconds = Math.round((Date.now() - began) / 1000);
fs.mkdirSync('.scratch/engines/out', { recursive: true });
fs.writeFileSync(`.scratch/engines/out/probe-${engine}-${W}${look}-${k}.json`, JSON.stringify(res));
console.log(engine, W, part, mine.length, 'samples', res.seconds + ' s', 'cut', res.cut ?? 0, 'test errors', res.testErrors?.length ?? 0);
await b.close(); srv.close();
