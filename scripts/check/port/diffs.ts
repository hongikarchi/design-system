/* Made changes of a text, as Node tells them line by line: `node scripts/check/port/diffs.ts make <file>` writes them, a test in
   server-next/src/write/diff.rs that reads <file> and writes what `lines_of` gives of each into <file>.rust answers, and
   `node scripts/check/port/diffs.ts check <file>` holds the two against each other. */
import fs from 'node:fs';
import { diffOf } from '../../../server/src/write/diff.ts';
const [, , way, at] = process.argv;
let seed = 7;
const rnd = (n: number): number => ((seed = (seed * 48271) % 2147483647), seed % n);
if (way === 'make') {
  const cases: [string, string][] = [
    ['', ''],
    ['a', 'a'],
    ['', '\n'],
    ['\n', ''],
    ['a\r\n', 'a\n'],
  ];
  const words = ['a', 'b', 'c', '', '}', 'x\r', '가', ' a', 'dd\r\r'];
  const text = (n: number, w: number): string => {
    let s = '';
    for (let i = 0; i < n; i += 1) s += words[rnd(w)] + '\n';
    return rnd(4) ? s : s.slice(0, -1);
  };
  const change = (t: string): string => {
    const lines = t.split('\n');
    for (let k = rnd(8); k >= 0; k -= 1) {
      const i = rnd(lines.length + 1);
      const r = rnd(4);
      if (r === 0) lines.splice(i, rnd(5));
      else if (r === 1) lines.splice(i, 0, ...text(rnd(5), 9).split('\n'));
      else if (r === 2 && i < lines.length) lines[i] = words[rnd(9)]!;
      else lines.splice(i, rnd(3), ...lines.slice(rnd(lines.length), rnd(lines.length)));
    }
    return lines.join('\n');
  };
  for (let i = 0; i < 6000; i += 1) {
    const a = text(rnd(i % 7 ? 30 : 200), 1 + rnd(9));
    cases.push([a, rnd(5) ? change(a) : text(rnd(30), 1 + rnd(9))]);
  }
  fs.writeFileSync(at!, JSON.stringify(cases));
} else {
  const cases = JSON.parse(fs.readFileSync(at!, 'utf8')) as [string, string][];
  const rust = JSON.parse(fs.readFileSync(at + '.rust', 'utf8')) as unknown[];
  let bad = 0;
  let lines = 0;
  cases.forEach(([a, b], i) => {
    const node = diffOf('f', Buffer.from(a), Buffer.from(b)).lines;
    lines += node.length;
    if (JSON.stringify(node) !== JSON.stringify(rust[i])) {
      bad += 1;
      if (bad < 3)
        console.log(
          JSON.stringify([a, b]),
          '\n',
          JSON.stringify(node),
          '\n',
          JSON.stringify(rust[i]),
        );
    }
  });
  console.log(`${cases.length} cases, ${lines} lines, ${bad} differ`);
}
