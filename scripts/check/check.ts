// Open the catalogue page, check it, and take a screenshot.
// With --app also registry mistakes (names, missing fields, unknown roles), raw values in a topic's stylesheet,
// drawing marks or texts that cross a cell's edge, and that layout pages are fitted in their cell. Passes when it
// prints OK.
//
//   node scripts/check/check.ts --topic feedback
//   node scripts/check/check.ts --topic feedback --theme dark --open toast
//   node scripts/check/check.ts --all --full
//   node scripts/check/check.ts --app --topic sys:ui --size 1920x1080      (or sys:drawing, sys:layout)
//
// Checks printed: script errors, items that failed to draw, cells whose sample or caption
// overflows the cell, topics that are still missing. Shots go to _check_shots/.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, SHOTS, call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn } from './wait.ts';

const OUT = SHOTS;

const CHECK = String.raw`
() => {
  const out = { errors: [], overflow: [], cap: [], registry: [], count: 0, topics: UI.topics.map(t => t.id + ':' + t.items.length) };
  const known = new Set(UI.tokenGroups.flatMap(g => g.items.map(t => t.path)));
  const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  /* the view checked: a topic, a system (sys:<id>) or a group of one (grp:<system>:<group>) */
  const only = new URLSearchParams(location.search).get('topic');
  const inView = t => !only || t.id === only || (only.startsWith('sys:') && t.system === only.slice(4))
    || (only.startsWith('grp:') && only === 'grp:' + t.system + ':' + (t.group || 'parts'));
  UI.topics.filter(inView).forEach(t => t.items.forEach(it => {
    const bad = m => out.registry.push(it.id + ': ' + m);
    if (!kebab.test(it.id)) bad('id is not kebab-case');
    ['ko', 'en', 'use'].forEach(k => { if (!it[k]) bad('missing ' + k); });
    if (!(it.keywords || []).length || it.keywords.length < 3) bad('needs at least 3 keywords');
    if (!it.stage && !it.render) bad('needs stage() or render()');
    if (it.kind === 'component' && !it.render) bad('a component needs render(p)');
    if (it.kind === 'component' && !(it.tokens || []).length) bad('a component lists its tokens');
    (it.tokens || []).forEach(k => { if (!known.has(k)) bad('unknown token ' + k); });
    Object.entries(it.props || {}).forEach(([k, vals]) => { if (!kebab.test(k)) bad('property ' + k + ' is not kebab-case'); vals.forEach(v => { if (!kebab.test(v)) bad('value ' + v + ' of ' + k + ' is not kebab-case'); }); });
    Object.keys(it.diff || {}).forEach(k => { if (!UI.items.has(k)) bad('diff points at ' + k + ', which is not registered (fine if its topic is not written yet)'); });
    /* the class is the item's prefix + id, the prefix being its system's (ui-, draw-, layout-) or '' for an item whose
       id is its whole class (template-<id>, layout-card) */
    if (it.render) { try { const h = it.render(UI.defaults(it)), cls = UI.prefix(it.id) + it.id; if ((it.kind === 'component' || it.kind === 'template') && !new RegExp('class="[^"]*(?<![\\w-])' + cls + '(?![\\w-])').test(h)) bad('render() has no element with class ' + cls); } catch (e) { bad('render() threw: ' + e.message); } }
    if (it.system === 'layout' && it.prefix !== '' && !it.id.startsWith('layout-') && it.prefix !== 'layout-') bad('a layout item has the class prefix layout-');
  }));
  document.querySelectorAll('.cell[data-id]').forEach(c => {
    if (c.hidden) return;
    out.count++;
    if (c.querySelector('.cell__err')) out.errors.push(c.dataset.id);
    const cr = c.getBoundingClientRect();
    const st = c.querySelector('.cell__stage'), sr = st.getBoundingClientRect();
    let worst = 0;
    st.querySelectorAll('*').forEach(el => {
      if (el.closest("[hidden], dialog:not([open]), .ui-vh, svg") || (el.checkVisibility && !el.checkVisibility())) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
      let p = el.parentElement, clipped = false;
      while (p && p !== st) { const o = getComputedStyle(p); if (o.overflow !== 'visible' || o.overflowX !== 'visible' || o.overflowY !== 'visible') { clipped = true; break; } p = p.parentElement; }
      if (clipped) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.max(cr.left + 1 - r.left, r.right - (cr.right - 1), sr.top - 2 - r.top, r.bottom - (sr.bottom + 2));
      if (d > worst) worst = d;
    });
    if (worst > 1.5) out.overflow.push(c.dataset.id + ' ' + Math.round(worst) + 'px');
    /* no text on a drawing sheet is cut by the cell edge (the sample grounds carry no text, so any
       cut text is a mark's text, whether or not it sits inside a data-mark group) */
    /* a layout sample is a window on a page: what lies outside the window is cut on purpose */
    if (st.querySelector('.layout-stage')) { const cap0 = c.querySelector('.cell__cap'); if (cap0.scrollHeight > cap0.clientHeight + 1) out.cap.push(c.dataset.id); const pg = st.querySelector('.layout-page'); if (!pg || !(parseFloat(pg.style.getPropertyValue('--_k')) > 0)) out.errors.push(c.dataset.id + ': page not fitted'); return; }
    st.querySelectorAll('svg.draw-sheet text').forEach(tx => {
      const r = tx.getBoundingClientRect();
      if (r.width && (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5))
        out.overflow.push(c.dataset.id + ' text "' + tx.textContent.trim().slice(0, 12) + '" is cut by the cell edge');
    });
    /* a drawing mark (with its text, leader, label) lies wholly inside the cell's ground box */
    st.querySelectorAll('[data-mark]').forEach(m => {
      /* measure the visible pieces: leaf shapes and whole texts; a picture nested in the mark
         (its own svg, clipped to its box) counts as its box */
      const sheet = m.closest('svg.draw-sheet'), r = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, width: 0 };
      m.querySelectorAll('*').forEach(el => {
        if (el.closest('text') && el.tagName !== 'text') return;
        if (el.tagName !== 'text' && el.tagName !== 'svg' && el.children.length) return;
        const inner = el.closest('svg');
        let box;
        if (inner && inner !== sheet) {   /* a nested svg's own viewport, from its x, y, width, height */
          const k = inner.parentNode.getScreenCTM(), p = (x, y) => new DOMPoint(x, y).matrixTransform(k);
          const a = p(inner.x.baseVal.value, inner.y.baseVal.value), b = p(inner.x.baseVal.value + inner.width.baseVal.value, inner.y.baseVal.value + inner.height.baseVal.value);
          box = { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y), width: 1, height: 1 };
        } else box = el.getBoundingClientRect();
        if (!box.width && !box.height) return;
        r.left = Math.min(r.left, box.left); r.top = Math.min(r.top, box.top); r.right = Math.max(r.right, box.right); r.bottom = Math.max(r.bottom, box.bottom); r.width = 1;
      });
      if (r.width && (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5))
        out.overflow.push(c.dataset.id + ' mark crosses the cell edge by ' + Math.round(Math.max(sr.left - r.left, r.right - sr.right, sr.top - r.top, r.bottom - sr.bottom)) + 'px');
    });
    const cap = c.querySelector('.cell__cap');
    if (cap.scrollHeight > cap.clientHeight + 1) out.cap.push(c.dataset.id);
    const name = c.querySelector('.cell__pick');
    if (name.scrollWidth > name.clientWidth + 1) out.cap.push(c.dataset.id + ' (name)');
  });
  return out;
}
`;

interface CheckResult {
  errors: string[];
  overflow: string[];
  cap: string[];
  registry: string[];
  count: number;
  topics: string[];
}

// the layout system's own stylesheets, checked for a layout topic (the topic files have no stylesheet of their own)
const LAYOUT_CSS: Record<string, string[]> = {
  'page-frame': ['layout.css'],
  'type-roles': ['layout.css'],
  furniture: ['layout.css'],
  'page-parts': ['parts.css', 'schedule.css'],
  'a3-parts': ['parts.a3.css'],
  'deck-parts': ['parts.deck.css'],
};
const LAYOUT_SYSTEM_CSS = [
  'layout.css',
  'parts.css',
  'parts.a3.css',
  'parts.deck.css',
  'schedule.css',
];
// a px length in a layout stylesheet is fine when a comment on its line or over its section says where it comes from
const SOURCE =
  /\[A\]|\[B\]|DESIGN\.md|build\.py|perform_pages|tokens\.yaml|by eye|\bpages? \d|:\d+|#[a-zA-Z]|deck|source/;

async function main(): Promise<number> {
  const { values: a } = parseArgs({
    options: {
      topic: { type: 'string', default: '' },
      theme: { type: 'string', default: '' },
      open: { type: 'string', default: '' },
      q: { type: 'string', default: '' },
      size: { type: 'string', default: '1600x900' },
      full: { type: 'boolean', default: false }, // capture the whole page, not one window
      all: { type: 'boolean', default: false }, // no topic filter
      out: { type: 'string', default: '' },
      // open the real page (the served catalogue, src/pages/Catalog.tsx) instead of the test sheet
      app: { type: 'boolean', default: false },
    },
  });

  const [w, h] = a.size.split('x').map((x) => parseInt(x, 10)) as [number, number];
  const q: string[] = [];
  if (a.topic && !a.all) q.push(`topic=${a.topic}`);
  if (a.theme) q.push(`theme=${a.theme}`);
  if (a.open) q.push(`open=${a.open}`);
  if (a.q) q.push(`q=${a.q}`);
  const url = await served('catalog', q.length ? '?' + q.join('&') : '');
  // no ':' in a Windows file name
  const name = (
    a.out || [a.topic || 'all', a.theme, a.open, String(w)].filter((x) => x).join('_')
  ).replaceAll(':', '-');
  fs.mkdirSync(OUT, { recursive: true });

  let problems = 0;
  const b = await launch();
  const page = await b.newPage({ viewport: { width: w, height: h } });
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`pageerror: ${String(e.message ?? e)}`));
  await page.goto(url);
  await drawn(page);
  // set on the root, as the menu offers only light and dark: `sample` is there for the checks
  if (a.theme) await page.evaluate(`document.documentElement.dataset.theme = '${a.theme}'`);
  const res: CheckResult = await page.evaluate(call(CHECK));
  const missing = logs.filter((l) => l.includes('ERR_FILE_NOT_FOUND'));
  const real = logs.filter((l) => !l.includes('ERR_FILE_NOT_FOUND'));
  console.log(
    `cells shown: ${res.count}   topics loaded: ${res.topics.length}  (${res.topics.join(', ')})`,
  );
  if (missing.length) console.log(`topic files not there yet: ${missing.length}`);
  let css: string[] = [];
  if (a.topic) {
    const drawing = path.join(ROOT, 'src', 'lib', 'drawing');
    const layout = path.join(ROOT, 'src', 'lib', 'layout');
    const files: string[] = [];
    let ids: string[];
    if (a.topic.startsWith('sys:')) {
      const sid = a.topic.slice(4);
      ids = res.topics.map((t) => t.split(':')[0] ?? '');
      const sysOf: Record<string, string> = await page.evaluate(
        'Object.fromEntries(UI.topics.map(t => [t.id, t.system]))',
      );
      ids = ids.filter((t) => sysOf[t] === sid);
      if (sid === 'layout') files.push(...LAYOUT_SYSTEM_CSS.map((n) => path.join(layout, n)));
    } else {
      ids = [a.topic];
    }
    for (const t of ids) {
      for (const cand of [
        path.join(ROOT, 'src', 'lib', 'ui', 'topics', `${t}.css`),
        path.join(ROOT, 'src', 'lib', 'ui', 'topics', `${t}.samples.css`),
        path.join(drawing, 'topics', `${t}.css`),
      ])
        if (fs.existsSync(cand)) files.push(cand);
      files.push(
        ...(LAYOUT_CSS[t] ?? []).map((n) => path.join(layout, n)).filter((p) => !files.includes(p)),
      );
    }
    for (const f of files) css = css.concat(checkCss(f, drawing, layout));
  }
  for (const [label, items] of [
    ['script messages', real],
    ['failed to draw', res.errors],
    ['registry', res.registry],
    ['stylesheet', css],
    ['sample overflows its cell', res.overflow],
    ['caption overflows', res.cap],
  ] as [string, string[]][]) {
    if (items.length) {
      problems += items.length;
      console.log(`${label} (${items.length}):`);
      for (const i of items) console.log('   ', i);
    }
  }
  const shot = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: a.full });
  console.log('shot:', shot);
  await b.close();
  console.log(!problems ? 'OK' : `${problems} problem(s)`);
  return problems ? 1 : 0;
}

/** Whether f lies under the folder dir (Python's `dir in f.parents`). */
function under(dir: string, f: string): boolean {
  return f.startsWith(dir + path.sep);
}

/** The first group of every match of re (made global) in text: Python's re.findall with one group. */
function findall(re: RegExp, text: string): string[] {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  return [...text.matchAll(g)].map((m) => m[1] ?? '');
}

function checkCss(f: string, drawing: string, layout: string): string[] {
  const out: string[] = [];
  const text = fs.readFileSync(f, 'utf-8');
  if (text.includes('lint: raw-values-allowed')) return out;
  const isLayout = under(layout, f);
  const isDrawing = under(drawing, f);
  const sem = path.join(ROOT, 'src', 'tokens', 'ui', 'tokens.semantic.css');
  const roles = new Set(findall(/^\s*(--[a-z][a-z0-9-]*)\s*:/m, fs.readFileSync(sem, 'utf-8')));
  for (const r of findall(/(--_[a-z0-9-]+)/, text)) roles.add(r);
  // no roles: a page writes them on the one part that reads them
  for (const r of ['--number-field-unit', '--pane-edge', '--panel-gap']) roles.add(r);
  for (const r of ['--chosen-ground', '--chosen-ink']) roles.add(r); // the pair of a chosen thing in high contrast (ui.css)
  // drawing roles (tokens.draw.css, draw.css) and layout roles (tokens.semantic.css there) are roles too; their raw level is not
  for (const extra of [
    path.join(ROOT, 'src', 'tokens', 'drawing', 'tokens.draw.css'),
    path.join(drawing, 'draw.css'),
    path.join(ROOT, 'src', 'tokens', 'layout', 'tokens.semantic.css'),
  ]) {
    for (const r of findall(/(--[a-z][a-z0-9-]*)\s*:/, fs.readFileSync(extra, 'utf-8')))
      if (!r.startsWith('--raw-')) roles.add(r);
  }
  const rawLines = text.split('\n');
  // the first comment of a layout stylesheet may name the source of the whole file (schedule.css: "Source: [A] ...")
  const m0 = /^\s*\/\*(.*?)\*\//s.exec(text);
  const fileHead = m0 ? (m0[1] ?? '') : '';
  const body = text.replace(/\/\*.*?\*\//gs, (m) => '\n'.repeat(m.split('\n').length - 1));
  const where = `${path.basename(path.dirname(f))}/${path.basename(f)}`;
  // for each line, the text of the comment nearest above it (or on it)
  let lastComment = '';
  const commentAt: string[] = [];
  let inC = false;
  let buf = '';
  for (const line of rawLines) {
    const seg = line;
    if (inC || seg.includes('/*')) {
      buf += seg + ' ';
      inC = seg.includes('/*')
        ? !(seg.split('/*').at(-1) ?? '').includes('*/')
        : !seg.includes('*/');
      if (!inC) {
        lastComment = buf;
        buf = '';
      }
    }
    commentAt.push(lastComment + (line.includes('/*') ? ' ' + line : ''));
  }
  body.split('\n').forEach((line, i) => {
    const n = i + 1;
    const s = line.trim();
    if (/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(line))
      out.push(`${where}:${n}: raw colour: ${s.slice(0, 90)}`);
    for (const v of findall(/var\((--[a-z][a-z0-9-]*)/, line)) {
      if (!roles.has(v)) out.push(`${where}:${n}: unknown role ${v}: ${s.slice(0, 70)}`);
    }
    if (!isLayout && /font-size:\s*(0\.[0-5]\d*rem|0\.6[0-7]\d*rem|[0-9]px|10px)/.test(line))
      out.push(`${where}:${n}: type smaller than the small role: ${s.slice(0, 90)}`);
    if (isDrawing && /var\(--color-/.test(line))
      out.push(
        `${where}:${n}: UI colour role in a drawing (paper stays white; use draw/*): ${s.slice(0, 80)}`,
      );
    if (/var\(--raw-/.test(line)) out.push(`${where}:${n}: level 1 token: ${s.slice(0, 90)}`);
    if (findall(/(\d*\.?\d+)px\b/, line).some((v) => parseFloat(v) > 2 && v !== '999')) {
      if (!isLayout) out.push(`${where}:${n}: px size (use rem or a role): ${s.slice(0, 90)}`);
      else if (!SOURCE.test(commentAt[n - 1] ?? '') && !SOURCE.test(fileHead))
        out.push(`${where}:${n}: px length without a source comment: ${s.slice(0, 90)}`);
    }
  });
  return out;
}

process.exit(await main());
