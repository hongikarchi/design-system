// What is packed of others, with the licence of each, as the one text that lies in the packed program
// (THIRD-PARTY-NOTICES.txt). A package without its licence stops the build.
import fs from 'node:fs';
import path from 'node:path';

export const NOTICES = 'THIRD-PARTY-NOTICES.txt';
export interface Notice {
  name: string;
  text: string;
}
const root = path.resolve(import.meta.dirname, '..', '..');
const MADE_FROM = 'src/lib/ui/LICENSES';
const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

/** The licence among the files of a folder. */
export function licenceIn(folder: string): string {
  const file = fs.readdirSync(folder).find((name) => /^licen[cs]e(\.(md|txt))?$/i.test(name));
  if (!file) throw new Error(`no licence in ${folder}`);
  return fs.readFileSync(path.join(folder, file), 'utf8');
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

export async function fetched(name: string, address: string): Promise<Notice> {
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`no licence at ${address}: ${answer.status}`);
  return { name, text: await answer.text() };
}

/** Writes the notices into `folder`: the server, the page and the preset, and what the window adds (`more`). */
export async function writeNotices(folder: string, more: Notice[]): Promise<void> {
  const all = [
    await fetched(
      `Node.js ${process.version}`,
      `https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`,
    ),
    ...more,
    ...packagesOf('server'),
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
