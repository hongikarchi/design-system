/* Whether both servers read every script of real repositories, and the same out of each:
     node scripts/check/port/read-own.ts <folder…>       or the folders, one to a line, in the file that FOLDERS names
   A folder is a project's or its repository's; all of the repository is read. Nothing is written into it and no server
   is given it: the files git tracks or would track are copied into a folder of the trial's own, once file by file
   (each script, and each script of a page, as a file by itself, whatever folder it lies in) and once as they lie. It
   prints kinds and counts only. DETAILS names a file for the names; it is for this PC alone. Needs both servers, as
   pair.ts says: `cargo build --release` in server-next/, `npm install` in server/. */
import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { markupOf } from '../../../server/src/code/markup.ts';
import { withoutPacked } from '../../../server/src/code/packed.ts';
import { ROOT, start } from './pair.ts';

const { parse } = (await import(
  pathToFileURL(createRequire(path.join(ROOT, 'server/package.json')).resolve('@babel/parser')).href
)) as typeof import('../../../server/node_modules/@babel/parser/typings/babel-parser.d.ts');
const SCRIPT = /\.[cm]?[jt]sx?$/i; // server/src/code/code-files.ts
const PAGE = /\.html?$/i;
const JAVASCRIPT = /^(|module|(text|application)\/(javascript|babel|jsx))$/; // server/src/code/code-values.ts
const MB = 1024 * 1024;
const COPIED = /\.(css|scss|sass|less|[cm]?[jt]sx?|vue|svelte|html?|mdx|svg|json)$/i;
const folders = process.env.FOLDERS
  ? fs.readFileSync(process.env.FOLDERS, 'utf8').split(/\r?\n/).filter(Boolean)
  : process.argv.slice(2);

const count = (kinds: string[]): string => {
  const of = new Map<string, number>();
  for (const kind of kinds) of.set(kind, (of.get(kind) ?? 0) + 1);
  return [...of]
    .sort((a, b) => b[1] - a[1])
    .map(([kind, n]) => `${kind} ${n}`)
    .join(', ');
};
const git = (folder: string, ...args: string[]): string =>
  execFileSync(
    'git',
    ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', folder, ...args],
    { encoding: 'utf8', maxBuffer: 256 * MB, stdio: ['ignore', 'pipe', 'ignore'] },
  );
function commit(folder: string): void {
  const own = ['-c', 'core.longpaths=true', '-c', 'core.autocrlf=false'];
  for (const args of [
    ['init', '-q'],
    [...own, 'add', '-A', '-f'],
  ])
    git(folder, ...args);
}
/** As the servers read a file's text (server/src/code/code-files.ts), or why they leave it out. */
function textOf(file: string): { text: string } | { why: string } {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return { why: 'gone from disk' };
  if (!stat.isFile()) return { why: 'a link or a folder' };
  if (stat.size > 32 * MB) return { why: 'larger than 32 MB' };
  const bytes = fs.readFileSync(file);
  if (!(bytes[0] === 0xff && bytes[1] === 0xfe) && bytes.includes(0)) return { why: 'not text' };
  const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf16le'
      : marked || isUtf8(bytes)
        ? 'utf8'
        : 'latin1';
  const text = withoutPacked(bytes.toString(encoding));
  return text.length > MB ? { why: 'larger than 1 MB without what is packed in' } : { text };
}
/** A file that only repeats others is asked beside its like: a value it shares with a source is not listed of it. */
const isBuilt = (file: string, text: string): boolean =>
  /\.min\.\w+$/i.test(file) ||
  /__webpack_require__|^\s*\/\/ ?#region \S+\.\w+$/m.test(text) ||
  (text.match(/^\s*(\/\/|\/\*) (\S+\/)?[\w@.-]+\.([cm]?[jt]sx?|s?css)( \*\/)?$/gm)?.length ?? 0) >=
    3 ||
  (text.length > 5000 && text.length / text.split('\n').length > 1000);
/** What Babel says of a script, asked as the Node server asks it (server/src/code/script.ts). */
function babel(file: string, text: string): string {
  type Plugins = NonNullable<NonNullable<Parameters<typeof parse>[1]>['plugins']>;
  const tries: [string, Plugins][] = /\.[cm]?ts$/i.test(file)
    ? [['TypeScript', ['typescript']]]
    : /\.tsx$/i.test(file)
      ? [['TypeScript', ['typescript', 'jsx']]]
      : [
          ['JavaScript', ['jsx']],
          ['Flow', ['jsx', 'flow']],
        ];
  let first = '';
  for (const [name, plugins] of tries)
    try {
      const { errors } = parse(text, {
        sourceType: 'unambiguous',
        errorRecovery: true,
        allowReturnOutsideFunction: true,
        plugins: [...plugins, 'decorators'],
      });
      const said = [
        ...new Set((errors as { reasonCode?: string }[] | null)?.map((one) => one.reasonCode)),
      ].sort();
      return `${name}, ${said.length ? `with a mistake (${said.join(' + ')})` : 'without a mistake'}`;
    } catch (error) {
      first ||= `gives up at ${(error as { reasonCode?: string }).reasonCode ?? 'an error of its own'}`;
    }
  return first;
}

const preset = { DESIGN_SYSTEM_PRESET: ROOT };
const servers = await Promise.all([start('node', preset), start('rust', preset)]);
const ask = async (op: string, input: object): Promise<[string, string]> => {
  const texts: string[] = [];
  for (const { port } of servers) {
    const answer = await fetch(`http://127.0.0.1:${port}/api/v1/${op}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', connection: 'close' },
      body: JSON.stringify(input),
    });
    texts.push(`${answer.status} ${await answer.text()}`);
  }
  return texts as [string, string];
};
const link = async (folder: string): Promise<string> => {
  const [a, b] = (await ask('create_project', { path: folder })).map((one) => {
    if (!one.startsWith('200 ')) throw new Error('a copy could not be linked');
    return JSON.parse(one.slice(4)).id as string;
  });
  if (a !== b) throw new Error('the servers name the copy differently');
  return a!;
};
interface Value {
  kind: string;
  value: string;
  where: string[];
  near?: Value[];
}
interface Read {
  skipped: Set<string>;
  pages: Set<string>;
  values: Map<string, string[]>;
  parts: Map<string, string[]>;
}
/** What each server says of each file of a copy: read or not, its values with their lines, its parts. */
async function readFiles(id: string): Promise<{ reads: [Read, Read]; same: boolean }> {
  const values = await ask('list_code_values', { project: id });
  const parts = await ask('list_code_parts', { project: id });
  const reads = [0, 1].map((i): Read => {
    const v = JSON.parse(values[i]!.slice(4)) as { values: Value[]; skipped: string[] };
    const p = JSON.parse(parts[i]!.slice(4)) as {
      parts: { name: string; file: string }[];
      skipped: string[];
    };
    const read: Read = {
      skipped: new Set(p.skipped),
      pages: new Set(v.skipped.filter((file) => PAGE.test(file))),
      values: new Map(),
      parts: new Map(),
    };
    const add = (to: Map<string, string[]>, file: string, one: string): void => {
      to.set(file, [...(to.get(file) ?? []), one]);
    };
    for (const one of v.values.flatMap((value) => [value, ...(value.near ?? [])]))
      for (const where of one.where) {
        const at = where.lastIndexOf(':');
        add(read.values, where.slice(0, at), `${one.kind} ${one.value}${where.slice(at)}`);
      }
    for (const one of p.parts) add(read.parts, one.file, one.name);
    return read;
  }) as [Read, Read];
  return { reads, same: values[0] === values[1] && parts[0] === parts[1] };
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-own-'));
const details: string[] = [];
let failed = false;
try {
  for (const [at, folder] of folders.entries()) {
    const since = performance.now();
    const top = git(folder, 'rev-parse', '--show-toplevel').trim();
    const inside = git(folder, 'rev-parse', '--show-prefix').trim();
    const list = [
      ...new Set(git(top, 'ls-files', '-z', '-co', '--exclude-standard').split('\0')),
    ].filter(Boolean);
    const scripts = list.filter((file) => SCRIPT.test(file));
    const pages = list.filter((file) => PAGE.test(file));
    const never = list.filter((file) => /\.(vue|svelte)$/i.test(file));

    // file by file
    const groups = ['source', 'built'].map((name) => path.join(temp, `${at}-${name}`));
    for (const group of groups) fs.mkdirSync(group);
    interface One {
      file: string;
      name: string;
      text: string;
      kind: 'script' | 'page' | 'script of a page';
      group: number;
    }
    const all: One[] = [];
    const apart: string[] = [];
    const put = (file: string, kind: One['kind'], name: string, text: string, from?: string) => {
      const group = kind !== 'page' && isBuilt(name, text) ? 1 : 0;
      const to = `f/${String(all.length).padStart(6, '0')}/${name}`;
      all.push({ file, name: to, text, kind, group });
      const target = path.join(groups[group]!, to);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (from) fs.copyFileSync(from, target);
      else fs.writeFileSync(target, text);
    };
    for (const file of [...scripts, ...pages]) {
      const from = path.join(top, file);
      const read = textOf(from);
      const page = PAGE.test(file);
      if ('why' in read) {
        apart.push(`${page ? 'page' : 'script'} ${read.why}`);
        details.push(`${at + 1} apart: ${read.why}: ${file}`);
        continue;
      }
      put(file, page ? 'page' : 'script', path.basename(file), read.text, from);
      if (page)
        for (const piece of markupOf(read.text))
          if (piece.kind === 'script' && JAVASCRIPT.test(piece.name) && piece.text.trim())
            put(file, 'script of a page', 'page.js', piece.text);
    }
    console.log(
      `\nproject ${at + 1}: ${list.length} files; ${scripts.length} scripts (${count(scripts.map((file) => path.extname(file).toLowerCase()))}), ${pages.length} pages with ${all.filter((one) => one.kind === 'script of a page').length} scripts in them; .vue and .svelte, which neither server reads for values and parts: ${never.length}`,
    );
    console.log(`  left out by both, counted apart: ${count(apart) || 'none'}`);
    const wholes: boolean[] = [];
    const reads: [Read, Read][] = [];
    for (const group of groups) {
      commit(group);
      const id = await link(group);
      const { reads: read, same } = await readFiles(id);
      reads.push(read);
      wholes.push(same);
      await ask('delete_project', { project: id });
    }
    for (const kind of ['script', 'script of a page', 'page'] as const) {
      const some = all.filter((one) => one.kind === kind);
      if (!some.length) continue;
      const by = { both: [] as One[], node: [] as One[], rust: [] as One[], neither: [] as One[] };
      for (const one of some) {
        const [n, r] = reads[one.group]!.map((read) =>
          kind === 'page' ? !read.pages.has(one.name) : !read.skipped.has(one.name),
        );
        by[n ? (r ? 'both' : 'node') : r ? 'rust' : 'neither'].push(one);
      }
      const why = (list: One[]) =>
        kind === 'page' ? `${list.length}` : count(list.map((one) => babel(one.name, one.text)));
      const differ = (what: 'values' | 'parts') =>
        by.both.filter((one) => {
          const [n, r] = reads[one.group]!.map((read) => read[what].get(one.name) ?? []);
          return JSON.stringify(n!.toSorted()) !== JSON.stringify(r!.toSorted());
        });
      const [values, parts] = [differ('values'), differ('parts')];
      const found = (what: 'values' | 'parts') =>
        by.both.reduce(
          (sum, one) => sum + (reads[one.group]![0][what].get(one.name)?.length ?? 0),
          0,
        );
      console.log(
        `  ${kind}, one by one: ${some.length} compared; read by both ${by.both.length}, by Node only ${by.node.length}, by Rust only ${by.rust.length}, by neither ${by.neither.length}`,
      );
      console.log(
        `    of those both read: ${found('values')} uses of values and ${found('parts')} parts; files with other values ${values.length}, with other parts ${parts.length}`,
      );
      if (kind !== 'page') console.log(`    Babel of those both read: ${why(by.both)}`);
      for (const [name, list] of [
        ['Node only', by.node],
        ['Rust only', by.rust],
        ['neither', by.neither],
      ] as const)
        if (list.length) console.log(`    ${name}, by what Babel says: ${why(list)}`);
      failed ||= !!(by.node.length || values.length || parts.length);
      for (const [name, list] of Object.entries({ ...by, both: [], values, parts }))
        for (const one of list)
          details.push(`${at + 1} ${kind} ${name}: ${babel(one.name, one.text)}: ${one.file}`);
    }
    console.log(
      `  the whole answers of the two servers: sources ${wholes[0] ? 'the same' : 'DIFFERENT'}, built files ${wholes[1] ? 'the same' : 'DIFFERENT'}`,
    );

    // as they lie: which file uses which part and value, in the project's own folders
    const copy = path.join(temp, `${at}-whole`);
    fs.mkdirSync(copy);
    for (const file of list.filter((one) => COPIED.test(one))) {
      const from = path.join(top, file);
      if (!fs.lstatSync(from, { throwIfNoEntry: false })?.isFile()) continue;
      const to = path.join(copy, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
    commit(copy);
    for (const [name, root] of new Map([
      ['the repository', copy],
      ...(inside ? [['the project in it', path.join(copy, inside)] as const] : []),
    ])) {
      const id = await link(root);
      const said: string[] = [];
      for (const op of [
        'get_project',
        'list_values',
        'list_parts',
        'get_figma_variables',
        'list_code_values',
        'list_code_parts',
      ]) {
        const [a, b] = await ask(op, { project: id });
        const answer = `${op} ${a === b ? 'the same' : 'DIFFERENT'} (${a.startsWith('200') ? `${a.length} letters` : a.slice(0, 3)})`;
        said.push(answer);
        failed ||= a !== b;
        if (a !== b) details.push(`${at + 1} ${op}\n  node ${a}\n  rust ${b}`);
      }
      console.log(`  as it lies, ${name}: ${said.join(', ')}`);
      await ask('delete_project', { project: id });
    }
    console.log(`  ${((performance.now() - since) / 1000).toFixed(0)} s`);
  }
} finally {
  for (const server of servers) {
    server.child.kill();
    if (server.err()) console.log('a server wrote an error');
  }
  await new Promise((done) => setTimeout(done, 500));
  for (const folder of [temp, ...servers.map((server) => server.data)])
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
  if (process.env.DETAILS) fs.writeFileSync(process.env.DETAILS, details.join('\n'));
}
console.log(failed ? '\nDIFFERENT: see above' : '\nOK: Node reads nothing that Rust does not');
process.exitCode = failed ? 1 : 0;
