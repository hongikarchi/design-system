// Counts the colours, type sizes and spacings of a project's code a second way and says how many of them
// `list_code_values` finds: the check of milestone 3 (docs/PLAN.md).
//
//   node scripts/count-code-values.ts <project folder> [--list]
//
// It reads the same files (those git tracks under the folder, without the value files; CSS, SCSS, HTML, JavaScript and
// TypeScript, up to 1 MB) and looks for what docs/SPEC.md, "Building a design system back from code", lists. It shares
// no reading code with the scanner, or it would prove nothing: where the scanner walks stylesheets, tags and syntax
// trees, this matches patterns on lines of text, and the browser says which colour a text is. From `server/` it takes
// only the answer to check and the list of value files.
//
// A pattern is cruder than a reader, so a difference is a question, not yet a mistake: `--list` names every one with
// where it is, for a person to judge. Exit code 0 when at least 9 in 10 of the colours and type sizes are found.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright';
import { readCodeValues } from '../server/src/code/code-values.ts';
import { detectLayout } from '../server/src/project/layout.ts';
import { call, launch } from './check/edge.ts';

type Kind = 'color' | 'type' | 'space';
interface Use {
  kind: Kind;
  text: string;
  where: string;
}

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { list: { type: 'boolean', default: false } },
});
if (!positionals[0]) {
  console.error('node scripts/count-code-values.ts <project folder> [--list]');
  process.exit(2);
}
const root = path.resolve(positionals[0]);

/** Stands for what only the running code knows. */
const UNKNOWN = '';
const COLOR_PROPERTY =
  /color|^background(-image)?$|^border(-(top|right|bottom|left|block|inline)(-start|-end)?)?$|^outline$|shadow$|^fill$|^stroke$|^(column-rule|text-decoration|text-emphasis|filter|backdrop-filter|mask|mask-image|border-image)$/;
const SPACE_PROPERTY =
  /^(margin|padding)(-(top|right|bottom|left|(block|inline)(-start|-end)?))?$|^(grid-)?(row-|column-)?gap$/;
const CSS_ONLY_KEY =
  /\b(font(Size|Family|Weight|Style)|lineHeight|letterSpacing|text(Align|Decoration|Transform)|background(Color|Image)?|border(Top|Right|Bottom|Left|Radius|Color)?|boxShadow|alignItems|justifyContent|flexDirection|whiteSpace|zIndex|(margin|padding)(Top|Right|Bottom|Left)|(max|min)(Width|Height)|pointerEvents)["']?\s*:/;
const NUMBER = String.raw`-?(?:\d+(?:\.\d+)?|\.\d+)`;
const SIZE = new RegExp(`^${NUMBER}(?:[a-z]+|%)$`, 'i');

const uses: Use[] = [];
const blanked = (text: string): string => text.replace(/[^\n]/g, ' ');
const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function declaration(property: string, value: string, where: string): void {
  const bare = value.replace(/url\([^)"']*\)/gi, ' ').replace(/(["']).*?\1/g, ' " ');
  const add = (kind: Kind, text: string) => void uses.push({ kind, text, where });
  for (const [text] of bare.matchAll(/(?<![\w-])(#[\da-f]+(?![\w-])|(rgb|hsl)a?\([^()]*\))/gi))
    if (!/[$#]\{|\$/.test(text) && !text.includes(UNKNOWN)) add('color', text);
  const variable = /^(--|\$)/.test(property);
  const words = variable
    ? [bare.replace(/!.*/, '').trim()].filter((one) => /^[a-z]+$/i.test(one))
    : COLOR_PROPERTY.test(property)
      ? (bare.match(/(?<![\w$@#.-])[a-z]{3,}(?![\w(:-])/gi) ?? [])
      : [];
  for (const word of words) add('color', word);

  // a formula counts whole; one with a reference in it is none
  const tokens: string[] = [];
  let rest = bare.replace(/!important/i, '');
  for (let m; (m = /\b(calc|min|max|clamp)\((?:[^()]|\([^()]*\))*\)/i.exec(rest));) {
    if (!/[a-z]+\(|[$]/i.test(m[0].replace(/\b(calc|min|max|clamp)\(/gi, ''))) tokens.push(m[0]);
    rest = rest.replace(m[0], ' ');
  }
  tokens.push(...rest.split(/[\s,/]+/).filter((one) => SIZE.test(one)));
  const sizes = tokens.filter((one) => !/^-?[0.]+([a-z]+|%)$|\d(deg|turn|m?s|fr)$/i.test(one));
  if (property === 'font-size') sizes.forEach((one) => add('type', one));
  if (property === 'font' && sizes[0]) add('type', sizes[0]);
  if (SPACE_PROPERTY.test(property)) sizes.forEach((one) => add('space', one));
}

type At = (index: number) => string;

function sheet(text: string, at: At): void {
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, blanked);
  for (const m of bare.matchAll(
    /(?<![\w$-])(\$?[a-z-][\w-]*)\s*:((?:"[^"\n]*"|'[^'\n]*'|[^;{}"'])*)(?=[;}]|$)/gi,
  )) {
    const start = m.index + m[0].length - m[2]!.length;
    // line by line, so that each literal has its own
    if (m[2]!.includes('(') || !m[2]!.includes('\n'))
      declaration(m[1]!.toLowerCase(), m[2]!, at(m.index));
    else {
      let offset = start;
      for (const line of m[2]!.split('\n')) {
        declaration(m[1]!.toLowerCase(), line, at(offset));
        offset += line.length + 1;
      }
    }
  }
}

function script(text: string, at: At): void {
  const bare = text
    .replace(/\/\*[\s\S]*?\*\//g, blanked)
    .replace(/(^|[\s;,{}()])\/\/[^\n]*/g, blanked)
    .replace(/\$\{[^{}]*\}/g, (m) => UNKNOWN.repeat(m.length));
  const values = (property: string, code: string, where: string): void => {
    for (const m of code.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g))
      declaration(property, m[1] ?? m[2] ?? m[3]!, where);
    const alone = code.replace(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g, ' ');
    if (property !== 'font-size' && !SPACE_PROPERTY.test(property)) return;
    for (const [n] of alone.matchAll(
      new RegExp(String.raw`(?<=^\s*|[?:]\s*)${NUMBER}(?=\s*($|:))`, 'g'),
    ))
      declaration(property, `${n}px`, where);
  };
  for (const m of bare.matchAll(/\{[^{}]*\}/g)) {
    const before = bare.slice(Math.max(0, m.index - 60), m.index);
    if (!/\b(style|\w+Style)["']?\s*[=:]\s*\{?\s*$|CSSProperties\s*=\s*$/.test(before))
      if (!CSS_ONLY_KEY.test(m[0])) continue;
    for (const entry of m[0].matchAll(
      /(?<=[{,\s])["']?([a-zA-Z-]+)["']?\s*:((?:"[^"\n]*"|'[^'\n]*'|`[^`]*`|\([^()]*\)|[^,"'`{}()])*)/g,
    ))
      values(kebab(entry[1]!), entry[2]!, at(m.index + entry.index));
  }
  for (const m of bare.matchAll(/\.style\.(\w+)\s*=(?!=)([^;\n]*)/g))
    if (m[1] === 'cssText') sheet(m[2]!.replace(/["'`]/g, ' '), () => at(m.index));
    else values(kebab(m[1]!), m[2]!, at(m.index));
  for (const m of bare.matchAll(/\bstyle=(\\?["'])([\s\S]*?)(\1|$)/g))
    sheet(
      m[2]!.replace(/["'`]\s*\+[^"'`]*\+\s*["'`]/g, (one) => UNKNOWN.repeat(one.length)),
      (index) => at(m.index + m[0].indexOf(m[2]!) + index),
    );
}

function page(text: string, at: At): void {
  let bare = text.replace(/<!--[\s\S]*?-->/g, blanked);
  const take = (pattern: RegExp, read: (m: RegExpExecArray, start: number) => void): void => {
    bare = bare.replace(pattern, (...args) => {
      const m = Object.assign(args.slice(0, -2), {
        index: args.at(-2) as number,
      }) as RegExpExecArray;
      read(m, m.index + m[0].indexOf('>') + 1);
      return blanked(m[0]);
    });
  };
  take(/<style\b[^>]*>([\s\S]*?)<\/style/gi, (m, start) => sheet(m[1]!, (i) => at(start + i)));
  take(/<script\b([^>]*)>([\s\S]*?)<\/script/gi, (m, start) => {
    if (!/type\s*=\s*["']?(?!module|text\/(javascript|babel)|application\/javascript)/i.test(m[1]!))
      script(m[2]!, (i) => at(start + i));
  });
  for (const m of bare.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))
    sheet((m[1] ?? m[2]!).replace(/&quot;/g, '"     '), () => at(m.index + 1));
  for (const m of bare.matchAll(
    /\s(fill|stroke|color|bgcolor|stop-color|flood-color|font-size)\s*=\s*["']([^"']*)["']/gi,
  ))
    declaration(
      m[1]!.toLowerCase().replace('bgcolor', 'color'),
      m[2]!.replace(/^[\d.]+$/, '$&px'),
      at(m.index + 1),
    );
}

/** What the browser makes of each text: a colour as it paints it, a size in pixels where it is a fixed one. Nothing
    for what is no colour of its own: `currentcolor`, `transparent`, a system colour. */
const SAME = `({ kind, texts }) => {
  const probe = document.body.appendChild(document.createElement('i'));
  const draw = document.createElement('canvas').getContext('2d');
  return texts.map((text) => {
    if (kind !== 'color') {
      if (/^-?[\\d.]+(px|pt|pc|in|cm|mm|q)$/i.test(text)) {
        probe.style.marginLeft = text;
        return String(Math.round(parseFloat(getComputedStyle(probe).marginLeft) * 100) / 100);
      }
      const n = /^(-?[\\d.]+)(\\D+)$/.exec(text);
      return n ? Number(n[1]) + n[2].toLowerCase() : text.toLowerCase().replace(/\\s/g, '');
    }
    if (/^(currentcolor|transparent|inherit|initial|unset|revert|revert-layer)$/i.test(text)) return '';
    if (!CSS.supports('color', text)) return '';
    if (/^[a-z]+$/i.test(text)) {
      // a system colour (Canvas, ButtonText) follows light and dark; a named one does not
      const [light, dark] = ['light', 'dark'].map((scheme) => {
        probe.style.colorScheme = scheme;
        probe.style.color = text;
        return getComputedStyle(probe).color;
      });
      if (light !== dark) return '';
    }
    draw.fillStyle = text;
    return String(draw.fillStyle);
  });
}`;
async function same(browser: Page, kind: Kind, texts: string[]): Promise<Map<string, string>> {
  const keys = await browser.evaluate<string[]>(call(SAME, { kind, texts }));
  return new Map(texts.map((text, i) => [text, keys[i]!]));
}

const layout = detectLayout(root);
const left = new Set([...layout.valueFiles, 'src/tokens/tokens.ts']);
const files = execFileSync('git', ['-C', root, 'ls-files', '-z'], {
  encoding: 'utf8',
  maxBuffer: 2 ** 28,
})
  .split('\0')
  .filter((file) => /\.(css|scss|html?|[cm]?[jt]sx?)$/i.test(file) && !left.has(file));
let read = 0;
for (const file of files) {
  const full = path.join(root, file);
  if (!fs.existsSync(full) || fs.statSync(full).size > 1024 * 1024) continue;
  const text = fs.readFileSync(full, 'latin1').replace(/\r\n/g, '\n');
  read += 1;
  const at: At = (index) => `${file}:${text.slice(0, index).split('\n').length}`;
  if (/\.css$/i.test(file)) sheet(text, at);
  else if (/\.scss$/i.test(file)) sheet(text.replace(/(^|[^:])\/\/[^\n]*/g, blanked), at);
  else if (/\.html?$/i.test(file)) page(text, at);
  else script(text, at);
}

const scanned = await readCodeValues(layout);
const browser = await launch();
const view = await browser.newPage();
const report: string[] = [];
const found = { color: [0, 0], type: [0, 0], space: [0, 0] };
for (const kind of ['color', 'type', 'space'] as const) {
  const mine = uses.filter((use) => use.kind === kind);
  const theirs = scanned.values.filter((one) => one.kind === kind);
  const key = await same(view, kind, [
    ...new Set([...mine.map((use) => use.text), ...theirs.map((one) => one.value)]),
  ]);
  const counted = new Map<string, Use[]>();
  for (const use of mine) {
    const id = key.get(use.text);
    if (id) counted.set(id, [...(counted.get(id) ?? []), use]);
  }
  const listed = new Map(theirs.map((one) => [key.get(one.value)!, one]));
  const missed = [...counted].filter(([id]) => !listed.has(id));
  const extra = [...listed].filter(([id]) => !counted.has(id)).map(([, one]) => one);
  const places = [...counted.values()].reduce((sum, one) => sum + one.length, 0);
  const usesOf = theirs.reduce((sum, one) => sum + one.where.length, 0);
  found[kind] = [counted.size - missed.length, counted.size];
  console.log(
    `${kind}: ${found[kind][0]} of ${counted.size} found, ${missed.length} missed; ` +
      `${extra.length} listed that were not counted; uses ${usesOf} listed, ${places} counted`,
  );
  const few = (list: string[]) => list.slice(0, 4).join(' ') + (list.length > 4 ? ' …' : '');
  for (const [, list] of missed)
    report.push(`missed ${kind} ${list[0]!.text}  ${few(list.map((use) => use.where))}`);
  for (const one of extra) report.push(`not counted ${kind} ${one.value}  ${few(one.where)}`);
  for (const [id, list] of counted) {
    const n = listed.get(id)?.where.length;
    if (n !== undefined && n !== list.length)
      report.push(`uses ${kind} ${list[0]!.text}  ${n} listed, ${list.length} counted`);
  }
}
await browser.close();
if (options.list && report.length) console.log('\n' + report.join('\n') + '\n');
const [got, all] = [0, 1].map((i) => found.color[i]! + found.type[i]!) as [number, number];
const share = all ? got / all : 1;
console.log(
  `${read} files read, ${scanned.skipped.length} not read whole by the program\n` +
    `colours and type sizes: ${got} of ${all}, ${(share * 10).toFixed(1)} in 10`,
);
process.exitCode = share >= 0.9 ? 0 : 1;
