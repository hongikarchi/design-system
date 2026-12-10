"""Picture every drawing item of a topic: the default, then each single-property variant, each at
the size of a catalogue cell's well, plus the page itself with the topic open.

  uv run --no-project --with playwright python -X utf8 components/ui/tools/check/draw_shot.py <topic> [--theme dark] [--zoom 2]

Writes _check_shots/draw_<topic>[_<theme>].png (variant sheet) and _check_shots/draw_<topic>_page[_<theme>].png.
Fails on script errors or a variant that throws.
"""
import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
PAGE = ROOT / "components" / "ui" / "index.html"
OUT = ROOT / "_check_shots"

SHEET = r"""
(topic) => {
  const t = UI.topics.find(x => x.id === topic);
  if (!t) return { error: 'no topic ' + topic };
  const host = document.createElement('div');
  host.id = 'drawshot';
  host.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--color-ground);padding:16px;font:12px/1.3 var(--font-sans);color:var(--color-ink)';
  const errors = [];
  let html = '';
  t.items.forEach(it => {
    const d = UI.defaults(it), list = [{}];
    Object.entries(it.props || {}).forEach(([k, vals]) => vals.slice(1).forEach(v => list.push({ [k]: v })));
    html += `<h3 style="margin:12px 0 6px;font-size:13px">${it.ko} · ${it.id}</h3><div style="display:flex;flex-wrap:wrap;gap:8px">`;
    list.forEach(ch => {
      let body = '';
      UI.draw.zoomNow = 0;   // cells fit the view whole, as the catalogue does
      try { body = it.render ? it.render({ ...d, ...ch }) : (it.stage ? it.stage(d) : ''); }
      catch (e) { errors.push(it.id + ' ' + JSON.stringify(ch) + ': ' + e.message); }
      const label = Object.keys(ch).length ? Object.entries(ch).map(([k, v]) => k + '=' + v).join(' ') : 'default';
      html += `<figure style="margin:0;width:${it.wide ? 535 : 264}px"><div class="cell__stage" style="height:184px;width:100%;display:block;position:relative;overflow:hidden;border-radius:6px;padding:0">${body}</div><figcaption style="margin-top:3px;color:var(--color-ink-3)">${label}</figcaption></figure>`;
    });
    html += '</div>';
  });
  UI.draw.zoomNow = 0;
  host.innerHTML = html;
  document.body.append(host);
  return { errors, h: host.scrollHeight };
}
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("topic")
    ap.add_argument("--theme", default="")
    ap.add_argument("--zoom", type=float, default=2)
    a = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    suffix = f"_{a.theme}" if a.theme else ""
    q = f"?topic={a.topic}" + (f"&theme={a.theme}" if a.theme else "")
    problems = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        page = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=a.zoom)
        logs = []
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") and "ERR_FILE_NOT_FOUND" not in m.text else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.goto(PAGE.as_uri() + q)
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT / f"draw_{a.topic}_page{suffix}.png"))
        res = page.evaluate(SHEET, a.topic)
        if res.get("error"):
            print(res["error"]); return 1
        page.set_viewport_size({"width": 1920, "height": min(max(res["h"] + 40, 400), 6000)})
        page.wait_for_timeout(200)
        shot = OUT / f"draw_{a.topic}{suffix}.png"
        page.screenshot(path=str(shot), full_page=True)
        for e in res["errors"] + logs:
            print("PROBLEM", e); problems += 1
        print("shot:", shot)
        print("page:", OUT / f"draw_{a.topic}_page{suffix}.png")
        b.close()
    print("OK" if not problems else f"{problems} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
