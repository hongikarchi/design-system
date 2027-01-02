import { expect, test } from 'vitest';
import { drawing, layout, ui, type TokenGroup } from './tokens';
import entry from './tokens.css?raw';

// Every value file, as text, by its path from this folder ('./ui/tokens.raw.css').
const files = import.meta.glob<string>('./*/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const imported = [...entry.matchAll(/@import\s+'([^']+)'/g)].map((m) => m[1] ?? '');
const local = imported.filter((path) => path.startsWith('.'));
const paths = (groups: TokenGroup[]): string[] => groups.flatMap((g) => g.items.map((t) => t.path));

test('tokens.css imports the fonts and every value file once', () => {
  expect(imported[0]).toBe('/fonts/fonts.css');
  expect(imported).toHaveLength(local.length + 1);
  expect([...local].sort()).toEqual(Object.keys(files).sort());
});

test('every role of tokens.ts is declared in a value file', () => {
  const declared = new Set<string>();
  for (const css of Object.values(files))
    for (const match of css.matchAll(/(--[\w-]+)\s*:/g)) declared.add(match[1] ?? '');
  for (const path of paths([...ui, ...drawing, ...layout]))
    expect(declared.has('--' + path.replaceAll('/', '-')), path).toBe(true);
});

test('each role is named once, in its own system', () => {
  const all = paths([...ui, ...drawing, ...layout]);
  expect(new Set(all).size).toBe(all.length);
  expect(paths(drawing).every((p) => p.startsWith('draw/'))).toBe(true);
  expect(paths(layout).every((p) => p.startsWith('layout/'))).toBe(true);
  expect([paths(ui).length, paths(drawing).length, paths(layout).length]).toEqual([164, 125, 72]);
});

// A step of half a pixel reads as a slip, not as a step (issue #667).
test('in every theme the sizes of body, label and small are equal or a pixel or more apart, none under 12', () => {
  const sizes = (css: string) =>
    Object.fromEntries(
      [...css.matchAll(/--type-(body|label|small):\s*([\d.]+)px/g)].map((m) => [
        m[1]!,
        Number(m[2]),
      ]),
    );
  const base = { body: 14, label: 13, small: 12 };
  const raw = files['./ui/tokens.raw.css']!;
  for (const [step, px] of [
    ['xs', 12],
    ['sm', 13],
    ['md', 14],
  ])
    expect(raw).toContain(`--raw-fs-${step}: ${px}px`);
  for (const theme of ['dark', 'neobrutalism', 'bento', 'sample']) {
    const { body, label, small } = { ...base, ...sizes(files[`./ui/themes/${theme}.css`]!) };
    expect(small, theme).toBeGreaterThanOrEqual(12);
    for (const gap of [body - label, label - small])
      expect(gap === 0 || gap >= 1, `${theme}: ${body}, ${label}, ${small}`).toBe(true);
  }
});

// The chart roles are repeated on document pages (layout/themes/document.css), so a page keeps its light or dark
// steps under any UI theme; the copies must match the UI's light roles and its dark theme.
test('document pages repeat the chart roles of the light and dark themes', () => {
  const block = (css: string, selector: string): Record<string, string> => {
    const start = css.indexOf(selector + ' {');
    expect(start, selector).toBeGreaterThan(-1);
    const body = css.slice(start, css.indexOf('}', start));
    return Object.fromEntries(
      [...body.matchAll(/(--color-(?:sequential|diverging|flow)-[\w-]+)\s*:\s*([^;]+);/g)].map(
        (m) => [m[1], m[2]],
      ),
    );
  };
  const doc = files['./layout/themes/document.css'] ?? '';
  const light = block(files['./ui/tokens.semantic.css'] ?? '', ':root');
  const dark = block(files['./ui/themes/dark.css'] ?? '', ":root[data-mode='dark']");
  expect(Object.keys(light)).toHaveLength(15);
  expect(block(doc, '.layout-page')).toEqual(light);
  expect(block(doc, ".layout-page[data-mode='dark']")).toEqual(dark);
  /* what an amount does to a whole is made of the others, so no dark theme says it again */
  const own = Object.keys(light).filter((role) => !role.startsWith('--color-flow-'));
  expect(Object.keys(dark).sort()).toEqual(own.sort());
});

// Without one the browser takes a face of its own for Hangul in a code: a thin one on Windows (issue #632).
test('every mono family names the mono face first, and one with Hangul before the generic', () => {
  const families = Object.values(files).flatMap((css) =>
    [...css.matchAll(/--(?:raw-)?font-mono:([^;]+);/g)].map((m) => m[1]!.trim().split(/,\s*/)),
  );
  const written = families.filter((f) => !f[0]!.startsWith('var('));
  expect(written.length).toBeGreaterThan(1);
  for (const f of written) {
    expect(f[0]).toBe("'JetBrains Mono Variable'");
    expect(f.at(-1)).toBe('monospace');
    expect(f).toContain("'Noto Sans KR Variable'");
    expect(f).toContain("'Malgun Gothic'");
  }
});
