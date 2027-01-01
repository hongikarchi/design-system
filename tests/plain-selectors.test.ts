import { expect, test } from 'vitest';

/* Kept here and not beside the parts: a project takes the tests in `src/lib/ui` with them, and a test there that names
   every part would make each of them count as used, so that none could be deleted. */
const sources = import.meta.glob(
  ['../src/lib/ui/**/*.ts', '../src/components/**/*.{ts,tsx}', '!**/*.test.*'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

test('no selector has :scope inside :is() or :where(), for which happy-dom finds nothing', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(100);
  const at = Object.keys(sources).filter((f) => /:(is|where)\([^)]*:scope/.test(sources[f]!));
  expect(at).toEqual([]);
});

test('one element, which $() gives, is not asked as the list that $$() gives', () => {
  const at = Object.entries(sources).flatMap(([file, text]) =>
    (text.match(/(?<!\$)\$\([^()]*\)\.(indexOf|forEach|map|filter|find|some|every)\(/g) ?? []).map(
      (call) => `${file}: ${call}`,
    ),
  );
  expect(at).toEqual([]);
});

const styles = import.meta.glob('../src/lib/ui/topics/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('no dash of a line is a calc() of bare numbers, for which Firefox draws the whole line (#783)', () => {
  const all = Object.values(styles).flatMap(
    (css) => css.match(/stroke-dash\w+:[^;]*calc\([^;]*/g) ?? [],
  );
  expect(all.length).toBeGreaterThan(0);
  expect(all.filter((line) => !/calc\([^;]*(px|rem|%)/.test(line))).toEqual([]);
});

test('what is not to be selected says so with -webkit- too, all that Safari reads (#783)', () => {
  const count = (css: string, line: RegExp) => css.match(line)?.length ?? 0;
  const at = Object.entries(styles)
    .filter(([file]) => !file.includes('.samples.'))
    .filter(
      ([, css]) =>
        count(css, /\s-webkit-user-select: none/g) !== count(css, /\suser-select: none/g),
    );
  expect(at.map(([file]) => file)).toEqual([]);
});
