"""Screenshot topics under a theme and report what did not follow it.

  uv run --no-project --with playwright python -X utf8 scripts/check/theme_shot.py sample [topic ...]
  uv run --no-project --with playwright python -X utf8 scripts/check/theme_shot.py dark [topic ...]
  (no topic: every topic of the three systems, then the template viewer; "templates" alone: the viewer only)

The theme file is loaded even if a page does not link it. Per topic it reports:
- UI elements whose colour is still a default-theme colour the theme re-points (a hard-coded value);
- page elements (inside .layout-page) still in a document colour under a theme that has a page block
  (sample), or a light page whose paper is not white under a theme without one (dark);
- drawing sheets whose paper is not white (paper stays white in every UI theme).
Passes when every line says 0.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
LIB = ROOT / "src" / "lib"
CATALOG = ROOT / "src" / "pages" / "catalog.html"
VIEWER = ROOT / "src" / "pages" / "templates.html"
THEMES = ROOT / "src" / "tokens" / "ui" / "themes"
OUT = ROOT / "_check_shots"

PROBE = r"""
(scope) => {
  const ui = [], page = [], sheets = [], papers = [];
  document.querySelectorAll(scope).forEach(el => {
    if (el.closest('svg') && el.tagName !== 'svg') return;
    if (el.matches('svg.draw-sheet')) { if (!el.dataset.drawTheme || el.dataset.drawTheme === 'paper') sheets.push(getComputedStyle(el).backgroundColor); return; }
    if (el.closest('.draw-sheet')) return;          // drawings keep their own paper and pens
    const cs = getComputedStyle(el), row = [cs.color, cs.backgroundColor, cs.borderTopColor];
    if (el.matches('.layout-page')) papers.push([el.dataset.mode, cs.backgroundColor]);
    (el.closest('.layout-page') ? page : ui).push(row);
  });
  return { ui, page, sheets, papers };
}
"""

# colours of the default UI theme that the sample theme re-points
DEFAULT_ONLY = ["rgb(250, 250, 248)", "rgb(245, 244, 240)", "rgb(238, 237, 234)", "rgb(229, 228, 224)",
                "rgb(18, 18, 18)", "rgb(85, 85, 85)", "rgb(115, 115, 115)", "rgb(221, 220, 216)",
                "rgb(232, 231, 227)", "rgb(208, 102, 74)"]
# colours of the document medium (src/tokens/layout/themes/document.css) that a page block re-points
DOCUMENT_ONLY = ["rgb(22, 24, 29)", "rgb(59, 64, 73)", "rgb(106, 111, 120)", "rgb(138, 143, 152)",
                 "rgb(214, 217, 222)", "rgb(227, 229, 233)", "rgb(255, 77, 26)", "rgb(246, 246, 244)",
                 "rgb(21, 18, 15)", "rgb(5, 7, 12)"]
WHITE = "rgb(255, 255, 255)"
PAGE_BLOCK = {"sample"}      # themes that carry a block for .layout-page


def judge(theme, r):
    stale_ui = sum(1 for x in r["ui"] if any(c in DEFAULT_ONLY for c in x)) if theme == "sample" else 0
    if theme in PAGE_BLOCK:
        stale_page = sum(1 for x in r["page"] if any(c in DOCUMENT_ONLY for c in x))
    else:
        stale_page = sum(1 for m, bg in r["papers"] if m == "light" and bg != WHITE)
    grey_paper = sum(1 for bg in r["sheets"] if bg not in (WHITE, "rgba(0, 0, 0, 0)"))
    return stale_ui, stale_page, grey_paper


def themed(page, theme):
    page.evaluate("""(href) => { if (!document.querySelector('link[data-probe]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.probe = '1'; document.head.append(l); } }""", (THEMES / f"{theme}.css").as_uri())
    page.evaluate(f"() => {{ document.documentElement.dataset.theme = '{theme}'; }}")
    page.wait_for_timeout(500)


def main():
    theme = sys.argv[1]
    asked = sys.argv[2:]
    with_templates = not asked or "templates" in asked
    asked = [a for a in asked if a != "templates"]
    only_templates = sys.argv[2:] == ["templates"]
    topics = [] if only_templates else asked or sorted({p.stem for d in ("ui/topics", "drawing/topics", "catalog/layout") for p in [*(LIB / d).glob("*.ts"), *(LIB / d).glob("*.js")] if p.stem != "index"})
    OUT.mkdir(exist_ok=True)
    bad = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        page = b.new_page(viewport={"width": 1920, "height": 1080})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        for t in topics:
            page.goto(CATALOG.as_uri() + f"?topic={t}")
            page.wait_for_timeout(500)
            themed(page, theme)
            r = page.evaluate(PROBE, ".cell[data-id] .cell__stage, .cell[data-id] .cell__stage *")
            s_ui, s_page, s_paper = judge(theme, r)
            bad += s_ui + s_page + s_paper
            shot = OUT / f"{t}_{theme}_1920.png"
            page.screenshot(path=str(shot))
            print(f"{t}: {len(r['ui'])} ui, {len(r['page'])} page elements | not following the theme: ui {s_ui}, pages {s_page}, drawing paper {s_paper}  -> {shot.name}")
        if with_templates:
            page.goto(VIEWER.as_uri())
            page.wait_for_timeout(800)
            themed(page, theme)
            r = page.evaluate(PROBE, ".layout-page, .layout-page *")
            s_ui, s_page, s_paper = judge(theme, r)
            bad += s_page + s_paper
            shot = OUT / f"template-viewer_{theme}_1920.png"
            page.screenshot(path=str(shot))
            print(f"templates: {len(r['papers'])} pages, {len(r['page'])} elements | not following the theme: pages {s_page}, drawing paper {s_paper}  -> {shot.name}")
        if errs:
            print("script errors:", *errs, sep="\n  ")
            bad += len(errs)
        b.close()
    print("OK" if not bad else f"{bad} problem(s)")


if __name__ == "__main__":
    main()
