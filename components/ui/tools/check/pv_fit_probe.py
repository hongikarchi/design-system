"""Right-panel preview at rest: every drawing item opens fitted (not zoomed) and every text and
data-mark shape of its sheet lies inside the preview box. Then "크게" and "실제 크기" give a
zoomed, scrolling preview.
  uv run --no-project --with playwright python -X utf8 components/ui/tools/check/pv_fit_probe.py [--size 1600x900]
"""
import argparse, pathlib, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
PAGE = ROOT / "components" / "ui" / "index.html"
ap = argparse.ArgumentParser(); ap.add_argument("--size", default="1600x900"); a = ap.parse_args()
w, h = (int(x) for x in a.size.split("x"))

JS = r"""
(id) => {
  const pv = document.querySelector('#pv'), svg = pv && pv.querySelector('svg.draw-sheet');
  if (!svg) return [id + ' no sheet in the preview'];
  const bad = [];
  if (svg.classList.contains('draw-sheet--zoomed')) bad.push(id + ' opens zoomed');
  const b = pv.getBoundingClientRect();
  const out = r => r.width && (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5);
  svg.querySelectorAll('text').forEach(t => { if (t.closest('svg') === svg && out(t.getBoundingClientRect())) bad.push(id + ' text "' + t.textContent.trim().slice(0, 12) + '" outside the preview'); });
  svg.querySelectorAll('[data-mark] :is(path,circle,rect,line,polygon,polyline,ellipse)').forEach(s => {
    if (s.closest('defs, pattern') || s.closest('svg') !== svg) return;
    if (out(s.getBoundingClientRect())) bad.push(id + ' shape ' + s.getAttribute('class') + ' outside the preview');
  });
  const note = pv.querySelector('.zoom-note');
  if (!note || !/^×/.test(note.textContent)) bad.push(id + ' no fitted zoom note');
  return [...new Set(bad)];
}
"""

with sync_playwright() as p:
    br = p.chromium.launch(channel="msedge")
    page = br.new_page(viewport={"width": w, "height": h})
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(PAGE.as_uri() + "?visit=link&topic=sys:drawing")
    page.wait_for_timeout(800)
    ids = page.evaluate("[...UI.items.values()].filter(i => i.system === 'drawing').map(i => i.id)")
    bad = []
    # the description is one plain line: one sentence, short, no measurements (those are in the 값 rows)
    for i, u in page.evaluate("[...UI.items.values()].filter(i => i.system === 'drawing').map(i => [i.id, i.use || ''])"):
        if len(u) > 60 or u.count('.') > 1 or re.search(r"\d\s*(mm|px|%)", u):
            bad.append(f"{i} description is not one short line: {u}")
    for i in ids:
        page.evaluate(f"UI.goto('{i}')"); page.wait_for_timeout(120)
        bad += page.evaluate(JS, i)
    page.evaluate("UI.goto('title-block')"); page.wait_for_timeout(150)
    page.screenshot(path=str(ROOT / "_check_shots" / f"pv_fit_title-block_{w}.png"))
    page.click('#pvZoom [data-value="big"]'); page.wait_for_timeout(200)
    z = page.get_attribute("#pv svg.draw-sheet", "data-zoom")
    if not z or float(z) <= 1: bad.append("크게 does not zoom")
    page.click('#pvZoom [data-value="actual"]'); page.wait_for_timeout(200)
    if page.get_attribute("#pv svg.draw-sheet", "data-zoom") != "1": bad.append("실제 크기 is not 1")
    page.click('#pvZoom [data-value="fit"]'); page.wait_for_timeout(200)
    if page.locator("#pv svg.draw-sheet--zoomed").count(): bad.append("맞춤 does not return to the fitted preview")
    br.close()
print("items:", len(ids))
for b in bad: print("  ", b)
print("errors:", errs)
print("OK" if not bad and not errs else f"{len(bad) + len(errs)} problem(s)")
