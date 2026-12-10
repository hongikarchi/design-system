// Writes each item's `tokens: [...]` list from what its stylesheet block really uses.
//   node components/ui/tools/sync-tokens.mjs [topic ...]      (no topic: every topic with both files)
// A block starts at the marked comment "/* ===== <id> · <name> =====" and runs to the next one.
// Roles come from tokens.js; a custom property that is not a role (a private --_x) is left out.
// Shared pieces styled before the first marked block (.ui-input, .ui-label ...) count for every
// item of the file whose markup uses their class.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const drawRoot = path.join(path.dirname(root), 'drawing');
const roles = [path.join(root, 'tokens.js'), path.join(drawRoot, 'tokens.js')].filter(f => fs.existsSync(f))
  .flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/path:\s*"([^"]+)"/g)].map(m => m[1]));
const byVar = new Map(roles.map(r => ['--' + r.replaceAll('/', '-'), r]));
const dir = path.join(root, 'topics');
/* a vocabulary term (kind: 'term') lists the roles its concept is about, set by hand; the roles its
   sample's furniture uses are not its values, so terms are left alone here */
const catFile = path.join(root, 'catalog.json');
const kinds = new Map(fs.existsSync(catFile) ? JSON.parse(fs.readFileSync(catFile, 'utf8')).topics.flatMap(t => t.items.map(i => [i.id, i.kind])) : []);
const topics = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));

for (const t of topics) {
  const tdir = fs.existsSync(path.join(dir, t + '.js')) ? dir : path.join(drawRoot, 'topics');   // a drawing topic
  const cssFile = path.join(tdir, t + '.css'), jsFile = path.join(tdir, t + '.js');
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
