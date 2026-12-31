import fs from 'node:fs'; let f = 'tests/plain-selectors.test.ts', s = fs.readFileSync(f, 'utf8');
s += `
const styles = import.meta.glob('../src/lib/ui/topics/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('no dash of a line is a calc() of bare numbers, for which Firefox draws the whole line (#783)', () => {
  const all = Object.values(styles).flatMap((css) => css.match(/stroke-dash\\w+:[^;]*calc\\([^;]*/g) ?? []);
  expect(all.length).toBeGreaterThan(0);
  expect(all.filter((line) => !/calc\\([^;]*(px|rem|%)/.test(line))).toEqual([]);
});
`; fs.writeFileSync(f, s);
