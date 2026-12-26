// pages, style sheets and scripts put together at random from pieces that matter: node scripts/check/port/made-files.mjs <to> <seed> <many> <html|css|tsx|js|ts>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [to, s0, many, kind] = [
  process.argv[2],
  Number(process.argv[3]),
  Number(process.argv[4]),
  process.argv[5],
];
let seed = s0;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (l) => l[Math.floor(rnd() * l.length)];
const n = (k) => Math.floor(rnd() * k);
const times = (k, f) => Array.from({ length: n(k + 1) }, f);
const hex = () =>
  '#' +
  Array.from({ length: pick([3, 6, 6, 8, 4, 5, 2]) }, () =>
    pick('0123456789abcdefABCDEF'.split('')),
  ).join('');
const num = () =>
  String(
    pick([
      n(20),
      n(100),
      (rnd() * 40).toFixed(pick([1, 2, 3])),
      '.5',
      '1e1',
      '0',
      '-3',
      '12.',
      '016',
      '1_000',
    ]),
  );
const value = () =>
  pick([
    hex,
    hex,
    () => `${num()}px`,
    () => `${num()}${pick(['rem', 'em', 'pt', '%', 'vw', 'PX', '', ' px'])}`,
    () =>
      `rgb(${n(260)}${pick([',', ' ', ', '])}${n(260)}${pick([',', ' '])}${n(260)}${pick(['', ' / .5', ', 0.3', '/50%'])})`,
    () => `rgba(${n(256)},${n(256)},${n(256)},${pick(['.1', '1', '0', '50%'])})`,
    () => `hsl(${n(400)}${pick(['', 'deg', 'turn'])} ${n(101)}% ${n(101)}%)`,
    () => `oklch(${rnd().toFixed(2)} ${(rnd() * 0.3).toFixed(2)} ${n(360)})`,
    () => `oklch(${n(100)}% .1 ${n(360)} / ${pick(['1', '.4', '30%'])})`,
    () => `lab(${n(100)} ${n(90)} -${n(90)})`,
    () => `color-mix(in srgb, ${hex()}, red ${n(100)}%)`,
    () =>
      pick([
        'red',
        'White',
        'transparent',
        'currentColor',
        'rebeccapurple',
        'inherit',
        'none',
        'bold',
        'small',
        'solid',
      ]),
    () => `var(--${pick(['a', 'color-ink', 'x-y', '글'])}${pick(['', ', ' + hex(), ',12px'])})`,
    () => `calc(${num()}px ${pick(['+', '*', '-'])} ${num()}${pick(['px', '', 'rem'])})`,
    () => `clamp(${num()}px, 2vw, ${num()}px)`,
    () => `linear-gradient(${hex()}, ${hex()} 40%, ${pick(['red', 'rgb(1 2 3)'])})`,
    () => `1px solid ${hex()}`,
    () => `0 1px 2px ${hex()}, inset 0 0 0 1px rgba(0,0,0,.1)`,
    () =>
      `url(${pick(['a.png', '"b #fff.png"', 'data:image/svg+xml;utf8,<svg fill="%23123456"/>', "'x;y'"])})`,
    () => `italic 600 ${num()}px/${num()} "Noto Sans", serif`,
    () => `${num()}px ${num()}px ${num()}px`,
    () => `"${hex()}"`,
    () => `\\${hex()}`,
    () => `${hex()} !important`,
  ])();
const prop = () =>
  pick([
    'color',
    'background',
    'background-color',
    'font-size',
    'font',
    'border',
    'border-radius',
    'margin',
    'padding',
    'gap',
    'box-shadow',
    'fill',
    'stroke',
    'width',
    'line-height',
    'letter-spacing',
    '--a',
    '--color-ink',
    '--글',
    'outline',
    'COLOR',
    '*color',
    'border-top-left-radius',
    'padding-inline',
    'row-gap',
    'transition',
    'content',
    'background-image',
    'text-shadow',
    'filter',
    'stop-color',
    'top',
    'font-family',
  ]);
const camel = (p) =>
  p.startsWith('--') ? `'${p}'` : p.replace(/-(.)/g, (_, c) => c.toUpperCase()).replace('*', '');
const space = () =>
  pick(['', ' ', ' ', '\n', '\n  ', '\t', '\r\n', '/* c ' + hex() + ' */', '/**/']);
const decl = () =>
  `${prop()}${space()}:${space()}${value()}${pick([';', ';', ';', '', ' ;', ';;'])}`;
const rule = (deep = 0) =>
  pick([
    () =>
      `${pick(['.a', 'body', ':root', 'a:hover', '.b > i', '[data-x="#fff"]', '.c::before', '&:focus', '#abc', '*', 'html[lang=ko] .x', '.w-\\[12px\\]'])}${space()}{${space()}${times(4, () => (deep < 2 && rnd() < 0.2 ? rule(deep + 1) : decl()) + space()).join('')}${pick(['}', '}', '}', '}', '}', ''])}`,
    () =>
      `@media ${pick(['(min-width: 600px)', 'print', '(max-width:' + num() + 'px)'])}{${times(2, () => rule(deep + 1)).join('')}}`,
    () => `@theme{${times(3, decl).join('')}}`,
    () => `@import url("x.css");`,
    () => `@font-face{font-family:x;src:${value()}}`,
    () => `@keyframes k{from{${decl()}}to{${decl()}}}`,
    () => `/* ${decl()} */`,
    () => `// ${decl()}\n`,
    () => `$v: ${value()};`,
    () => `@supports (color: ${value()}){${decl()}}`,
    () => `@property --z { syntax: '<color>'; initial-value: ${hex()} }`,
  ])() + space();
const sheet = () => times(6, () => rule()).join('');
const q = () => pick(['"', '"', "'", '']);
const attr = () => {
  const c = q();
  const v = pick([
    () => times(3, decl).join(''),
    value,
    value,
    num,
    () => decl().replaceAll('"', '&quot;'),
  ])();
  return ` ${pick(['style', 'style', 'fill', 'stroke', 'color', 'bgcolor', 'BGCOLOR', 'stop-color', 'font-size', 'width', 'height', 'viewBox', 'class', 'data-style', 'type', 'title'])}${pick(['=', '=', ' = ', '=\n'])}${c}${c ? v.replaceAll(c, '') : v.replace(/[\s>"']/g, '')}${c}`;
};
const tag = () =>
  pick([
    () =>
      `<${pick(['p', 'div', 'rect', 'text', 'font', 'P', 'path', 'x-y'])}${times(3, attr).join('')}${pick(['>', '>', '/>', ' >', ''])}`,
    () =>
      `<svg${pick(['', ' viewBox="0 0 24 24"', ' viewBox="0 0 24 24" width="24"', ' viewBox="0 0 24 24" width="48"', ' viewBox="0,0,800,600"', " width='10px' viewBox='0 0 5 5'", ' viewBox="0 0 9000 10"'])}${times(1, attr).join('')}>${times(3, tag).join('')}${pick(['</svg>', '</svg>', ''])}`,
    () =>
      `<style${pick(['', ' media="print"', ' type="text/css"'])}>${sheet()}${pick(['</style>', '</style>', '</STYLE >', ''])}`,
    () =>
      `<script${pick(['', ' type="module"', ' type="text/babel"', ' type="application/json"', ' type="importmap"', ' src="a.js"'])}>${script('js')}${pick(['</script>', '</script>', ''])}`,
    () => `<!-- ${attr()} ${pick(['-->', '-->', ''])}`,
    () => `</${pick(['p', 'svg', 'div'])}>`,
    () => pick(['text ', '&amp;', '<', '< p', '한글', '😀', '\n', '\n', hex()]),
  ])();
const str = () => {
  const v = pick([
    value,
    value,
    value,
    () => times(2, decl).join(''),
    () => prop(),
    () => tag().replaceAll('`', ''),
    () => 'text-[' + value().replaceAll(' ', '_') + '] bg-[' + hex() + ']',
    () => 'p-' + n(9),
  ])();
  const c = pick(["'", "'", '"', '`']);
  return (
    c +
    v
      .replaceAll('\\', '')
      .replaceAll(c, '')
      .replaceAll('\n', c === '`' ? '\n' : ' ')
      .replaceAll('\r', ' ')
      .replaceAll('${', '') +
    c
  );
};
const expr = (deep = 0) =>
  deep > 3
    ? str()
    : pick([
        str,
        str,
        str,
        num,
        () => `a ? ${expr(deep + 1)} : ${expr(deep + 1)}`,
        () => `x ${pick(['===', '==', '!==', '<', 'in'])} ${expr(deep + 1)}`,
        () => `${expr(deep + 1)} + ${expr(deep + 1)}`,
        () => `b ${pick(['&&', '||', '??'])} ${expr(deep + 1)}`,
        () => `[${times(3, () => expr(deep + 1)).join(', ')}]`,
        () => `({${times(3, () => obj(deep + 1)).join(', ')}})`,
        () => `size(${expr(deep + 1)}${pick(['', ', ' + num()])})`,
        () => `el.style.setProperty('${prop()}', ${expr(deep + 1)})`,
        () => `Object.assign(el.style, {${times(3, () => obj(deep + 1)).join(', ')}})`,
        () =>
          '`' +
          pick([
            '${a}px',
            'font-size="${size}"',
            '<p style="color:${c};' + decl().replaceAll('`', '').replaceAll('\\', '') + '">',
            '${n}' + hex(),
            hex() + '${n}',
            hex() + ' ${n} ' + hex(),
          ]) +
          '`',
        () => `-${n(9)}`,
        () => `o.${camel(prop()).replaceAll("'", '').replaceAll('-', '')}`,
        () => `styled.p\`${times(3, decl).join('').replaceAll('`', '').replaceAll('\\', '')}\``,
        () => `css({ ${obj(deep + 1)} })`,
        () => `(${expr(deep + 1)})`,
        () => `() => ${expr(deep + 1).replace(/^\{/, '({')}`,
        () => `new Color(${expr(deep + 1)})`,
        () => `document.createElement(${str()})`,
      ])();
const obj = (deep) =>
  pick([
    () =>
      `${pick([camel(prop()), camel(prop()), 'style', 'colors', "'" + prop() + "'", 'size', '[k]', '1', 'ground', 'width', 'height'])}: ${expr(deep)}`,
    () => '...rest',
    () => `${camel(prop()).replaceAll("'", '').replaceAll('-', '')}`,
  ])();
const jsx = (deep = 0) =>
  `<${pick(['p', 'svg', 'Box', 'text', 'rect', 'Ui.Card'])}${times(3, () => ` ${pick(['style', 'fill', 'fontSize', 'color', 'size', 'width', 'viewBox', 'className', 'stroke', 'data-x', 'height'])}=${pick([() => `{${expr(1)}}`, () => `{{ ${times(3, () => obj(1)).join(', ')} }}`, () => `"${value().replaceAll('"', '').replaceAll('\n', ' ')}"`])()}`).join('')}${rnd() < 0.4 || deep > 2 ? ' />' : `>${times(2, () => pick([() => jsx(deep + 1), () => `{${expr(1)}}`, () => 'text ', () => `<style>{\`${rule().replaceAll('`', '').replaceAll('\\', '')}\`}</style>`])()).join('')}</>`}`;
const script = (k) =>
  times(7, () =>
    pick([
      () =>
        `const ${pick(['a', 'size', 'color', 'INK', 'styles', 'viewBox', 'fontSize'])}${n(1000)} = ${expr()};`,
      () =>
        `export const ${pick(['colors', 'sizes', 'c'])}${n(1000)} = {${times(4, () => obj(0)).join(', ')}}${k === 'ts' || k === 'tsx' ? pick(['', ' as const', ' satisfies X']) : ''};`,
      () =>
        `function f${n(1000)}(${pick(['size', 'a, size', '{ size }', 'size = 12', '...r'])}) { return ${expr()}; }`,
      () => `el.style.${camel(prop()).replaceAll("'", '').replaceAll('-', '')} = ${expr()};`,
      () =>
        `if (x) { el.setAttribute('${pick(['fill', 'style', 'font-size', 'width'])}', ${expr()}); }`,
      () => `// ${value()}\n`,
      () => `f${n(9)}(${expr()});`,
      () => `switch (x) { case ${str()}: y = ${expr()}; }`,
      () => `class A${n(1000)} { static c = ${expr()}; m() { return ${expr()} } }`,
      () => `ctx.font = ${str()}; ctx.fillStyle = ${str()};`,
      () =>
        `import ${pick(['a', '{ b }', '* as c'])}${''} from ${pick(["'./f1'", "'./f2.css'", "'react'"])};`,
      () =>
        k.endsWith('x')
          ? `export function C${n(1000)}({ size = ${num()}, color }) { return ${jsx().replaceAll('</>', '</>')} }`
          : `g(${expr()});`,
    ])(),
  ).join(pick(['\n', '\n', ' ', '\r\n']));
// a tag that is opened is closed by its own name
const close = (t) => {
  const open = [];
  return t.replace(/<(p|svg|Box|text|rect|Ui\.Card|style)\b|<\/>|<\/style>| \/>/g, (m, name) => {
    if (name) {
      open.push(name);
      return m;
    }
    if (m === ' />' || m === '</style>') {
      open.pop();
      return m;
    }
    return `</${open.pop() ?? ''}>`;
  });
};
fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(to, { recursive: true });
const make = {
  html: () => times(25, tag).join(pick(['', '\n'])),
  css: sheet,
  js: () => script('js'),
  ts: () => script('ts'),
  tsx: () => close(script('tsx')),
}[kind];
for (let i = 0; i < Number(many); i++) fs.writeFileSync(path.join(to, `f${i}.${kind}`), make());
execFileSync('git', ['-C', to, 'init', '-q']);
execFileSync(
  'git',
  ['-C', to, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', 'add', '-f', '.'],
  { stdio: 'ignore' },
);
