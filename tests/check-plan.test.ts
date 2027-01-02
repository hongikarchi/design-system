/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { expect, test } from 'vitest';
import { choose, COVERS, PARTS, plan, SECONDS, shares, type Check } from '../scripts/check/plan';

// scripts/check/plan.ts: which checks `npm run check:all -- --changed` runs for which files.

const all = plan(false, undefined);
const every = all.map(([name]) => name);
const check = every[0]!; // npm run check
const SCREENS = ['catalogue presses 1920', 'open project presses'];
const OVERLAYS = 'overlays: focus, top layer';
const KEYBOARD = 'overlays: a phone keyboard, low windows';
const TOUCH = 'overlays: a finger, a mouse, on the way out';
const BANNERS = 'split view banners, grouped list by keys';
const DENSE = 'tables and grouped lists on a dense screen';
const PANELS = 'the window as panels, and a look with edges';
const PLACES = 'the parts where they stand';
const WIDE = 'the look with edges, phone to wide';
const UNASKED = 'the look with edges, nothing asked for';
const BENTO = 'the look bento, phone to PC';
const FOUND = 'what is found and what waits, by keys';
const CHARTS = 'charts in the place they are given';
const KEYS = 'key figures over rows of panels';
const HEAT = 'amounts over two things, in steps of colour';
const STACK = 'parts of a whole over time, and numbered marks';
const STEPS = 'what comes off a whole, and what changes it most';
const FLOW = 'the flow between steps';
const DOTS = 'charts of dots: where, before and after, as expected';
const TILES = 'what is the large part, and how many seats are taken';
const SMALL = 'charts in small cards, and names that lie apart';
const WORDS = 'a whole, its parts and their own words';
const RINGS = 'dots that are counted, dots on one scale, rings by size';
const LANES = 'a board of lanes, radios by keys';
const SIZES = 'the parts of a phone, a tablet and a PC';
const WHOLE = 'the example screens at every width';
const LISTS = 'open lists over a phone keyboard';
const LONG = 'long words, low windows, unseen words';
const BUILT = ["the server's own checks", "the server's tests"];
const HELD = 'every answer of the server, both ways in';
const DRIVEN = 'a real folder through the server';
const LOOK = 'values from code keep the look';
const COMPARED = 'compared pages at their own address';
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
    'every part, its rings and its edges',
    WIDE,
    UNASKED,
    BENTO,
    SIZES,
    'typed fields 16px under touch',
    'looks on a phone',
    'what is chosen in high contrast',
    'marks in high contrast',
    'a page with a look of its own',
    'sample theme, every topic',
  ];
  expect(runs('src/lib/ui/topics/transitions.css')).toEqual(look);
  expect(new Set(runs('src/lib/ui/topics/navigation.css'))).toEqual(
    new Set([
      ...look,
      'open project presses',
      'app frame sticky header 1440, 390',
      KEYBOARD,
      TOUCH,
      BANNERS,
      DENSE,
      FOUND,
      KEYS,
      PANELS,
      PLACES,
      LANES,
      WHOLE,
      LONG,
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
  expect(runs('src/components/comment-item/CommentItem.tsx')).toEqual([check, BENTO, WHOLE]);
  expect(runs('src/components/button/Button.tsx')).toEqual([
    check,
    ...SCREENS,
    OVERLAYS,
    KEYBOARD,
    TOUCH,
    BANNERS,
    DENSE,
    PANELS,
    PLACES,
    WIDE,
    UNASKED,
    BENTO,
    SIZES,
    WHOLE,
    LISTS,
    LONG,
  ]);
  expect(runs('src/components/button/Button.test.tsx')).toEqual([check]);
});

test('the server asks for the checks that start it', () => {
  for (const file of ['server/src/watch.rs', 'scripts/program/rust-server.ts'])
    expect(runs(file)).toEqual([check, ...BUILT, HELD, DRIVEN, LOOK, COMPARED]);
  for (const file of ['tests/server/look.test.ts', 'tests/server/fixture.ts'])
    expect(runs(file)).toEqual([check, BUILT[1]]);
  expect(runs('contracts/tools.json')).toEqual(
    expect.arrayContaining([...BUILT, HELD, DRIVEN, LOOK, COMPARED]),
  );
  for (const file of ['server-odd.ts', 'server-recorded.json'])
    expect(runs(`scripts/check/${file}`)).toEqual([check, HELD]); // what that check is made of
});

test('a screen asks for all but the checks of the server alone', () => {
  for (const file of ['src/pages/Catalog.tsx', 'src/pages/route.ts', 'src/lib/screens/Tasks.tsx']) {
    const left = every.filter((name) => !runs(file).includes(name));
    expect(left).toEqual([...BUILT, HELD, LOOK]);
  }
  expect(runs('src/pages/Looks.tsx')).toContain(DRIVEN);
  expect(runs('src/pages/Looks.tsx', 'server/src/watch.rs')).toEqual(every);
});

test.each([
  'desktop/src/mac.rs',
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
  'src/main.tsx',
  'src/tokens/ui/themes/dark.css',
])('%s asks for the full set', (file) => {
  expect(runs(file)).toEqual(every);
  expect(runs('docs/ui.md', file)).toEqual(every);
});

test('several files ask for what each of them does, in the order of the plan', () => {
  const files = ['server/src/watch.rs', 'src/components/tooltip/Tooltip.tsx', 'docs/ui.md'];
  expect(runs(...files)).toEqual([
    check,
    ...BUILT,
    HELD,
    DRIVEN,
    LOOK,
    COMPARED,
    OVERLAYS,
    BANNERS,
    CHARTS,
    KEYS,
    HEAT,
    STACK,
    STEPS,
    FLOW,
    DOTS,
    TILES,
    SMALL,
    WORDS,
    RINGS,
    PLACES,
    BENTO,
    WHOLE,
  ]);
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

test('what a part on a page is made of asks for the check of that page', () => {
  // the five dialogs load it, and each page has one of them
  expect(runs('src/lib/ui/dialog-tab.ts')).toEqual([
    check,
    ...SCREENS,
    OVERLAYS,
    KEYBOARD,
    TOUCH,
    BANNERS,
    DENSE,
    PLACES,
    WIDE,
    BENTO,
    WHOLE,
    LISTS,
  ]);
  // no page names it: ColorPicker shows it
  expect(runs('src/components/value-swatch/ValueSwatch.tsx')).toEqual([
    check,
    ...SCREENS,
    BANNERS,
    PLACES,
    LISTS,
  ]);
  expect(runs('src/lib/ui/topics/onboarding.css')).toContain(TOUCH); // a stylesheet its page names
});

// together they tell the pages apart: a page that cannot be read, or another one in its place, fails here
test.each([
  ['text-field/TextField.tsx', [...SCREENS, WIDE, BENTO, SIZES, WHOLE]],
  [
    'tooltip/Tooltip.tsx',
    [
      OVERLAYS,
      BANNERS,
      CHARTS,
      KEYS,
      HEAT,
      STACK,
      STEPS,
      FLOW,
      DOTS,
      TILES,
      SMALL,
      WORDS,
      RINGS,
      PLACES,
      BENTO,
      WHOLE,
    ],
  ],
  ['mini-chart/MiniChart.tsx', [CHARTS, KEYS, WORDS, BENTO, WHOLE]],
  ['heat-grid/HeatGrid.tsx', [CHARTS, HEAT]],
  ['stacked-areas/StackedAreas.tsx', [CHARTS, STACK, WORDS]],
  ['swing-bars/SwingBars.tsx', [CHARTS, STEPS]],
  ['waterfall-chart/WaterfallChart.tsx', [CHARTS, STEPS]],
  ['step-flow/StepFlow.tsx', [CHARTS, FLOW]],
  ['dot-map/DotMap.tsx', [CHARTS, DOTS]],
  ['before-after/BeforeAfter.tsx', [CHARTS, DOTS]],
  ['limit-dots/LimitDots.tsx', [CHARTS, DOTS]],
  ['slope-chart/SlopeChart.tsx', [CHARTS, DOTS]],
  ['share-tiles/ShareTiles.tsx', [CHARTS, TILES, WORDS]],
  ['seat-squares/SeatSquares.tsx', [CHARTS, TILES]],
  ['count-dots/CountDots.tsx', [CHARTS, RINGS]],
  ['dot-rows/DotRows.tsx', [CHARTS, RINGS]],
  ['share-rings/ShareRings.tsx', [CHARTS, RINGS]],
  ['date-field/DateField.tsx', [OVERLAYS, BANNERS, PLACES, BENTO, WHOLE]],
  ['avatar/Avatar.tsx', [DENSE, PLACES, BENTO, WHOLE]],
  ['sort-control/SortControl.tsx', [BANNERS, PLACES, LISTS]],
  ['kebab/Kebab.tsx', [DENSE, LISTS]],
])('%s asks for the pages that show it, and no other', (part, pages) =>
  expect(runs(`src/components/${part}`)).toEqual([check, ...pages]),
);

// `--share i/n`: a run over several machines
const inShares = (checks: Check[], n: number) =>
  shares(checks, n).map((one) => one.checks.map(([name]) => name));
const chosen = (file: string) => {
  const names = runs(file);
  return all.filter(([name]) => names.includes(name));
};

test.each([
  ['the full set', all],
  ['a change that asks for the full set', chosen('scripts/check/plan.ts')],
  ['a change of the server', chosen('server/src/main.rs')],
  ['a change of a document', chosen('docs/ui.md')],
])('the shares of %s hold every check once', (_, checks) => {
  const names = checks.map(([name]) => name);
  const inParts = names.flatMap((name) =>
    PARTS[name]
      ? Array.from({ length: PARTS[name] }, (_, k) => `${name}, part ${k + 1}/${PARTS[name]}`)
      : name,
  );
  for (const n of [2, 3, 4, 5, 8]) {
    const split = inShares(checks, n);
    expect(split).toHaveLength(n);
    expect(split.flat().sort()).toEqual([...inParts].sort());
  }
  expect(inShares(checks, 1)).toEqual([names]); // whole, in the order of the plan
});

test('a check in parts is asked for each of them, and by a script that knows parts', () => {
  for (const [name, n] of Object.entries(PARTS)) {
    const [, cmd] = all.find((one) => one[0] === name)!;
    const asked = shares(all, 2)
      .flatMap((one) => one.checks)
      .filter((one) => one[0].startsWith(`${name}, part `))
      .map((one) => one[1]);
    expect(asked).toHaveLength(n);
    for (let k = 1; k <= n; k++) expect(asked).toContainEqual([...cmd, '--part', `${k}/${n}`]);
    expect(readFileSync(cmd[1]!, 'utf8')).toContain("from './part.ts'");
  }
});

test('a check that nobody timed lands in a share by itself', () => {
  const more: Check[] = [...all, ['a new check', ['node', 'scripts/check/new.ts'], () => true]];
  expect(inShares(more, 4).flat()).toHaveLength(inShares(all, 4).flat().length + 1);
  expect(inShares(more, 4).flat()).toContain('a new check');
});

test('the server is kept by all that is built into it', () => {
  const built = globSync('server/src/**/*.rs').flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/include(?:_str|_bytes)?!\(\s*"([^"]+)"/g)].map((m) =>
      posix.join(posix.dirname(file.replaceAll('\\', '/')), m[1]!),
    ),
  );
  const keys = ['checks', 'kept-server'].map(
    (name) => /key: server-.*/.exec(readFileSync(`.github/workflows/${name}.yml`, 'utf8'))![0],
  );
  expect(keys[1]).toBe(keys[0]);
  for (const file of built) if (!file.startsWith('server/')) expect(keys[0]).toContain(`'${file}'`);
});

test('a share counts the build of the server once', () => {
  const server = all.filter(([name]) => [BUILT[1], HELD, LOOK].includes(name));
  const alone = server.reduce((sum, [name]) => sum + (SECONDS[name] ?? 0), 0);
  expect(shares(server, 1).map((one) => one.seconds)).toEqual([alone + 30]);
});

test('the twelve shares of the full set are about as long as each other', () => {
  const seconds = shares(all, 12).map((one) => one.seconds);
  expect(Math.max(...seconds) / Math.min(...seconds)).toBeLessThan(1.2);
});

test('every time is the time of a check', () =>
  expect(Object.keys(SECONDS).filter((name) => !every.includes(name))).toEqual([]));
