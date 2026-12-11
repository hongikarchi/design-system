"""Checks a page packed by pack.py: packs it, copies the one file alone into an empty folder elsewhere, opens it from
there and presses through it.
usage: uv run --no-project --with playwright python -X utf8 components/layout/tools/pack/check_packed.py <page.html> [W H]
       [--media <folder>] [--small-only]
Without a page it checks sample-deck.html beside this file (no pictures of a project, so it runs on any PC).
Passes when: no script error; no request that is not a data: address (nothing outside the file is asked for); every
page shown with every picture loaded; the next button turns the page; a picture with others opens, pages to the next
on the arrow key and closes on Escape. Ends with OK; the packed file and a shot of each page go to _check_shots/."""
import sys, shutil, subprocess, tempfile, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
root = here.parents[3]   # the repository
out = root / "_check_shots"; out.mkdir(exist_ok=True)
args = sys.argv[1:]
nums = [x for x in args if x.isdigit()]
w, h = (int(nums[0]), int(nums[1])) if len(nums) > 1 else (1920, 1080)
args = [x for x in args if not x.isdigit()]
page = pathlib.Path(args[0]) if args and not args[0].startswith("--") else here / "sample-deck.html"
opts = [x for x in args if x != str(page) and x != args[0]] if args and not args[0].startswith("--") else args
packed = out / f"packed_{page.parent.name}_{page.stem}.html"
r = subprocess.run([sys.executable, "-X", "utf8", str(here / "pack.py"), str(page), "--out", str(packed), *opts], capture_output=True, text=True, encoding="utf-8")
print(r.stdout.strip())
if r.returncode:
    print(r.stderr.strip()); print("FAIL: pack.py stopped"); sys.exit(1)

bad = []
with tempfile.TemporaryDirectory() as tmp:
    alone = pathlib.Path(tmp) / "packed.html"; shutil.copy(packed, alone)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge"); pg = b.new_page(viewport={"width": w, "height": h})
        errs, asked = [], []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.on("request", lambda q: asked.append(q.url) if not q.url.startswith("data:") and q.url != alone.as_uri() and not q.url.startswith(alone.as_uri() + "#") else None)
        pg.goto(alone.as_uri()); pg.wait_for_timeout(1500)
        ids = pg.evaluate("[...document.querySelectorAll('.layout-deck__cell')].map(c => c.id)")
        if not ids: bad.append("no page of a deck")
        for i, cid in enumerate(ids):
            pg.evaluate(f"location.hash = '{cid}'"); pg.wait_for_timeout(200)
            broken = pg.evaluate("[...document.querySelectorAll('.layout-deck__cell[data-state=current] img')].filter(i => !i.complete || !i.naturalWidth).length")
            if broken: bad.append(f"page {cid}: {broken} pictures not loaded")
            pg.screenshot(path=str(out / f"packed_{w}_{i + 1:02d}_{cid}.png"))
        fonts = pg.evaluate("[...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))]")
        print(f"{len(ids)} pages, fonts loaded: {', '.join(fonts) or 'none'}")
        if not fonts: bad.append("no font loaded")
        if ids:
            pg.evaluate(f"location.hash = '{ids[0]}'"); pg.wait_for_timeout(150)
            nxt = pg.query_selector(".layout-deck__cell[data-state=current] .layout-nav[data-dir=next]")
            if nxt and len(ids) > 1:
                nxt.click(); pg.wait_for_timeout(150)
                ok = pg.evaluate("location.hash") == "#" + ids[1]; print(("ok  " if ok else "BAD ") + " the next button turns the page")
                if not ok: bad.append("next button")
            for cid in ids:
                pg.evaluate(f"location.hash = '{cid}'"); pg.wait_for_timeout(150)
                pic = pg.query_selector(".layout-deck__cell[data-state=current] .layout-picture[data-more] img, .layout-deck__cell[data-state=current] .layout-picture[data-set] img")
                if not pic: continue
                pic.click(); pg.wait_for_timeout(250)
                one = pg.evaluate("[document.querySelector('.layout-viewer img').src.slice(0, 40), document.querySelector('.layout-viewer__count').textContent, document.querySelector('.layout-viewer img').naturalWidth]")
                pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(250)
                two = pg.evaluate("[document.querySelector('.layout-viewer__count').textContent, document.querySelector('.layout-viewer img').naturalWidth]")
                ok = one[0].startswith("data:") and one[2] > 0 and two[1] > 0 and one[1].startswith("1 /") and two[0].startswith("2 /")
                print(("ok  " if ok else "BAD ") + f" on page {cid} a picture opens from the file and pages ({one[1]} -> {two[0]})")
                if not ok: bad.append("opened picture")
                pg.screenshot(path=str(out / f"packed_{w}_viewer.png"))
                pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
                if not pg.evaluate("document.querySelector('.layout-viewer').hidden"): bad.append("Escape")
                break
        b.close()
if asked: bad.append(f"{len(asked)} requests outside the file: " + ", ".join(sorted(set(u.split('/')[-1] for u in asked)))[:300])
print(f"packed file: {packed.stat().st_size / 1e6:.1f} MB, requests outside it: {len(asked)}")
print("errors:", errs)
print("OK" if not errs and not bad else "FAIL: " + "; ".join(bad))
sys.exit(0 if not errs and not bad else 1)
