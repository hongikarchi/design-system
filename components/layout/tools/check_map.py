"""Checks design-system.map.json at the repository root: the file the code-manager skill reads to bring the design system
into another project (`design-system add <this checkout>`).
usage: python -X utf8 components/layout/tools/check_map.py
Passes when: every path the map names is there; it takes only tokens, components and fonts; and every file a page loads is
mapped (directly or inside a mapped folder): the shared values, the systems' CSS and JS, every template but the viewer,
the fonts. What the catalogue alone uses (catalog.*, index.html, tokens.js registries, topics of the layout catalogue,
tools, figma exports, READMEs) is not mapped. Ends with OK."""
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parents[3]
m = json.loads((root / "design-system.map.json").read_text(encoding="utf-8"))
bad = []
if set(m) - {"tokens", "components", "fonts"}: bad.append("kinds other than tokens, components, fonts: " + ", ".join(set(m) - {"tokens", "components", "fonts"}))
keys = [k for kind in m.values() for k in kind]
targets = [(kind, t) for kind, pairs in m.items() for t in pairs.values()]
for k in keys:
    if not (root / k).exists(): bad.append(f"mapped but not there: {k}")
if len(targets) != len(set(targets)): bad.append("two sources go to one place")
def mapped(rel):
    return any(rel == k or rel.startswith(k.rstrip("/") + "/") for k in keys)
C = root / "components"
need = [p for p in (C / "templates").glob("*.*") if p.suffix in (".js", ".css") and not p.name.startswith("index.")]
need += [p for p in (C / "layout").glob("*.*") if p.suffix in (".js", ".css") and p.name != "tokens.js"]
need += [p for p in (C / "drawing").rglob("*.*") if p.suffix in (".js", ".css") and p.name != "tokens.js"]
need += [C / "ui" / n for n in ("tokens.raw.css", "tokens.semantic.css", "ui.css", "ui.js")] + list((C / "ui" / "topics").glob("*.css"))
need += [p for p in (C / "fonts").rglob("*") if p.is_file()] + list((C / "layout" / "brand").glob("*"))
for p in need:
    rel = p.relative_to(root).as_posix()
    if not mapped(rel): bad.append(f"a file pages load is not mapped: {rel}")
print(f"{len(keys)} entries, {len(need)} files pages load, all mapped" if not bad else "\n".join(bad))
print("OK" if not bad else "FAIL")
sys.exit(1 if bad else 0)
