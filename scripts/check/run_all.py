"""Run every check of the design system once and say, per check, whether it passed.

  uv run --no-project --with playwright python -X utf8 scripts/check/run_all.py [--fast] [--only ui|drawing|layout]

--fast leaves out the 1600 x 900 and dark repeats and the full theme pass (about two minutes instead of
five). Full output of each check goes to _check_shots/logs/<name>.txt. Exit code 0 when all passed.
The catalogue and the template viewer are served: the app is built once and one `vite preview` serves it to every
check (served.py, DESIGN_SYSTEM_URL); it stops when the run ends.
"""
import argparse
import pathlib
import re
import shutil
import subprocess
import sys
import time
import os

import served

ROOT = pathlib.Path(__file__).resolve().parents[2]
CHECK = "scripts/check"
TPL = CHECK
LOGS = ROOT / "_check_shots" / "logs"
PY = ["uv", "run", "--no-project", "--with", "playwright", "python", "-X", "utf8"]
NPM = [shutil.which("npm") or "npm"]   # npm.cmd on Windows
TEMPLATES = ("cover cover/wide bleed bleed/wide statement statement/wide picture-text picture-text/wide plan-key plan-key/wide picture-row picture-row/wide "
             "terms terms/wide schedule schedule/wide work-table work-table/wide roles roles/wide profile profile/wide closing closing/wide "
             "opener building map-tiles comparison comparison/wide phases phases/wide time-axis time-axis/wide contents big-number card-grid stage-card flow picture-wall").split()


def last_ok(out):
    lines = [l for l in out.strip().splitlines() if l.strip()]
    return bool(lines) and (lines[-1].strip() == "OK" or re.match(r"^(\d+) of \1 ok$", lines[-1].strip()) is not None)


def tpl_ok(out):
    rows = [l for l in out.splitlines() if "| past the page" in l]
    return bool(rows) and "errors: []" in out and all("past the page 0" in l and "nothing" in l for l in rows)


def plan(fast, only):
    c = []
    add = lambda sys_, name, cmd, ok=last_ok: (only in (None, sys_)) and c.append((name, cmd, ok))
    add(None, "npm run check (types, tests, format, structure)", NPM + ["run", "check"], lambda o: "structure: 0 errors" in o)
    add(None, "look rules", ["python", "-X", "utf8", f"{CHECK}/lint_look.py"])
    for s in ("ui", "drawing", "layout"):
        add(s, f"cells {s} 1920", PY + [f"{CHECK}/check.py", "--app", "--topic", f"sys:{s}", "--size", "1920x1080"])
        if not fast:
            add(s, f"cells {s} 1600 dark", PY + [f"{CHECK}/check.py", "--app", "--topic", f"sys:{s}", "--size", "1600x900", "--theme", "dark"])
    add(None, "catalogue presses 1920", PY + [f"{CHECK}/app_drive.py"])
    if not fast:
        add(None, "catalogue presses 1600 dark", PY + [f"{CHECK}/app_drive.py", "--size", "1600x900", "--theme", "dark"])
    add("drawing", "drawing marks per property", PY + [f"{CHECK}/draw_props_probe.py"])
    add("drawing", "drawing preview fits", PY + [f"{CHECK}/pv_fit_probe.py"])
    add("drawing", "drawing preview scrolls", PY + [f"{CHECK}/pv_scroll_probe.py"],
        lambda o: o.count("'leftOk': True") >= 2 and o.count("'topOk': True") >= 2 and "errors: []" in o)
    add("layout", "templates 1920", PY + [f"{TPL}/tpl_shot.py", "1920", "1080"] + TEMPLATES, tpl_ok)
    if not fast:
        add("layout", "templates 1600", PY + [f"{TPL}/tpl_shot.py", "1600", "900"] + TEMPLATES, tpl_ok)
    add("layout", "template viewer presses", PY + [f"{TPL}/tpl_act.py"], lambda o: "errors: []" in o)
    add("layout", "packed deck opens alone", PY + ["scripts/pack/check_packed.py"])
    add(None, "sample theme, templates", PY + [f"{CHECK}/theme_shot.py", "sample", "templates"])
    add(None, "dark theme, templates", PY + [f"{CHECK}/theme_shot.py", "dark", "templates"])
    if not fast:
        add(None, "sample theme, every topic", PY + [f"{CHECK}/theme_shot.py", "sample"])
    return c


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fast", action="store_true")
    ap.add_argument("--only", choices=["ui", "drawing", "layout"])
    a = ap.parse_args()
    LOGS.mkdir(parents=True, exist_ok=True)
    failed = []
    t = time.time()
    server, os.environ[served.ENV] = served.start()
    print(f"ok   {'build and serve the pages':32s} {time.time() - t:5.0f}s  {os.environ[served.ENV]}", flush=True)
    try:
        run(plan(a.fast, a.only), failed)
    finally:
        served.stop(server)
    print("all passed" if not failed else f"{len(failed)} failed: " + ", ".join(failed))
    sys.exit(1 if failed else 0)


def run(checks, failed):
    for name, cmd, ok in checks:
        t = time.time()
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
        out = r.stdout + r.stderr
        (LOGS / (re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") + ".txt")).write_text(out, encoding="utf-8")
        good = r.returncode == 0 and ok(out)
        tail = next((l.strip() for l in reversed(out.strip().splitlines()) if l.strip()), "")
        print(f"{'ok  ' if good else 'FAIL'} {name:32s} {time.time() - t:5.0f}s  {tail[:90]}", flush=True)
        if not good:
            failed.append(name)


if __name__ == "__main__":
    main()
