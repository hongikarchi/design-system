"""The served pages for the Playwright checks: the catalogue and the template viewer are React pages, opened through
`vite preview` (decks still open from file://).

run_all.py builds the app once, starts one preview server and passes its address to every check in the environment
variable DESIGN_SYSTEM_URL. A check run on its own finds no such variable: it then builds and starts its own server,
stopped when the check ends.

  from served import page
  page("catalog", "?topic=form")      ->  http://127.0.0.1:<port>/?topic=form
  page("templates", "#cover/wide")    ->  http://127.0.0.1:<port>/templates#cover/wide
"""
import atexit
import os
import pathlib
import socket
import subprocess
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
VITE = ["node", str(ROOT / "node_modules" / "vite" / "bin" / "vite.js")]   # node itself, so stopping it frees the port
ENV = "DESIGN_SYSTEM_URL"
PATHS = {"catalog": "/", "templates": "/templates"}


def start():
    """Build the app and start `vite preview` on a free port; returns (process, address)."""
    subprocess.run(VITE + ["build", "--logLevel", "error"], cwd=ROOT, check=True)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    proc = subprocess.Popen(VITE + ["preview", "--host", "127.0.0.1", "--port", str(port), "--strictPort"], cwd=ROOT,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    url = f"http://127.0.0.1:{port}"
    for _ in range(150):
        try:
            urllib.request.urlopen(url, timeout=1).close()
            return proc, url
        except OSError:
            if proc.poll() is not None:
                break
            time.sleep(0.2)
    stop(proc)
    raise RuntimeError("vite preview did not answer at " + url)


def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(10)
        except subprocess.TimeoutExpired:
            proc.kill()


_base = None


def base():
    global _base
    if _base is None:
        _base = os.environ.get(ENV, "").rstrip("/")
        if not _base:
            proc, _base = start()
            atexit.register(stop, proc)
    return _base


def page(name, rest=""):
    """The address of a served page ("catalog" or "templates"), with its query and hash."""
    return base() + PATHS[name] + rest
