"""Packs a page made with the layout system (a deck: Layout.deck, or any page of templates) into one HTML file that opens
from any folder by double-click: stylesheets and scripts inlined, the fonts the page uses embedded, every picture
embedded at web weight. Names no project.

usage (from anywhere; paths as on this PC):
  uv run --no-project --with playwright python -X utf8 components/layout/tools/pack/pack.py <page.html> --out <file.html>
         [--large <px>] [--media <folder>] [--small-only]

  <page.html>  the page as it opens from disk, loading the design system by relative path
  --large      the long side of the large version of each picture, the one a picture opens on: 1600 by default (the user's
               choice, 2026-12-11: an opened picture is at most 88% of the screen, about 1700 px on a 1920 screen). The
               small version is media-to-web's own, 480. Without --media the pictures the page shows are prepared with
               the media-to-web skill (its script is found in the Claude skills folder of this PC, or at $MEDIA_TO_WEB)
               into a temporary folder, with these sizes.
  --media      a folder the media-to-web skill already wrote for the page's pictures (<name>.thumb.webp, <name>.full.webp
               and manifest.json), used as it is: --large then does not apply. Every picture the page shows is looked up
               there by its file name. A picture with no entry is embedded as it is and listed, so a forgotten run shows.
  --small-only embed only the small version of each picture: the opened view shows the small one too. For a file that
               must stay light; the size it saves is printed either way.

How: the page is opened once in Microsoft Edge (Playwright) with every page of the deck built, so that what the page's
own code computes (which pictures, which letters) is known. Then:
  - each <link rel="stylesheet"> becomes a <style>; url() in it becomes a data: address. A @font-face whose file the
    page never asked for (with every caption written out, so letters that appear only when a picture is opened count)
    is left out: the Korean font is split into a hundred small files and a page needs a few dozen.
  - each <script src> becomes an inline <script>.
  - after layout.js, a small script gives Layout.h.picture the embedded files: a picture shown in a box wider than its
    small version gets the large one as its source; every picture opens on its large one (data-full), and the others it
    pages through (more) get theirs. Other images the page writes (the office's mark) are swapped in Layout.page's html.
The page's own files are not changed. The result is checked by check_packed.py beside this file."""
import argparse, base64, json, mimetypes, os, pathlib, re, subprocess, sys, tempfile, urllib.parse
from playwright.sync_api import sync_playwright

MIME = {".woff2": "font/woff2", ".woff": "font/woff", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif"}


def data_url(path):
    mime = MIME.get(path.suffix.lower()) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def to_path(url):
    return pathlib.Path(urllib.parse.unquote(urllib.parse.urlparse(url).path.lstrip("/")))


# What the page shows, read from the built page: every picture (as the page's code wrote its address, with the widest box
# it stands in, in page px), the images outside pictures, and the font files asked for once every caption is written out.
PROBE = r"""async () => {
  const pics = {}, other = new Set();
  const note = (raw, w) => { if (!raw || raw.startsWith('data:')) return; pics[raw] = Math.max(pics[raw] || 0, w); };
  document.querySelectorAll('.layout-page').forEach(page => {
    const k = page.getBoundingClientRect().width / page.offsetWidth || 1;
    page.querySelectorAll('.layout-picture').forEach(box => {
      const img = box.querySelector('img'); if (img) note(img.getAttribute('src'), box.getBoundingClientRect().width / k);
      try { JSON.parse(box.dataset.more || '[]').forEach(m => note(m.src, 0)); } catch (e) {}
    });
  });
  document.querySelectorAll('img').forEach(img => { const raw = img.getAttribute('src'); if (raw && !img.closest('.layout-picture') && !raw.startsWith('data:')) other.add(raw); });
  /* the captions, so their letters ask for their font files too */
  const alts = [...document.querySelectorAll('img')].map(i => i.alt);
  document.querySelectorAll('.layout-picture[data-more]').forEach(b => { try { JSON.parse(b.dataset.more).forEach(m => alts.push(m.alt || '')); } catch (e) {} });
  const probe = document.createElement('div'); probe.className = 'layout-viewer__caption'; probe.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  probe.textContent = alts.join(' '); document.body.appendChild(probe);
  await document.fonts.ready; await new Promise(r => setTimeout(r, 400)); await document.fonts.ready;
  probe.remove();
  return { pics, other: [...other] };
}"""

HOOK = """<script>
/* packed (components/layout/tools/pack/pack.py): the files the page's pictures stand for, embedded */
(function () {
  var M = %s, L = window.Layout, h = L.h, picture = h.picture, page = L.page;
  function swap(p) { var m = p && p.src && M.pictures[p.src]; return m ? Object.assign({}, p, { src: m.big ? m.full : m.small, full: m.full || m.small }) : p; }
  h.picture = function (p, o) { p = swap(p); if (p && p.more) p = Object.assign({}, p, { more: p.more.map(swap) }); return picture.call(this, p, o); };
  L.page = function () { var s = page.apply(this, arguments); for (var k in M.other) s = s.split('src="' + k + '"').join('src="' + M.other[k] + '"'); return s; };
})();
</script>"""


def prepare(files, large, folder):
    """The two weights of the given pictures, made by the media-to-web skill with the large side at `large`."""
    tool = pathlib.Path(os.environ.get("MEDIA_TO_WEB") or pathlib.Path.home() / ".claude" / "skills" / "media-to-web" / "scripts" / "media_to_web.py")
    if not tool.exists(): sys.exit(f"the media-to-web skill is not on this PC ({tool}); install it, set MEDIA_TO_WEB, or give --media")
    config = folder / "media.yaml"; config.write_text(f"image:\n  full: {large}\n", encoding="utf-8")
    r = subprocess.run(["uv", "run", "--no-project", "--with", "pillow", "--with", "imageio-ffmpeg", "--with", "pyyaml", "python", "-X", "utf8",
                        str(tool), *map(str, files), "--out", str(folder), "--config", str(config)], capture_output=True, text=True, encoding="utf-8")
    if r.returncode: sys.exit("media-to-web stopped:\n" + (r.stdout + r.stderr).strip()[-1500:])
    return json.loads((folder / "manifest.json").read_text(encoding="utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("page"); ap.add_argument("--out", required=True); ap.add_argument("--media"); ap.add_argument("--small-only", action="store_true")
    ap.add_argument("--large", type=int, default=1600)
    a = ap.parse_args()
    page = pathlib.Path(a.page).resolve(); out = pathlib.Path(a.out).resolve(); base = page.parent
    media = pathlib.Path(a.media).resolve() if a.media else None
    manifest = json.loads((media / "manifest.json").read_text(encoding="utf-8")) if media else {}
    html = page.read_text(encoding="utf-8")
    scratch = tempfile.TemporaryDirectory()

    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge"); pg = b.new_page(viewport={"width": 1920, "height": 1080}); errs = []; asked = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("request", lambda r: asked.append(r.url))
        pg.goto(page.as_uri()); pg.wait_for_timeout(1200)
        seen = pg.evaluate(PROBE); b.close()
    if errs: sys.exit("the page has script errors: " + "; ".join(errs))
    used_fonts = {to_path(u).resolve() for u in asked if re.search(r"\.(woff2?|ttf|otf)$", urllib.parse.urlparse(u).path)}

    # stylesheets: url() inlined; @font-face blocks of unused files left out
    def css_inline(css_path):
        css = css_path.read_text(encoding="utf-8")
        def face(m):
            urls = re.findall(r"url\(([^)]+)\)", m.group(0))
            files = [(css_path.parent / u.strip("'\" ")).resolve() for u in urls if not u.strip("'\" ").startswith("data:")]
            return m.group(0) if any(f in used_fonts for f in files) else ""
        css = re.sub(r"@font-face\s*\{[^}]*\}\s*", face, css)
        def url(m):
            u = m.group(1).strip("'\" ")
            if u.startswith(("data:", "#", "http:", "https:")): return m.group(0)
            f = (css_path.parent / u).resolve()
            if not f.exists(): sys.exit(f"{css_path.name}: url({u}) is not there")
            return f'url("{data_url(f)}")'
        return re.sub(r"url\(([^)]+)\)", url, css)

    sizes = {"code": 0, "fonts": 0, "pictures": 0, "other images": 0}
    def link(m):
        href = re.search(r'href="([^"]+)"', m.group(0)).group(1)
        css = css_inline((base / href).resolve())
        return f"<style>/* {href} */\n{css}</style>"
    html = re.sub(r'<link\s+rel="stylesheet"\s+href="[^"]+"\s*/?>', link, html)

    if not media and seen["pics"]:
        files = sorted({(base / raw).resolve() for raw in seen["pics"]})
        missing = [str(f) for f in files if not f.exists()]
        if missing: sys.exit("a picture is not there: " + ", ".join(missing))
        media = pathlib.Path(scratch.name); manifest = prepare(files, a.large, media)
        print(f"pictures prepared with media-to-web: small 480, large {a.large}")
    pictures, other, listed = {}, {}, []
    for raw, box in seen["pics"].items():
        f = (base / raw).resolve(); row = manifest.get(f.name)
        if row and "thumb" in row["made"] and "full" in row["made"]:
            small = data_url(media / row["made"]["thumb"]["file"]); full = None if a.small_only else data_url(media / row["made"]["full"]["file"])
            big = not a.small_only and box > row["made"]["thumb"]["w"] + 1
            pictures[raw] = {"small": small, "full": full, "big": big}
            sizes["pictures"] += len(small) + len(full or "")
        else:
            if not f.exists(): sys.exit(f"a picture is not there: {raw}")
            d = data_url(f); pictures[raw] = {"small": d, "full": None, "big": False}; sizes["pictures"] += len(d)
            listed.append(f"{raw} ({f.stat().st_size / 1024:.0f} KB)")
    for raw in seen["other"]:
        f = (base / raw).resolve()
        if not f.exists(): sys.exit(f"an image is not there: {raw}")
        other[raw] = data_url(f); sizes["other images"] += len(other[raw])
    hook = HOOK % json.dumps({"pictures": pictures, "other": other}, ensure_ascii=False)

    found = []
    def script(m):
        src = m.group(1); path = (base / src).resolve(); js = path.read_text(encoding="utf-8").replace("</script", "<\\/script")
        tag = f"<script>/* {src} */\n{js}\n</script>"
        if path.name == "layout.js" and path.parent.name == "layout": found.append(src); tag += "\n" + hook
        return tag
    html = re.sub(r'<script\s+src="([^"]+)"\s*>\s*</script>', script, html)
    if not found: sys.exit("the page does not load layout/layout.js: it is not a page of the layout system")

    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(html, encoding="utf-8")
    total = out.stat().st_size
    sizes["fonts"] = sum(len(data_url(f)) for f in used_fonts if f.exists())
    sizes["code"] = total - sizes["fonts"] - sizes["pictures"] - sizes["other images"]
    print(f"packed: {out.name}, {total / 1e6:.1f} MB")
    print("  " + ", ".join(f"{k} {v / 1e6:.2f} MB" for k, v in sizes.items()))
    print(f"  {len(pictures)} pictures ({sum(1 for v in pictures.values() if v['big'])} shown large), {len(used_fonts)} font files")
    if listed: print("  embedded as they are (no media entry): " + ", ".join(listed))
    scratch.cleanup()


if __name__ == "__main__":
    main()
