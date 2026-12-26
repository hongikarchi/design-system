/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { choose, COVERS, plan } from '../scripts/check/plan';

// scripts/check/plan.ts: which checks `npm run check:all -- --changed` runs for which files.

const all = plan(false, undefined);
const every = all.map(([name]) => name);
const check = every[0]!; // npm run check
const SCREENS = ['catalogue presses 1920', 'open project presses'];
const OVERLAYS = 'overlays: focus, top layer';
const BANNERS = 'split view banners, grouped list by keys';
const DENSE = 'tables and grouped lists on a dense screen';
const LISTS = 'open lists over a phone keyboard';
const SERVER = [
  'a real folder through the server',
  'values from code keep the look',
  'every answer of the server, both ways in',
];
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0');
const runs = (...files: string[]) => [...choose(files, all).keys()];

test('a topic asks for what looks at the UI parts, and for what mounts its own', () => {
  const look = [
    check,
    'look rules',
    'cells ui 1920',
    'cells ui 1600 dark',
    'touch targets 390',
    'touch targets 320',
    'catalogue presses 1920',
    'typed fields 16px under touch',
    'looks on a phone',
    'what is chosen in high contrast',
    'a page with a look of its own',
    'sample theme, every topic',
  ];
  expect(runs('src/lib/ui/topics/transitions.css')).toEqual(look);
  expect(new Set(runs('src/lib/ui/topics/navigation.css'))).toEqual(
    new Set([
      ...look,
      'open project presses',
      'app frame sticky header 1440, 390',
      OVERLAYS,
      BANNERS,
      DENSE,
    ]),
  );
});

test("a part's behaviour asks for what its topic's script does, and for the page that takes one part", () => {
  for (const topic of ['form', 'navigation', 'web-nav'])
    expect(runs(`src/lib/ui/behaviours/${topic}/some-part.ts`)).toEqual(
      runs(`src/lib/ui/topics/${topic}.ts`, 'src/lib/ui/parts.css'),
    );
});

test('a component asks for the checks whose pages hold it', () => {
  expect(runs('src/components/comment-item/CommentItem.tsx')).toEqual([check]);
  expect(runs('src/components/button/Button.tsx')).toEqual([
    check,
    ...SCREENS,
    OVERLAYS,
    BANNERS,
    DENSE,
  ]);
  expect(runs('src/components/button/Button.test.tsx')).toEqual([check]);
});

test('the server asks for the checks that start it', () => {
  expect(runs('server/src/watch.ts')).toEqual([check, ...SERVER]);
  expect(runs('server/tests/css.test.ts')).toEqual([check]);
});

test.each([
  'desktop/mac/Package.swift',
  'docs/ui.md',
  'AGENTS.md',
  'scripts/program/notices.ts',
  '.github/workflows/release.yml',
])('%s asks for npm run check alone', (file) => expect(runs(file)).toEqual([check]));

test.each([
  'src/lib/new-system/part.ts',
  'new.config.js',
  'package.json',
  'public/fonts/fonts.css',
  'scripts/check/run-all.ts',
  'scripts/check/plan.ts',
  'scripts/check/wait.ts',
  'src/lib/catalog/catalog.ts',
  'src/lib/catalog/catalog.css',
  'src/lib/drawing/draw.ts',
  'src/lib/ui/behaviours.ts',
  'src/lib/ui/layer.ts',
  'src/lib/ui/topics/index.ts',
  'src/lib/ui/ui.css',
  'src/lib/ui/ui.ts',
  'src/pages/Catalog.tsx',
  'src/tokens/ui/themes/dark.css',
])('%s asks for the full set', (file) => {
  expect(runs(file)).toEqual(every);
  expect(runs('docs/ui.md', file)).toEqual(every);
});

test('several files ask for what each of them does, in the order of the plan', () => {
  const files = ['server/src/watch.ts', 'src/components/tooltip/Tooltip.tsx', 'docs/ui.md'];
  expect(runs(...files)).toEqual([check, ...SERVER, OVERLAYS]);
  expect(choose(files, all).get(OVERLAYS)).toEqual(['src/components/tooltip/Tooltip.tsx']);
  expect(runs()).toEqual([check]);
});

test("a check's script asks for that check, in each of its sizes", () =>
  expect(runs('scripts/check/app-drive.ts')).toEqual([
    check,
    'catalogue presses 1920',
    'catalogue presses 1600 dark',
  ]));

test('every check has a row that asks for it, and every row a file', () => {
  const named = new Set(COVERS.flatMap(([, names]) => (Array.isArray(names) ? names : [])));
  // the presses again in the dark: their script and what asks for the full set
  expect(every.filter((name) => !named.has(name))).toEqual([check, 'catalogue presses 1600 dark']);
  expect([...named].filter((name) => !every.includes(name))).toEqual([]);
  expect(COVERS.filter(([row]) => !tracked.some((file) => row.test(file)))).toEqual([]);
});

/** The files a text imports from `folder`. */
const imports = (text: string, folder: string) =>
  [...text.matchAll(/(?:from|import) '(\.[^']+)'/g)].flatMap(([, to]) => {
    const file = path.posix.join(folder, to!);
    return tracked.filter((one) =>
      [file, `${file}.ts`, `${file}.tsx`, `${file}/index.ts`].includes(one),
    );
  });
/** These files and all they import, however deep. */
function reach(files: string[]): string[] {
  const seen = new Set(files); // the loop goes on over what it adds
  for (const file of seen)
    for (const one of imports(fs.readFileSync(file, 'utf8'), path.posix.dirname(file)))
      seen.add(one);
  return [...seen];
}

test.each([
  [SCREENS, reach(['src/pages/Catalog.tsx'])],
  [[OVERLAYS], imports(fs.readFileSync('scripts/check/overlays.ts', 'utf8'), '')],
  [[BANNERS], imports(fs.readFileSync('scripts/check/banner-list.ts', 'utf8'), '')],
  [[DENSE], imports(fs.readFileSync('scripts/check/dense-tables.ts', 'utf8'), '')],
  [[LISTS], imports(fs.readFileSync('scripts/check/open-lists.ts', 'utf8'), '')],
])('%s: the parts it shows, and what they are made of, ask for it', (names, shown) => {
  const parts = reach(shown.filter((file) => file.startsWith('src/components/')));
  expect(parts.length).toBeGreaterThan(5);
  for (const name of names) expect(parts.filter((file) => !runs(file).includes(name))).toEqual([]);
});
