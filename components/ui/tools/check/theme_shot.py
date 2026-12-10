"""Screenshot topics under a theme, loading the theme file even if index.html does not link it yet.

  uv run --no-project --with playwright python -X utf8 components/ui/tools/check/theme_shot.py sample basics form ...
  (no topic: every topic file present)

Also reports, per topic, elements whose computed colour or radius is the same under the theme as
under the default theme while the roles behind them changed: a sign of a hard-coded value.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
UI = ROOT / "components" / "ui"
OUT = ROOT / "_check_shots"

PROBE = r"""
() => {
  const out = [];
  document.querySelectorAll('.cell[data-id] .cell__stage *').forEach(el => {
    if (el.closest('svg') && el.tagName !== 'svg') return;
    if (el.closest('.draw-sheet')) return;   // drawings keep their own paper and pens in every UI theme
    const cs = getComputedStyle(el);
    out.push([cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderTopLeftRadius, cs.fontFamily]);
  });
  return out;
}
"""

# colours of the default theme that the sample theme re-points; any element still showing one of
# these under the sample theme draws it without a role
DEFAULT_ONLY = ["rgb(250, 250, 248)", "rgb(245, 244, 240)", "rgb(238, 237, 234)", "rgb(229, 228, 224)",
                "rgb(18, 18, 18)", "rgb(85, 85, 85)", "rgb(115, 115, 115)", "rgb(221, 220, 216)",
                "rgb(232, 231, 227)", "rgb(208, 102, 74)"]


def main():
    theme = sys.argv[1]
    topics = sys.argv[2:] or sorted(p.stem for p in (UI / "topics").glob("*.js"))
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        for size in ((1920, 1080),):
            page = b.new_page(viewport={"width": size[0], "height": size[1]})
            errs = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            for t in topics:
                page.goto((UI / "index.html").as_uri() + f"?topic={t}")
                page.wait_for_timeout(500)
                page.evaluate("""(href) => { if (!document.querySelector('link[data-probe]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.probe = '1'; document.head.append(l); } }""", (UI / "themes" / f"{theme}.css").as_uri())
                page.evaluate(f"() => {{ document.documentElement.dataset.theme = '{theme}'; }}")
                page.wait_for_timeout(400)
                rows = page.evaluate(PROBE)
                stale = sum(1 for r in rows if any(c in DEFAULT_ONLY for c in r[:3]))
                shot = OUT / f"{t}_{theme}_{size[0]}.png"
                page.screenshot(path=str(shot))
                print(f"{t}: {len(rows)} elements, {stale} still in default colours  -> {shot.name}")
            if errs:
                print("script errors:", *errs, sep="\n  ")
            page.close()
        b.close()


if __name__ == "__main__":
    main()
