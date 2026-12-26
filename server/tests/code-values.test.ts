import { beforeAll, expect, test } from 'vitest';
import type { CodeValue } from '../../contracts/operations.ts';
import { literalsIn, readCodeValues } from '../src/code/code-values.ts';
import { loadParser } from '../src/code/script.ts';
import { operations } from '../src/operations/index.ts';
import { runOperation } from '../src/operations/registry.ts';
import { detectLayout } from '../src/project/layout.ts';
import { makeProgram, makeProject, WEB, write } from './fixture.ts';

beforeAll(loadParser);

const sure = (file: string, text: string) =>
  literalsIn(file, text).literals.filter((one) => !one.loose && !one.variable);
/** What the styles of a text give, as `kind written` in the order it is written. */
const found = (file: string, text: string): string[] =>
  sure(file, text).map(({ kind, text: written }) => `${kind} ${written}`);
/** What only a script's own text gives. */
const loose = (file: string, text: string): string[] =>
  literalsIn(file, text)
    .literals.filter((one) => one.loose)
    .map(({ kind, text: written }) => `${kind} ${written}`);
const inCss = (text: string): string[] => found('a.css', `.a { ${text} }`);
const keys = (file: string, text: string): string[] => [
  ...new Set(sure(file, text).map((one) => one.key)),
];

test('the same colour or size written differently is one entry', () => {
  const same = (property: string, ...values: string[]) =>
    keys('a.css', values.map((value) => `.a { ${property}: ${value} }`).join('\n'));
  expect(
    same('color', '#fff', '#FFFFFF', '#ffff', 'white', 'rgb(255 255 255)', 'rgb(255,255,255)'),
  ).toEqual(['#ffffff']);
  expect(same('color', 'rgba(100%, 100%, 100%, 1)', 'hsl(0 0% 100%)', '#ffffffff')).toEqual([
    '#ffffff',
  ]);
  expect(same('color', 'hsl(120deg 100% 25%)', 'green', 'hsla(120, 100%, 25.1%, 100%)')).toEqual([
    '#008000',
  ]);
  expect(same('color', 'rgb(0 0 0 / 50%)', 'rgba(0,0,0,.5)', '#00000080')).toEqual(['#00000080']);
  expect(same('font-size', '16px', '16.0PX', '12pt', 'calc( 16px )')).toEqual([
    '16px',
    'calc(16px)',
  ]);
  expect(same('font-size', '.5rem', '0.50rem', '8px')).toEqual(['0.5rem', '8px']);
});

test('shorthands give each of their literals', () => {
  expect(inCss('margin: 0 auto 12px -8px !important')).toEqual(['space 12px', 'space -8px']);
  expect(inCss('padding: 4px 4px; padding-inline-start: 1em; row-gap: 2%')).toEqual([
    'space 4px',
    'space 4px',
    'space 1em',
    'space 2%',
  ]);
  expect(inCss(`font: italic 700 14px/1.5 'Noto 16px', Tan; font: inherit`)).toEqual(['type 14px']);
  expect(inCss('border: 1px solid red; box-shadow: 0 1px 2px rgb(0 0 0 / .2), 0 0 #ABC')).toEqual([
    'color red',
    'color rgb(0 0 0 / .2)',
    'color #ABC',
  ]);
  expect(inCss('background: url(#fff) no-repeat, linear-gradient(teal, #123 40%)')).toEqual([
    'color teal',
    'color #123',
  ]);
});

test('calc() counts whole, and only when nothing in it is a reference', () => {
  expect(inCss('padding: calc(100% - 32px) calc(var(--space-8) + 4px)')).toEqual([
    'space calc(100% - 32px)',
  ]);
  expect(inCss('font-size: clamp(1rem, 2vw + 4px, 3rem)')).toEqual([
    'type clamp(1rem, 2vw + 4px, 3rem)',
  ]);
  expect(inCss('padding: max(16px, env(safe-area-inset-bottom))')).toEqual([]);
  expect(
    inCss('color: rgb(var(--ink) / .5); background: color-mix(in srgb, #fff 20%, red)'),
  ).toEqual(['color #fff', 'color red']);
});

test('what only looks like a literal is none', () => {
  expect(inCss('content: "#fff red"; animation: red 1s; grid-area: tan; font-family: Tan')).toEqual(
    [],
  );
  expect(inCss('color: darkred-ish; color: $red; color: var(--red); color: transparent')).toEqual(
    [],
  );
  expect(inCss('width: 12px; line-height: 20px; color: #ff; color: #12345; margin: 0px')).toEqual(
    [],
  );
  expect(inCss('/* color: #111; */ color: /* #222 */ #333')).toEqual(['color #333']);
  expect(
    found('a.css', '#fff a:hover, .red { } a:not(.x) { } @media (min-width: 9px) { }'),
  ).toEqual([]);
});

test('a minified file reads right, and a mistake costs no more than its block', () => {
  const min = 'a{color:#FFF;margin:0 2px}@media(max-width:9px){b:hover{font:12px/1 a;gap:1px}}';
  expect(found('a.min.css', min)).toEqual(['color #FFF', 'space 2px', 'type 12px', 'space 1px']);
  expect(sure('a.css', min).every((one) => one.line === 1)).toBe(true);
  expect(
    found('a.css', `a { b: (; color: tan }\n} c { content: "x\n; color: red } d { color: blue }`),
  ).toEqual(['color red', 'color blue']);
});

test('SCSS: its comments, variables, maps and interpolation', () => {
  const text = `// color: #111;
$brand: #222; $name: red; $family: Tan, serif;
$map: (red: #333, size: 4px);
.a { .red-#{$x} & { color: rgba(#444, .5); margin: $gap 5px; padding: #{$a}px; } }`;
  expect(found('a.scss', text)).toEqual([
    'color #222',
    'color red',
    'color #333',
    'color #444',
    'space 5px',
  ]);
});

test('HTML: style elements, style attributes, colours of SVG and old tags, and scripts', () => {
  const page = `<!-- <p style="color:#111"> -->
<style>.a { color: #222 } </style>
<a href="#fed" title="color: #123" style='margin: 3px; font-family: &quot;x&quot;; color: #333'>#456</a>
<svg><path fill="#444" stroke=tan d="M0 0"/><text font-size="12">red</text></svg>
<script>el.style.color = '#555'; const s = '#789';</script>
<script type="application/json">{ "style": { "color": "#abc" } }</script>`;
  expect(found('a.html', page)).toEqual([
    'color #222',
    'space 3px',
    'color #333',
    'color #444',
    'color tan',
    'type 12px',
    'color #555',
  ]);
  expect(sure('a.html', page).map((one) => one.line)).toEqual([2, 3, 3, 4, 4, 4, 5]);
});

test('scripts: style objects, wherever they are declared', () => {
  const text = `
const box: React.CSSProperties = { padding: 8, color: 'red' };
const styles = { card: { gap: '4px' }, 'title': { color: on ? '#111' : "#222" } };
const chart = { color: 'blue', padding: 3 };
export const label = { fontSize: 11, color: \`#333\` };
export const A = () => <div style={{ ...base, margin: '0 -2px', fontSize: big ? 20 : 1.5, zIndex: 9 }}>
  <b style={box} title="color: #999" /><i style={styles.card} /><i style={styles[x]} fill="#888" />
</div>;
const base = { background: 'linear-gradient(' + a + ', #444)', lineHeight: 2 };
const theme = { primary: '#777' };`;
  expect(found('a.tsx', text)).toEqual([
    'space 8px',
    'color red',
    'space 4px',
    'color #111',
    'color #222',
    'type 11px',
    'color #333',
    'space -2px',
    'type 20px',
    'type 1.5px',
    'color #444',
  ]);
});

test('scripts: the style of an element, and style attributes in HTML written as text', () => {
  const text = `
el.style.marginTop = '6px'; el.style.cssText = "color:#111;padding:" + p + "px";
el.setAttribute('style', 'color: #222'); Object.assign(el.style, { color: '#333' });
el.innerHTML = '<p style="color:' + c + ';gap:7px">' + (ok ? '<b style=\\'color:#444\\'>' : '') +
  "<i style=\\"color:#555\\">";
el.innerHTML = \`<p class="\${a ? 'red' : ''}" style="color: \${c}; font-size: 13px; padding: \${n}px 9px">
  <b style="background:#666">\`;
const re = /style="color:#999"/; // style="color:#888"`;
  expect(found('a.js', text)).toEqual([
    'space 6px',
    'color #111',
    'color #222',
    'color #333',
    'space 7px',
    'color #444',
    'color #555',
    'type 13px',
    'space 9px',
    'color #666',
  ]);
  expect(sure('a.js', text).at(-1)!.line).toBe(7);
});

test('a style attribute filled by an expression', () => {
  const filled = `
a = \`<b style="\${on ? 'color:#111;gap:1px' : ''}"><b style="top:0;color:\${on ? '#222' : off || 'red'};margin:\${8}px \${on ? '2px' : 4}">\`;
b = '<b style="' + (on ? 'color:#333' : x) + '" title="' + (on ? 'color:#444' : y) + '">';`;
  expect(found('a.js', filled)).toEqual([
    'color #111',
    'space 1px',
    'color #222',
    'color red',
    'space 2px',
    'color #333',
  ]);
});

/** An entry without what is suggested of it. */
const bare = ({ use: _use, name: _name, ...rest }: CodeValue) => rest;
const byValue = (values: CodeValue[]) =>
  Object.fromEntries(values.map((one) => [`${one.kind} ${one.value}`, one.where]));

test('list_code_values: every use, the most used first, by its most used writing', async () => {
  const root = makeProject({
    'a.css': '.a { color: #FFF; background: #ffffff }\n.b { color: #ffffff; font-size: 16px }\n',
    'b/page.HTML': Buffer.from([
      ...Buffer.from('<p title="'),
      0xb0,
      0xa1,
      ...Buffer.from('">\n<p style="color:red">'),
    ]),
    'c.tsx': 'const x = { fontSize: 16 };\n<p style={{ margin: 16 }} />;\n',
    'd.vue': '<style>a { color: #123 }</style>',
    'large.css': 'a { color: #456 }'.padEnd(1024 * 1024 + 1),
    'broken.js': 'const style = {{',
  });
  write(root, { 'new.css': 'a { color: #789 }' });
  const { values, skipped } = await readCodeValues(detectLayout(root));
  expect(values.map((one) => one.value)).toEqual(['#ffffff', 'red', '16px', '16px']);
  expect(byValue(values)).toEqual({
    'color #ffffff': ['a.css:1', 'a.css:1', 'a.css:2'],
    'color red': ['b/page.HTML:2'],
    'type 16px': ['a.css:2', 'c.tsx:1'],
    'space 16px': ['c.tsx:2'],
  });
  expect(skipped).toEqual(['broken.js', 'large.css']);
});

test('the value files and their mirror are left out, the parts are not', async () => {
  const root = makeProject({
    ...WEB,
    'src/tokens/tokens.ts': `export const tokens = { type: { body: { fontSize: 16 } } };`,
    'src/components/card/Card.css': '.card { padding: 3px }',
  });
  const { values } = await readCodeValues(detectLayout(root));
  expect(byValue(values)).toEqual({ 'space 3px': ['src/components/card/Card.css:1'] });
});

test('both operations answer for a project without a design system', async () => {
  const { program } = makeProgram();
  const { id } = program.projects.add('old', makeProject({ 'a.css': 'a { color: red }' }));
  const run = (name: string) =>
    runOperation(
      operations.find((one) => one.name === name)!,
      { program, source: 'agent' },
      { project: id },
    );
  expect(await run('list_code_values')).toEqual({
    values: [
      { kind: 'color', value: 'red', where: ['a.css:1'], use: { text: 1 }, name: '--color-accent' },
    ],
    skipped: [],
  });
  expect(await run('list_code_parts')).toEqual({ parts: [], skipped: [] });
});

test('outside the styles: what a script draws with, its named colours, the SVG and the sheets it writes', () => {
  const text = `
const palette = { a: '#111111', b: 'teal', c: ['tan', 0x222222] }, tones = ['#333', 'hsl(0 50% 50%)'];
function line(x, color = '#444', width = 1) { return \`<path stroke="\${color}" fill="#555" d="M0"/>\`; }
const text = (p, t, size = 14, fill = '#666') => \`<text font-size="\${size}" fill="\${fill}">\${t}</text>\`;
const label = (p, t, big) => text(p, t, big);
line(1, on ? '#777' : '#888', 2); text(p, 'x', 11); label(p, 'y', 22);
ctx.font = '700 13px Arial'; ctx.fillStyle = 'navy'; node.setAttribute('font-size', 12);
css = '.a { color: #999; margin: 4px; font-size: 15px }'; css += '<style>b { color: #aaa }</style>';
grid = '1px solid #bbb'; s += '<text font-size="9">' + '<text font-size=".2">';`;
  expect(loose('a.js', text)).toEqual([
    ...['#111111', 'teal', 'tan', '#222222', '#333', 'hsl(0 50% 50%)'].map((c) => `color ${c}`),
    ...['color #444', 'color #555', 'type 14px', 'color #666', 'color #777', 'color #888'],
    ...['type 11px', 'type 22px', 'type 13px', 'color navy', 'type 12px'],
    ...['color #999', 'type 15px', 'color #aaa', 'color #bbb', 'type 9px'],
  ]);
});

test('an address, a key, a number or a word that only looks like a colour is none', () => {
  const text = `
document.querySelector('#abc123'); $('#fff'); go('#add'); go('#face'); link.href = '#a1b2c3';
const x = { href: '#def', id: '#123456', '#999999': 1 }; if (location.hash === '#111') map['#222222'];
fix = 'see #123 and #a1b2c3'; issue = '#1234'; log('red'); const size = 14; mask = 0xffffff;
expect(y).toBe('#000102'); a = '<a href="#fed">'; b = 'url(#abc)'; c = '#12345'; // '#333'`;
  expect(loose('a.js', text)).toEqual([]);
});

test('a type size in a drawing with units of its own is no size in pixels', () => {
  const svg = (head: string, size: string) =>
    found('a.html', `<svg ${head}><text font-size="${size}">a</text></svg>`);
  expect(svg('viewBox="0 0 42 29"', '12')).toEqual([]);
  expect(svg('width="420" viewBox="0 0 42000 29700"', '250')).toEqual([]);
  expect(svg('width="400" viewBox="0 0 400 200"', '.23')).toEqual([]);
  expect(svg('viewBox="0 0 640 200"', '11')).toEqual(['type 11px']);
  expect(svg('viewBox="0 0 42 29"', '12px')).toEqual(['type 12px']);
  expect(found('a.html', '<svg viewBox="0 0 9 9"></svg><text font-size="11">')).toEqual([
    'type 11px',
  ]);
});

test('list_code_values: what only scripts have is marked, and a variable type is set in gives its size', async () => {
  const root = makeProject({
    'a.css': `:root { --fs-a: 13px; --fs-b: var(--fs-c); --fs-c: 1.2rem; --gap: 7px; --font: 600 17px/20px x }
.a { font-size: var(--fs-a); font: 700 var(--fs-b)/var(--gap) x; color: #111 } .b { font: var(--font) }`,
    'b.js': `const ink = '#111', line = '#222222', more = ['#222222'];`,
  });
  const { values } = await readCodeValues(detectLayout(root));
  expect(values.map(bare)).toEqual([
    { kind: 'color', value: '#111', where: ['a.css:2', 'b.js:1'] },
    { kind: 'color', value: '#222222', where: ['b.js:1', 'b.js:1'], in_script: true },
    { kind: 'type', value: '1.2rem', where: ['a.css:1'] },
    { kind: 'type', value: '13px', where: ['a.css:1'] },
    { kind: 'type', value: '17px', where: ['a.css:1'] },
  ]);
});

test('a built file adds only what no other file has', async () => {
  const bundle = `(() => {\n  // src/a.js\n  // src/b.js\n  // node_modules/c/c.js\n  x.style.color = '#111'; x.style.color = '#222';\n})();`;
  const root = makeProject({
    'src/a.js': `x.style.color = '#111';`,
    'public/all.js': bundle,
    'public/a.min.css': 'a{color:#111;margin:3px}',
  });
  expect(byValue((await readCodeValues(detectLayout(root))).values)).toEqual({
    'color #111': ['src/a.js:1'],
    'color #222': ['public/all.js:5'],
    'space 3px': ['public/a.min.css:1'],
  });
});
