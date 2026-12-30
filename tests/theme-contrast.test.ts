// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';

// The words on every coloured face of a theme reach 4.5:1. A face is a role, or a category's or a state's colour mixed
// into the surface by --face-mix, as ui.css and list-views.css mix it.

const read = (f: string) =>
  fs.readFileSync(`src/tokens/ui/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const roles = (css: string) =>
  Object.fromEntries(
    [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.replace(/\s+/g, ' ')]),
  );
/** What a theme says for the whole page: its first block. The rules after it are for one part each. */
const page = (css: string) => css.slice(0, css.indexOf('}'));
const base = { ...roles(read('tokens.raw.css')), ...roles(read('tokens.semantic.css')) };
const themes: Record<string, Record<string, string>> = {
  default: base,
  dark: { ...base, ...roles(page(read('themes/dark.css'))) },
  neobrutalism: { ...base, ...roles(page(read('themes/neobrutalism.css'))) },
  bento: { ...base, ...roles(page(read('themes/bento.css'))) },
};

type Rgb = [number, number, number];
const of = (theme: string, role: string): string => {
  let v = themes[theme]![role]!;
  for (let m; (m = /^var\((--[\w-]+)\)$/.exec(v.trim()));) v = themes[theme]![m[1]!]!;
  return v;
};
const color = (theme: string, role: string): Rgb => {
  const m = /^#([0-9a-f]{6})$/i.exec(of(theme, role));
  if (!m) throw new Error(`${theme} ${role}: ${of(theme, role)} is no plain colour`);
  return [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) as Rgb;
};
const face = (theme: string, role: string): Rgb => {
  const part = parseFloat(of(theme, '--face-mix')) / 100;
  const ground = color(theme, '--color-surface');
  return color(theme, role).map((c, i) => c * part + ground[i]! * (1 - part)) as Rgb;
};
const light = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: Rgb, b: Rgb) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
const CATEGORIES = Array.from({ length: 12 }, (_, i) => `--color-category-${i + 1}`);
const STATES = ['info', 'review', 'ask', 'danger', 'ok'].map((s) => `--color-${s}`);

test('ink reads on the face of every category and every state, in every theme', () => {
  const low = Object.keys(themes).flatMap((t) =>
    [...CATEGORIES, ...STATES]
      .map((role) => ({ t, role, r: ratio(color(t, '--color-ink'), face(t, role)) }))
      .filter((x) => x.r < 4.5),
  );
  expect(low).toEqual([]);
});

test('neobrutalism: the words on its grounds and its filled faces', () => {
  const pairs: [ink: string, grounds: string[]][] = [
    [
      'ink',
      [
        'ground',
        'surface',
        'hover',
        'press',
        'selected',
        'chosen',
        'chosen-view',
        'today',
        'highlight',
        'pen',
        'weekend',
      ],
    ],
    ['ink-2', ['ground', 'surface', 'selected', 'chosen', 'highlight']],
    ['ink-3', ['ground', 'surface', 'hover', 'press', 'selected', 'highlight', 'weekend']],
    ['on-cta', ['cta', 'cta-hover']],
    ['on-current', ['current']],
    ['on-badge', ['badge']],
    ['danger', ['ground', 'surface', 'hover', 'weekend', 'selected']],
    ['rest', ['surface', 'weekend']],
    ['warn', ['surface']],
  ];
  const low = pairs.flatMap(([ink, grounds]) =>
    grounds
      .map((g) => ({
        ink,
        g,
        r: ratio(color('neobrutalism', `--color-${ink}`), color('neobrutalism', `--color-${g}`)),
      }))
      .filter((x) => x.r < 4.5),
  );
  expect(low).toEqual([]);
});

test('neobrutalism: no letter is heavier than 605', () => {
  for (const w of ['body', 'control', 'title', 'display'])
    expect(Number(of('neobrutalism', `--weight-${w}`))).toBeLessThanOrEqual(605);
});

test('a switch that is off in neobrutalism: its edge stands off the ground it is on and off its own', () => {
  for (const g of ['surface', 'ground'])
    expect(
      ratio(color('neobrutalism', '--color-line-control'), color('neobrutalism', `--color-${g}`)),
    ).toBeGreaterThan(3);
});

test('neobrutalism: the ring of the focus reaches 3:1 on every ground', () => {
  const part = parseFloat(of('neobrutalism', '--focus-mix')) / 100;
  const ring = (ground: Rgb): Rgb =>
    color('neobrutalism', '--color-focus').map((c, i) => c * part + ground[i]! * (1 - part)) as Rgb;
  const plain = ['ground', 'surface', 'recessed', 'hover', 'press', 'selected', 'chosen', 'today']
    .concat(['highlight', 'pen', 'weekend', 'track'])
    .map((g) => ({ g, on: color('neobrutalism', `--color-${g}`) }));
  // the heads of the coloured boxes, which hold buttons
  const heads = [1, 2, 3, 4, 5, 6].map((n) => ({
    g: `category-${n}-face`,
    on: color('neobrutalism', `--color-category-${n}-face`),
  }));
  const seen = [...plain, ...heads].map(({ g, on }) => ({ g, r: ratio(ring(on), on) }));
  expect(seen.filter((x) => x.r < 3)).toEqual([]);
  // on violet it is white
  const violet = color('neobrutalism', '--color-current');
  expect(ratio(color('neobrutalism', '--color-on-current'), violet)).toBeGreaterThan(3);
});

test('the ring of the focus and that of a wrong field stand 3:1 off the grounds, in every theme', () => {
  const css = (topic: string) => fs.readFileSync(`src/lib/ui/topics/${topic}.css`, 'utf8');
  const wrong = [
    ...`${css('form')}${css('share')}`.matchAll(
      /outline(?:-color)?:[^;]*color-mix\(in srgb, var\(--color-danger\) (\d+)%/g,
    ),
  ].map((m) => +m[1]!);
  expect(wrong.length).toBeGreaterThan(1);
  const mixed = (t: string, role: string, part: number, on: string) => {
    const [a, z] = [color(t, role), color(t, on)];
    return ratio(a.map((c, i) => (c * part + z[i]! * (100 - part)) / 100) as Rgb, z);
  };
  const low = Object.keys(themes).flatMap((t) => {
    const focus = parseFloat(of(t, '--focus-mix'));
    return [
      { t, ring: 'focus', r: mixed(t, '--color-focus', focus, '--color-surface') },
      { t, ring: 'on the action ground', r: mixed(t, '--color-on-cta', focus, '--color-cta') },
      { t, ring: 'wrong', r: mixed(t, '--color-danger', Math.min(...wrong), '--color-surface') },
    ].filter((x) => x.r < 3);
  });
  expect(low).toEqual([]);
});

// bento's second block is the one dark tile: the same roles, pointed at values that read on it
const DARK = roles(read('themes/bento.css').split('}')[1]!);
themes['bento, dark tile'] = { ...themes.bento, ...DARK };

test('bento: the words on its grounds and on its dark tile', () => {
  const low = ['bento', 'bento, dark tile'].flatMap((t) =>
    ['ink', 'ink-2', 'ink-3', 'rest', 'danger', 'accent-strong', 'ok', 'warn', 'info']
      .flatMap((ink) =>
        ['ground', 'surface', 'ground-2', 'hover', 'press', 'selected', 'weekend'].map((g) => ({
          t,
          ink,
          g,
        })),
      )
      // a state's word stands on a tile or a card, never on what is pressed or chosen
      .filter(({ ink, g }) => ink.startsWith('ink') || ['surface', 'ground-2', 'hover'].includes(g))
      .map((x) => ({ ...x, r: ratio(color(t, `--color-${x.ink}`), color(t, `--color-${x.g}`)) }))
      .filter((x) => x.r < 4.5),
  );
  expect(low).toEqual([]);
});

test('bento: the colour of a category is seen as a bar, on every ground a bar stands on', () => {
  const low = [
    ...['surface', 'ground-2', 'track'].map((g) => ({ t: 'bento', g })),
    { t: 'bento, dark tile', g: 'surface' },
  ].flatMap(({ t, g }) =>
    CATEGORIES.map((c) => ({ t, g, c, r: ratio(color(t, c), color(t, `--color-${g}`)) })).filter(
      (x) => x.r < 3,
    ),
  );
  expect(low).toEqual([]);
});

test('bento: the ring of a wrong field stands off the grey ground', () => {
  const z = color('bento', '--color-ground');
  const ring = color('bento', '--color-danger').map((c, i) => c * 0.7 + z[i]! * 0.3) as Rgb;
  expect(ratio(ring, z)).toBeGreaterThan(3);
});

test('bento: the edge of a field stands off a tile, a card and the ground', () => {
  for (const g of ['surface', 'ground-2', 'ground'])
    expect(
      ratio(color('bento', '--color-line-control'), color('bento', `--color-${g}`)),
      g,
    ).toBeGreaterThan(3);
});
