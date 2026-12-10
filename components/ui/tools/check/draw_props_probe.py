"""Render every drawing item once per prop value (others at default) in a cell-sized box and
report any text or data-mark shape that falls outside the sheet's view.
  uv run --no-project --with playwright python -X utf8 components/ui/tools/check/draw_props_probe.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

PAGE = Path(__file__).resolve().parents[4] / "components" / "ui" / "index.html"

JS = r"""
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
"""

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="msedge")
    pg = br.new_page(viewport={"width": 1600, "height": 900})
    pg.goto(PAGE.as_uri()); pg.wait_for_timeout(800)
    r = pg.evaluate(JS)
    br.close()
print("renders:", r["n"])
for b in r["bad"]:
    print("  ", b)
print("OK" if not r["bad"] else f'{len(r["bad"])} problem(s)')
