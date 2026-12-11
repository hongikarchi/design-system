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

// One declaration of a rule: the rule's selector, the declaration with its white space folded to one
// space (Prettier spreads a long value over lines), and the line it starts on.
interface Decl {
  sel: string;
  text: string;
  line: number;
}

const fold = (s: string) =>
  s.replace(/\s+/g, ' ').replace(/\(\s/g, '(').replace(/\s\)/g, ')').trim();

// Splits a stylesheet into declarations, rule by rule. A rule reviewed by a person carries the comment
// /* look: ok, <reason> */ inside it or after its closing brace on the same line; its declarations are left out.
function declarations(text: string): Decl[] {
  const okLines = new Set<number>();
  const lineOf = (at: number) => text.slice(0, at).split('\n').length;
  // comments become spaces, so the offsets and lines stay those of the file
  const body = text.replace(/\/\*[\s\S]*?\*\//g, (m, at: number) => {
    if (m.includes('look: ok')) okLines.add(lineOf(at));
    return m.replace(/[^\n]/g, ' ');
  });
  const out: Decl[] = [];
  const stack: { sel: string; from: number; decls: Decl[] }[] = [];
  let start = 0;
  let parens = 0;
  let quote = '';
  const take = (to: number) => {
    const raw = body.slice(start, to);
    const frame = stack[stack.length - 1];
    if (frame && raw.trim())
      frame.decls.push({
        sel: frame.sel,
        text: fold(raw),
        line: lineOf(start + raw.length - raw.trimStart().length),
      });
    start = to + 1;
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') parens++;
    else if (c === ')') parens--;
    else if (parens) continue;
    else if (c === '{') {
      stack.push({ sel: fold(body.slice(start, i)), from: lineOf(i), decls: [] });
      start = i + 1;
    } else if (c === ';') take(i);
    else if (c === '}') {
      take(i);
      const frame = stack.pop()!;
      const to = lineOf(i);
      let ok = false;
      for (let n = frame.from; n <= to && !ok; n++) ok = okLines.has(n);
      if (!ok) out.push(...frame.decls);
    }
  }
  return out;
}

function lint(file: string): [string[], string[]] {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('lint: raw-values-allowed')) return [[], []];
  const errs: string[] = [];
  const accent: string[] = [];
  for (const { sel, text: decl, line } of declarations(text)) {
    const where = `${stem(file)}.css:${line}`;
    const shown = `${sel} { ${decl} }`;
    for (const [pat, msg] of RULES) {
      if (pat.test(decl)) {
        // a gradient used only to draw a demo prop is allowed if the selector is a demo- one
        if (msg.includes('gradient') && /^\.demo-/.test(sel)) continue;
        errs.push(`${where}: ${msg}: ${shown.slice(0, 140)}`);
      }
    }
    if (
      decl.includes('--color-accent') ||
      (decl.includes('--color-focus') && !decl.startsWith('outline'))
    )
      accent.push(`${where}: ${shown.slice(0, 140)}`);
  }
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
