"""Checks a page made with Layout.deck (components/layout/deck.js): a run of template pages shown one at a time.
usage: python components/ui/tools/check/deck_shot.py <page.html, from the repository root> [W H] [--allow-under N]
       [--pictures <content.json>[#<key>]]
Every page is shown, shot to _check_shots/deck_<W>_<n>_<id>.png and measured: what leaves the page or the content
area, what lies under the previous and next buttons or the page number, pictures that did not load, text cut by its
box. Then the presses: next, back, a step of the step bar, the first data-go inside a page, a picture opened and closed
with Escape, a picture with others paged by the arrow key, the arrow keys. With --pictures, every picture the content
file lists (json[key], default "pictures": an object or a list of entries with a file or src) must be reachable from the
page: on a page, or among the pictures an opened picture pages through. Compared by file name. Ends with OK when
nothing is wrong.
Past the content area is allowed where the layout README allows it (the 16:9 line under a page, legend, side panel):
up to 66 px; --allow-under raises or lowers that."""
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[4]   # the repository
out = root / "_check_shots"; out.mkdir(exist_ok=True)
args = sys.argv[1:]
allow = 66
if "--allow-under" in args:
    i = args.index("--allow-under"); allow = int(args[i + 1]); del args[i:i + 2]
pictures = None
if "--pictures" in args:
    i = args.index("--pictures"); pictures = args[i + 1]; del args[i:i + 2]
page_path = args[0]
w, h = (int(args[1]), int(args[2])) if len(args) > 2 else (1920, 1080)
url = (root / page_path).as_uri()
CUR = ".layout-deck__cell[data-state=\"current\"]"
MEASURE = r"""() => { const cell = document.querySelector('.layout-deck__cell[data-state="current"]'), page = cell.querySelector('.layout-page');
  const P = page.getBoundingClientRect(), k = P.width / page.offsetWidth, B = page.querySelector('.layout-body').getBoundingClientRect();
  let past = 0, body = 0; const who = [];
  page.querySelectorAll('.layout-body *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    const o = Math.max(r.right - P.right, r.bottom - P.bottom, P.left - r.left, P.top - r.top) / k; if (o > past) past = o;
    const ob = Math.max(r.right - B.right, r.bottom - B.bottom) / k; if (ob > body) { body = ob; if (ob > 1) who.push((typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase()) + ' ' + Math.round(ob)); } });
  const marks = [...page.querySelectorAll('.layout-nav, .layout-page-number')].filter(e => getComputedStyle(e).display !== 'none').map(e => {
    if (!e.classList.contains('layout-page-number')) return [e.dataset.dir || 'nav', e.getBoundingClientRect()];
    const r = document.createRange(); r.selectNodeContents(e); return ['number', r.getBoundingClientRect()]; });
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const under = new Set(), cut = new Set();
  page.querySelectorAll('.layout-bleed *, .layout-main *').forEach(e => {
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
    const rects = [], name = typeof e.className === 'string' && e.className ? e.className.split(' ')[0] : e.tagName.toLowerCase();
    e.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); rects.push(...r.getClientRects()); } });
    if (rects.length && cs.overflow !== 'visible' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) cut.add(name + ' "' + e.textContent.trim().slice(0, 16) + '"');
    const b = e.getBoundingClientRect();
    const painted = e.tagName === 'IMG' || cs.backgroundImage !== 'none' || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(cs['border' + d + 'Width']) > 0 && cs['border' + d + 'Style'] !== 'none');
    const backdrop = b.width * b.height >= 0.4 * P.width * P.height || (e.closest('.layout-bleed') && b.width >= 0.9 * P.width);
    if (painted && !backdrop && b.width && b.height) rects.push(b);
    for (const r of rects) for (const [m, box] of marks) if (hit(r, box)) under.add(m + ' <- ' + name);
  });
  const broken = [...page.querySelectorAll('img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src').split('/').pop());
  return { id: cell.id, template: page.dataset.template, past: Math.round(past), body: Math.round(body), who: who.slice(-2).join('; '),
    under: [...under].slice(0, 6).join('; '), cut: [...cut].slice(0, 6).join('; '), broken: broken.join(' ') }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": w, "height": h})
    errs, bad = [], []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("requestfailed", lambda r: errs.append("FAILED " + r.url.split("/")[-1]))
    pg.goto(url); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(1500)
    ids = pg.evaluate("[...document.querySelectorAll('.layout-deck__cell')].map(c => c.id)")
    cur = lambda: pg.evaluate(f"document.querySelector('{CUR}').id")
    pg.keyboard.press("Home")
    for i, cid in enumerate(ids):
        pg.wait_for_timeout(350)
        pg.screenshot(path=str(out / f"deck_{w}_{i + 1:02d}_{cid}.png"))
        m = pg.evaluate(MEASURE)
        line = f"{i + 1:2d} {m['id']:5s} {m['template']:12s} | past the page {m['past']}, past the content area {m['body']}" + (f" ({m['who']})" if m['who'] else "") + \
            f" | under a button or the page number: {m['under'] or 'nothing'}" + (f" | cut text: {m['cut']}" if m['cut'] else "") + (f" | pictures not loaded: {m['broken']}" if m['broken'] else "")
        print(line)
        if m['id'] != cid or m['past'] > 0 or m['body'] > allow or m['under'] or m['cut'] or m['broken']:
            bad.append(cid)
        pg.keyboard.press("ArrowRight")
    # the presses
    def step(name, ok):
        print(("ok   " if ok else "FAIL ") + name)
        if not ok: bad.append(name)
    pg.keyboard.press("Home"); step("Home shows the first page", cur() == ids[0])
    if len(ids) > 1:
        pg.click(f"{CUR} .layout-nav[data-dir=next]"); step("next button", cur() == ids[1])
        pg.click(f"{CUR} .layout-nav[data-dir=back]"); step("back button", cur() == ids[0])
        pg.click(f"{CUR} .layout-steps__item[data-go='{ids[-1]}']"); step("a step of the step bar", cur() == ids[-1])
        pg.keyboard.press("ArrowLeft"); step("arrow key back", cur() == ids[-2])
        pg.click(f"{CUR} .layout-brand"); step("the mark leads to the first page", cur() == ids[0])
        pg.goto(url + "#" + ids[1]); pg.reload(); pg.wait_for_timeout(600); step("the address opens its page", cur() == ids[1])
    for cid in ids:   # the first link inside a page's content
        pg.evaluate(f"location.hash = '{cid}'"); pg.wait_for_timeout(150)
        go = pg.query_selector(f"{CUR} .layout-body [data-go]")
        if go:
            want = go.get_attribute("data-go"); go.click(); step(f"a link inside page {cid} leads to {want}", cur() == want)
            break
    for cid in ids:   # the first picture that opens
        pg.evaluate(f"location.hash = '{cid}'"); pg.wait_for_timeout(150)
        pic = pg.query_selector(f"{CUR} .layout-picture img")
        if pic:
            pic.click(); pg.wait_for_timeout(200)
            step(f"a picture on page {cid} opens whole", pg.evaluate("(() => { const v = document.querySelector('.layout-viewer'); return !!v && !v.hidden && !!v.querySelector('img').naturalWidth; })()"))
            pg.screenshot(path=str(out / f"deck_{w}_viewer.png"))
            pg.keyboard.press("Escape"); step("Escape closes it", pg.evaluate("document.querySelector('.layout-viewer').hidden"))
            break
    for cid in ids:   # the first picture that has others to page through
        pg.evaluate(f"location.hash = '{cid}'"); pg.wait_for_timeout(150)
        pic = pg.query_selector(f"{CUR} .layout-picture[data-more] img, {CUR} .layout-picture[data-set] img")
        if pic:
            pic.click(); pg.wait_for_timeout(200)
            one = pg.evaluate("[document.querySelector('.layout-viewer img').src, document.querySelector('.layout-viewer__count').textContent]")
            pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(200)
            two = pg.evaluate("[document.querySelector('.layout-viewer img').src, document.querySelector('.layout-viewer__count').textContent]")
            step(f"on page {cid} the arrow key pages to the next picture ({one[1]} -> {two[1]})", one[0] != two[0] and one[1].startswith("1 /") and two[1].startswith("2 /"))
            pg.keyboard.press("Escape"); step("Escape returns to the page", pg.evaluate("document.querySelector('.layout-viewer').hidden") and cur() == cid)
            break
    if pictures:   # every picture of the content file reachable
        import json
        path, _, key = pictures.partition("#")
        data = json.loads((root / path).read_text(encoding="utf-8"))[key or "pictures"]
        listed = [(k, v) for k, v in (data.items() if isinstance(data, dict) else enumerate(data))]
        name = lambda s: str(s).replace("\\", "/").split("/")[-1]
        reach = set(pg.evaluate("""() => { const s = [];
          document.querySelectorAll('.layout-deck__cell .layout-picture').forEach(b => { const i = b.querySelector('img'); if (i) s.push(i.getAttribute('src'));
            try { JSON.parse(b.dataset.more || '[]').forEach(m => s.push(m.src)); } catch (e) {} });
          return s.map(x => x.split('/').pop()); }"""))
        missing = [str(k) for k, v in listed if name(v.get("file") or v.get("src")) not in reach]
        print(f"pictures reachable: {len(listed) - len(missing)} of {len(listed)}" + (f" (missing: {', '.join(missing[:8])})" if missing else ""))
        if missing: bad.append("pictures not reachable")
    print("errors:", errs)
    print("OK" if not errs and not bad else "FAIL: " + ", ".join(dict.fromkeys(bad)) + ("; script errors" if errs else ""))
    b.close()
    sys.exit(0 if not errs and not bad else 1)
