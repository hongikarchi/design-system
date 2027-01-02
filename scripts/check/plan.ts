// The checks of the design system: which ones run-all.ts runs (`plan`), and which of them a changed file asks for
// (`COVERS`, for `npm run check:all -- --changed`), and how a run is split over several machines (`shares`).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECK = 'scripts/check';
const TPL = CHECK;
const NODE = [process.execPath];
const TEMPLATES = (
  'cover cover/wide bleed bleed/wide statement statement/wide picture-text picture-text/wide plan-key plan-key/wide picture-row picture-row/wide ' +
  'terms terms/wide schedule schedule/wide work-table work-table/wide roles roles/wide profile profile/wide closing closing/wide ' +
  'opener building map-tiles comparison comparison/wide phases phases/wide time-axis time-axis/wide contents big-number card-grid stage-card flow picture-wall'
).split(' ');

type Ok = (out: string) => boolean;
export type System = 'ui' | 'drawing' | 'layout';
/** Its name, its command, and whether what it printed says it passed. */
export type Check = [string, string[], Ok];

export const lines = (out: string) =>
  out
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim());

function lastOk(out: string): boolean {
  const last = lines(out).at(-1)?.trim();
  return last !== undefined && (last === 'OK' || /^(\d+) of \1 ok$/.test(last));
}

function tplOk(out: string): boolean {
  const rows = out.split(/\r?\n/).filter((l) => l.includes('| past the page'));
  return (
    rows.length > 0 &&
    out.includes('errors: []') &&
    rows.every((l) => l.includes('past the page 0') && l.includes('nothing'))
  );
}

const count = (s: string, part: string) => s.split(part).length - 1;

export function plan(fast: boolean, only: System | undefined): Check[] {
  const c: Check[] = [];
  const add = (sys: System | null, name: string, cmd: string[], ok: Ok = lastOk) => {
    if (only === undefined || only === sys) c.push([name, cmd, ok]);
  };
  add(null, 'npm run check (types, tests, format, structure)', ['npm', 'run', 'check'], (o) =>
    o.includes('structure: 0 errors'),
  );
  add(null, 'look rules', [...NODE, `${CHECK}/lint-look.ts`]);
  for (const s of ['ui', 'drawing', 'layout'] as const) {
    add(s, `cells ${s} 1920`, [
      ...NODE,
      `${CHECK}/check.ts`,
      '--app',
      '--topic',
      `sys:${s}`,
      '--size',
      '1920x1080',
    ]);
    if (!fast)
      add(s, `cells ${s} 1600 dark`, [
        ...NODE,
        `${CHECK}/check.ts`,
        '--app',
        '--topic',
        `sys:${s}`,
        '--size',
        '1600x900',
        '--theme',
        'dark',
      ]);
  }
  add('ui', 'touch targets 390', [...NODE, `${CHECK}/touch-targets.ts`]);
  add('ui', 'touch targets 320', [...NODE, `${CHECK}/touch-targets.ts`, '--width', '320']);
  add(null, 'catalogue presses 1920', [...NODE, `${CHECK}/app-drive.ts`]);
  if (!fast)
    add(null, 'catalogue presses 1600 dark', [
      ...NODE,
      `${CHECK}/app-drive.ts`,
      '--size',
      '1600x900',
      '--theme',
      'dark',
    ]);
  add(null, 'open project presses', [...NODE, `${CHECK}/program-drive.ts`]);
  add(null, 'a look picked for a project', [...NODE, `${CHECK}/looks.ts`]);
  // first what builds the server, which the others start
  add(null, "the server's own checks", [...NODE, `${CHECK}/server.ts`, 'cargo']);
  add(null, "the server's tests", [...NODE, `${CHECK}/server.ts`, 'tests']);
  add(null, 'every answer of the server, both ways in', [...NODE, `${CHECK}/server.ts`, 'answers']);
  add(null, 'a real folder through the server', [...NODE, `${CHECK}/server-drive.ts`]);
  add(null, 'values from code keep the look', [...NODE, `${CHECK}/from-code-look.ts`]);
  add(null, 'compared pages at their own address', [...NODE, `${CHECK}/compared-pages.ts`]);
  add('ui', 'app frame sticky header 1440, 390', [...NODE, `${CHECK}/frame-sticky.ts`]);
  add('ui', 'single-column frame fits the window 1440, 390', [
    ...NODE,
    `${CHECK}/single-column-height.ts`,
  ]);
  add('ui', 'overlays: focus, top layer', [...NODE, `${CHECK}/overlays.ts`]);
  add('ui', 'overlays: a phone keyboard, low windows', [...NODE, `${CHECK}/overlays-keyboard.ts`]);
  add('ui', 'overlays: a finger, a mouse, on the way out', [...NODE, `${CHECK}/overlays-touch.ts`]);
  add('ui', 'split view banners, grouped list by keys', [...NODE, `${CHECK}/banner-list.ts`]);
  add('ui', 'tables and grouped lists on a dense screen', [...NODE, `${CHECK}/dense-tables.ts`]);
  add('ui', 'what is found and what waits, by keys', [...NODE, `${CHECK}/found-and-waiting.ts`]);
  add('ui', 'charts in the place they are given', [...NODE, `${CHECK}/figures.ts`]);
  add('ui', 'key figures over rows of panels', [...NODE, `${CHECK}/key-figures.ts`]);
  add('ui', 'amounts over two things, in steps of colour', [...NODE, `${CHECK}/heat-grid.ts`]);
  add('ui', 'parts of a whole over time, and numbered marks', [
    ...NODE,
    `${CHECK}/stacked-areas.ts`,
  ]);
  add('ui', 'what comes off a whole, and what changes it most', [
    ...NODE,
    `${CHECK}/steps-and-swings.ts`,
  ]);
  add('ui', 'the flow between steps', [...NODE, `${CHECK}/step-flow.ts`]);
  add('ui', 'charts of dots: where, before and after, as expected', [
    ...NODE,
    `${CHECK}/dot-figures.ts`,
  ]);
  add('ui', 'what is the large part, and how many seats are taken', [
    ...NODE,
    `${CHECK}/tiles-and-seats.ts`,
  ]);
  add('ui', 'light faces under an edge of ink', [...NODE, `${CHECK}/light-faces.ts`]);
  add('ui', 'charts in small cards, and names that lie apart', [
    ...NODE,
    `${CHECK}/small-cards.ts`,
  ]);
  add('ui', 'a whole, its parts and their own words', [...NODE, `${CHECK}/whole-and-parts.ts`]);
  add('ui', 'dots that are counted, dots on one scale, rings by size', [
    ...NODE,
    `${CHECK}/dots-and-rings.ts`,
  ]);
  add('ui', 'the window as panels, and a look with edges', [...NODE, `${CHECK}/panels.ts`]);
  add('ui', 'the parts where they stand', [...NODE, `${CHECK}/in-place.ts`]);
  add('ui', 'every part, its rings and its edges', [...NODE, `${CHECK}/edges-look.ts`]);
  add('ui', 'the look with edges, phone to wide', [...NODE, `${CHECK}/phone-wide.ts`]);
  add('ui', 'the look with edges, nothing asked for', [...NODE, `${CHECK}/panels-unasked.ts`]);
  add('ui', 'the look bento, phone to PC', [...NODE, `${CHECK}/bento.ts`]);
  add('ui', 'a board of lanes, radios by keys', [...NODE, `${CHECK}/lanes-radios.ts`]);
  add('ui', 'the parts of a phone, a tablet and a PC', [...NODE, `${CHECK}/device-parts.ts`]);
  add('ui', 'the example screens at every width', [...NODE, `${CHECK}/device-screens.ts`]);
  add('ui', 'open lists over a phone keyboard', [...NODE, `${CHECK}/open-lists.ts`]);
  add('ui', 'typed fields 16px under touch', [...NODE, `${CHECK}/touch-fields.ts`]);
  add('ui', 'looks on a phone', [...NODE, `${CHECK}/touch-look.ts`]);
  add('ui', 'what is chosen in high contrast', [...NODE, `${CHECK}/forced-colors.ts`]);
  add('ui', 'marks in high contrast', [...NODE, `${CHECK}/forced-marks.ts`]);
  add('ui', 'a page with a look of its own', [...NODE, `${CHECK}/plain-page.ts`]);
  add('ui', 'long words, low windows, unseen words', [...NODE, `${CHECK}/long-words.ts`]);
  add('ui', 'file upload in a form', [...NODE, `${CHECK}/file-upload.ts`]);
  add('ui', 'asked and sent once', [...NODE, `${CHECK}/asked-once.ts`]);
  add('drawing', 'drawing marks per property', [...NODE, `${CHECK}/draw-props-probe.ts`]);
  add('drawing', 'drawing preview fits', [...NODE, `${CHECK}/pv-fit-probe.ts`]);
  add(
    'drawing',
    'drawing preview scrolls',
    [...NODE, `${CHECK}/pv-scroll-probe.ts`],
    (o) =>
      count(o, '"leftOk":true') >= 2 && count(o, '"topOk":true') >= 2 && o.includes('errors: []'),
  );
  add(
    'layout',
    'templates 1920',
    [...NODE, `${TPL}/tpl-shot.ts`, '1920', '1080', ...TEMPLATES],
    tplOk,
  );
  if (!fast)
    add(
      'layout',
      'templates 1600',
      [...NODE, `${TPL}/tpl-shot.ts`, '1600', '900', ...TEMPLATES],
      tplOk,
    );
  add('layout', 'template viewer presses', [...NODE, `${TPL}/tpl-act.ts`], (o) =>
    o.includes('errors: []'),
  );
  add('layout', 'packed deck opens alone', [...NODE, 'scripts/pack/check-packed.ts']);
  add(null, 'sample theme, templates', [...NODE, `${CHECK}/theme-shot.ts`, 'sample', 'templates']);
  add(null, 'dark theme, templates', [...NODE, `${CHECK}/theme-shot.ts`, 'dark', 'templates']);
  if (!fast) add(null, 'sample theme, every topic', [...NODE, `${CHECK}/theme-shot.ts`, 'sample']);
  return c;
}

/** Seconds each check takes on a machine of GitHub's, the build of the server left out: the run of
    2026-12-31. Only the balance of the shares hangs on them, so a check that is not here, or whose time has changed,
    still runs. */
export const SECONDS: Record<string, number> = {
  'npm run check (types, tests, format, structure)': 35,
  'touch targets 390': 70,
  'touch targets 320': 50,
  'catalogue presses 1920': 105,
  'catalogue presses 1600 dark': 99,
  'open project presses': 111,
  'a look picked for a project': 14,
  "the server's own checks": 109,
  "the server's tests": 119,
  'every answer of the server, both ways in': 77,
  'a real folder through the server': 42,
  'values from code keep the look': 6,
  'overlays: focus, top layer': 41,
  'overlays: a phone keyboard, low windows': 264,
  'overlays: a finger, a mouse, on the way out': 72,
  'split view banners, grouped list by keys': 122,
  'tables and grouped lists on a dense screen': 28,
  'charts in the place they are given': 20,
  'key figures over rows of panels': 10,
  'amounts over two things, in steps of colour': 10,
  'parts of a whole over time, and numbered marks': 10,
  'what comes off a whole, and what changes it most': 17,
  'the flow between steps': 10,
  'charts of dots: where, before and after, as expected': 20,
  'what is the large part, and how many seats are taken': 17,
  'dots that are counted, dots on one scale, rings by size': 20,
  'charts in small cards, and names that lie apart': 15,
  'the window as panels, and a look with edges': 25,
  'the parts where they stand': 17,
  'every part, its rings and its edges': 16,
  'the look with edges, phone to wide': 22,
  'the look with edges, nothing asked for': 43,
  'the look bento, phone to PC': 7,
  'a board of lanes, radios by keys': 30,
  'the parts of a phone, a tablet and a PC': 4,
  'open lists over a phone keyboard': 44,
  'the example screens at every width': 11,
  'looks on a phone': 25,
  'what is chosen in high contrast': 18,
  'marks in high contrast': 156,
  'a page with a look of its own': 54,
  'long words, low windows, unseen words': 4,
  'drawing preview fits': 22,
};
/** What a check without a time counts for. */
const UNTIMED = 10;
/** What the first check of a share that starts the server pays for having it: little, since a run finds it kept
    (kept-server.yml) unless its source changed; then the build takes two minutes more. One number for both, never the
    one of this run: the machines have to work out the same shares. */
const BUILD = 30;
/** `cargo` is not among them: it builds another profile, and nothing of the release build serves it. */
const startsServer = ([, cmd]: Check) =>
  cmd.includes(`${CHECK}/server-drive.ts`) ||
  cmd.includes(`${CHECK}/from-code-look.ts`) ||
  cmd.includes(`${CHECK}/compared-pages.ts`) ||
  (cmd.includes(`${CHECK}/server.ts`) && !cmd.includes('cargo'));

/** The long checks that a run over several machines does in parts (part.ts), and in how many. */
export const PARTS: Record<string, number> = {
  'open project presses': 2,
  'overlays: a phone keyboard, low windows': 2,
  'marks in high contrast': 2,
};
interface Piece {
  check: Check;
  seconds: number;
}
function pieces(check: Check): Piece[] {
  const [name, cmd, ok] = check;
  const seconds = SECONDS[name] ?? UNTIMED;
  const n = PARTS[name];
  if (!n) return [{ check, seconds }];
  return Array.from({ length: n }, (_, k) => {
    const part = `${k + 1}/${n}`;
    return { check: [`${name}, part ${part}`, [...cmd, '--part', part], ok], seconds: seconds / n };
  });
}

/** The checks in `n` shares of about the same length, each in the order of the plan: the longest first, each into the
    share that ends first with it. A share pays for the build of the server once, with the first of its checks that
    starts the server. The same checks always make the same shares: each machine works them out for itself. One share
    has every check whole. */
export function shares(checks: Check[], n: number): { checks: Check[]; seconds: number }[] {
  const all = checks.flatMap((check) =>
    n > 1 ? pieces(check) : { check, seconds: SECONDS[check[0]] ?? UNTIMED },
  );
  const out = Array.from({ length: n }, () => ({ pieces: [] as Piece[], seconds: 0 }));
  for (const piece of [...all].sort((a, b) => b.seconds - a.seconds)) {
    const after = (one: (typeof out)[number]) =>
      one.seconds +
      piece.seconds +
      (startsServer(piece.check) && !one.pieces.some(({ check }) => startsServer(check))
        ? BUILD
        : 0);
    const first = out.reduce((a, b) => (after(b) < after(a) ? b : a));
    first.seconds = after(first);
    first.pieces.push(piece);
  }
  return out.map(({ pieces, seconds }) => ({
    checks: pieces.sort((a, b) => all.indexOf(a) - all.indexOf(b)).map(({ check }) => check),
    seconds,
  }));
}

/** What a part of a screen can break, whichever topic it is in. */
const UI = [
  'look rules',
  'cells ui 1920',
  'cells ui 1600 dark',
  'touch targets 390',
  'touch targets 320',
  'catalogue presses 1920',
  'typed fields 16px under touch',
  'looks on a phone',
  'what is chosen in high contrast',
  'marks in high contrast',
  'every part, its rings and its edges',
  'the look with edges, phone to wide',
  'the look with edges, nothing asked for',
  'the look bento, phone to PC',
  'the parts of a phone, a tablet and a PC',
  'sample theme, every topic',
];
const TEMPLATE = [
  'templates 1920',
  'templates 1600',
  'sample theme, templates',
  'dark theme, templates',
];

/** What looks at the server's answers, at the files it writes or at its source, and never opens a screen. */
const SERVER_ALONE = [
  "the server's own checks",
  "the server's tests",
  'every answer of the server, both ways in',
  'values from code keep the look',
];

/** Which checks a changed file asks for, beside `npm run check`: those of every row its path matches, from the
    repository's root. `screen`: all but those of the server alone, which a release runs. `none`: only `npm run check`, the release or a person reads it, whatever else matches. A path in
    no row, or in one that says `all`, asks for the full set: what every part stands on (the values, ui.css, ui.ts, the
    catalogue, the runner, the packages) is left out of the table on purpose, and what nobody
    thought of is too. Which components a page of `PAGES` shows is not written here: it is read from the page. */
export const COVERS: [RegExp, string[] | 'all' | 'screen' | 'none'][] = [
  [
    /\.md$|^(?!tests\/server\/).*\.test\.tsx?$|^(\.github|desktop|docs|examples|tests(?!\/server)|public\/figma)\//,
    'none',
  ],
  [/^scripts\/(program\/(?!rust-server)|(check|count|export|figma|import|sync)-)/, 'none'],
  [
    /^scripts\/check\/(compared-in-window|deck-shot|draw-shot|from-released-(mac|windows)|installed-preset|mac-update|mail-words|measure-window|packed-(files|mac|program)|prerelease|shell-window|tpl-sheet|trial-key|windows-update)\.ts$/,
    'none',
  ],
  [/^src\/lib\/catalog\/(cad|markup)\.json$/, 'none'],

  // the UI system: a topic's stylesheet and samples, and the code several parts share
  [/^src\/lib\/ui\/topics\/index\.ts$/, 'all'],
  [/^src\/lib\/ui\/topics\/[a-z-]+(\.samples)?\.(css|ts)$/, UI],
  [
    /^src\/lib\/ui\/(parts\.css|topics\/[a-z-]+\.css|(press-(focus|keeps)|select)\.ts|behaviours\/[a-z-]+\/[a-z-]+\.ts)$/,
    ['a page with a look of its own'],
  ],
  [
    /^src\/lib\/ui\/(amount-place|beside-opener|copy|count-figure|days|due|figure-markup|figures|fold|git-lanes|hang-side|heat-figure|hsv|limit-figure|lines-figure|login-rules|mention|meter-figure|mini-figure|named-columns-figure|number-text|one-stop|panel-spans|photo-steps|pinned-names|press-(focus|keeps)|radio-keys|react|ring-figure|row-figure|seat-figure|select|share-figure|stack-figure|sticky-head|swing-figure|tabs-row|time-notes|tip-place|tree-keys|uncut-list|waterfall-figure)\.ts$/,
    [...UI, 'open project presses'],
  ],
  [
    /^src\/lib\/ui\/topics\/(basics|code|empty|feedback|form|indicators|layout|loading|navigation|search)\.(css|ts)$/,
    ['open project presses'],
  ],
  [
    /^src\/lib\/ui\/(topics\/(feedback|layout|navigation)\.(css|ts)|tabs-row\.ts)$/,
    ['app frame sticky header 1440, 390'],
  ],
  [
    /^src\/lib\/ui\/topics\/(feedback|login)\.(css|ts)$/,
    ['single-column frame fits the window 1440, 390'],
  ],
  [
    /^src\/lib\/ui\/topics\/(content|navigation)\.ts$/, // here and below: the plain parts that the check's page draws
    [
      'overlays: focus, top layer',
      'overlays: a phone keyboard, low windows',
      'overlays: a finger, a mouse, on the way out',
    ],
  ],
  [
    /^src\/lib\/ui\/(topics\/(basics|content|date|feedback|form|layout|list-views|navigation|search|share)\.ts|topics\/form\.css|select\.ts)$/,
    ['split view banners, grouped list by keys'],
  ],
  [
    /^src\/lib\/ui\/topics\/(basics|date|list-views|navigation)\.ts$/,
    ['tables and grouped lists on a dense screen'],
  ],
  [
    /^src\/lib\/ui\/topics\/(list-views|navigation|search)\.ts$/,
    ['what is found and what waits, by keys'],
  ],
  [
    /^src\/lib\/ui\/((amount-place|named-columns-figure|tip-place|topics\/indicators)\.ts|topics\/(charts|feedback|indicators)\.css)$/,
    ['charts in the place they are given'],
  ],
  [
    /^src\/lib\/ui\/(mini-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['key figures over rows of panels'],
  ],
  [
    /^src\/lib\/ui\/((swing|waterfall)-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['what comes off a whole, and what changes it most'],
  ],
  [
    /^src\/lib\/ui\/((seat|share|swing)-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['what is the large part, and how many seats are taken'],
  ],
  [/^src\/lib\/ui\/topics\/(charts|indicators)\.(css|ts)$/, ['light faces under an edge of ink']],
  [
    /^src\/lib\/ui\/((count|limit|lines|named-columns|ring|row)-figure|figures|figure-markup|topics\/(charts|indicators))\.(css|ts)$/,
    ['charts in small cards, and names that lie apart'],
  ],
  [
    /^src\/lib\/ui\/((mini|share|stack)-figure\.ts|topics\/(basics|charts|indicators)\.css)$/,
    ['a whole, its parts and their own words'],
  ],
  [
    /^src\/lib\/ui\/((count|dot|ring|row)-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['dots that are counted, dots on one scale, rings by size'],
  ],
  [
    /^src\/lib\/ui\/(heat-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['amounts over two things, in steps of colour'],
  ],
  [
    /^src\/lib\/ui\/((amount-place|stack-figure|time-notes)\.ts|topics\/(basics|charts|indicators|layout)\.css)$/,
    ['parts of a whole over time, and numbered marks'],
  ],
  [
    /^src\/lib\/ui\/(flow-figure\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['the flow between steps'],
  ],
  [
    /^src\/lib\/ui\/((before-after-figure|dot-figure|limit-figure|map-figure|name-place|slope-figure)\.ts|topics\/(basics|charts|layout)\.css)$/,
    ['charts of dots: where, before and after, as expected'],
  ],
  [
    /^src\/lib\/ui\/topics\/(basics|date|form|indicators|layout|login|navigation)\.ts$/,
    ['the window as panels, and a look with edges'],
  ],
  [
    /^src\/lib\/ui\/(topics\/(basics|date|feedback|form|indicators|layout|list-views|login|navigation|search|web-nav)\.css|topics\/date\.ts|(beside-opener|float|hang-side|menu|select|uncut-list)\.ts)$/,
    ['the parts where they stand'],
  ],
  [
    /^src\/lib\/ui\/(topics\/(form|list-views)|radio-keys)\.ts$/,
    ['a board of lanes, radios by keys'],
  ],
  [/^src\/lib\/ui\/topics\/(layout|navigation)\.ts$/, ['the example screens at every width']],
  [
    /^src\/lib\/ui\/(topics\/(date|feedback|form|menu-icons)|select)\.ts$/,
    ['open lists over a phone keyboard'],
  ],

  [
    /^src\/lib\/ui\/(mention|uncut-list|behaviours\/content\/comment-box)\.ts$/,
    ['long words, low windows, unseen words'],
  ],

  // the React components, and what the dialogs share: the pages that show them ask for them (PAGES)
  [
    /^src\/(components\/|lib\/ui\/(above-keyboard|dialog-tab|over-tab-bar|refused-field|second-press)\.ts$)/,
    [],
  ],
  [
    /^src\/(lib\/ui\/(dropped-files|topics\/form)\.ts$|components\/file-upload\/)/,
    ['file upload in a form'],
  ],
  [
    /^src\/(lib\/ui\/topics\/(form|login)\.(css|ts)$|components\/(answer-button|masked-value)\/)/,
    ['asked and sent once'],
  ],

  // the drawing system; the templates show drawings
  [/^src\/lib\/drawing\/draw\.ts$/, 'all'], // ui.ts stands on it
  [
    /^src\/lib\/drawing\//,
    [
      'look rules',
      'cells drawing 1920',
      'cells drawing 1600 dark',
      'drawing marks per property',
      'drawing preview fits',
      'drawing preview scrolls',
      'catalogue presses 1920',
      'sample theme, every topic',
      ...TEMPLATE,
    ],
  ],

  // the layout system, the templates and the packed deck
  [
    /^src\/lib\/(layout|templates|catalog\/layout)\//,
    [
      'look rules',
      'cells layout 1920',
      'cells layout 1600 dark',
      'looks on a phone',
      'what is chosen in high contrast',
      'template viewer presses',
      'packed deck opens alone',
      'catalogue presses 1920',
      'sample theme, every topic',
      ...TEMPLATE,
    ],
  ],
  [/^(public\/lib|scripts\/pack)\/|^vite-lib\.config\.ts$/, ['packed deck opens alone']],

  // the program and its server
  [/^src\/(pages|lib\/screens)\//, 'screen'],
  [
    /^(contracts|src\/lib\/program)\/|^src\/lib\/catalog\/catalog\.json$|^design-system\.map\.json$/,
    ['open project presses', 'a real folder through the server'],
  ],
  [/^src\/lib\/program\//, ['catalogue presses 1920']],
  [/^(contracts|src\/lib\/(program|screens))\//, ['a look picked for a project']],
  [
    /^(contracts|server|src\/lib\/program)\/|^scripts\/program(-server|\/rust-server)\.ts$/,
    ['a real folder through the server'],
  ],
  [
    /^(contracts|server|src\/lib\/program)\/|^scripts\/(program\/rust|check\/own)-server\.ts$/,
    ['values from code keep the look', 'compared pages at their own address'],
  ],
  [
    /^(contracts|server)\/|^scripts\/(program\/rust-server\.ts|check\/server-(answers\.ts|ask\.ts|forms\.ts|odd\.ts|recorded\.json|summary\.ts|wire\.ts))$/,
    ['every answer of the server, both ways in'],
  ],
  [
    /^(contracts|server)\/|^scripts\/program\/rust-server\.ts$/,
    ["the server's own checks", "the server's tests"],
  ],
  [/^tests\/server\//, ["the server's tests"]],
];

/** The checks whose page is read: each is asked for by the components and stylesheets its page names, and by all that
    these import. */
const PAGES: Record<string, string> = {
  'catalogue presses 1920': 'src/pages/Catalog.tsx',
  'open project presses': 'src/pages/Catalog.tsx',
  'overlays: focus, top layer': `${CHECK}/overlays.ts`,
  'overlays: a phone keyboard, low windows': `${CHECK}/overlays-keyboard.ts`,
  'overlays: a finger, a mouse, on the way out': `${CHECK}/overlays-touch.ts`,
  'split view banners, grouped list by keys': `${CHECK}/banner-list.ts`,
  'tables and grouped lists on a dense screen': `${CHECK}/dense-tables.ts`,
  'what is found and what waits, by keys': `${CHECK}/found-and-waiting.ts`,
  'charts in the place they are given': `${CHECK}/figures.ts`,
  'key figures over rows of panels': `${CHECK}/key-figures.ts`,
  'amounts over two things, in steps of colour': `${CHECK}/heat-grid.ts`,
  'parts of a whole over time, and numbered marks': `${CHECK}/stacked-areas.ts`,
  'what comes off a whole, and what changes it most': `${CHECK}/steps-and-swings.ts`,
  'the flow between steps': `${CHECK}/step-flow.ts`,
  'charts of dots: where, before and after, as expected': `${CHECK}/dot-figures.ts`,
  'what is the large part, and how many seats are taken': `${CHECK}/tiles-and-seats.ts`,
  'a whole, its parts and their own words': `${CHECK}/whole-and-parts.ts`,
  'dots that are counted, dots on one scale, rings by size': `${CHECK}/dots-and-rings.ts`,
  'charts in small cards, and names that lie apart': `${CHECK}/small-cards.ts`,
  'the window as panels, and a look with edges': `${CHECK}/panels.ts`,
  'the parts where they stand': `${CHECK}/in-place.ts`,
  'the look with edges, phone to wide': `${CHECK}/phone-wide.ts`,
  'the look with edges, nothing asked for': `${CHECK}/panels-unasked.ts`,
  'the look bento, phone to PC': `${CHECK}/bento.ts`,
  'a board of lanes, radios by keys': `${CHECK}/lanes-radios.ts`,
  'the parts of a phone, a tablet and a PC': `${CHECK}/device-parts.ts`,
  'the example screens at every width': `${CHECK}/device-screens.ts`,
  'open lists over a phone keyboard': `${CHECK}/open-lists.ts`,
  'long words, low windows, unseen words': `${CHECK}/long-words.ts`,
};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** The files that a file of the repository imports. A check writes its page's imports from the root, and its own from
    its folder. */
function imports(file: string): string[] {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const folder = path.posix.dirname(file);
  const from = file.startsWith(CHECK) ? ['', folder] : [folder];
  return [...text.matchAll(/(?:from |import[ (])'(\.[^']+)'/g)]
    .flatMap(([, to]) => from.map((base) => path.posix.join(base, to!)))
    .flatMap((one) => [one, `${one}.ts`, `${one}.tsx`, `${one}/index.ts`])
    .filter((name) => fs.statSync(path.join(ROOT, name), { throwIfNoEntry: false })?.isFile());
}
/** These files and all they import, however deep; only the files in `folder` are read. */
function reach(files: string[], folder = ''): Set<string> {
  const seen = new Set(files); // the loop goes on over what it adds
  for (const file of seen)
    if (file.startsWith(folder)) for (const one of imports(file)) seen.add(one);
  return seen;
}
const shown = new Map<string, Set<string>>();
/** The components a page shows, the stylesheets a check names beside them, and all they are made of. The plain parts a
    check's page draws are not in it: they have rows in `COVERS`. */
function shows(page: string): Set<string> {
  let files = shown.get(page);
  if (!files) {
    files = reach(
      page.startsWith(CHECK)
        ? [...reach([page], CHECK)].filter((file) => !file.endsWith('.ts'))
        : [...reach([page])].filter((file) => file.startsWith('src/components/')),
    );
    shown.set(page, files);
  }
  return files;
}

/** The names of the checks in `all`, the full plan, that a changed file asks for. */
function asks(file: string, all: Check[]): string[] {
  const every = all.map(([name]) => name);
  const always = every.slice(0, 1); // `npm run check`
  const own = all.filter(([, cmd]) => cmd.includes(file)).map(([name]) => name);
  if (own.length) return [...always, ...own]; // a check's own script
  // the behaviour of one part is a piece of its topic's script: the rows of that script are its rows too
  const script = file.replace(
    /^(src\/lib\/ui)\/behaviours\/([a-z-]+)\/[a-z-]+\.ts$/,
    '$1/topics/$2.ts',
  );
  const rows = COVERS.filter(([path]) => path.test(file) || path.test(script)).map(
    ([, names]) => names,
  );
  if (rows.includes('none')) return always;
  if (!rows.length || rows.includes('all')) return every;
  const pages = Object.keys(PAGES).filter((name) => shows(PAGES[name]!).has(file));
  const screen = rows.includes('screen')
    ? every.filter((name) => !SERVER_ALONE.includes(name))
    : [];
  const names = [...always, ...screen, ...rows.flat(), ...pages];
  return every.filter((name) => names.includes(name));
}

/** The checks of `all`, the full plan, that cover the changed files: each by name, with the files that ask for it. */
export function choose(files: string[], all: Check[]): Map<string, string[]> {
  const asked = files.map((file) => ({ file, names: asks(file, all) }));
  return new Map(
    all
      .map(([name]): [string, string[]] => [
        name,
        asked.filter((one) => one.names.includes(name)).map((one) => one.file),
      ])
      .filter(([, by], i) => i === 0 || by.length),
  );
}
