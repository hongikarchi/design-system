# Checks

The checks that guard the UI catalogue and the drawing system. Run them from the repository root.
They open `components/ui/index.html` in Edge through Playwright; screenshots go to `_check_shots/`
(git-ignored).

```
uv run --no-project --with playwright python -X utf8 components/ui/tools/check/<script> [options]
```

| Script | What it checks | Options |
|---|---|---|
| `lint_look.py` | look rules per stylesheet, UI and drawing topics: side bars, thick borders, all-caps, letter spacing, gradients, extra shadows; lists every use of the point colour | `[topic ...]`; runs with plain `python -X utf8` |
| `check.py` | script errors, registry mistakes (names, missing fields, unknown roles), raw values in a topic's stylesheet, samples that overflow their cell, drawing marks or texts crossing a cell edge | `--app --topic <topic \| sys:ui \| sys:drawing> --size 1920x1080 --theme dark` |
| `app_drive.py` | presses through the page: tree, views, search, panel, values, every interactive sample | `--size 1600x900 --theme dark` |
| `theme_shot.py` | elements still drawn in default colours under another theme | `<theme> [topic ...]` |
| `draw_shot.py` | a picture of every drawing item and each single-property variant | `<topic> [--theme dark]` |
| `draw_props_probe.py` | every drawing item once per property value: no text or mark outside the sheet's view | |
| `pv_fit_probe.py` | the right panel's drawing preview opens fitted with the whole mark inside; 크게 / 실제 크기 / 맞춤 work; each drawing description is one short line | `--size 1920x1080` |
| `pv_scroll_probe.py` | a large preview (A1, true size) scrolls to its top and left edges | |

Before a pull request run the ones that cover what changed: `lint_look.py` and `check.py --app` for a
topic's files; add `app_drive.py` when `catalog.js` or `catalog.css` changed; add the three drawing
probes when `components/drawing/` changed. Each prints `OK` or the problems it found.
