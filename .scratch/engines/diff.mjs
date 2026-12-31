// node diff.mjs <dir> <windows|macos> <engine> [look|act] [id]
import fs from 'node:fs'; import path from 'node:path';
const [dir, os, engine, what = 'act', id] = process.argv.slice(2);
const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.json'));
const read = (e, w) => Object.assign({}, ...files.filter((f) => path.basename(f).startsWith(`${os}-probe-${e}-${w}-`)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f))).samples));
const groups = new Map(); const put = (g, s) => groups.set(g, [...(groups.get(g) ?? []), s]);
for (const w of [390, 1440]) {
  const A = read('chrome', w), B = read(engine, w); console.log(w, Object.keys(A).length, Object.keys(B).length);
  for (const [k, a] of Object.entries(A)) { const b = B[k]; if (!b || (id && k.split(' ')[0] !== id)) continue; const kid = k.split(' ')[0] + (/ R\d/.test(k) ? ' R' : ' H');
    if (b.failed && !a.failed) put(`${kid} ${w} FAILED ${b.failed.slice(0, 120)}`, k);
    if (JSON.stringify(a.errors) !== JSON.stringify(b.errors)) put(`${kid} ${w} ERR ${b.errors} / chrome ${a.errors}`, k);
    if (what === 'look') {
      const m = new Map(a.look?.map((x) => [x[0], x])); const n = new Map(b.look?.map((x) => [x[0], x]));
      for (const x of m.keys()) if (!n.has(x)) put(`${kid} ${w} GONE ${x}`, k);
      for (const [x, v] of n) { const u = m.get(x); if (!u) { put(`${kid} ${w} EXTRA ${x}`, k); continue; }
        const d = v[1].map((q, i) => q - u[1][i]); const o = [];
        if (d.some((q) => Math.abs(q) > 3)) o.push('box ' + d); if (u[2] !== v[2]) o.push(`lines ${u[2]}>${v[2]}`);
        if (v[3].some((q, i) => q - u[3][i] > 2)) o.push(`over ${u[3]}>${v[3]}`);
        for (const p in u[4]) if (!['fs', 'cur', 'scr', 'blur', 'mask', 'img', 'trs'].includes(p) || p === 'fs') if (u[4][p] !== v[4][p]) o.push(`${p} ${u[4][p]}>${v[4][p]}`);
        if (o.length) put(`${kid} ${w} ${x.split('/').pop()} ${o.join('; ')}`, k); }
    } else for (const [c, sa] of Object.entries(a.act ?? {})) { const sb = b.act?.[c]; if (!sb) continue;
      for (const s of new Set([...Object.keys(sa), ...Object.keys(sb)])) { const p = sa[s], q = sb[s]; if (s === 'errors') { if (JSON.stringify(p) !== JSON.stringify(q)) put(`${kid} ${w} ERR ${q} / ${p}`, k); continue; }
        if (!p || !q) { put(`${kid} ${w} [${c.split('/').pop()}] ${s} only in one`, k); break; }
        const o = []; if (p.out.join() !== q.out.join()) o.push('OUT -' + p.out.filter((l) => !q.out.includes(l)).slice(0, 3).join(' | ') + ' +' + q.out.filter((l) => !p.out.includes(l)).slice(0, 3).join(' | '));
        if (p.on !== q.on) o.push(`focus ${p.on.split('/').pop()}>${q.on.split('/').pop()}`); if (p.sel !== q.sel && p.on === q.on) o.push(`sel ${p.sel}>${q.sel}`); if (Math.abs(p.y - q.y) > 1) o.push(`y ${p.y}>${q.y}`);
        if (o.length) { put(`${kid} ${w} [${c.split('/').pop()}] ${s}: ${o.join('; ')}`, k); break; } } }
  } }
for (const [g, s] of groups) console.log(g.slice(0, 420), ' x' + s.length);
