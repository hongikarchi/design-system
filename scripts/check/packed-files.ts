// Looks through the packed program itself, not its source, for what must not be given out: a person's folders and mail
// addresses, what belongs to a project, keys, and files that are no part of a program. Everything is read, the objects
// in the preset's repository and the texts inside the executables included.
//
//   node scripts/check/packed-files.ts <folder of the program>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { NOTICES } from '../program/notices.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const folder = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !fs.existsSync(folder)) throw new Error('name the folder of the program');
const git = (at: string, ...args: string[]): Buffer =>
  execFileSync('git', ['-C', at, ...args], { maxBuffer: 1024 * 1024 * 1024 });

const plain = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|-]/g, '\\$&');
/** Whoever committed here under an address that is not GitHub's or Anthropic's for the purpose, and its domain. */
const addresses = [
  ...new Set(git(ROOT, 'log', '--format=%ae%n%ce').toString('utf8').split('\n')),
].filter((one) => one && !/@(users\.noreply\.)?github\.com$|@anthropic\.com$/i.test(one));
const domains = addresses.map((one) => one.split('@')[1]!);
const projects = fs
  .readdirSync(path.join(ROOT, 'examples'), { withFileTypes: true })
  .filter((one) => one.isDirectory())
  .map((one) => `examples[\\\\/]+${plain(one.name)}`);

const WORDS: [string, RegExp][] = [
  // `runner` is the account of GitHub's machines, where a release is built
  [
    "a person's folder",
    /(?:[A-Z]:[\\/]+Users|\/Users|\/home)[\\/]+(?!runner|Public|Shared)[\w.-]+[\\/]/gi,
  ],
  ['a mail address', new RegExp([...addresses, ...domains].map(plain).join('|') || '$^', 'gi')],
  ["a project's files", new RegExp(projects.join('|') || '$^', 'gi')],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----\\?r?\\?n?\s*[A-Za-z0-9+/]{40}/g],
  [
    'a token',
    /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50}|figd_[\w-]{30}|sk-ant-[\w-]{30}|AKIA[A-Z0-9]{16}|AIza[\w-]{35})/g,
  ],
];
const FILES =
  /(^|[\\/])(\.env[^\\/]*|[^\\/]+\.(pem|key|pfx|p12|pdb|map|log|3dm|dwg|psd)|node_modules|\.scratch|_check[^\\/]*)([\\/]|$)/i;

/** Node as it is published: the server is this with our script inside, and what Node's own build left in it is public. */
const node = fs.readFileSync(process.execPath);

const found: string[] = [];
const look = (where: string, bytes: Buffer): void => {
  // as they stand, and as Windows programs keep their texts; a text may begin at an odd byte
  for (const text of [
    bytes.toString('latin1'),
    bytes.toString('utf16le'),
    bytes.subarray(1).toString('utf16le'),
  ])
    for (const [what, words] of WORDS)
      for (const [one] of text.matchAll(words)) {
        if (/design-system-server(\.exe)?$/.test(where) && node.includes(one, 0, 'latin1'))
          continue;
        found.push(
          `${what} in ${where}${what.startsWith('a mail') ? '' : `: ${one.slice(0, 80)}`}`,
        );
      }
};
let count = 0;
for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  const name = path.relative(folder, file);
  if (FILES.test(name)) found.push(`not of a program: ${name}`);
  if (!entry.isFile()) continue;
  count += 1;
  if (entry.name === 'design-system-version') {
    const preset = path.dirname(path.dirname(file));
    look(
      `${path.relative(folder, preset)}, its objects`,
      git(preset, 'cat-file', '--batch-all-objects', '--batch'),
    );
    look(`${path.relative(folder, preset)}, its names`, git(preset, 'for-each-ref'));
  }
  if (!name.endsWith('.pack')) look(name, fs.readFileSync(file));
}
const all = fs.readdirSync(folder, { recursive: true }) as string[];
if (!all.some((one) => path.basename(one) === NOTICES)) found.push(`no ${NOTICES}`);
if (!all.some((one) => path.basename(one) === 'design-system-version')) found.push('no preset');
for (const one of new Set(found)) console.log(`FAIL ${one}`);
console.log(`${count} files read, ${new Set(found).size} found that must not be given out`);
process.exit(found.length ? 1 : 0);
