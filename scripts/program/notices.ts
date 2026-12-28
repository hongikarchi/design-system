// What is packed of others, with the licence of each, as the one text that lies in the packed program
// (THIRD-PARTY-NOTICES.txt). A package without its licence stops the build.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { NODE_SERVER } from './build-server.ts';
import { ENV, FOLDER } from './rust-server.ts';

export const NOTICES = 'THIRD-PARTY-NOTICES.txt';
export interface Notice {
  name: string;
  text: string;
}
const root = path.resolve(import.meta.dirname, '..', '..');
const MADE_FROM = 'src/lib/ui/LICENSES';
const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

/** The licence among the files of a folder: every one of them, but Apache's where MIT's may be chosen instead. */
export function licenceIn(folder: string): string {
  const files = fs.readdirSync(folder).filter((name) => /^licen[cs]e\b/i.test(name));
  const mit = files.some((name) => /mit/i.test(name));
  const taken = files.filter((name) => !mit || !/apache/i.test(name));
  if (!taken.length) throw new Error(`no licence in ${folder}`);
  return taken.map((name) => fs.readFileSync(path.join(folder, name), 'utf8').trim()).join('\n\n');
}

/** The packages a part of this repository runs on, with those they need themselves. */
function packagesOf(part: string): Notice[] {
  const found = new Map<string, Notice>();
  const needs = (folder: string): string[] =>
    Object.keys(
      (
        JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8')) as {
          dependencies?: Record<string, string>;
        }
      ).dependencies ?? {},
    );
  const add = (name: string, from: string): void => {
    for (let at = from; ; at = path.dirname(at)) {
      const folder = path.join(at, 'node_modules', name);
      if (fs.existsSync(path.join(folder, 'package.json'))) {
        if (found.has(folder)) return;
        found.set(folder, { name, text: licenceIn(folder) });
        for (const one of needs(folder)) add(one, folder);
        return;
      }
      if (path.dirname(at) === at) throw new Error(`${name} is not installed`);
    }
  };
  const folder = path.join(root, part);
  for (const name of needs(folder)) add(name, folder);
  return [...found.values()];
}

/** A licence from the net. It is asked for again when the server is busy or the connection breaks: one 503 stopped a
    release. */
export async function fetched(name: string, address: string): Promise<Notice> {
  let said = '';
  for (const pause of [0, 2_000, 5_000, 15_000]) {
    await new Promise((done) => setTimeout(done, pause));
    try {
      const answer = await fetch(address);
      if (answer.ok) return { name, text: await answer.text() };
      said = String(answer.status);
      if (answer.status < 500 && answer.status !== 429) break;
    } catch (error) {
      said = String((error as Error).cause ?? error);
    }
  }
  throw new Error(`no licence at ${address}: ${said}`);
}

interface Metadata {
  packages: { id: string; name: string; version: string; manifest_path: string }[];
  resolve: {
    root: string;
    nodes: { id: string; deps: { pkg: string; dep_kinds: { kind: string | null }[] }[] }[];
  };
}
/** The crates the server in Rust is made of on this system, and what Rust itself puts into it. */
async function crates(): Promise<Notice[]> {
  const ask = (command: string, ...args: string[]): string =>
    execFileSync(command, args, {
      ...{ cwd: FOLDER, env: ENV, encoding: 'utf8' },
      maxBuffer: 64 * 1024 * 1024,
    });
  const [, version] = /^release: (.+)$/m.exec(ask('rustc', '-vV'))!;
  const [, system] = /^host: (.+)$/m.exec(ask('rustc', '-vV'))!;
  const { packages, resolve } = JSON.parse(
    ask('cargo', 'metadata', '--format-version=1', '--locked', '--filter-platform', system!),
  ) as Metadata;
  const used = new Set([resolve.root]); // the loop goes on over what it adds
  for (const one of used)
    for (const { pkg, dep_kinds } of resolve.nodes.find(({ id }) => id === one)!.deps)
      if (dep_kinds.some(({ kind }) => kind === null)) used.add(pkg);
  used.delete(resolve.root);
  const all = packages.filter(({ id }) => used.has(id));
  // the crates of oxc bring no licence: it is that of the repository they come from
  const oxc = all.find(({ name }) => name === 'oxc_parser')!.version;
  return [
    await fetched(
      `Rust ${version}`,
      `https://raw.githubusercontent.com/rust-lang/rust/${version}/LICENSE-MIT`,
    ),
    await fetched(
      `oxc ${oxc}`,
      `https://raw.githubusercontent.com/oxc-project/oxc/crates_v${oxc}/LICENSE`,
    ),
    ...all
      .filter((one) => !(one.name.startsWith('oxc_') && one.version === oxc))
      .map((one) => ({
        name: `${one.name} ${one.version}`,
        text: licenceIn(path.dirname(one.manifest_path)),
      })),
  ];
}

/** Writes the notices into `folder`: the server, the page and the preset, and what the window adds (`more`). */
export async function writeNotices(folder: string, more: Notice[]): Promise<void> {
  const server = NODE_SERVER
    ? [
        await fetched(
          `Node.js ${process.version}`,
          `https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`,
        ),
        ...packagesOf('server'),
      ]
    : await crates();
  const all = [
    ...server,
    ...more,
    ...packagesOf('.'),
    // what the parts were made from: every notice that lies there, so that a new one is not forgotten
    ...fs.readdirSync(path.join(root, MADE_FROM)).map((file) => ({
      name: `${path.parse(file).name} (the look of the parts)`,
      text: read(`${MADE_FROM}/${file}`),
    })),
    ...[
      ['Inter', 'inter'],
      ['JetBrains Mono', 'jetbrains-mono'],
      ['Noto Sans KR', 'noto-sans-kr'],
      ['Pretendard', 'pretendard'],
    ].map(([name, at]) => ({ name: `${name} (font)`, text: read(`public/fonts/${at}/LICENSE`) })),
  ];
  const line = '='.repeat(80);
  fs.writeFileSync(
    path.join(folder, NOTICES),
    'Design System contains the following software and fonts of others, under these licences.\n\n' +
      all.map((one) => `- ${one.name}\n`).join('') +
      all
        .map(
          (one) =>
            `\n${line}\n${one.name}\n${line}\n\n${one.text.replaceAll('\r\n', '\n').trim()}\n`,
        )
        .join(''),
  );
}
