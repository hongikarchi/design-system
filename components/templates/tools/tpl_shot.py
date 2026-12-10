"""Screenshots of the template viewer. usage: python components/templates/tools/tpl_shot.py [W H] [id[/frame] ...]
Without ids: the overview. With ids: each opened at full size -> _check_shots/tpl_<W>_<id>_<frame>.png. Reports script errors
and, for an opened template, what leaves the page or the content area."""
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[3]   # the repository
out = root / "_check_shots"; out.mkdir(exist_ok=True)
args = sys.argv[1:]
w, h = (int(args[0]), int(args[1])) if len(args) > 1 and args[0].isdigit() else (1920, 1080)
ids = [a for a in args if not a.isdigit()]
url = (root / "components/templates/index.html").as_uri()
# What lies under the previous and next buttons or the page number: text (by the box of its glyph lines) and painted boxes
# (a fill, a picture, a border). A backdrop is not content: the page-filling picture, its shade, a stage behind the page.
UNDER = r"""() => { const page = document.querySelector('#open .layout-page'), P = page.getBoundingClientRect(), k = P.width / page.offsetWidth;
  const marks = [...page.querySelectorAll('.layout-nav, .layout-page-number')].filter(e => getComputedStyle(e).display !== 'none').map(e => {
    if (!e.classList.contains('layout-page-number')) return [e.dataset.dir || 'nav', e.getBoundingClientRect()];
    const r = document.createRange(); r.selectNodeContents(e); return ['number', r.getBoundingClientRect()]; });
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const found = new Set();
  page.querySelectorAll('.layout-bleed *, .layout-main *').forEach(e => {
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
    const rects = [];
    e.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); rects.push(...r.getClientRects()); } });
    const b = e.getBoundingClientRect();
    const painted = e.tagName === 'IMG' || cs.backgroundImage !== 'none' || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(cs['border' + d + 'Width']) > 0 && cs['border' + d + 'Style'] !== 'none');
    const backdrop = b.width * b.height >= 0.4 * P.width * P.height || (e.closest('.layout-bleed') && b.width >= 0.9 * P.width);
    if (painted && !backdrop && b.width && b.height) rects.push(b);
    for (const r of rects) for (const [name, m] of marks) if (hit(r, m)) found.add(name + ' <- ' + (typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase()));
  });
  return found.size ? [...found].slice(0, 6).join('; ') : 'nothing'; }"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": w, "height": h})
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("requestfailed", lambda r: errs.append("FAILED " + r.url.split("/")[-1]))
    pg.goto(url); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(1200)
    if not ids:
        pg.screenshot(path=str(out / f"tpl_{w}_overview.png"), full_page=True)
        print("templates:", pg.evaluate("[...document.querySelectorAll('.tv-item')].map(e => e.dataset.id).join(' ')"))
    for it in ids:
        tid, _, fr = it.partition("/")
        pg.goto(url + "#" + it); pg.reload(); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(900)
        frame = pg.evaluate("document.querySelector('#open .layout-page').dataset.frame")
        pg.screenshot(path=str(out / f"tpl_{w}_{tid}_{frame}.png"))
        over = pg.evaluate("""() => { const pgE = document.querySelector('#open .layout-page'), P = pgE.getBoundingClientRect(), k = P.width / pgE.offsetWidth, B = pgE.querySelector('.layout-body').getBoundingClientRect();
          let page = 0, body = 0; const who = [];
          pgE.querySelectorAll('.layout-body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
            const o = Math.max(r.right - P.right, r.bottom - P.bottom, P.left - r.left, P.top - r.top) / k; if (o > page) page = o;
            const ob = Math.max(r.right - B.right, r.bottom - B.bottom) / k; if (ob > body) { body = ob; if (ob > 1) who.push((e.className || e.tagName) + ' ' + Math.round(ob)); } });
          return 'past the page ' + Math.round(page) + ', past the content area ' + Math.round(body) + (who.length ? ' (' + who.slice(-2).join('; ') + ')' : ''); }""")
        under = pg.evaluate(UNDER)
        print(it, frame, "|", over, "| under a button or the page number:", under)
    print("errors:", errs)
    b.close()
