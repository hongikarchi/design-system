// Writes the semantic roles as Figma variables, one file per variable mode, in the form the office's
// figma-to-html skill reads: the saved answer of the Figma MCP tool `get_variable_defs`, a flat JSON
// object of name -> value string (references/rules.md F8; scripts/fth_tokens.py). So
//   figma_to_html.py tokens figma/variables.json --out <dir> --mode dark=figma/variables-dark.json
// gives back tokens.css with the same names as tokens.semantic.css (`color/ink` -> `--color-ink`).
//
//   node scripts/export-figma-variables.mjs        writes public/figma/variables.json (default) and variables-<mode>.json
//
// Modes: "default" (tokens.semantic.css), one per themes/<name>.css, and the document look of pages (document,
// document-dark, document-wide-dark from src/tokens/layout/themes/document.css). Values are resolved here,
// without a browser: var() chains, and color-mix(in srgb, X n%, transparent) as X at n% alpha.
// What Figma variables cannot hold the same way is written as the skill expects or listed:
//   - lengths in px as bare numbers ("13"), times with their unit ("120ms")
//   - a font role as its first family name only (a variable holds one family)
//   - shadow/float as Effect(...), motion/ease as plain text: fth_tokens does not convert either
//     and lists them, so a project sets those two by hand (README, "Figma").
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // the repository
const dir = path.join(root, 'src', 'tokens', 'ui');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const decls = css => Object.fromEntries([...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const block = (css, sel) => { const m = css.match(new RegExp(sel.replace(/[[\]"]/g, '\\$&') + '[^{]*\\{([^}]*)\\}')); return m ? decls(m[1]) : {}; };

const raw = decls(read('tokens.raw.css'));
const semantic = block(read('tokens.semantic.css'), ':root');
const roles = [...fs.readFileSync(path.join(dir, 'tokens.js'), 'utf8').matchAll(/path:\s*"([^"]+)",\s*type:\s*"([a-z]+)"/g)].map(m => ({ path: m[1], type: m[2] }));

const modes = { default: {} };
for (const f of fs.readdirSync(path.join(dir, 'themes')).filter(f => f.endsWith('.css')).sort()) {
  const name = f.slice(0, -4);
  modes[name] = block(read('themes/' + f), `:root[data-theme="${name}"]`);
}
/* The document look (src/tokens/layout/themes/document.css) is a medium, not a theme, but in Figma it is the same
   shared roles at other values, so it is three more modes of this collection: document (a light page), document-dark
   (a dark A3 page) and document-wide-dark (a dark 16:9 page). Without them a page put on the canvas has no variable
   to bind its colours to. */
const ldir = path.join(root, 'src', 'tokens', 'layout');
const lread = f => fs.readFileSync(path.join(ldir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const exact = (css, sel) => Object.assign({}, ...[...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(m => m[1].trim() === sel).map(m => decls(m[2])));
const lraw = decls(lread('tokens.raw.css')), ldoc = lread('themes/document.css');
modes.document = { ...lraw, ...exact(ldoc, ':root[data-theme="document"], .layout-page') };
modes['document-dark'] = { ...modes.document, ...exact(ldoc, '.layout-page[data-mode="dark"]') };
modes['document-wide-dark'] = { ...modes['document-dark'], ...exact(ldoc, '.layout-page[data-mode="dark"][data-frame="wide"]') };

const hex = n => Math.round(n).toString(16).padStart(2, '0');
const withAlpha = (color, a) => {
  const m = color.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (!m) return null;
  const base = m[2] ? parseInt(m[2], 16) / 255 : 1;
  return '#' + m[1].toLowerCase() + (base * a >= 0.999 ? '' : hex(base * a * 255));
};

function resolve(value, scope, seen = new Set()) {
  value = value.replace(/var\((--[a-z0-9-]+)\)/g, (_, v) => {
    if (seen.has(v) || !(v in scope)) throw new Error('cannot resolve ' + v);
    return resolve(scope[v], scope, new Set([...seen, v]));
  });
  const mix = value.match(/^color-mix\(in srgb,\s*(#[0-9a-f]{6,8})\s+([\d.]+)%,\s*transparent\)$/i);
  if (mix) return withAlpha(mix[1], +mix[2] / 100);
  const rgba = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (rgba) return withAlpha('#' + hex(+rgba[1]) + hex(+rgba[2]) + hex(+rgba[3]), rgba[4] != null ? +rgba[4] : 1);
  return value;
}

function figmaValue(role, v) {
  if (role.path === 'shadow/float') {
    const m = v.match(/^(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+([\d.]+)(?:px)?\s+(#[0-9a-f]{6,8})$/i);
    return m ? `Effect(type: DROP_SHADOW, color: ${m[4]}, offset: (${m[1]}, ${m[2]}), radius: ${m[3]}, spread: 0)` : v;
  }
  if (role.type === 'color') return v.toLowerCase();
  if (role.path.startsWith('font/')) return v.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
  if (role.type === 'size') {
    const m = v.match(/^(-?[\d.]+)(px|rem)$/);
    if (m) return String(m[2] === 'rem' ? +m[1] * 16 : +m[1]);
  }
  return v;
}

const out = path.join(root, 'public', 'figma');
fs.mkdirSync(out, { recursive: true });
const problems = [];
for (const [mode, over] of Object.entries(modes)) {
  const scope = { ...raw, ...semantic, ...over };
  const defs = {};
  for (const r of roles) {
    const css = '--' + r.path.replaceAll('/', '-');
    if (!(css in scope)) { problems.push(`${mode}: ${r.path} has no value`); continue; }
    try { defs[r.path] = figmaValue(r, resolve(scope[css], scope)); }
    catch (e) { problems.push(`${mode}: ${r.path}: ${e.message}`); }
    if (defs[r.path] === null) problems.push(`${mode}: ${r.path}: colour could not be mixed`);
  }
  const file = mode === 'default' ? 'variables.json' : `variables-${mode}.json`;   // figma-to-html takes any name; hyphens by the naming rule
  fs.writeFileSync(path.join(out, file), JSON.stringify(defs, null, 2) + '\n');
  console.log(`figma/${file}: ${Object.keys(defs).length} variables`);
}
/* the drawing roles are their own variable collection: modes paper (default), deck-dark and cad.
   Lengths stay paper mm as bare numbers (a Figma deck page in pt multiplies by 1/0.3528). */
const ddir = path.join(root, 'src', 'tokens', 'drawing');
const dread = f => fs.readFileSync(path.join(ddir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const dcss = dread('tokens.draw.css');
const droles = [...fs.readFileSync(path.join(ddir, 'tokens.js'), 'utf8').matchAll(/path:\s*"([^"]+)",\s*type:\s*"([a-z]+)"/g)].map(m => ({ path: m[1], type: m[2] }));
const dbase = block(dcss, ':root');
for (const mode of ['paper', 'deck-dark', 'cad']) {
  const scope = { ...raw, ...dbase, ...(mode === 'paper' ? {} : block(dcss, `[data-draw-theme="${mode}"]`)) };
  const defs = {};
  for (const r of droles) {
    const css = '--' + r.path.replaceAll('/', '-');
    if (!(css in scope)) { problems.push(`draw ${mode}: ${r.path} has no value`); continue; }
    try { defs[r.path] = r.type === 'color' ? (resolve(scope[css], scope) || '').toLowerCase() : resolve(scope[css], scope); }
    catch (e) { problems.push(`draw ${mode}: ${r.path}: ${e.message}`); }
    if (r.type === 'color' && !/^#[0-9a-f]{6,8}$|^transparent$/.test(defs[r.path] || '')) problems.push(`draw ${mode}: ${r.path}: colour could not be mixed (${defs[r.path]})`);
  }
  const file = mode === 'paper' ? 'variables-draw.json' : `variables-draw-${mode}.json`;
  fs.writeFileSync(path.join(out, file), JSON.stringify(defs, null, 2) + '\n');
  console.log(`figma/${file}: ${Object.keys(defs).length} variables`);
}
/* the layout roles of a fixed page are a third collection, one mode per frame and ground: a3 (default), wide, dark
   and wide-dark. Lengths are page px as bare numbers. A block is read only where its selector is exactly the one
   named, so `.layout-page[data-frame="wide"]` does not pick up `[data-frame="wide"][data-inset="document"]`. */
const lsem = lread('tokens.semantic.css');   // ldir, lread, exact, lraw, ldoc: above, with the document modes
const lroles = [...fs.readFileSync(path.join(ldir, 'tokens.js'), 'utf8').matchAll(/path:\s*"([^"]+)",\s*type:\s*"([a-z]+)"/g)].map(m => ({ path: m[1], type: m[2] }));
const lbase = { ...raw, ...semantic, ...lraw, ...exact(lsem, ':root'), ...exact(lsem, ':root, .layout-page'), ...exact(ldoc, ':root[data-theme="document"], .layout-page') };
const wide = exact(lsem, '.layout-page[data-frame="wide"]'), dark = exact(ldoc, '.layout-page[data-mode="dark"]');
const lmodes = { a3: {}, wide, dark, 'wide-dark': { ...wide, ...dark, ...exact(ldoc, '.layout-page[data-mode="dark"][data-frame="wide"]') } };
for (const [mode, over] of Object.entries(lmodes)) {
  const scope = { ...lbase, ...over };
  const defs = {};
  for (const r of lroles) {
    const css = '--' + r.path.replaceAll('/', '-');
    if (!(css in scope)) { problems.push(`layout ${mode}: ${r.path} has no value`); continue; }
    try { defs[r.path] = figmaValue(r, resolve(scope[css], scope)); }
    catch (e) { problems.push(`layout ${mode}: ${r.path}: ${e.message}`); }
    if (r.type === 'color' && !/^#[0-9a-f]{6,8}$/.test(defs[r.path] || '')) problems.push(`layout ${mode}: ${r.path}: colour could not be mixed (${defs[r.path]})`);
  }
  const file = mode === 'a3' ? 'variables-layout.json' : `variables-layout-${mode}.json`;
  fs.writeFileSync(path.join(out, file), JSON.stringify(defs, null, 2) + '\n');
  console.log(`figma/${file}: ${Object.keys(defs).length} variables`);
}
if (problems.length) { console.log(problems.join('\n')); process.exitCode = 1; }
