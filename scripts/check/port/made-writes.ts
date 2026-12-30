/* What the writing operations answer and write in small projects and presets changed at random:
   node scripts/check/port/made-writes.ts <seed> <seconds>
   Each server has a copy of the project, both read one preset; after each write the two copies are held side by side. */
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { MADE, WHOLE } from '../server-odd.ts';
import { start } from './pair.ts';

// the tests' small projects, without the test runner they come with
const NO_RUNNER = 'data:text/javascript,export const expect = 0, onTestFinished = 0;';
registerHooks({
  resolve: (name, context, next) =>
    name === 'vitest' ? { url: NO_RUNNER, shortCircuit: true } : next(name, context),
});
const { FRESH, PRESET } = await import('../../../server/tests/preset-fixture.ts');
const { git, WEB } = await import('../../../server/tests/fixture.ts');
type Files = Record<string, string | Buffer>;

let seed = Number(process.argv[2] ?? 1);
const until = performance.now() + Number(process.argv[3] ?? 60) * 1000;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const upTo = (n: number) => Math.floor(rnd() * n);
const pick = <T>(list: readonly T[]): T => list[upTo(list.length)]!;

// the same commits in both copies
process.env.GIT_AUTHOR_DATE = process.env.GIT_COMMITTER_DATE = '2026-01-01T00:00:00Z';
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ds-writes-')));
const presetRoot = path.join(temp, 'preset');
fs.mkdirSync(presetRoot);
const env = { DESIGN_SYSTEM_PRESET: presetRoot };
const servers = await Promise.all([start('node', env), start('rust', env)]);
const [node, rust] = servers;

const SHEET = [
  '  --color-ink: #010203;',
  '  --color-accent: #abc;',
  '  --space-new: 4px;',
  '  --raw-ink: rgb(1 2 3);',
  '  --size-x: calc(var(--space-new) * 2);',
  '@media (min-width: 1px) { .y { color: #222; } }',
  '/* a note */',
  ':root { --own: 3px; }',
  "@import './ui/later.css';",
  '.x { color: var(--color-unused); background: #123456; padding: 12px; }',
  '',
];
const SCRIPT = [
  "import '../../lib/ui/later';",
  "import { Tag } from '../tag/Tag';",
  "const more = 'var(--line-thin)';",
  "export const style = { color: '#123456', padding: 12 };",
  '// a note',
  '',
];
const SMALL = ['{', '}', ';', '/*', '*/', '"', "'", ',', ' ', '\r\n', '\t', '가', '😀', '--', ')'];
/** A text changed as a person would, now and then as nobody would. */
function changed(file: string, text: string): string {
  for (let k = 1 + upTo(3); k > 0; k--) {
    if (rnd() < 0.02) {
      const at = upTo(text.length + 1);
      text = text.slice(0, at) + (rnd() < 0.3 ? '' : pick(SMALL)) + text.slice(at + upTo(3));
      continue;
    }
    if (rnd() < 0.35) {
      const numbers = [...text.matchAll(/#[0-9a-f]{3,8}\b|\d+(\.\d+)?(px|ms|%)?/g)];
      if (!numbers.length) continue;
      const { index, 0: was } = pick(numbers);
      const now = was.startsWith('#') ? pick(['#0a0b0c', '#fff', '#d0664a']) : `${upTo(40)}px`;
      text = text.slice(0, index) + now + text.slice(index + was.length);
      continue;
    }
    const lines = text.split('\n');
    const at = upTo(lines.length);
    const what = rnd();
    // a line that opens or closes something goes seldom: a file that cannot be read ends the round
    if (what < 0.35 && (!/[{}()]\s*$/.test(lines[at]!) || rnd() < 0.1)) lines.splice(at, 1);
    else if (what < 0.5) lines.splice(upTo(lines.length), 0, lines[at]!);
    else
      lines.splice(
        at,
        0,
        pick(file.endsWith('.css') ? SHEET : /\.tsx?$/.test(file) ? SCRIPT : ['']),
      );
    text = lines.join('\n');
  }
  return text;
}
function put(root: string, file: string, content: string | Buffer | null) {
  const at = path.join(root, file);
  try {
    if (content === null) return fs.rmSync(at, { force: true });
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, content);
  } catch {
    /* a folder of that name is there */
  }
}
const NEW: Files = {
  'src/tokens/ui/later.css': ':root { --later: 1px; --color-ink: #333; }\n',
  'src/lib/ui/later.ts': "import './later.css';\nexport const later = 1;\n",
  'src/lib/ui/later.css': '.later { color: var(--later); }\n',
  'src/components/tag/Tag.css': '.tag { color: var(--color-line); }\n',
  'src/tokens/own.css': ':root {\n  --own: 2px;\n}\n',
  'src/pages/New.tsx':
    "import { Tag } from '@/components/tag/Tag';\nexport const New = () => <Tag />;\n",
};
/** The same values for scripts, as different people write them. */
const MIRROR = 'src/tokens/tokens.ts';
const MIRRORS = [
  "{\n  color: {\n    text: '#111111',\n  },\n} as const",
  "{ color: { ink: '#111111' } }",
  "{color: {ink: '#111111' /* a note */}, own: '3px'}",
  "{\n  'color-ink': '#111111' /* a note */, // and more, of it\n  own: 3}",
  "{\r\n  color: { ink: '#111111', /* a note\r\n  that goes on */\r\n  accent: '#abc' // last\r\n  }\r\n}",
  '{}',
];
const all = (root: string): string[] =>
  (fs.readdirSync(root, { recursive: true, withFileTypes: true }) as fs.Dirent[])
    .filter((one) => one.isFile())
    .map((one) => path.relative(root, path.join(one.parentPath, one.name)).replaceAll('\\', '/'))
    .filter((file) => !file.startsWith('.git/'))
    .sort();

/** The same random changes in each of these folders, which hold the same. */
function change(roots: string[], many: number) {
  for (let k = many; k > 0; k--) {
    const files = all(roots[0]!);
    const file = rnd() < 0.2 || !files.length ? pick([...Object.keys(NEW), MIRROR]) : pick(files);
    if (/^design-system\..*json$/.test(file) && rnd() < 0.9) continue;
    const there = path.join(roots[0]!, file);
    let content: string | Buffer | null = NEW[file] ?? '';
    if (file === MIRROR && rnd() < 0.5) content = `export const tokens = ${pick(MIRRORS)};\n`;
    else if (fs.existsSync(there)) {
      const was = fs.readFileSync(there);
      content = was.includes(0) ? Buffer.concat([was, Buffer.from([upTo(9)])]) : null;
      if (content === null && rnd() < 0.85) content = changed(file, was.toString('utf8'));
    }
    for (const root of roots) put(root, file, content);
  }
}
function commit(root: string) {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'next');
}

type Answer = { status: number; text: string; body: any };
async function ask(port: number, operation: string, input: object): Promise<Answer> {
  const answer = await fetch(`http://127.0.0.1:${port}/api/v1/${operation}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  const text = await answer.text();
  return { status: answer.status, text, body: JSON.parse(text) };
}
const roots = ['', ''];
const plain = ({ status, text }: Answer, at: number) =>
  `${status} ${text}`
    .replaceAll(JSON.stringify(roots[at]).slice(1, -1), '<root>')
    .replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, '<id>')
    .replace(/"(expires_at|time)":("[^"]*"|\d+)/g, '"$1":"<time>"');
const seen: Record<string, number> = {};
const kinds: Record<string, number> = {};
let trail: string[] = [];
function hold(what: string, a: string, b: string): boolean {
  const kind = `${what} ${a.startsWith('200') ? 200 : (/"code":"(\w+)"/.exec(a)?.[1] ?? '')}`;
  seen[kind] = (seen[kind] ?? 0) + 1;
  if (a === b) return true;
  let i = 0;
  while (a[i] === b[i]) i++;
  kinds[kind] = (kinds[kind] ?? 0) + 1;
  if (kinds[kind]! > 3) return false;
  const near = (text: string) => JSON.stringify(text.slice(Math.max(0, i - 200), i + 200));
  console.log(`DIFFERS ${what}\n  node ${near(a)}\n  rust ${near(b)}\n  ${trail.join('; ')}`);
  return false;
}
/** Asks both; the input may name what each server gave an id to. */
async function both(operation: string, input: (at: number) => object) {
  const ids = await Promise.all(servers.map(({ port }, at) => ask(port, operation, input(at))));
  return { same: hold(operation, plain(ids[0]!, 0), plain(ids[1]!, 1)), answers: ids };
}
const holds = (root: string) =>
  all(root)
    .map((file) => `=== ${file}\n${fs.readFileSync(path.join(root, file), 'latin1')}`)
    .join('\n');

/** A look with rules of its own and one that names what the project may lack, for `update_look`. */
const LOOKS: Files = {
  'src/tokens/ui/themes/ink.css':
    ":root[data-theme='ink'] {\n  --edge: var(--line-thin);\n  --color-ink: var(--raw-ink);\n}\n:root[data-theme='ink'] .ui-button { border: var(--edge) solid; }\n",
  'src/tokens/ui/themes/night.css':
    ":root[data-theme='night'] { --color-ink: var(--raw-paper); }\n",
};
const PAGES = [
  '<!doctype html>\n<html lang="ko">\n<body></body>\n</html>\n',
  '\ufeff<!DOCTYPE html>\r\n<HTML\r\n  lang=ko\r\n  data-theme=ink\r\n>\r\n<p>가 😀</p>',
  "<html data-theme='night' class='a > b'></html>",
  '<!-- <html> --><html data-theme><script>"<html>"</script></html>',
  '<html data-theme="brand"></html>',
  '<html lang="{{ lang }}"></html>',
  '<html><html>',
  '<html lang="ko"',
];

const MAPS = [
  {},
  { tokens: { 'src/tokens': 'src/tokens' }, components: { 'src/components': 'components' } },
  {
    tokens: { 'src/tokens/ui': 'ui', 'src/tokens/own.css': 'own.css' },
    lib: { 'src/lib/ui': 'ui' },
  },
];
const NAMES = ['--color-ink', '--color-accent', '--raw-ink', '--space-new', '--own', '--later'];
const VALUES = ['#445566', '7px', 'var(--raw-paper)', 'var(--color-ink)', "'A', serif", ''];
const GROUPS = ['color', 'type', 'space', 'radius', 'line', 'other'];

let rounds = 0;
let steps = 0;
try {
  git(presetRoot, 'init', '-q');
  while (performance.now() < until) {
    rounds++;
    trail = [];
    for (const file of all(presetRoot)) put(presetRoot, file, null);
    for (const [file, text] of Object.entries({ ...PRESET, ...LOOKS } as Files))
      put(presetRoot, file, text);
    commit(presetRoot);
    const base: Files = {
      ...pick([FRESH, FRESH, FRESH, FRESH, FRESH, WEB, MADE, WHOLE, {}]),
      ...(rnd() < 0.8 && { 'index.html': rnd() < 0.6 ? PAGES[0] : pick(PAGES) }),
    };
    const isRepository = rnd() < 0.9;
    for (const at of [0, 1]) {
      const root = (roots[at] = path.join(temp, at ? 'rust' : 'node', `p${rounds}`));
      fs.mkdirSync(root, { recursive: true });
      for (const [file, text] of Object.entries(base))
        if (text.length < 100_000) put(root, file, text);
      if (isRepository) {
        git(root, 'init', '-q', '-b', 'main');
        commit(root);
      }
    }
    if (rnd() < 0.3) change(roots, 2);
    const { answers } = await both('create_project', (at) => ({ path: roots[at] }));
    if (answers.some(({ status }) => status !== 200)) continue;
    const project = answers.map(({ body }) => body.id as string);
    let isSame = true;
    for (let step = 0; isSame && step < 14 && performance.now() < until; step++) {
      steps++;
      if (step > 0 && rnd() < 0.5) {
        trail.push('project changed');
        change(roots, 1 + upTo(3));
      }
      if (isRepository && rnd() < 0.3) roots.forEach(commit);
      if (rnd() < 0.4) {
        trail.push('preset released');
        change([presetRoot], 1 + upTo(4));
        commit(presetRoot);
      }
      let operation = pick([
        ...['create_design_system', 'create_part', 'create_part', 'create_value', 'update_value'],
        ...['update_design_system', 'update_design_system', 'update_design_system'],
        ...['delete_value', 'delete_part', 'update_project_map', 'create_values_from_code'],
        ...['update_look', 'update_look', 'undo_write'],
      ]);
      if (step === 0 && rnd() < 0.9)
        operation = pick(['create_design_system', 'create_design_system', 'create_part']);
      let input: object = {};
      const value = { name: pick(NAMES), value: pick(VALUES) };
      if (/create_design_system|create_part|update_design_system/.test(operation)) {
        input = { preset: 'office' };
        if (operation === 'create_part') {
          const { answers } = await both('get_preset', () => ({ preset: 'office' }));
          const parts: { id: string }[] = answers[0]!.body.offers ?? [];
          input = { ...input, part: parts.length ? pick(parts).id : 'none' };
        }
        if (operation !== 'create_design_system' && rnd() < 0.3)
          input = { ...input, file: pick(['src/tokens/own.css', 'src/tokens/tokens.css']) };
      } else if (operation === 'update_look') {
        input = { look: pick(['ink', 'ink', 'night', 'default', 'none']) };
        if (rnd() < 0.2)
          input = { ...input, file: pick(['src/tokens/own.css', 'src/tokens/tokens.css']) };
      } else if (operation === 'create_value') input = { ...value, group: pick(GROUPS) };
      else if (operation === 'update_value') input = { changes: [value] };
      else if (operation === 'delete_value') input = { name: value.name };
      else if (operation === 'update_project_map') input = { map: pick(MAPS) };
      else if (operation === 'delete_part') {
        const { answers } = await both('list_parts', (at) => ({ project: project[at] }));
        const parts: { id: string }[] = answers[0]!.status === 200 ? answers[0]!.body : [];
        input = { part: parts.length ? pick(parts).id : 'none' };
      } else if (operation === 'create_values_from_code') {
        const { answers } = await both('list_code_values', (at) => ({ project: project[at] }));
        const found = answers[0]!.body.values ?? [];
        if (!found.length) continue;
        const { kind, value } = pick<{ kind: string; value: string }>(found);
        input = { values: [{ kind, value, name: '--color-made', group: pick(GROUPS) }] };
      }
      let undone: (string | undefined)[] = [];
      if (operation === 'undo_write') {
        const { answers } = await both('list_activity', (at) => ({ project: project[at] }));
        const can = ({ operation: did, state }: { operation: string; state: string }) =>
          /from_code|update_design|update_look/.test(did) && state === 'written';
        undone = answers.map(({ body }) => body.find(can)?.id);
        if (!undone[0] || !undone[1]) continue;
      }
      trail.push(`${operation} ${JSON.stringify(input)}`);
      const whole = (at: number) => ({ project: project[at], write: undone[at], ...input });
      const shown = await both(operation, (at) => ({ ...whole(at), dry_run: true }));
      isSame = shown.same;
      if (shown.answers.every(({ status }) => status === 200)) {
        const previews = shown.answers.map(({ body }) => body.preview as string);
        const first = shown.answers[0]!.body.files?.[0]?.path;
        if (first) {
          const page = await both('get_preview', (at) => ({
            project: project[at],
            preview: previews[at],
            path: first,
          }));
          isSame &&= page.same;
        }
        if (rnd() < 0.05) change(roots, 1);
        const written = await both(operation, (at) => ({ ...whole(at), preview: previews[at] }));
        isSame &&= written.same;
        isSame = hold(`files of ${operation}`, holds(roots[0]!), holds(roots[1]!)) && isSame;
      }
      const now = await both('get_project', (at) => ({ project: project[at] }));
      isSame &&= now.same;
      // one that cannot be read any more tells nothing further
      if (now.answers[0]!.status !== 200) break;
    }
    await both('list_activity', (at) => ({ project: project[at] }));
    await both('delete_project', (at) => ({ project: project[at] }));
    for (const root of roots) fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
} finally {
  console.log(
    seen,
    { rounds, steps, differ: kinds },
    node.err().slice(0, 500),
    rust.err().slice(0, 500),
  );
  for (const server of servers) server.stop();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(Object.keys(kinds).length ? 1 : 0);
