"""Preview scroll: sheet-frame on A1 (and true size) overflows the preview; scrolled fully left and
up, the sheet's left and top edges must be inside the preview box."""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
PAGE = ROOT / "components" / "ui" / "index.html"
OUT = ROOT / "_check_shots"

def edges(page):
    page.evaluate("const pv = document.querySelector('#pv'); pv.scrollLeft = 0; pv.scrollTop = 0;")
    page.wait_for_timeout(150)
    return page.evaluate("""() => { const pv = document.querySelector('#pv').getBoundingClientRect(),
      s = document.querySelector('#pv svg.draw-sheet').getBoundingClientRect();
      return { leftOk: s.left >= pv.left - 0.5, topOk: s.top >= pv.top - 0.5, sheetW: Math.round(s.width), pvW: Math.round(pv.width), st: Math.round(s.top), pt: Math.round(pv.top), sh: Math.round(s.height), ph: Math.round(pv.height), kids: [...document.querySelector('#pv').children].map(k => k.tagName + '.' + k.getAttribute('class')).join(' '), cs: getComputedStyle(document.querySelector('#pv')).cssText.length, pi: getComputedStyle(document.querySelector('#pv')).placeItems, disp: getComputedStyle(document.querySelector('#pv')).display }; }""")

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    page = b.new_page(viewport={"width": 1600, "height": 900})
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(PAGE.as_uri() + "?visit=link&topic=frames")
    page.wait_for_timeout(600)
    page.evaluate("UI.goto('sheet-frame')")
    page.wait_for_timeout(300)
    sel = page.locator("#insp select[data-prop='paper'], #insp [data-prop='paper'] [data-value='a1']").first
    if sel.evaluate("e => e.tagName") == "SELECT":
        sel.select_option("a1")
    else:
        sel.click()
    page.wait_for_timeout(300)
    page.click('#pvZoom [data-value="big"]')
    page.wait_for_timeout(300)
    print("a1:", edges(page))
    page.screenshot(path=str(OUT / "pv_a1_1600.png"))
    page.click('#pvZoom [data-value="actual"]')
    page.wait_for_timeout(300)
    print("a1 true size:", edges(page))
    print("errors:", errs)
    b.close()
