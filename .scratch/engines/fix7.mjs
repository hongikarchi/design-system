import fs from 'node:fs'; const d = 'src/lib/ui/topics/'; for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.css') && !x.includes('samples'))) { const s = fs.readFileSync(d + f, 'utf8'); const t = s.replace(/^( *)user-select: none;/gm, '$1-webkit-user-select: none; /* Safari */\n$1user-select: none;'); if (t !== s) { fs.writeFileSync(d + f, t); console.log(f, t.split('/* Safari */').length - s.split('/* Safari */').length); } }
const p = 'tests/plain-selectors.test.ts'; fs.appendFileSync(p, `
test('what is not to be selected is said to Safari too, which reads -webkit-user-select alone (#783)', () => {
  const all = Object.values(styles).flatMap((css) => css.match(/[^;{]*;?\\s+user-select: none/g) ?? []);
  expect(all.length).toBeGreaterThan(0);
  const at = Object.keys(styles).filter(
    (f) =>
      !f.includes('.samples.') &&
      styles[f]!.match(/(?<!-)user-select: none/g)?.length !==
        styles[f]!.match(/-webkit-user-select: none/g)?.length,
  );
  expect(at).toEqual([]);
});
`);
