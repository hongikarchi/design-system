import fs from 'node:fs'; const p = 'tests/plain-selectors.test.ts'; let s = fs.readFileSync(p, 'utf8'); const i = s.lastIndexOf('\ntest('); s = s.slice(0, i) + `
test('what is not to be selected says so with -webkit- too, all that Safari reads (#783)', () => {
  const count = (css: string, line: RegExp) => css.match(line)?.length ?? 0;
  const at = Object.entries(styles)
    .filter(([file]) => !file.includes('.samples.'))
    .filter(
      ([, css]) =>
        count(css, /\\s-webkit-user-select: none/g) !== count(css, /\\suser-select: none/g),
    );
  expect(at.map(([file]) => file)).toEqual([]);
});
`; fs.writeFileSync(p, s);
