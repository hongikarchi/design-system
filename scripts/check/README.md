# Checks

Every check of the design system (UI, drawing, layout and templates) is here, with one entry point. Run from the repository root. They need Microsoft Edge (started with `channel="msedge"`) and Python; `uv` brings Playwright (and Pillow for `tpl_sheet.py`) without an install. Screenshots and logs go to `_check_shots/` (git-ignored).

The catalogue and the template viewer are React pages, so the checks open them served: `served.py` builds the app and starts `vite preview`, and gives each check the address. `run_all.py` does this once for the whole run and passes the address in `DESIGN_SYSTEM_URL`; a check run on its own starts its own server (a few seconds more). To check the dev server instead, set `DESIGN_SYSTEM_URL` to its address. Decks (`deck_shot.py`, `check_packed.py`) still open from disk. `npm install` must have been run.

## Everything at once

```
uv run --no-project --with playwright python -X utf8 scripts/check/run_all.py
```

It prints one line per check (`ok` or `FAIL`, the time, the check's last line) and `all passed` at the end; the full output of each check is in `_check_shots/logs/`. About five minutes. `--fast` leaves out the 1600 x 900 and dark repeats and the theme pass over every topic (about two minutes); `--only ui|drawing|layout` runs the checks of one system and the shared ones.

Before a pull request run what covers the change: `--only <system>` for one system's files; the whole run when the shared values, the catalogue (`src/lib/catalog/catalog.ts`, `catalog.css`, `src/pages/`, `src/lib/ui/ui.ts`, `behaviours.ts`) or a theme changed.

## One check at a time

```
uv run --no-project --with playwright python -X utf8 scripts/check/<script> [options]
```

| Script | What it checks | Options | Passes when |
|---|---|---|---|
| `lint_look.py` | look rules per stylesheet, UI, drawing and layout topics: side bars, thick borders, all-caps, letter spacing, gradients, extra shadows; lists every use of the point colour for a person to judge | `[topic ...]`; plain `python -X utf8` is enough | `OK` |
| `check.py` | script errors, registry mistakes (names, missing fields, unknown roles), raw values in a topic's stylesheet, samples that overflow their cell, drawing marks or texts crossing a cell edge, layout pages fitted in their cell | `--app --topic <topic \| sys:ui \| sys:drawing \| sys:layout> --size 1920x1080 --theme dark` | `OK` |
| `app_drive.py` | presses through the catalogue: tree and views, search, the right panel, values, every interactive sample, the large template view | `--size 1600x900 --theme dark` | `N of N ok`, console clean |
| `theme_shot.py` | under a theme: UI elements still in default colours, pages that did not follow (sample) or lost their paper (dark), drawing paper not white; topics of all three systems and the template viewer | `<theme> [topic ... \| templates]` | `OK` |
| `draw_shot.py` | a picture of every drawing item and each single-property variant | `<topic> [--theme dark]` | `OK` |
| `draw_props_probe.py` | every drawing item once per property value: no text or mark outside the sheet's view | | `OK` |
| `pv_fit_probe.py` | the right panel's drawing preview opens fitted with the whole mark inside; 크게 / 실제 크기 / 맞춤 work; each drawing description is one short line | `--size 1920x1080` | `OK` |
| `pv_scroll_probe.py` | a large drawing preview (A1, true size) scrolls to its top and left edges | | both edges `True` |
| `tpl_shot.py` | the template viewer (`src/pages/Templates.tsx`, `src/lib/templates/viewer.ts`): without ids the overview; with ids each template at full size. Prints how far anything leaves the page or the content area and what lies under the previous and next buttons or the page number | `W H [id[/frame] ...]` | `errors: []`, "past the page 0", "under a button or the page number: nothing"; past the content area 0 except where the layout README allows it |
| `tpl_act.py` | drives the viewer: opens a template by press, switches the frame, grid and slots, a tab inside a page, the keys, close | | every line shows its state, `errors: []` |
| `deck_shot.py` | a page made with `Layout.deck` (a run of template pages): every page shown, shot and measured (past the page, past the content area, under the buttons, cut text, pictures not loaded), then the presses: next, back, step bar, mark, address, a link inside a page, a picture opened and closed, a picture paged to its next; with `--pictures`, every picture of the content file reachable | `<page.html> [W H] [--pictures <content.json>[#key]]`, paths from the repository root | `OK` |
| `tpl_sheet.py` | puts `tpl_shot.py` screenshots side by side on one sheet | `<out> W <id>_<frame> ...` (with `--with pillow`) | |

The template ids with their frames, for `tpl_shot.py`, are listed once in `run_all.py` (`TEMPLATES`).

`deck_shot.py` is not part of `run_all.py`: the page it checks is a project's (`examples/<project>/index.html`), and a project's pictures are not in git, so it runs only on a PC that has them. Run it at 1920 x 1080 and at 1600 x 900 after a change to the page, to `src/lib/layout/deck.ts` or to a template the page uses.
