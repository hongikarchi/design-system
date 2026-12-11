"""Open the catalogue page, check it, and take a screenshot.

  uv run --no-project --with playwright python scripts/check/check.py --topic feedback
  uv run --no-project --with playwright python scripts/check/check.py --topic feedback --theme dark --open toast
  uv run --no-project --with playwright python scripts/check/check.py --all --full

Checks printed: script errors, items that failed to draw, cells whose sample or caption
overflows the cell, topics that are still missing. Shots go to _check_shots/.
"""
import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
from served import page as served
OUT = ROOT / "_check_shots"

CHECK = r"""
() => {
  const out = { errors: [], overflow: [], cap: [], registry: [], count: 0, topics: UI.topics.map(t => t.id + ':' + t.items.length) };
  const known = new Set(UI.tokenGroups.flatMap(g => g.items.map(t => t.path)));
  const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  /* the view checked: a topic, a system (sys:<id>) or a group of one (grp:<system>:<group>) */
  const only = new URLSearchParams(location.search).get('topic');
  const inView = t => !only || t.id === only || (only.startsWith('sys:') && t.system === only.slice(4))
    || (only.startsWith('grp:') && only === 'grp:' + t.system + ':' + (t.group || 'parts'));
  UI.topics.filter(inView).forEach(t => t.items.forEach(it => {
    const bad = m => out.registry.push(it.id + ': ' + m);
    if (!kebab.test(it.id)) bad('id is not kebab-case');
    ['ko', 'en', 'use'].forEach(k => { if (!it[k]) bad('missing ' + k); });
    if (!(it.keywords || []).length || it.keywords.length < 3) bad('needs at least 3 keywords');
    if (!it.stage && !it.render) bad('needs stage() or render()');
    if (it.kind === 'component' && !it.render) bad('a component needs render(p)');
    if (it.kind === 'component' && !(it.tokens || []).length) bad('a component lists its tokens');
    (it.tokens || []).forEach(k => { if (!known.has(k)) bad('unknown token ' + k); });
    Object.entries(it.props || {}).forEach(([k, vals]) => { if (!kebab.test(k)) bad('property ' + k + ' is not kebab-case'); vals.forEach(v => { if (!kebab.test(v)) bad('value ' + v + ' of ' + k + ' is not kebab-case'); }); });
    Object.keys(it.diff || {}).forEach(k => { if (!UI.items.has(k)) bad('diff points at ' + k + ', which is not registered (fine if its topic is not written yet)'); });
    /* the class is the item's prefix + id, the prefix being its system's (ui-, draw-, layout-) or '' for an item whose
       id is its whole class (template-<id>, layout-card) */
    if (it.render) { try { const h = it.render(UI.defaults(it)), cls = UI.prefix(it.id) + it.id; if ((it.kind === 'component' || it.kind === 'template') && !new RegExp('class="[^"]*(?<![\\w-])' + cls + '(?![\\w-])').test(h)) bad('render() has no element with class ' + cls); } catch (e) { bad('render() threw: ' + e.message); } }
    if (it.system === 'layout' && it.prefix !== '' && !it.id.startsWith('layout-') && it.prefix !== 'layout-') bad('a layout item has the class prefix layout-');
  }));
  document.querySelectorAll('.cell[data-id]').forEach(c => {
    if (c.hidden) return;
    out.count++;
    if (c.querySelector('.cell__err')) out.errors.push(c.dataset.id);
    const cr = c.getBoundingClientRect();
    const st = c.querySelector('.cell__stage'), sr = st.getBoundingClientRect();
    let worst = 0;
    st.querySelectorAll('*').forEach(el => {
      if (el.closest("[hidden], dialog:not([open]), .ui-vh, svg") || (el.checkVisibility && !el.checkVisibility())) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
      let p = el.parentElement, clipped = false;
      while (p && p !== st) { const o = getComputedStyle(p); if (o.overflow !== 'visible' || o.overflowX !== 'visible' || o.overflowY !== 'visible') { clipped = true; break; } p = p.parentElement; }
      if (clipped) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.max(cr.left + 1 - r.left, r.right - (cr.right - 1), sr.top - 2 - r.top, r.bottom - (sr.bottom + 2));
      if (d > worst) worst = d;
    });
    if (worst > 1.5) out.overflow.push(c.dataset.id + ' ' + Math.round(worst) + 'px');
    /* no text on a drawing sheet is cut by the cell edge (the sample grounds carry no text, so any
       cut text is a mark's text, whether or not it sits inside a data-mark group) */
    /* a layout sample is a window on a page: what lies outside the window is cut on purpose */
    if (st.querySelector('.layout-stage')) { const cap0 = c.querySelector('.cell__cap'); if (cap0.scrollHeight > cap0.clientHeight + 1) out.cap.push(c.dataset.id); const pg = st.querySelector('.layout-page'); if (!pg || !(parseFloat(pg.style.getPropertyValue('--_k')) > 0)) out.errors.push(c.dataset.id + ': page not fitted'); return; }
    st.querySelectorAll('svg.draw-sheet text').forEach(tx => {
      const r = tx.getBoundingClientRect();
      if (r.width && (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5))
        out.overflow.push(c.dataset.id + ' text "' + tx.textContent.trim().slice(0, 12) + '" is cut by the cell edge');
    });
    /* a drawing mark (with its text, leader, label) lies wholly inside the cell's ground box */
    st.querySelectorAll('[data-mark]').forEach(m => {
      /* measure the visible pieces: leaf shapes and whole texts; a picture nested in the mark
         (its own svg, clipped to its box) counts as its box */
      const sheet = m.closest('svg.draw-sheet'), r = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, width: 0 };
      m.querySelectorAll('*').forEach(el => {
        if (el.closest('text') && el.tagName !== 'text') return;
        if (el.tagName !== 'text' && el.tagName !== 'svg' && el.children.length) return;
        const inner = el.closest('svg');
        let box;
        if (inner && inner !== sheet) {   /* a nested svg's own viewport, from its x, y, width, height */
          const k = inner.parentNode.getScreenCTM(), p = (x, y) => new DOMPoint(x, y).matrixTransform(k);
          const a = p(inner.x.baseVal.value, inner.y.baseVal.value), b = p(inner.x.baseVal.value + inner.width.baseVal.value, inner.y.baseVal.value + inner.height.baseVal.value);
          box = { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y), width: 1, height: 1 };
        } else box = el.getBoundingClientRect();
        if (!box.width && !box.height) return;
        r.left = Math.min(r.left, box.left); r.top = Math.min(r.top, box.top); r.right = Math.max(r.right, box.right); r.bottom = Math.max(r.bottom, box.bottom); r.width = 1;
      });
      if (r.width && (r.left < sr.left - 0.5 || r.right > sr.right + 0.5 || r.top < sr.top - 0.5 || r.bottom > sr.bottom + 0.5))
        out.overflow.push(c.dataset.id + ' mark crosses the cell edge by ' + Math.round(Math.max(sr.left - r.left, r.right - sr.right, sr.top - r.top, r.bottom - sr.bottom)) + 'px');
    });
    const cap = c.querySelector('.cell__cap');
    if (cap.scrollHeight > cap.clientHeight + 1) out.cap.push(c.dataset.id);
    const name = c.querySelector('.cell__pick');
    if (name.scrollWidth > name.clientWidth + 1) out.cap.push(c.dataset.id + ' (name)');
  });
  return out;
}
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--topic", default="")
    ap.add_argument("--theme", default="")
    ap.add_argument("--open", default="")
    ap.add_argument("--q", default="")
    ap.add_argument("--dock", action="store_true")
    ap.add_argument("--size", default="1600x900")
    ap.add_argument("--full", action="store_true", help="capture the whole page, not one window")
    ap.add_argument("--all", action="store_true", help="no topic filter")
    ap.add_argument("--out", default="")
    ap.add_argument("--app", action="store_true", help="open the real page (the served catalogue, src/pages/Catalog.tsx) instead of the test sheet")
    a = ap.parse_args()

    w, h = (int(x) for x in a.size.split("x"))
    q = []
    if a.topic and not a.all:
        q.append(f"topic={a.topic}")
    if a.theme:
        q.append(f"theme={a.theme}")
    if a.open:
        q.append(f"open={a.open}")
    if a.q:
        q.append(f"q={a.q}")
    if a.dock:
        q.append("dock=1")
    url = served("catalog", "?" + "&".join(q) if q else "")
    name = (a.out or "_".join(x for x in [a.topic or "all", a.theme, a.open, str(w)] if x)).replace(":", "-")   # no ':' in a Windows file name
    OUT.mkdir(exist_ok=True)

    problems = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge")
        page = b.new_page(viewport={"width": w, "height": h})
        logs = []
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.goto(url)
        page.wait_for_timeout(700)
        res = page.evaluate(CHECK)
        missing = [l for l in logs if "ERR_FILE_NOT_FOUND" in l]
        real = [l for l in logs if "ERR_FILE_NOT_FOUND" not in l]
        print(f"cells shown: {res['count']}   topics loaded: {len(res['topics'])}  ({', '.join(res['topics'])})")
        if missing:
            print(f"topic files not there yet: {len(missing)}")
        css = []
        if a.topic:
            import re
            drawing = ROOT / "src" / "lib" / "drawing"
            layout = ROOT / "src" / "lib" / "layout"
            files = []
            if a.topic.startswith("sys:"):
                sid = a.topic[4:]
                ids = [t.split(":")[0] for t in res["topics"]]
                sys_of = page.evaluate("Object.fromEntries(UI.topics.map(t => [t.id, t.system]))")
                ids = [t for t in ids if sys_of.get(t) == sid]
                if sid == "layout":
                    files += [layout / n for n in LAYOUT_SYSTEM_CSS]
            else:
                ids = [a.topic]
            for t in ids:
                for cand in (ROOT / "src" / "lib" / "ui" / "topics" / f"{t}.css", drawing / "topics" / f"{t}.css"):
                    if cand.exists():
                        files.append(cand)
                        break
                files += [layout / n for n in LAYOUT_CSS.get(t, []) if (layout / n) not in files]
            for f in files:
                css += check_css(f, drawing, layout)
        for label, items in (("script messages", real), ("failed to draw", res["errors"]), ("registry", res["registry"]), ("stylesheet", css), ("sample overflows its cell", res["overflow"]), ("caption overflows", res["cap"])):
            if items:
                problems += len(items)
                print(f"{label} ({len(items)}):")
                for i in items:
                    print("   ", i)
        shot = OUT / f"{name}.png"
        page.screenshot(path=str(shot), full_page=a.full)
        print("shot:", shot)
        b.close()
    print("OK" if not problems else f"{problems} problem(s)")
    return 1 if problems else 0


# the layout system's own stylesheets, checked for a layout topic (the topic files have no stylesheet of their own)
LAYOUT_CSS = {"page-frame": ["layout.css"], "type-roles": ["layout.css"], "furniture": ["layout.css"],
              "page-parts": ["parts.css", "schedule.css"], "a3-parts": ["parts.a3.css"], "deck-parts": ["parts.deck.css"]}
LAYOUT_SYSTEM_CSS = ["layout.css", "parts.css", "parts.a3.css", "parts.deck.css", "schedule.css"]
# a px length in a layout stylesheet is fine when a comment on its line or over its section says where it comes from
SOURCE = r"\[A\]|\[B\]|DESIGN\.md|build\.py|perform_pages|tokens\.yaml|by eye|\bpages? \d|:\d+|#[a-zA-Z]|deck|source"


def check_css(f, drawing, layout):
    import re
    out = []
    text = f.read_text(encoding="utf-8")
    if "lint: raw-values-allowed" in text:
        return out
    is_layout = layout in f.parents
    is_drawing = drawing in f.parents
    sem = ROOT / "src" / "tokens" / "ui" / "tokens.semantic.css"
    roles = set(re.findall(r"^\s*(--[a-z][a-z0-9-]*)\s*:", sem.read_text(encoding="utf-8"), flags=re.M))
    roles |= set(re.findall(r"(--_[a-z0-9-]+)", text))
    # drawing roles (tokens.draw.css, draw.css) and layout roles (tokens.semantic.css there) are roles too; their raw level is not
    for extra in (ROOT / "src" / "tokens" / "drawing" / "tokens.draw.css", drawing / "draw.css", ROOT / "src" / "tokens" / "layout" / "tokens.semantic.css"):
        roles |= {r for r in re.findall(r"(--[a-z][a-z0-9-]*)\s*:", extra.read_text(encoding="utf-8")) if not r.startswith("--raw-")}
    raw_lines = text.split("\n")
    # the first comment of a layout stylesheet may name the source of the whole file (schedule.css: "Source: [A] ...")
    m0 = re.match(r"\s*/\*(.*?)\*/", text, flags=re.S)
    file_head = m0.group(1) if m0 else ""
    body = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    where = f"{f.parent.name}/{f.name}"
    # for each line, the text of the comment nearest above it (or on it)
    last_comment, comment_at = "", []
    in_c, buf = False, ""
    for line in raw_lines:
        seg = line
        if in_c or "/*" in seg:
            buf += seg + " "
            in_c = "*/" not in seg.split("/*")[-1] if "/*" in seg else "*/" not in seg
            if not in_c:
                last_comment, buf = buf, ""
        comment_at.append(last_comment + (" " + line if "/*" in line else ""))
    for n, line in enumerate(body.split("\n"), 1):
        if re.search(r"#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", line):
            out.append(f"{where}:{n}: raw colour: {line.strip()[:90]}")
        for v in re.findall(r"var\((--[a-z][a-z0-9-]*)", line):
            if v not in roles:
                out.append(f"{where}:{n}: unknown role {v}: {line.strip()[:70]}")
        if not is_layout and re.search(r"font-size:\s*(0\.[0-5]\d*rem|0\.6[0-7]\d*rem|[0-9]px|10px)", line):
            out.append(f"{where}:{n}: type smaller than the small role: {line.strip()[:90]}")
        if is_drawing and re.search(r"var\(--color-", line):
            out.append(f"{where}:{n}: UI colour role in a drawing (paper stays white; use draw/*): {line.strip()[:80]}")
        if re.search(r"var\(--raw-", line):
            out.append(f"{where}:{n}: level 1 token: {line.strip()[:90]}")
        if any(float(v) > 2 and v != "999" for v in re.findall(r"(\d*\.?\d+)px\b", line)):
            if not is_layout:
                out.append(f"{where}:{n}: px size (use rem or a role): {line.strip()[:90]}")
            elif not re.search(SOURCE, comment_at[n - 1]) and not re.search(SOURCE, file_head):
                out.append(f"{where}:{n}: px length without a source comment: {line.strip()[:90]}")
    return out



if __name__ == "__main__":
    sys.exit(main())
