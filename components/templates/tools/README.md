# Checks of the templates

Run from the repository's root. They need Python with Playwright and Pillow, and Microsoft Edge (the scripts start it with `channel="msedge"`); `uv` brings the two packages without an install:

```
uv run --no-project --with playwright python components/templates/tools/tpl_shot.py 1920 1080 <id or id/frame> ...
uv run --no-project --with playwright python components/templates/tools/tpl_act.py
uv run --no-project --with pillow python components/templates/tools/tpl_sheet.py <out> 1920 <id>_<frame> ...
```

| Script | What it does | Passes when |
|---|---|---|
| `tpl_shot.py` | Opens the viewer; without ids shoots the overview, with ids opens each template at full size and shoots it. For each it prints how far anything leaves the page or the content area, and what lies under the previous and next buttons or the page number. | `errors: []`; "past the page 0"; "under a button or the page number: nothing". Past the content area is 0 except where the layout README allows it (the 16:9 line under a page, legend and side panel). |
| `tpl_act.py` | Drives the viewer: opens a template by press, switches the frame, shows grid and slots, presses a tab inside a page, uses the keys, closes. | Every line shows the state it names and `errors: []`. |
| `tpl_sheet.py` | Puts screenshots of `tpl_shot.py` side by side on one sheet, for looking at many at once. | |

Run `tpl_shot.py` for every template in both frames, at 1920 x 1080 and at 1600 x 900, after any change to `../../layout/` or to a template. All ids with their frames:

```
cover cover/wide bleed bleed/wide picture-text picture-text/wide plan-key plan-key/wide picture-row picture-row/wide terms terms/wide schedule schedule/wide work-table work-table/wide roles roles/wide profile profile/wide closing closing/wide opener building map-tiles comparison phases time-axis contents big-number card-grid stage-card flow picture-wall
```

Screenshots go to `_check_shots/` at the repository's root, which git ignores.
