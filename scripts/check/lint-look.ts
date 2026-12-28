// Look rules that the screenshot checks do not catch, per topic stylesheet.
// In every sheet too, those of the layout system and the templates: a hover look whose forms differ (docs/ui.md,
// "States").
//
//   node scripts/check/lint-look.ts [stylesheet ...]      (no name: every sheet of the systems)
//
// Errors: a coloured bar on one side, a border thicker than a hairline in px, all-caps text, letter
// spacing other than 0 or the tracking roles, a gradient, a glow, a shadow that is no role.
// A stylesheet marked `lint: raw-values-allowed` (design styles) is skipped for these, and so are the layout system and
// its templates, which have sizes of their own.
// Errors in every sheet, ui.css too: a hover look that stays after a finger's tap (docs/ui.md, "Under a finger").
// Listed for a person to judge: every use of the accent (allowed only in the places README lists).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT as REPO } from './edge.ts';

const LIB = path.join(REPO, 'src', 'lib');
const css = (...dir: string[]) =>
  fs
    .readdirSync(path.join(LIB, ...dir))
    .filter((f) => f.endsWith('.css'))
    .map((f) => path.join(LIB, ...dir, f));
/** The sheets that keep all the rules below, and those that keep the one on hover looks. */
const TOPICS = [...css('ui', 'topics'), ...css('drawing', 'topics')];
const OTHERS = [path.join(LIB, 'ui', 'ui.css'), ...css('layout'), ...css('templates')];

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
    /letter-spacing\s*:(?!\s*(0\b|var\(--type-tracking(-display)?\)|normal))/,
    'letter spacing (only 0 or the tracking roles)',
  ],
  [
    /(linear|radial|conic)-gradient\(/,
    'a gradient (only for a sample of a foreign look, inside demo- classes)',
  ],
  [/text-shadow\s*:/, 'a glow or text shadow'],
  [
    /box-shadow\s*:(?!\s*(var\(--shadow-(float|raised|control|drop)\)|var\(--line-mark\) 0 0 var\(--color-line\)|none|(inset\s+)?-?[\d.]+(px|rem)?\s+(-?[\d.]+(px|rem)?|calc\([^)]*\))\s+0\s))/,
    'a shadow other than the shadow roles (rings and offset lines are fine)',
  ],
];

const stem = (f: string) => path.basename(f, path.extname(f));
/** A sheet as the errors name it: its folder and its file. */
const sheet = (f: string) => path.relative(LIB, f).split(path.sep).join('/');

// One declaration of a rule: the rule's selector, the declaration with its white space folded to one
// space (Prettier spreads a long value over lines), and the line it starts on.
interface Decl {
  sel: string;
  text: string;
  line: number;
  media: string; // the at-rules around it, one a line
  ok: boolean; // reviewed by a person
}

const fold = (s: string) =>
  s.replace(/\s+/g, ' ').replace(/\(\s/g, '(').replace(/\s\)/g, ')').trim();

// Splits a stylesheet into declarations, rule by rule. A rule reviewed by a person carries the comment
// /* look: ok, <reason> */ inside it or after its closing brace on the same line.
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
        media: stack
          .map((f) => f.sel)
          .filter((s) => s.startsWith('@'))
          .join('\n'),
        ok: false,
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
      out.push(...frame.decls.map((d) => ({ ...d, ok })));
    }
  }
  return out;
}

const HELD = ':hover:where(:active)';
const BARE = /:hover(?!:where\(:active\))/g;

/** The selectors of a list, and of the lists its `:is(…)` hold, one by one. */
function each(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i <= list.length; i++) {
    if (list[i] === '(' || list[i] === '[') depth++;
    else if (list[i] === ')' || list[i] === ']') depth--;
    else if (i === list.length || (list[i] === ',' && !depth)) {
      parts.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  return parts.flatMap((s) => {
    const is = /:is\(((?:[^()]|\([^()]*\))*)\)/.exec(s);
    if (!is) return [s];
    return each(is[1]!).flatMap((x) =>
      each(s.slice(0, is.index) + x + s.slice(is.index + is[0].length)),
    );
  });
}

/** The at-rules around a look that only a mouse meets, without what asks for the mouse: there a finger meets the rest.
    Nothing where none of them asks for one: a list, a `not` and `any-hover` let a finger in. */
function forFinger(media: string): string | undefined {
  let mouse = false;
  const rest = media.split('\n').flatMap((rule) => {
    const terms = rule.replace('@media ', '').split(' and ');
    if (/^(?!@media )|,|\b(not|or)\b/.test(rule) || !terms.includes('(hover: hover)'))
      return [rule];
    mouse = true;
    const left = terms.filter((t) => t !== '(hover: hover)' && t !== '(pointer: fine)');
    return left.length ? [`@media ${left.join(' and ')}`] : [];
  });
  return mouse ? rest.join('\n') : undefined;
}

/** A tapped element keeps `:hover` until the next tap elsewhere, so a hover look stands in `@media (hover: hover)`. For
    a finger that is still down the same look stands outside, as `:hover:where(:active)`, unless the part's own pressed
    look (`:active`) says it. The forms of one look say the same. */
function hovers(file: string): string[] {
  const errs = new Map<string, string>();
  const looks = new Map<string, { said: Set<string>; line: number; ok: boolean }>();
  const inside = '@media (hover: hover)';
  for (const { sel, text, line, media, ok } of declarations(fs.readFileSync(file, 'utf8'))) {
    if (sel.startsWith('@')) continue;
    if (!ok && sel.search(BARE) >= 0 && forFinger(media) === undefined)
      errs.set(
        `${media} ${sel}`,
        `${sheet(file)}:${line}: a hover look that stays after a tap (outside ${inside} write ${HELD}): ${sel.slice(0, 120)}`,
      );
    for (const s of each(sel)) {
      const look = looks.get(`${media}|${s}`) ?? { said: new Set(), line, ok };
      looks.set(`${media}|${s}`, look);
      look.said.add(text);
    }
  }
  for (const [key, { said, line, ok }] of looks) {
    const [media, sel] = key.split('|') as [string, string];
    const rest = forFinger(media);
    if (ok || rest === undefined || sel.search(BARE) < 0 || /:not\([^)]*:hover/.test(sel)) continue;
    const outside = (state: string) => {
      const held = sel.replace(BARE, state);
      return looks.get(`${rest}|${held}`) ?? looks.get(`|${held}`);
    };
    const where = `${sheet(file)}:${line}`;
    const shown = sel.slice(0, 120);
    if (!outside(HELD) && !outside(':active'))
      errs.set(key, `${where}: no look while the finger is down (${HELD}, or :active): ${shown}`);
    for (const state of [HELD, "[data-state='hover']"]) {
      const other = outside(state);
      if (other && [...other.said].sort().join() !== [...said].sort().join())
        errs.set(key + state, `${where}: not the same look as its ${state} form: ${shown}`);
    }
  }
  return [...errs.values()];
}

function lint(file: string): [string[], string[]] {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('lint: raw-values-allowed')) return [[], []];
  const errs: string[] = [];
  const accent: string[] = [];
  for (const { sel, text: decl, line, ok } of declarations(text)) {
    if (ok) continue;
    const where = `${sheet(file)}:${line}`;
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

const names = process.argv.slice(2);
const files = [...OTHERS, ...TOPICS];
let total = 0;
for (const name of names)
  if (!files.some((file) => stem(file) === name)) {
    console.log(`ERROR no stylesheet is called ${name}`);
    total++;
  }
for (const file of files) {
  if (names.length && !names.includes(stem(file))) continue;
  const [errs, accent] = OTHERS.includes(file) ? [[], []] : lint(file);
  errs.push(...hovers(file));
  for (const e of errs) console.log('ERROR', e);
  for (const a of accent) console.log('accent (judge by README list):', a);
  total += errs.length;
}
console.log(!total ? 'OK' : `${total} look error(s)`);
process.exitCode = total ? 1 : 0;
