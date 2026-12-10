"""Look rules that shot.py does not catch, per topic stylesheet.

  python -X utf8 components/ui/tools/check/lint_look.py [topic ...]      (no topic: every topics/*.css)

Errors: a coloured bar on one side, a border thicker than a hairline in px, all-caps text, letter
spacing other than 0 or the tracking role, a gradient, a glow, a second shadow.
Listed for a person to judge: every use of the accent (allowed only in the places README lists).
A stylesheet marked `lint: raw-values-allowed` (design styles) is skipped.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[4] / "components" / "ui" / "topics"
DRAW = ROOT.parent.parent / "drawing" / "topics"     # the drawing system's topics are linted the same way

RULES = [
    (r"border-(left|right)\s*:(?!\s*(var\(--line-hair\)|0\b|none))[^;]*\b(\d*\.?\d+)(px|rem)\s+solid\s+var\(--color-(accent|ink|cta|ok|warn|danger|info)", "a bar on one side (selection is a faint ground, never a side bar)"),
    (r"border(-[a-z]+)?\s*:\s*[12]px", "a 1px/2px border (use var(--line-hair) or var(--line-strong))"),
    (r"border-(left|right)-width\s*:\s*(?!var\(--line-hair\))", "a bar on one side"),
    (r"text-transform\s*:\s*uppercase", "all-caps text"),
    (r"letter-spacing\s*:(?!\s*(0\b|var\(--type-tracking\)|normal))", "letter spacing (only 0 or the tracking role)"),
    (r"(linear|radial|conic)-gradient\(", "a gradient (only for a sample of a foreign look, inside demo- classes)"),
    (r"text-shadow\s*:", "a glow or text shadow"),
    (r"box-shadow\s*:(?!\s*(var\(--shadow-float\)|none|(inset\s+)?-?[\d.]+(px|rem)?\s+(-?[\d.]+(px|rem)?|calc\([^)]*\))\s+0\s))", "a shadow other than the one float shadow (rings and offset lines are fine)"),
]


def lint(path):
    text = path.read_text(encoding="utf-8")
    if "lint: raw-values-allowed" in text:
        return [], []
    body = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    errs, accent = [], []
    raw = text.split("\n")
    for n, line in enumerate(body.split("\n"), 1):
        # a line reviewed by a person carries the comment /* look: ok, <reason> */
        if "look: ok" in raw[n - 1]:
            continue
        for pat, msg in RULES:
            if re.search(pat, line):
                # a gradient used only to draw a demo prop is allowed if the selector is a demo- one
                if "gradient" in msg and re.match(r"\s*\.demo-", line):
                    continue
                errs.append(f"{path.stem}.css:{n}: {msg}: {line.strip()[:100]}")
        if "--color-accent" in line or "--color-focus" in line and "outline" not in line:
            accent.append(f"{path.stem}.css:{n}: {line.strip()[:110]}")
    return errs, accent


def main():
    names = sys.argv[1:] or sorted(p.stem for p in list(ROOT.glob("*.css")) + list(DRAW.glob("*.css")))
    total = 0
    for name in names:
        errs, accent = lint(ROOT / f"{name}.css" if (ROOT / f"{name}.css").exists() else DRAW / f"{name}.css")
        for e in errs:
            print("ERROR", e)
        for a in accent:
            print("accent (judge by README list):", a)
        total += len(errs)
    print("OK" if not total else f"{total} look error(s)")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
