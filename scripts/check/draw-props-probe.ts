// Render every drawing item once per prop value (others at default) in a cell-sized box and
// report any text or data-mark shape that falls outside the sheet's view. Then the key map on every A3 sheet of the item
// building-sheet, on the screen and as printed: its place and size, and nothing of the drawing in it.
//   node scripts/check/draw-props-probe.ts
import { call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn } from './wait.ts';

const JS = String.raw`
() => {
  const bad = []; let n = 0;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;background:#fff;z-index:9999';
  document.body.appendChild(host);
  for (const t of UI.topics.filter(t => t.system === 'drawing')) for (const it of t.items) {
    const def = {}; for (const [k, v] of Object.entries(it.props || {})) def[k] = v[0];
    const runs = [def];
    for (const [k, v] of Object.entries(it.props || {})) for (const x of v.slice(1)) runs.push({ ...def, [k]: x });
    for (const p of runs) {
      n++;
      UI.draw.zoomNow = 0;
      host.style.width = (it.wide ? 535 : 264) + 'px'; host.style.height = '184px';
      host.innerHTML = it.render(p);
      const svg = host.querySelector('svg.draw-sheet'); if (!svg) continue;
      svg.style.width = '100%'; svg.style.height = '100%';
      const vb = svg.viewBox.baseVal, m = svg.getScreenCTM();
      const a = new DOMPoint(vb.x, vb.y).matrixTransform(m), b = new DOMPoint(vb.x + vb.width, vb.y + vb.height).matrixTransform(m);
      const box = { l: Math.min(a.x, b.x) - 0.5, r: Math.max(a.x, b.x) + 0.5, t: Math.min(a.y, b.y) - 0.5, b: Math.max(a.y, b.y) + 0.5 };
      const out = r => r.width && (r.left < box.l || r.right > box.r || r.top < box.t || r.bottom > box.b);
      const tag = it.id + ' ' + JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== def[k])));
      svg.querySelectorAll('text').forEach(tx => { if (tx.closest('svg') !== svg) return; if (out(tx.getBoundingClientRect())) bad.push(tag + ' text "' + tx.textContent.trim().slice(0, 12) + '"'); });
      svg.querySelectorAll('[data-mark] :is(path,circle,rect,line,polygon,polyline,ellipse)').forEach(s => {
        if (s.closest('defs, pattern') || s.closest('svg') !== svg) return;
        if (out(s.getBoundingClientRect())) bad.push(tag + ' shape ' + s.getAttribute('class'));
      });
    }
  }
  host.remove();
  return { n, bad: [...new Set(bad)] };
}
`;

const br = await launch();
const pg = await br.newPage({ viewport: { width: 1600, height: 900 } });
await pg.goto(await served('catalog'));
await drawn(pg);
const r: { n: number; bad: string[] } = await pg.evaluate(call(JS));
const KEY_MAPS = String.raw`
() => {
  const it = UI.items.get('building-sheet'), host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:1680px;height:1188px;background:#fff;z-index:9999';
  document.body.appendChild(host);
  UI.draw.zoomNow = 0;
  const { keyMap, a3 } = UI.draw;
  const seen = it.props.view.map(view => {
    host.innerHTML = it.render({ ...UI.defaults(it), view });
    return keyMap.read(host.querySelector('svg.draw-sheet'), view, a3.field);
  });
  const bad = keyMap.check(seen, a3.field);
  /* the reading itself: a level moved onto the map must be found */
  host.innerHTML = it.render({ ...UI.defaults(it), view: 'elevation' });
  const moved = host.querySelector('svg.draw-sheet'), level = moved.querySelector('.draw-level-mark__one');
  level.setAttribute('transform', 'translate(320 30)');
  if (!keyMap.read(moved, 'moved', a3.field).inside.length) bad.push('a level on the key map is not seen');
  host.remove();
  return { n: seen.length, bad };
}
`;
// what is taken down, switched on and off: is it there, and is the reader told that it is off (building.ts, LAYERS)
const SWITCHED = String.raw`
() => {
  const it = UI.items.get('building-view'), host = document.createElement('div');
  document.body.appendChild(host);
  const seen = ['shown', 'hidden'].map(removed => {
    host.innerHTML = it.render({ ...UI.defaults(it), removed });
    const there = q => host.querySelector(q).getClientRects().length > 0;
    return [there('[data-layer="removed"] path'), there('.draw-off-note')];
  });
  host.remove();
  return { seen, always: UI.draw.building.LAYERS.removed.print === 'always' };
}
`;
for (const media of ['screen', 'print'] as const) {
  await pg.emulateMedia({ media });
  const k: { n: number; bad: string[] } = await pg.evaluate(call(KEY_MAPS));
  console.log(`key maps (${media}):`, k.n);
  r.bad.push(...k.bad.map((b) => `${media}: ${b}`));
  const s: { seen: boolean[][]; always: boolean } = await pg.evaluate(call(SWITCHED));
  const print = media === 'print';
  const want = [
    [true, false],
    [print && s.always, !print],
  ];
  if (JSON.stringify(s.seen) !== JSON.stringify(want))
    r.bad.push(`${media}: what is taken down, on and off: ${JSON.stringify(s.seen)}`);
}
await br.close();
console.log('renders:', r.n);
for (const b of r.bad) console.log('  ', b);
console.log(!r.bad.length ? 'OK' : `${r.bad.length} problem(s)`);
