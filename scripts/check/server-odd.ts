// The projects server-answers.ts makes: a common one; one whose code and values are written in the many forms people
// write them in, and one with a mirror of its values, in which one thing at a time is wrong. They are there for what an
// answer says of them to be compared; what the right answer is, the server's own tests say (server/tests/).
import type { OperationName } from '../../contracts/operations.ts';

export type Files = Record<string, string | Buffer>;

const utf16 = (text: string): Buffer => Buffer.from('\ufeff' + text, 'utf16le');

/** A project without a design system, with what a person's code has in it: also what cannot be read. */
export const MADE: Files = {
  'package.json': '{ "dependencies": { "react": "19.0.0", "vite": "8.0.0" } }\n',
  'tsconfig.json':
    '{\n  // short names\n  "compilerOptions": { "paths": { "@/*": ["./src/*"] }, }\n}\n',
  '.gitignore': 'out/\n',
  '.mcp.json': '{ "mcpServers": { "other": { "type": "http", "url": "http://127.0.0.1:1/mcp" } } }',
  'index.html':
    '<!doctype html>\r\n<html>\r\n<head>\r\n  <style>\r\n    body { color: #1a2b3c; padding: 24px; }\r\n  </style>\r\n</head>\r\n<body style="font-size: 15px"></body>\r\n</html>\r\n',
  'about.html': '<html><head><title>a</title></head><body bgcolor="#d0664a"></body></html>',
  'src/site.css':
    '.a { color: #d0664a; background: #1a2b3c; font-size: 15px; padding: 24px 8px; }\n.b { color: #D0664B; gap: 8px; margin: -24px; }\n.c { color: rgb(208, 102, 74); border: 1px solid #1a2b3c; }\n',
  'src/App.tsx':
    "import { Card } from '@/Card';\nexport const App = () => <Card style={{ color: '#d0664a', padding: 24, fontSize: 15 }} />;\nexport default function Page() { return <App />; }\n",
  'src/Card.tsx':
    "import './site.css';\nexport function Card({ style }: { style: object }) {\n  const ink = '#1a2b3c';\n  return <svg fill={ink} style={style}><path stroke=\"#d0664a\" /></svg>;\n}\n",
  'src/broken.tsx': "export const Broken = () => <div style={{ color: '#d0664a' }>;\n",
  // names whose order is another by letters, by code units and by bytes
  'src/Zoo.css': '.z { color: #d0664a }\n',
  'src/\u{1F600}.css': '.z { color: #d0664a }\n',
  'src/\uFF5E.css': '.z { color: #d0664a }\n',
  'src/list/Row.tsx': 'export const Row = () => <p />;\n',
  'src/Table/Row.tsx': 'export const Row = () => <p />;\n',
  'src/latin.css': Buffer.from([0x2e, 0x61, 0x7b, 0x7d, 0xe9, 0x0a]),
  'public/dot.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]),
  'public/100%.txt': 'x',
};

/** Colours, sizes and spacings in every kind of file, and components exported in every way. */
export const ODD: Files = {
  'package.json': '{ "dependencies": { "react": "19.0.0" } }\n',
  'jsconfig.json':
    '{ "compilerOptions": { "baseUrl": "src", "paths": { "@ui": ["ui/index"], "~/*": ["*"] } } }\n',
  'structure.json': '{ "parts": [{ "root": ".", "template": "web" }] }\n',
  'src/tokens/tokens.css': `/* values, in odd forms */
@import url("./more.css");
@import './tail.css' layer(late);
:root, .same-as-root {
  --color-a: #0A7D4F; --color-b: var(--color-a);
  --color-c: color-mix(in srgb, var(--color-b) 20%, transparent);
  --color-d: oklch(62.8% 0.2577 29.23);
  --color-e: oklab(100% 0 0 / 0.5);
  --color-f: color-mix(in srgb, rgb(255 0 0 / 50%) 50%, #0000ff);
  --color-g: color-mix(in oklch, red, blue);
  --color-h: hsl(120deg 100% 25%); --color-i: rebeccapurple; --color-j: light-dark(#fff, #000);
  --color-ring: var(--color-ring-2); --color-ring-2: var(--color-ring);
  --color-none: var(--nowhere, #123456);
  --type-body-font-family: 'Noto Sans KR', "Apple SD Gothic Neo", sans-serif;
  --type-body-font-size: 1.0625rem; --type-10: 10px; --type-9: 9px;
  --space-1\\.5: 6px; --space-half: .5rem; --space-minus: -4px; --space-zero: 0;
  --radius-m: 6px; --line-thin: 0.30; --size-control: 30px;
  --shadow-1: 0 1px 2px rgb(0 0 0 / .2), 0 0 0 1px #abc;
  --data: url(data:image/svg+xml;utf8,<svg></svg>); --quote: "a;b}c"; --empty: ;
  --long: linear-gradient(
    90deg,
    var(--color-a), /* first */
    var(--color-b)
  )
}
@media (prefers-color-scheme: dark) { :root { --color-a: #111; } }
[data-theme='dark'] { --color-a: #0fb; } [data-theme="sea"], [data-mode='sea'] { --color-a: teal; }
.page { --only-here: 5px; }
@supports (color: lab(0 0 0)) { .page { --only-here: 6px } }
`,
  'src/tokens/more.css': ':root {\r\n  --more: 1px;\r\n\t--more-2: var(--more);\r\n}\r\n',
  'src/tokens/tail.css': ':root{--tail:1}',
  'src/odd.css': `.a { color: #fff; background: #FFFFFF; border: 1px solid white; outline-color: rgb(255 255 255) }
.b { color: hsl(120deg 100% 25%); fill: green; stroke: hsla(120, 100%, 25.1%, 100%); color: rgba(100%, 100%, 100%, 1) }
.c { color: rgb(0 0 0 / 50%); background: rgba(0,0,0,.5) url(#fff) no-repeat, linear-gradient(teal, #123 40%) }
.d { font: italic 700 14px/1.5 'Noto 16px', Tan; font-size: 12pt; font-size: 16.0PX; font-size: calc( 16px ) }
.e { margin: 0 auto 12px -8px !important; padding: 4px 4px; padding-inline-start: 1em; row-gap: 2%; gap: .5rem }
.f { padding: calc(100% - 32px) calc(var(--space-8) + 4px); font-size: clamp(1rem, 2vw + 4px, 3rem) }
.g { color: rgb(var(--ink) / .5); background: color-mix(in srgb, #fff 20%, red); padding: max(16px, env(safe-area-inset-bottom)) }
.h { content: "#fff red"; animation: red 1s; grid-area: tan; font-family: Tan; color: darkred-ish; color: transparent }
.i { width: 12px; color: #ff; color: #12345; margin: 0px; /* color: #111; */ color: /* #222 */ #333 }
.j { b: (; color: tan }
} .k { content: "x
; color: red } .l { color: blue; background: url( "a)b.png" ) #0a7d4e; color: \\#fed; margin: 7px\\9 }
.m { font-size: 9px; font-size: 10px; font-size: 11px; color: #fefefe; color: #0a7d50; padding: 25px; padding: 24px; text-decoration: underline #abcdef }
@media (min-width: 9px) { .n:hover { gap: 1px; color: rgb(50%, 0 0); color: hsl(0.5turn 50% 50% / 25%) } }
`,
  'src/odd.scss': `// color: #111;
$brand: #222; $name: red; $family: Tan, serif;
$map: (red: #333, size: 4px);
.a { .red-#{$x} & { color: rgba(#444, .5); margin: $gap 5px; padding: #{$a}px; } } /* open
`,
  'src/min.css': 'a{color:#FFF;margin:0 2px}@media(max-width:9px){b:hover{font:12px/1 a;gap:1px}}',
  'src/utf16.css': utf16('.w { color: #0f0f0f; gap: 13px }\r\n'),
  'src/zero.css': Buffer.from('.z { color: #0e0e0e }\0'),
  'src/large.css': '.a { color: #456 }'.padEnd(1024 * 1024 + 1),
  'old/page.html': `<!-- <p style="color:#111"> -->
<!DOCTYPE html><html><head><link rel=stylesheet href='../src/odd.css?v=1'><link rel="icon" href="x.png">
<style>.a { color: #222 } </style></head>
<body bgcolor=#fafafa text="#123"><a href="#fed" title="color: #123" style='margin: 3px; font-family: &quot;x&quot;; color: #333'>#456</a>
<svg width="100" viewBox="0 0 100 50"><path fill="#444" stroke=tan d="M0 0"/><text font-size="12">red</text></svg>
<svg viewBox="0 0 12 6"><text font-size="0.4" style="font-size: 1px">m</text></svg><font color="#bada55" size=3>
<script>el.style.color = '#555'; const s = '#789';</script>
<script type="application/json">{ "style": { "color": "#abc" } }</script>
<script type=module src="../src/ui/index.ts"></script><p style="color: #0b0b0b`,
  'old/packed.html': `<img src="data:image/png;base64,${'QUJD'.repeat(400_000)}"><p style="color: #112233">\n`,
  'src/odd.tsx': `import React from 'react';
import type { Only } from './types';
import { Card as Kept, Tag } from '@ui';
import * as All from '~/ui/all';
const box: React.CSSProperties = { padding: 8, color: 'red' };
const styles = { card: { gap: '4px' }, 'title': { color: on ? '#111' : "#222" } };
const chart = { color: 'blue', padding: 3, strokeWidth: 2 };
export const label = { fontSize: 11, color: \`#333\` };
export const A = () => <div style={{ ...base, margin: '0 -2px', fontSize: big ? 20 : 1.5, zIndex: 9, padding: -6 }}>
  <b style={box} title="color: #999" /><i style={styles.card} /><i style={styles[x]} fill="#888" /><Kept /><All.Loop />
</div>;
const base = { background: 'linear-gradient(' + a + ', #444)', lineHeight: 2 };
const theme = { primary: '#777', ink: 0x1a2b3c };
export function Text({ size = 13, color = '#0c0c0c' }: { size?: number; color?: string }) {
  return <Tag><text fontSize={size} fill={color}>{size}</text></Tag>;
}
const Later = React.lazy(() => import('./ui/late'));
export { Later, box as Box };
export default React.memo(React.forwardRef((p, ref) => <p ref={ref} />));
`,
  'src/odd.js': `// 가나다 😀 what stands before an emoji
const ink = '#111', line = '#222222', more = ['#222222', 'red', '16px'], n = 0xff8800, id = '#12345678';
el.style.marginTop = '6px'; el.style.cssText = "color:#111;padding:" + p + "px";
el.setAttribute('style', 'color: #222'); Object.assign(el.style, { color: '#333' }); el.setAttribute('fill', '#0d0d0d');
el.innerHTML = '<p style="color:' + c + ';gap:7px">' + (ok ? '<b style=\\'color:#444\\'>' : '') +
  "<i style=\\"color:#555\\">";
el.innerHTML = \`<p class="\${a ? 'red' : ''}" style="color: \${c}; font-size: 13px; padding: \${n}px 9px">
  <b style="background:#666">\`;
const re = /style="color:#999"/; // style="color:#888"
a = \`<b style="\${on ? 'color:#111;gap:1px' : ''}"><b style="top:0;color:\${on ? '#222' : off || 'red'};margin:\${8}px \${on ? '2px' : 4}">\`;
b = '<b style="' + (on ? 'color:#333' : x) + '" title="' + (on ? 'color:#444' : y) + '">';
function text(at, size = 17, colour) { return \`<text x="\${at}" font-size="\${size}" fill="\${colour}">\`; }
text(1, 15, '#0a0b0c'); text(2, small ? 14 : 18); ctx.font = '600 19px/1 Inter'; ctx.fillStyle = 'rgb(1, 2, 3)';
`,
  'src/flow.js': `// @flow\ntype Props = {| +a: string |};\nconst f = (x: ?string): string => (x: any);\nexport const s = { color: '#0f0e0d' };\n`,
  'src/FlowCard.jsx': `// @flow\nimport type { Node } from 'react';\nimport { s } from './flow';\ntype Props = {| +size: ?number |};\nexport const FlowCard = ({ size = 8 }: Props): Node => <p style={{ padding: (12: any), gap: size }}>{s.color}</p>;\n`,
  'src/decorated.ts': `@part({ color: '#fdfdfd' }) class A { @prop() accessor size = 1; #own = 2; }\nexport = A;\n`,
  'src/types.ts': `export type Only = { a: 1 };\nenum E { A = '#a1a1a1' }\nlet x = <const T,>(y: T) => y satisfies unknown;\n`,
  'src/odd.vue': `<template><p style="color: #010203">{{ a }}</p></template>\n<script setup lang="ts">const s = { color: '#040506' };</script>\n<style lang="scss" scoped>.v { color: #070809; // no\n }</style>\n`,
  'src/odd.svelte': `<script>let a = '#0a0a0a';</script>\n<p style:color="#111213" style="gap: {a}px; margin: 3px">x</p>\n<style>p { color: #141516 }</style>\n`,
  'src/drawing.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="24" viewBox="0 0 24 24"><path stroke="#171819"/></svg>\n`,
  'src/bundle.js': `(() => {\n  // src/a.js\n  // src/b.js\n  // node_modules/c/c.js\n  x.style.color = '#111'; x.style.color = '#2f2f2f';\n})();`,
  'src/ui/index.ts': `export * from './Card';\nexport { default as Tag } from './tag';\nexport * as all from './all';\nexport { loop } from './loop';\n`,
  'src/ui/Card.tsx': `export function Card() { return <p />; }\nexport const Arrow: React.FC = () => null;\nfunction small() { return <i />; }\nexport { small };\n`,
  'src/ui/tag/index.jsx': `const part = require('../Card');\nexport default () => <i />;\n`,
  'src/ui/all.tsx': `export * from './loop';\nexport const Loop = function () { return React.createElement('p'); };\nexport class Old { render() { return <p />; } }\n`,
  'src/ui/loop.ts': `export * from './all';\nexport { Loop as loop } from './all';\n`,
  'src/ui/late.tsx': `const Late = (): React.ReactElement | null => late();\nexport default Late;\n`,
  'src/pages/glob.ts': `const all = import.meta.glob(['../ui/*.tsx', '!../ui/late.tsx']);\nconst one = import.meta.glob('/src/components/{box,row}/**/*.tsx');\n`,
  'src/components/box/Box.tsx': `import './Box.css';\nexport const Box = () => <div className="box" style={{ gap: 'var(--space-1.5)' }} />;\n`,
  'src/components/box/Box.css':
    '.box { color: var(--color-a); padding: var( --space-half ); font-family: var(--type-body-font-family) }\n',
  'src/components/row/index.ts': `export { Row } from './Row';\n`,
  'src/components/row/Row.tsx': `import { Box } from '../box/Box';\nconst name = 'color-' + kind;\nexport const Row = () => <Box title={\`var(--\${name})\`} />;\n`,
  'src/components/README.md': 'no part\n',
  'src/lib/own/own.ts': 'export {};\n',
  'public/fonts/inter/Inter.woff2': Buffer.from([0, 1]),
  'public/fonts/inter/OFL.txt': 'a licence\n',
  'public/fonts/Mono.ttf': Buffer.from([0, 2]),
};

/** A web project with a mirror of its values, in which the wrong things below are tried. */
export const WHOLE: Files = {
  'package.json': '{ "dependencies": { "vite": "8.0.0" } }\n',
  'src/tokens/tokens.css': `:root {
  --color-ink: #1a2b3c;
  --color-line: var(--color-ink);
  --space-m: 8px;
  --type-body-font-size: 16px;
}
[data-theme='dark'] {
  --color-ink: #eee;
  --color-night: #000;
}
`,
  'src/tokens/tokens.ts': `// the mirror
export const tokens = {
  color: { ink: '#1a2b3c', line: '#1a2b3c' },
  space: { m: '8px', },
  type: { body: { fontSize: 16 } },
} as const;
`,
  'src/site.css': '.a { color: #d0664a; gap: 3px }\n.b { color: #d0664a }\n',
  'src/components/note/Note.tsx': `export const Note = () => <p style={{ color: 'var(--color-ink)' }} />;\n`,
  'src/pages/Home.tsx': `import { Note } from '../components/note/Note';\nexport const Home = () => <Note />;\n`,
  'src/components/spare/Spare.tsx': 'export const Spare = () => null;\n',
  'src/components/Tag/Tag.tsx': 'export const Tag = () => null;\n',
  'index.html': '<html><body></body></html>\n',
};

const map = (entries: object): string => JSON.stringify(entries);
const VALUES = 'src/tokens/tokens.css';
const MAP = 'design-system.map.json';
const RECORD = 'design-system.json';
const value = (name: string, value: string, more: object = {}) => ({
  changes: [{ name, value, ...more }],
});
const ink = { kind: 'color', value: '#d0664a', name: '--color-point', group: 'color' };
const two = { 'css/a.css': ':root { --a: 1px }\n', 'css/b.css': ':root { --b: 2px }\n' };

/** What is wrong, the files put into the project for it (null takes one out), and what is asked then. */
type Wrong = readonly [
  what: string,
  files: Record<string, string | Buffer | null>,
  name: OperationName,
  input: object,
];
export const WRONG: readonly Wrong[] = [
  ...(
    [
      ['a comment', ':root { --a: 1px; } /* open\n'],
      ['a block', ':root {\n  --a: 1px;\n'],
      ['one too many', ':root { --a: 1px; }\n}\n'],
      ['a text', `:root {\n  --a: "x;\n}\n`],
      ['a bracket', ':root {\n  --a: calc(1px + (2px);\n}\n'],
      ['another bracket', ':root { --a: [1px); }\n'],
      ['an address', ':root { --a: url(x\n}\n'],
      ['an import', `@import './none.css';\n:root { --a: 1px; }\n`],
    ] as const
  ).map(
    ([what, text]) =>
      [`values that cannot be read: ${what}`, { [VALUES]: text }, 'list_values', {}] as const,
  ),
  ['values that are no text', { [VALUES]: Buffer.from([0x3a, 0xff, 0x0a]) }, 'list_values', {}],
  ['a map that is a list', { [MAP]: '[]' }, 'get_project', {}],
  ['a map cut short', { [MAP]: '{\n  "tokens": {' }, 'get_project', {}],
  ['a map of another kind', { [MAP]: '{\n  "others": {}\n}' }, 'get_project', {}],
  ['a map of texts', { [MAP]: '{ "tokens": "src" }' }, 'get_project', {}],
  ['a map to elsewhere', { [MAP]: map({ tokens: { 'src/tokens': '../x' } }) }, 'get_project', {}],
  ['a map from nowhere', { [MAP]: map({ tokens: { none: '.' } }) }, 'get_project', {}],
  ['a record that is no JSON', { [RECORD]: '{\n  "version": 1,\n' }, 'get_project', {}],
  ['a record without its parts', { [RECORD]: '{ "version": 1 }' }, 'get_project', {}],
  [
    'a record of an unknown version',
    { [RECORD]: map({ version: 1, source: { commit: 'abc' }, map: {}, files: {} }) },
    'get_project',
    {},
  ],
  [
    'an update of what came from no preset',
    {},
    'update_design_system',
    { preset: 'office', dry_run: true },
  ],
  ['a look for what came from no preset', {}, 'update_look', { look: 'dark', dry_run: true }],
  ...(['create_value', 'create_part', 'create_values_from_code', 'get_project'] as const).flatMap(
    (name) =>
      (
        [
          ['two value files', two, { tokens: { css: '.' } }],
          ['no value file', {}, { components: { 'src/components/note': 'note' } }],
        ] as const
      ).map(([what, files, entries]): Wrong => [
        what,
        { ...files, [MAP]: map(entries) },
        name,
        name === 'get_project'
          ? {}
          : {
              ...(name === 'create_value' && { name: '--c', value: '1px', group: 'space' }),
              ...(name === 'create_part' && { preset: 'office', part: 'button' }),
              ...(name === 'create_values_from_code' && { values: [ink] }),
              dry_run: true,
            },
      ]),
  ),
  [
    'a value file that is named',
    { ...two, [MAP]: map({ tokens: { css: '.' } }) },
    'create_value',
    { name: '--c', value: '1px', group: 'space', file: 'css/b.css', dry_run: true },
  ],
  [
    'a value file that is none',
    { ...two, [MAP]: map({ tokens: { css: '.' } }) },
    'create_value',
    { name: '--c', value: '1px', group: 'space', file: 'css/c.css', dry_run: true },
  ],
  ...(
    [
      ['under a theme only', value('--color-night', '#111')],
      ['of a theme', value('--color-night', '#111', { theme: 'dark' })],
      ['not under that theme', value('--color-line', '#111', { theme: 'dark' })],
      ['empty', value('--color-ink', '  ')],
      ['with a comment', value('--color-ink', '#111 /* x */')],
      ['with an end of its own', value('--color-ink', '#111; --b: 2')],
      ['with a line end', value('--color-ink', '#111\n')],
      ['no unit', value('--space-m', '12')],
      ['no size', value('--space-m', 'wide')],
      ['a size that is worked out', value('--space-m', 'calc(1px + 2%)')],
      ['of nothing', value('--color-ink', 'var(--none)')],
      ['a family', value('--type-body-font-size', "'A B', serif")],
      [
        'twice',
        {
          changes: [
            { name: '--space-m', value: '1px' },
            { name: '--space-m', value: '2px' },
          ],
        },
      ],
      [
        'two at once',
        {
          changes: [
            { name: '--space-m', value: '1px' },
            { name: '--color-ink', value: 'tan' },
          ],
        },
      ],
      ['as it is', value('--space-m', '8px')],
    ] as const
  ).map(
    ([what, input]) =>
      [`a value: ${what}`, {}, 'update_value', { ...input, dry_run: true }] as const,
  ),
  ...(['--color-ink', '--space-m', '--none', '--color-night'] as const).map(
    (name) => [`away with ${name}`, {}, 'delete_value', { name, dry_run: true }] as const,
  ),
  ...(
    [
      ['a place in the mirror', '--color-new', 'tan', 'color'],
      ['a place of two words', '--type-title-font-size', '20px', 'type'],
      ['a group the mirror does not have', '--motion-fast', '120ms', 'other'],
      ['no place in the mirror', '--space', '1px', 'space'],
      ['a name that is odd', '--Größe 1', '1px', 'space'],
    ] as const
  ).map(
    ([what, name, value, group]) =>
      [what, {}, 'create_value', { name, value, group, dry_run: true }] as const,
  ),
  [
    'a part whose values have no place in the mirror',
    { 'src/tokens/tokens.ts': "export const tokens = { color: 'tan', space: 1, type: 2 };\n" },
    'create_part',
    { preset: 'office', part: 'button', dry_run: true },
  ],
  [
    'values from the code with no place in the mirror',
    {},
    'create_values_from_code',
    { values: [{ ...ink, name: '--color' }], dry_run: true },
  ],
  [
    'a mirror that cannot be read',
    { 'src/tokens/tokens.ts': 'export const tokens = make();\n' },
    'create_value',
    { name: '--color-new', value: 'tan', group: 'color', dry_run: true },
  ],
  [
    'values without an end of line',
    { [VALUES]: ':root{--color-ink:#111}' },
    'create_value',
    { name: '--color-new', value: 'tan', group: 'color', dry_run: true },
  ],
  [
    'values with the ends of lines of Windows',
    { [VALUES]: '\ufeff:root {\r\n  --color-ink: #111;\r\n}\r\n' },
    'create_value',
    { name: '--color-new', value: 'tan', group: 'color', dry_run: true },
  ],
  [
    'a value from the code, given twice',
    {},
    'create_values_from_code',
    { values: [ink, { ...ink, name: '--color-point-2' }], dry_run: true },
  ],
  [
    'a value the code does not have',
    {},
    'create_values_from_code',
    { values: [{ ...ink, value: '#ffffff' }], dry_run: true },
  ],
  [
    'a page without a head',
    { 'index.html': '<p style="color: #d0664a">' },
    'create_values_from_code',
    { values: [ink], dry_run: true },
  ],
  [
    'pages that are left out',
    { 'index.html': '<html><head></head><p style="color: #d0664a"></html>' },
    'create_values_from_code',
    { values: [ink], leave_out: ['index.html'], dry_run: true },
  ],
  ['a part something uses', {}, 'delete_part', { part: 'note', dry_run: true }],
  [
    'a part git does not know whole',
    { '.gitignore': '*.local\n', 'src/components/spare/a.local': 'x' },
    'delete_part',
    { part: 'spare', dry_run: true },
  ],
  [
    'a map as it is wanted',
    {},
    'update_project_map',
    { map: { lib: { src: 'x' } }, dry_run: true },
  ],
  ['an empty map', {}, 'update_project_map', { map: {}, dry_run: true }],
  ...(
    [
      ['that is no JSON', '{\n  "mcpServers": {\n    oops\n  }\n}\n'],
      ['that is null', 'null'],
      ['that is a list', '[]'],
      ['with a byte order mark', '\ufeff{\n  "mcpServers": { "other": {} },\n  "more": 1\n}\n'],
    ] as const
  ).map(
    ([what, text]) =>
      [
        `a connection file ${what}`,
        { '.mcp.json': text },
        'connect_ai',
        { dry_run: true },
      ] as const,
  ),
  ...(
    [
      ['update_value', value('--color-ink', '#333')],
      ['delete_value', { name: '--color-spare' }],
      ['create_value', { name: '--color-new', value: '#333', group: 'color' }],
    ] as const
  ).map(
    ([name, input]) =>
      [
        `the line ends of Windows, ${name}`,
        {
          [VALUES]: '\ufeff:root {\r\n  --color-ink: #111;\r\n  --color-spare: #222;\r\n}\r\n',
          'src/tokens/tokens.ts': WHOLE['src/tokens/tokens.ts']!.toString().replaceAll(
            '\n',
            '\r\n',
          ),
        },
        name,
        { ...input, dry_run: true },
      ] as const,
  ),
  [
    // the length a line is cut to falls between the two units of one
    'long lines with emoji',
    { 'src/components/spare/Spare.tsx': `// ${'😀'.repeat(1010)}\n`.repeat(20) },
    'delete_part',
    { part: 'spare', dry_run: true },
  ],
];

/** Folders that cannot be linked as asked: what the repository's structure.json says, the folder below it, the part. */
export const LINKS: [what: string, structure: string | null, folder: string, part?: string][] = [
  ['two web parts', map({ parts: [web('web'), web('admin')] }), ''],
  ['the second of two', map({ parts: [web('web'), web('admin')] }), '', 'admin'],
  ['a part that is not there', map({ parts: [web('web'), web('gone')] }), '', 'gone'],
  ['a part of another kind', map({ parts: [{ root: 'web', language: 'rust' }] }), '', 'web'],
  ['a folder below', null, 'web'],
  ['a folder that is not there', null, 'none'],
  ['a file', null, 'web/index.html'],
  ['a structure that is no JSON', '{', ''],
];
function web(root: string): object {
  return { root, template: 'web' };
}
