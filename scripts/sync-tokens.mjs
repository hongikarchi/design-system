// Writes each item's `tokens: [...]` list from what its stylesheet block really uses.
//   node scripts/sync-tokens.mjs [topic ...]      (no topic: every topic with both files, and every layout topic)
// A block starts at the marked comment "/* ===== <id> · <name> =====" and runs to the next one.
// Roles come from tokens.js; a custom property that is not a role (a private --_x) is left out.
// Shared pieces styled before the first marked block (.ui-input, .ui-label ...) count for every
// item of the file whose markup uses their class.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = path.join(repo, 'src', 'lib'), tokens = path.join(repo, 'src', 'tokens');
const root = path.join(lib, 'ui');                                   // the UI topics
const drawRoot = path.join(lib, 'drawing');
const layoutRoot = path.join(lib, 'layout');
const layoutTopicsDir = path.join(lib, 'catalog', 'layout');         // the layout system's catalogue topics
const roles = [path.join(tokens, 'ui', 'tokens.js'), path.join(tokens, 'drawing', 'tokens.js'), path.join(tokens, 'layout', 'tokens.js')].filter(f => fs.existsSync(f))
  .flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/path:\s*"([^"]+)"/g)].map(m => m[1]));
const byVar = new Map(roles.map(r => ['--' + r.replaceAll('/', '-'), r]));
const dir = path.join(root, 'topics');
/* a vocabulary term (kind: 'term') lists the roles its concept is about, set by hand; the roles its
   sample's furniture uses are not its values, so terms are left alone here */
const catFile = path.join(lib, 'catalog', 'catalog.json');
const kinds = new Map(fs.existsSync(catFile) ? JSON.parse(fs.readFileSync(catFile, 'utf8')).topics.flatMap(t => t.items.map(i => [i.id, i.kind])) : []);
const layoutTopics = fs.readdirSync(layoutTopicsDir).filter(f => f.endsWith('.js') && /UI\.topic\(/.test(fs.readFileSync(path.join(layoutTopicsDir, f), 'utf8'))).map(f => f.slice(0, -3));
const topics = process.argv.slice(2).length ? process.argv.slice(2)
  : [...fs.readdirSync(dir).filter(f => f.endsWith('.ts') && f !== 'index.ts').map(f => f.slice(0, -3)), ...layoutTopics];

/* A layout topic has no stylesheet of its own: its parts are styled in the layout system's files. An item's roles
   are those of every rule whose subject carries the item's class, one of its __pieces, or a class named in the item's
   `classes: [...]`. The subject is the last compound of a selector that names a layout- (or draw-) class, so
   ".layout-toc__names b" counts for the index and ".layout-page[data-mode=dark] .layout-caption" for the caption,
   not for the page. A class draw-* is looked up in the drawing system's stylesheets (a mark the page borrows). */
const rulesOf = file => [...fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(m => ({ subjects: m[1].split(',').map(x => x.trim().split(/\s+|>|~|\+/).filter(Boolean).reverse().find(c => /\.(layout|draw)-/.test(c)) || ''), body: m[2] }));
const layoutRules = ['layout.css', 'parts.css', 'parts.a3.css', 'parts.deck.css', 'schedule.css', 'lane-graph.css'].flatMap(n => rulesOf(path.join(layoutRoot, n)))
  .concat(['draw.css', ...fs.readdirSync(path.join(drawRoot, 'topics')).filter(n => n.endsWith('.css')).map(n => 'topics/' + n)].flatMap(n => rulesOf(path.join(drawRoot, n))));
function syncLayout(t) {
  const jsFile = path.join(layoutTopicsDir, t + '.js');
  let js = fs.readFileSync(jsFile, 'utf8'), changed = 0, n = 0;
  for (const m of [...js.matchAll(/\n(\s*)\{\s*\n\s*id:\s*'([a-z0-9-]+)'/g)].reverse()) {
    const at = m.index, rest = js.slice(at + 1), next = rest.search(/\n\s*\{\s*\n\s*id:\s*'/), scope = next < 0 ? rest : rest.slice(0, next);
    const tm = scope.match(/tokens:\s*\[[^\]]*\]/);
    if (!tm) continue;
    n++;
    const id = m[2], own = id.startsWith('layout-') ? id : 'layout-' + id;
    const extra = ((scope.match(/classes:\s*\[([^\]]*)\]/) || [])[1] || '').match(/[a-z0-9_-]+/g) || [];
    const hit = c => new RegExp(`\\.${c}(?![a-z0-9-])`);
    const mine = r => r.subjects.some(sub => [own, ...extra].some(c => hit(c).test(sub) || new RegExp(`\\.${c}__`).test(sub)));
    const used = [...new Set(layoutRules.filter(mine).flatMap(r => [...r.body.matchAll(/var\((--[a-z0-9-]+)/g)].map(x => byVar.get(x[1])).filter(Boolean)))];
    used.sort((a, b) => roles.indexOf(a) - roles.indexOf(b));
    const line = `tokens: [${used.map(r => `'${r}'`).join(', ')}]`;
    if (tm[0] !== line) { js = js.slice(0, at + 1 + tm.index) + line + js.slice(at + 1 + tm.index + tm[0].length); changed++; }
  }
  fs.writeFileSync(jsFile, js);
  console.log(`${t} (layout): ${n} items, ${changed} lists rewritten`);
}

for (const t of topics) {
  if (layoutTopics.includes(t)) { syncLayout(t); continue; }
  const tdir = fs.existsSync(path.join(dir, t + '.ts')) ? dir : path.join(drawRoot, 'topics');   // a drawing topic
  const cssFile = path.join(tdir, t + '.css'), jsFile = path.join(tdir, t + '.ts');
  if (!fs.existsSync(cssFile) || !fs.existsSync(jsFile)) { console.log(`${t}: skipped (needs both files)`); continue; }
  const css = fs.readFileSync(cssFile, 'utf8');
  let js = fs.readFileSync(jsFile, 'utf8');
  const marks = [...css.matchAll(/\/\* =====\s*([a-z0-9-]+)\s*·/g)];
  let changed = 0, missing = [];
  const shared = new Map();   /* class of a shared piece -> the roles its rules use */
  for (const r of css.slice(0, marks.length ? marks[0].index : 0).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const rs = [...r[2].matchAll(/var\((--[a-z0-9-]+)/g)].map(x => byVar.get(x[1])).filter(Boolean);
    for (const c of r[1].matchAll(/\.(ui-[a-z0-9-]+)/g)) shared.set(c[1], new Set([...(shared.get(c[1]) || []), ...rs]));
  }
  marks.forEach((m, i) => {
    if (kinds.get(m[1]) === 'term') return;
    const id = m[1], block =css.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : css.indexOf('/* frames for the samples', m.index) > 0 ? css.indexOf('/* frames for the samples', m.index) : css.length);
    const at = js.search(new RegExp(`\\bid:\\s*'${id}'`));
    if (at < 0) { missing.push(id); return; }
    const rest = js.slice(at + 1), next = rest.search(/\n\s*\{\s*\n?\s*id:\s*'/);
    const scope = next < 0 ? rest : rest.slice(0, next);
    const fromShared = [...shared.keys()].filter(c => new RegExp(`\\b${c}\\b(?!_)`).test(scope) || new RegExp(`\\.${c}\\b(?!_)`).test(block)).flatMap(c => [...shared.get(c)]);
    const used = [...new Set([...[...block.matchAll(/var\((--[a-z0-9-]+)/g)].map(x => byVar.get(x[1])).filter(Boolean), ...fromShared])];
    used.sort((a, b) => roles.indexOf(a) - roles.indexOf(b));
    const tm = scope.match(/tokens:\s*\[[^\]]*\]/);
    if (!tm) return;
    const line = `tokens: [${used.map(r => `'${r}'`).join(', ')}]`;
    if (tm[0] !== line) { js = js.slice(0, at + 1 + tm.index) + line + js.slice(at + 1 + tm.index + tm[0].length); changed++; }
  });
  fs.writeFileSync(jsFile, js);
  console.log(`${t}: ${marks.length} blocks, ${changed} lists rewritten${missing.length ? ', no item for: ' + missing.join(', ') : ''}`);
}
