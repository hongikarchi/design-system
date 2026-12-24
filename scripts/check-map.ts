// Fails when a file that design-system.map.json sends to other projects imports a file the map does not send, or a
// file that lands somewhere else in the other project than its relative import expects. Each kind goes under a fixed
// folder of the project (the code-manager skill, "Design system (web template)"); this lays every mapped file out
// there and follows its relative imports on both sides. Not followed: import.meta.glob patterns, and specifiers
// that do not start with ./ or ../. It also fails when a component writes a class of a stylesheet that neither it nor
// what it imports loads: a project that takes that component alone would show it without its look (#376). Not seen: a
// class whose only rule is written with others (`:is(a, button).ui-..`).
//   node scripts/check-map.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KIND_ROOT: Record<string, string> = {
  tokens: 'src/tokens',
  components: 'src/components',
  lib: 'src/lib',
  fonts: 'public/fonts',
  images: 'public/images',
  public: 'public',
};

const map = JSON.parse(
  fs.readFileSync(path.join(root, 'design-system.map.json'), 'utf8'),
) as Record<string, Record<string, string>>;
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

/** Every tracked file the map sends, with where it lands in the other project. */
const dest = new Map<string, string>();
const problems: string[] = [];
for (const [kind, entries] of Object.entries(map)) {
  const base = KIND_ROOT[kind];
  if (!base) {
    problems.push(`design-system.map.json: unknown kind "${kind}"`);
    continue;
  }
  for (const [from, to] of Object.entries(entries)) {
    const files = tracked.filter((f) => f === from || f.startsWith(from + '/'));
    if (!files.length) problems.push(`design-system.map.json: "${from}" names no tracked file`);
    for (const f of files) dest.set(f, path.posix.join(base, to, f.slice(from.length)));
  }
}
const landed = new Set(dest.values());

const SUFFIXES = [
  '',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.d.ts',
  '/index.ts',
  '/index.tsx',
  '/index.js',
];
const resolve = (from: string, spec: string, exists: (p: string) => boolean): string | null => {
  const at = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  for (const s of SUFFIXES) if (exists(at + s)) return at + s;
  return null;
};

/** The relative specifiers a file imports: static, side-effect and dynamic imports and `new URL(.., import.meta.url)`
    of a script (a statement must start its line, so prose in comments is not taken), @import and url() of CSS. */
function specifiers(file: string): string[] {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  let specs: string[];
  if (file.endsWith('.css')) {
    const css = text.replace(/\/\*[\s\S]*?\*\//g, '');
    specs = [
      ...[...css.matchAll(/@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)/g)].map((m) => m[1]!),
      ...[...css.matchAll(/url\(\s*['"]?([^'")\s]+)/g)].map((m) => m[1]!),
    ];
  } else
    specs = [
      /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]/gm,
      /^\s*import\s*['"]([^'"]+)['"]/gm,
      /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
      /\bnew URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g,
    ].flatMap((re) => [...text.matchAll(re)].map((m) => m[1]!));
  return [...new Set(specs.filter((s) => s.startsWith('./') || s.startsWith('../')))].map((s) =>
    s.replace(/[?#].*$/, ''),
  );
}

const SCANNED = /\.(ts|tsx|mts|js|mjs|css)$/;
for (const [file, to] of dest) {
  if (!SCANNED.test(file)) continue;
  for (const spec of specifiers(file)) {
    const here = resolve(
      file,
      spec,
      (p) => fs.existsSync(path.join(root, p)) && fs.statSync(path.join(root, p)).isFile(),
    );
    if (!here) continue; // not a file here either: the project's own checks report it
    const want = dest.get(here);
    if (!want) {
      problems.push(`${file} imports ${here}, which design-system.map.json does not send`);
      continue;
    }
    const there = resolve(to, spec, (p) => landed.has(p));
    if (there !== want)
      problems.push(
        `${file} imports "${spec}": in another project that is ${there ?? 'nothing'}, but ${here} lands at ${want}`,
      );
  }
}

const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');
const uncommented = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** The mapped stylesheets with a rule of a class alone (`.ui-input {`), by class; what stands in brackets, as in
    `:is(..)`, is not one. */
const looks = new Map<string, Set<string>>();
for (const file of dest.keys()) {
  if (!file.startsWith('src/lib/') || !file.endsWith('.css')) continue;
  let css = uncommented(read(file));
  for (let was = ''; was !== css;) css = (was = css).replace(/\([^()]*\)/g, '');
  for (const [, name] of css.matchAll(/(?:^|[{},;])\s*\.([a-z][\w-]*)\s*(?=[,{])/g))
    looks.set(name!, (looks.get(name!) ?? new Set()).add(file));
}

/** What every part of a screen stands on: its icons, its focus ring, the area a finger takes. */
const UI = 'src/lib/ui/ui.css';

/** A file and every file it imports, one through another. */
function loaded(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  if (SCANNED.test(file))
    for (const spec of specifiers(file)) {
      const next = resolve(file, spec, (p) => dest.has(p));
      if (next) loaded(next, seen);
    }
  return seen;
}
for (const file of dest.keys()) {
  if (!/^src\/components\/.*(?<!\.test)\.tsx$/.test(file)) continue;
  const has = loaded(file);
  const names = uncommented(read(file)).match(/(?<![\w-])(?:ui|draw|layout)-[a-z][\w-]*/g) ?? [];
  if (names.some((name) => name.startsWith('ui-')) && !has.has(UI))
    problems.push(`${file} writes a class of a screen's part, but does not load ${UI}`);
  for (const name of new Set(names)) {
    const files = [...(looks.get(name) ?? [])];
    if (files.length && !files.some((f) => has.has(f)))
      problems.push(`${file} writes the class ${name}, but does not load ${files.join(' or ')}`);
  }
}

if (problems.length) {
  for (const p of problems) console.error(p);
  console.error(`${problems.length} problem(s) in what design-system.map.json sends`);
  process.exitCode = 1;
} else
  console.log(
    `design-system.map.json: ${dest.size} files, every relative import lands, every component loads its look`,
  );
