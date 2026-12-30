// A proposal, never merged (issue #112): the category colours of each look in another order, so that two neighbours are
// told apart with red-green colour blindness. Changes no value. Per look one picture in _check_shots/colour-order/:
// stacked bars, a line chart and tags, now and proposed, as they are and as seen with protanopia and deuteranopia.
//   node scripts/colour-order-draw.ts
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SHOTS, launch } from './check/edge.ts';
import { bundled } from './check/bundled.ts';

type Three = [number, number, number];
const LOOKS = {
  '': ['기본', 12],
  neobrutalism: ['네오 브루탈리즘', 6],
  bento: ['벤토', 12],
} as const;
const AIM = 8;

/* what is seen without one kind of cone, in linear light (Machado, Oliveira and Fernandes 2009, severity 1) */
const BLIND: Record<string, Three[]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
};
const times = (m: Three[], c: Three) =>
  m.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]) as Three;
const linear = (hex: string) =>
  [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Three;
const oklab = (c: Three) =>
  times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    times(
      [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
      ],
      c,
    ).map(Math.cbrt) as Three,
  );
/** OKLab difference x100, the smaller of the two kinds. */
const apart = (a: string, b: string) =>
  Math.min(
    ...Object.values(BLIND).map((m) => {
      const [p, q] = [a, b].map((h) =>
        oklab(times(m, linear(h)).map((v) => Math.min(1, Math.max(0, v))) as Three),
      ) as [Three, Three];
      return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    }),
  );

/** The order, by index, whose nearest neighbours are the furthest apart (`enough`: no further than that is asked), the last
    beside the first too, with 3, 4, 5, 6 and all in use; the first stays, and among equals the fewest move. */
function best(colours: string[], enough = Infinity) {
  const n = colours.length;
  const d = colours.map((a) => colours.map((b) => Math.min(apart(a, b), enough)));
  const closes = new Set([3, 4, 5, 6, n]);
  let least = -1,
    moved = n,
    order: number[] = [];
  const go = (o: number[], min: number, off: number) => {
    if (min < least || (min === least && off >= moved)) return;
    if (o.length === n) return void ([least, moved, order] = [min, off, o]);
    const left = colours.map((_, i) => i).filter((i) => !o.includes(i));
    for (const i of left.sort((a, b) => +(b === o.length) - +(a === o.length)))
      go(
        [...o, i],
        Math.min(min, d[o.at(-1)!]![i]!, closes.has(o.length + 1) ? d[i]![0]! : Infinity),
        off + +(i !== o.length),
      );
  };
  go([0], Infinity, 0);
  return order;
}
const pairs = (c: string[], o: number[]) =>
  o.map((i, at) => apart(c[i]!, c[o[(at + 1) % o.length]!]!));
/** The nearest pair with so many in use. */
const inUse = (c: string[], o: number[]) =>
  [...new Set([3, 4, 5, 6, c.length])].map(
    (n) => [n, Math.min(...pairs(c, o.slice(0, n)))] as const,
  );

const file = await bundled(`
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import { Tag } from './src/components/tag/Tag';
window.tags = (order) => renderToStaticMarkup(<>{order.map((i, at) => <Tag key={i} category={i + 1}>{'분류 ' + (at + 1)}</Tag>)}</>);
`);
const css = (i: number) => `var(--color-category-${i + 1})`;
const HIGH = [34, 26, 30, 22, 28, 24, 32, 20, 26, 30, 22, 28];
const bars = (o: number[]) =>
  [3, 4, 5, 6, ...(o.length > 6 ? [o.length] : [])]
    .map((n, bar) => {
      const sum = HIGH.slice(0, n).reduce((a, b) => a + b);
      let y = 190;
      return (
        o
          .slice(0, n)
          .map((i, at) => {
            const h = (HIGH[at]! / sum) * 180;
            y -= h;
            return `<rect x="${8 + bar * 44}" y="${y}" width="34" height="${h + 0.3}" style="fill:${css(i)}"/>`;
          })
          .join('') + `<text x="${25 + bar * 44}" y="206" text-anchor="middle">${n}개</text>`
      );
    })
    .join('');
const lines = (o: number[]) =>
  o
    .map((i, at) => {
      const pts = Array.from(
        { length: 7 },
        (_, x) => `${8 + x * 33},${18 + at * (170 / o.length) + 9 * Math.sin(x * 1.3 + at * 2)}`,
      );
      return `<polyline points="${pts.join(' ')}" style="fill:none;stroke:${css(i)};stroke-width:3"/>`;
    })
    .join('');
const seen = {
  '': '그대로',
  protan: '적색약(적색맹)으로 볼 때',
  deutan: '녹색약(녹색맹)으로 볼 때',
};
const filters = Object.entries(BLIND)
  .map(
    ([id, m]) =>
      `<filter id="${id}" color-interpolation-filters="linearRGB"><feColorMatrix values="${m.map((r) => [...r, 0, 0].join(' ')).join(' ')} 0 0 0 1 0"/></filter>`,
  )
  .join('');

const b = await launch();
fs.mkdirSync(path.join(SHOTS, 'colour-order'), { recursive: true });
for (const [look, [name, count]] of Object.entries(LOOKS)) {
  const pg = await b.newPage({ viewport: { width: 1560, height: 900 }, deviceScaleFactor: 2 });
  await pg.route('http://page.test/**', (route) => {
    const at = path.join(ROOT, 'public', new URL(route.request().url()).pathname);
    return at.includes('fonts') && fs.existsSync(at)
      ? route.fulfill({ path: at })
      : route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta charset="utf-8"><body>',
        });
  });
  await pg.goto('http://page.test/');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  const colours = await pg.evaluate<
    string[]
  >(`(() => { document.documentElement.dataset.theme = '${look}';
    const paint = new OffscreenCanvas(1, 1).getContext('2d'), s = getComputedStyle(document.documentElement);
    return Array.from({ length: ${count} }, (_, i) => { paint.fillStyle = s.getPropertyValue('--color-category-' + (i + 1)); return paint.fillStyle; }); })()`);
  const now = colours.map((_, i) => i);
  const furthest = best(colours);
  const rows: [string, number[]][] = [
    ['지금', now],
    ['제안', furthest],
  ];
  const few = best(colours, AIM);
  if (Math.min(...inUse(colours, few).map(([, v]) => v)) >= AIM && few.join() !== furthest.join())
    rows.push([`적게 옮긴 안 (이웃마다 ${AIM} 이상)`, few]);
  let html = `<svg width="0" height="0" style="position:absolute">${filters}</svg><h1>${name}: 분류 색의 순서</h1>`;
  for (const [title, o] of rows) {
    const near = inUse(colours, o),
      off = o.filter((i, at) => i !== at).length;
    const words = `${o.map((i) => i + 1).join(' ')} · 옮긴 색 ${off}개 · 가장 가까운 이웃 ${near.map(([n, v]) => `${n}개일 때 ${v.toFixed(1)}`).join(', ')}`;
    console.log(
      `${name} · ${title}: ${words}\n   ${pairs(colours, o)
        .map((v) => v.toFixed(1))
        .join(' ')}`,
    );
    const tags = await pg.evaluate<string>(`tags(${JSON.stringify(o)})`);
    html += `<h2>${title}</h2><p>${words}</p><div class="row">${Object.entries(seen)
      .map(
        ([id, what]) =>
          `<section><b>${what}</b><div style="${id && `filter:url(#${id})`}"><svg width="232" height="212">${bars(o)}</svg><svg width="232" height="212">${lines(o)}</svg><div class="tags">${tags}</div></div></section>`,
      )
      .join('')}</div>`;
  }
  await pg.evaluate(`document.body.innerHTML = ${JSON.stringify(html)}`);
  await pg.addStyleTag({
    content: `body { padding: 24px; background: var(--color-surface); color: var(--color-ink); } h1 { font-size: 22px; } h2 { margin-top: 24px; font-size: 17px; }
      .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-top: 10px; } .tags { display: flex; flex-wrap: wrap; gap: 6px; } text { font-size: 12px; fill: var(--color-ink); }`,
  });
  await pg.evaluate('document.fonts.ready.then(() => true)');
  await pg.screenshot({
    path: path.join(SHOTS, 'colour-order', `${look || 'default'}.png`),
    fullPage: true,
  });
  await pg.close();
}
await b.close();
process.exit(0);
