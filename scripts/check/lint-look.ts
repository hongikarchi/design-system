// Look rules that the screenshot checks do not catch, per topic stylesheet.
//
//   node scripts/check/lint-look.ts [topic ...]      (no topic: every topics/*.css)
//
// Errors: a coloured bar on one side, a border thicker than a hairline in px, all-caps text, letter
// spacing other than 0 or the tracking role, a gradient, a glow, a second shadow.
// Listed for a person to judge: every use of the accent (allowed only in the places README lists).
// A stylesheet marked `lint: raw-values-allowed` (design styles) is skipped.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT as REPO } from './edge.ts';

const ROOT = path.join(REPO, 'src', 'lib', 'ui', 'topics');
// the drawing system's topics are linted the same way
const DRAW = path.join(REPO, 'src', 'lib', 'drawing', 'topics');

const RULES: [RegExp, string][] = [
  [
    /border-(left|right)\s*:(?!\s*(var\(--line-hair\)|0\b|none))[^;]*\b(\d*\.?\d+)(px|rem)\s+solid\s+var\(--color-(accent|ink|cta|ok|warn|danger|info)/,
    'a bar on one side (selection is a faint ground, never a side bar)',
  ],
  [
    /border(-[a-z]+)?\s*:\s*[12]px/,
    'a 1px/2px border (use var(--line-hair) or var(--line-strong))',
  ],
  [/border-(left|right)-width\s*:\s*(?!var\(--line-hair\))/, 'a bar on one side'],
  [/text-transform\s*:\s*uppercase/, 'all-caps text'],
  [
    /letter-spacing\s*:(?!\s*(0\b|var\(--type-tracking\)|normal))/,
    'letter spacing (only 0 or the tracking role)',
  ],
  [
    /(linear|radial|conic)-gradient\(/,
    'a gradient (only for a sample of a foreign look, inside demo- classes)',
  ],
  [/text-shadow\s*:/, 'a glow or text shadow'],
  [
    /box-shadow\s*:(?!\s*(var\(--shadow-float\)|none|(inset\s+)?-?[\d.]+(px|rem)?\s+(-?[\d.]+(px|rem)?|calc\([^)]*\))\s+0\s))/,
    'a shadow other than the one float shadow (rings and offset lines are fine)',
  ],
];

const stem = (f: string) => path.basename(f, path.extname(f));

function lint(file: string): [string[], string[]] {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('lint: raw-values-allowed')) return [[], []];
  const body = text.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1));
  const errs: string[] = [];
  const accent: string[] = [];
  const raw = text.split('\n');
  body.split('\n').forEach((line, i) => {
    const n = i + 1;
    // a line reviewed by a person carries the comment /* look: ok, <reason> */
    if (raw[n - 1]!.includes('look: ok')) return;
    for (const [pat, msg] of RULES) {
      if (pat.test(line)) {
        // a gradient used only to draw a demo prop is allowed if the selector is a demo- one
        if (msg.includes('gradient') && /^\s*\.demo-/.test(line)) continue;
        errs.push(`${stem(file)}.css:${n}: ${msg}: ${line.trim().slice(0, 100)}`);
      }
    }
    if (
      line.includes('--color-accent') ||
      (line.includes('--color-focus') && !line.includes('outline'))
    )
      accent.push(`${stem(file)}.css:${n}: ${line.trim().slice(0, 110)}`);
  });
  return [errs, accent];
}

const css = (dir: string) => fs.readdirSync(dir).filter((f) => f.endsWith('.css'));
const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [...css(ROOT), ...css(DRAW)].map(stem).sort();
let total = 0;
for (const name of names) {
  const own = path.join(ROOT, `${name}.css`);
  const [errs, accent] = lint(fs.existsSync(own) ? own : path.join(DRAW, `${name}.css`));
  for (const e of errs) console.log('ERROR', e);
  for (const a of accent) console.log('accent (judge by README list):', a);
  total += errs.length;
}
console.log(!total ? 'OK' : `${total} look error(s)`);
process.exitCode = total ? 1 : 0;
