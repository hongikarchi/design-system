"""Drives the template viewer: open by press, frame switch, grid, slots, a press inside a page, keys, close."""
import pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]   # the repository
from served import page as served
url = served("templates")
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1600, "height": 900})
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.goto(url); pg.wait_for_timeout(900)
    st = lambda: pg.evaluate("(() => { const o = document.getElementById('open'), pgE = o.querySelector('.layout-page'); return o.hidden ? 'closed' : pgE.dataset.template + '/' + pgE.dataset.frame + ' show=' + (pgE.dataset.show || '-') + ' slots=' + o.querySelectorAll('.layout-overlay__slot').length + ' hash=' + location.hash })()")
    print("items", pg.locator(".tv-item").count(), "| pages in overview", pg.locator("#tv .layout-page").count(), "| pages inside their item", pg.locator(".tv-item .layout-page").count())
    pg.click('.tv-item[data-id="picture-row"]'); pg.wait_for_timeout(300); print("press thumbnail ->", st())
    pg.click('.tv-bar [data-frame="wide"]'); pg.wait_for_timeout(300); print("press 16:9 ->", st())
    pg.click('.tv-bar [data-show="grid"]'); pg.click('.tv-bar [data-show="slots"]'); pg.wait_for_timeout(300); print("grid + slots ->", st())
    (root / "_check_shots").mkdir(exist_ok=True)
    pg.screenshot(path=str(root / "_check_shots/tpl_1600_picture-row_wide_slots.png"))
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(300); print("key right ->", st())
    pg.keyboard.press("f"); pg.wait_for_timeout(300); print("key f ->", st())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200); print("Esc ->", st())
    pg.click('.tv-item[data-id="stage-card"]'); pg.wait_for_timeout(300)
    tabs = pg.locator("#open .layout-page .layout-tabs button, #open .layout-page [role=tab]")
    n = tabs.count(); before = pg.evaluate("document.querySelector('#open .layout-page').innerText.slice(0, 400)")
    if n > 1: tabs.nth(1).click(); pg.wait_for_timeout(300)
    after = pg.evaluate("document.querySelector('#open .layout-page').innerText.slice(0, 400)")
    print("stage-card tabs", n, "| a press on the second tab changed the card:", before != after, "|", st())
    pg.click(".tv-close"); pg.wait_for_timeout(200); print("close ->", st())
    pg.focus('.tv-item[data-id="cover"]'); pg.keyboard.press("Enter"); pg.wait_for_timeout(300); print("Enter on thumbnail ->", st())
    print("errors:", errs)
    b.close()
