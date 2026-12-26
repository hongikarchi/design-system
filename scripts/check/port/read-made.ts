// what the reading operations answer of mutated small projects and of large ones: node scripts/check/port/read-made.ts <seed> <many> [folder…]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { MADE, ODD as ALL, WHOLE as MIRROR } from '../server-odd.ts';
import { start } from './pair.ts';
// the one known difference (docs/rust-server.md, "Open") would hide every other one
const { 'src/flow.js': _flow, ...ODD } = ALL;
let seed = Number(process.argv[2] ?? 1);
const many = Number(process.argv[3] ?? 500);
const large = process.argv.slice(4);
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)]!;
const [n, r] = await Promise.all([start('node'), start('rust')]);
const agent = new http.Agent({ keepAlive: true });
const ask = (port: number, op: string, input: any) =>
  new Promise<{ ms: number; text: string }>((done) => {
    const t = performance.now();
    const q = http.request(
      {
        host: '127.0.0.1',
        port,
        path: `/api/v1/${op}`,
        method: 'POST',
        agent,
        headers: { 'content-type': 'application/json' },
      },
      (a) => {
        let s = '';
        a.setEncoding('utf8');
        a.on('data', (d) => (s += d));
        a.on('end', () => done({ ms: performance.now() - t, text: `${a.statusCode} ${s}` }));
      },
    );
    q.on('error', (e) => done({ ms: 0, text: String(e) }));
    q.end(JSON.stringify(input));
  });
const kinds = new Map<string, number>();
let same = 0;
const seen: Record<string, number> = {};
function differ(what: string, a: string, b: string, keep?: () => void) {
  const s = what.split(' ')[0] + ' ' + (a.startsWith('200') ? '200' : a.slice(0, 40));
  seen[s] = (seen[s] ?? 0) + 1;
  if (a === b) {
    same++;
    return;
  }
  let i = 0;
  while (a[i] === b[i]) i++;
  const key = what.split(' ')[0] + a.slice(0, 4) + b.slice(0, 4);
  const k = (kinds.get(key) ?? 0) + 1;
  kinds.set(key, k);
  if (k <= 4) {
    console.log(
      `${what} at ${i}\n  node ${a.slice(Math.max(0, i - 120), i + 160)}\n  rust ${b.slice(Math.max(0, i - 120), i + 160)}`,
    );
    keep?.();
  }
}
const reads = (
  process.env.READS ??
  'get_project,list_values,list_parts,get_figma_variables,list_code_values,list_code_parts'
).split(',');
for (const folder of large) {
  const [a, b] = await Promise.all([
    ask(n.port, 'create_project', { path: folder }),
    ask(r.port, 'create_project', { path: folder }),
  ]);
  differ('create_project large', a.text, b.text);
  const id = JSON.parse(b.text.slice(4)).id;
  for (const round of [1, 2])
    for (const op of reads) {
      const x = await ask(n.port, op, { project: id }),
        y = await ask(r.port, op, { project: id });
      differ(`${op} large`, x.text, y.text);
      console.log(
        op,
        round,
        `node ${x.ms.toFixed(0)} ms, rust ${y.ms.toFixed(0)} ms, ${x.text.length} letters`,
      );
    }
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-read-'));
const texts = Object.entries({ ...MADE, ...ODD, ...MIRROR }).filter(
  ([, t]) => typeof t === 'string' && t.length < 20_000,
) as [string, string][];
const all = texts.map(([, t]) => t);
const small = [
  'var(',
  ')',
  '(',
  '{',
  '}',
  '/*',
  '*/',
  '//',
  ';',
  ':',
  ',',
  '"',
  "'",
  '`',
  '\\',
  '\n',
  '\r\n',
  '\t',
  ' ',
  '\ufeff',
  '\u00a0',
  '\u2028',
  '가',
  '😀',
  '--a',
  '--color-a',
  '@media',
  '@import',
  ':root',
  '[data-theme="x"]',
  "[data-theme='dark']",
  '.dark',
  'html',
  '#fff',
  'rgb(',
  '1px',
  '-',
  '.',
  '0',
  '9',
  'e',
  '%',
  'calc(',
  '!important',
  'import ',
  'export ',
  'from ',
  ' * ',
  ' as ',
  "'./",
  "'@/",
  '/',
  '..',
  'require(',
  'import(',
  'null',
  'true',
  '[]',
  '{}',
  '<',
  '>',
  '=',
  '$',
  '\0',
];
const cut = (t: string) => {
  const a = Math.floor(rnd() * t.length);
  return t.slice(a, a + Math.floor(rnd() * (rnd() < 0.7 ? 12 : 200)));
};
function mutate(t: string): string {
  for (let k = Math.floor(rnd() * 5); k > 0; k--) {
    const at = Math.floor(rnd() * (t.length + 1));
    const over = rnd() < 0.4 ? Math.floor(rnd() * 30) : 0;
    t =
      t.slice(0, at) +
      (rnd() < 0.2 ? '' : rnd() < 0.7 ? pick(small) : cut(pick(all))) +
      t.slice(at + over);
  }
  return t;
}
const maps = [
  '{}',
  '[]',
  'null',
  '{ "tokens": { "src/tokens": "src/tokens" } }',
  '{ "tokens": { "src/odd.css": "a", "src/tokens/": "b" }, "components": { "src/ui": "c" }, "lib": { "src/lib": "d" }, "fonts": { "public/fonts": "e" } }',
  '{ "components": { "src": "x", "src/ui": "y" }, "values": ["src/odd.css"] }',
  '{ "tokens": 1 }',
  '{ "tokens": { "../x": "a" } }',
  '{ "2": {}, "tokens": { "10": "a", "9": "b", "src/tokens": "t" } }',
];
const names = [
  'design-system.map.json',
  'design-system.json',
  'structure.json',
  'tsconfig.json',
  'jsconfig.json',
  'package.json',
  '.mcp.json',
  '.codex/config.toml',
];
const mapped = (texts.find(([f]) => f === 'design-system.map.json') ?? [])[1];
if (mapped) maps.push(mapped);
const jsons = [
  ...maps,
  ...all.filter((t) => t.trimStart().startsWith('{')),
  '[mcp_servers.design-system]\n',
  '  [ mcp_servers . "design-system" ]',
  '{ "mcpServers": { "design-system": { "url": "x" } } }',
  '{ "source": { "commit": 5 } }',
];
const git = (root: string, ...a: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', root, ...a], {
    stdio: 'ignore',
  });
const end = performance.now() + 100_000;
let did = 0;
for (let round = 0; round < Math.ceil(many / 50) && performance.now() < end; round++) {
  const root = path.join(temp, `p${round}`);
  fs.mkdirSync(root);
  const base: Record<string, string | Buffer> = {
    ...pick([MADE, ODD, MIRROR, { ...MADE, ...ODD }, { ...ODD, ...MIRROR }]),
  };
  for (const [f, t] of Object.entries(base)) {
    if (t.length > 100_000) continue;
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), t);
  }
  if (rnd() < 0.7) {
    git(root, 'init', '-q');
    if (rnd() < 0.5) git(root, 'add', '.');
  }
  const [a, b] = await Promise.all([
    ask(n.port, 'create_project', { path: root }),
    ask(r.port, 'create_project', { path: root }),
  ]);
  differ('create_project', a.text, b.text);
  if (!b.text.startsWith('200')) continue;
  const id = JSON.parse(b.text.slice(4)).id;
  for (let i = 0; i < 50 && performance.now() < end; i++) {
    (globalThis as any).touched = [];
    for (let k = 1 + Math.floor(rnd() * 3); k > 0; k--) {
      const [file, was] = pick(texts);
      let [at, text] = [rnd() < 0.8 ? file : pick(texts)[0], mutate(was)];
      if (rnd() < 0.25) [at, text] = [pick(names), mutate(pick(jsons))];
      (globalThis as any).touched.push(at);
      try {
        fs.mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
        if (rnd() < 0.08) fs.rmSync(path.join(root, at), { force: true });
        else fs.writeFileSync(path.join(root, at), text);
      } catch {}
    }
    did++;
    const touched: string[] = (globalThis as any).touched;
    for (const op of [...reads, ...(rnd() < 0.2 ? ['list_projects', 'get_ai_connection'] : [])]) {
      const [x, y] = await Promise.all([
        ask(n.port, op, reads.includes(op) ? { project: id } : {}),
        ask(r.port, op, reads.includes(op) ? { project: id } : {}),
      ]);
      differ(op, x.text, y.text, () => {
        const k = path.join('.scratch/kept', `${op}-${did}`);
        fs.rmSync(k, { recursive: true, force: true });
        fs.cpSync(root, k, { recursive: true, filter: (f) => path.basename(f) !== '.git' });
      });
    }
    for (const at of touched)
      if (rnd() < (/json|toml/.test(at) ? 0.95 : 0.6)) {
        try {
          if (base[at] === undefined) fs.rmSync(path.join(root, at), { force: true });
          else fs.writeFileSync(path.join(root, at), base[at]);
        } catch {}
      }
  }
  const [c, d] = await Promise.all([
    ask(n.port, 'delete_project', { project: id }),
    ask(r.port, 'delete_project', { project: id }),
  ]);
  differ('delete_project', c.text, d.text);
}
console.log(
  seen,
  { did, same, kinds: Object.fromEntries(kinds) },
  n.err().slice(0, 500),
  r.err().slice(0, 500),
);
n.stop();
r.stop();
fs.rmSync(temp, { recursive: true, force: true });
process.exit();
