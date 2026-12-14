# Checks

Every check of the design system (UI, drawing, layout and templates) is here, with one entry point. Run from the repository root. They are TypeScript that Node runs directly (Node 22.18 or newer), driving Microsoft Edge through Playwright for Node (`channel: 'msedge'`, so no browser is downloaded), or Google Chrome (`channel: 'chrome'`) where Edge is not installed, as on a Mac; `npm install` must have been run. Screenshots and logs go to `_check_shots/` (git-ignored). `edge.ts` holds what they share (the repository root, starting the browser, calling a browser-side function kept as text).

The catalogue and the template viewer are React pages, so the checks open them served: `served.ts` builds the app and starts `vite preview`, and gives each check the address. `run-all.ts` does this once for the whole run and passes the address in `DESIGN_SYSTEM_URL`; a check run on its own starts its own server (a few seconds more). Vite allows one preview server per project, so a single check run while `run-all.ts` is running should be given `DESIGN_SYSTEM_URL`. To check the dev server instead, set `DESIGN_SYSTEM_URL` to its address. Decks (`deck-shot.ts`, `check-packed.ts`) still open from disk.

## Everything at once

```
npm run check:all
```

It prints one line per check (`ok` or `FAIL`, the time, the check's last line) and `all passed` at the end; the full output of each check is in `_check_shots/logs/`. About four and a half minutes. `npm run check:all -- --fast` leaves out the 1600 x 900 and dark repeats and the theme pass over every topic (about two minutes); `-- --only ui|drawing|layout` runs the checks of one system and the shared ones.

Before a pull request run what covers the change: `--only <system>` for one system's files; the whole run when the shared values, the catalogue (`src/lib/catalog/catalog.ts`, `catalog.css`, `src/pages/`, `src/lib/ui/ui.ts`, `behaviours.ts`) or a theme changed.

## Token lists

A pull request that changes a topic's stylesheet or an item's `tokens` list runs `node scripts/sync-tokens.ts` first; the rule is in `docs/ui.md`, "Checks".

## Line ends

`.gitattributes` keeps every text file LF on every PC, whatever `core.autocrlf` says, so the format and token checks see the same bytes on Windows. A checkout made before it on a PC with `core.autocrlf=true` still has CRLF files. Commit or set aside any local edits first (the second command throws away changes to tracked files; untracked and ignored files stay), then run, one line at a time in any shell:

```
git rm -rq --cached .
git reset -q --hard
```

## One check at a time

```
node scripts/check/<script> [options]
```

| Script | What it checks | Options | Passes when |
|---|---|---|---|
| `lint-look.ts` | look rules per stylesheet, UI, drawing and layout topics: side bars, thick borders, all-caps, letter spacing, gradients, extra shadows; lists every use of the point colour for a person to judge | `[topic ...]`; no browser | `OK` |
| `check.ts` | script errors, registry mistakes (names, missing fields, unknown roles), raw values in a topic's stylesheet, samples that overflow their cell, drawing marks or texts crossing a cell edge, layout pages fitted in their cell | `--app --topic <topic \| sys:ui \| sys:drawing \| sys:layout> --size 1920x1080 --theme dark` | `OK` |
| `app-drive.ts` | presses through the catalogue: tree and views, search, the right panel, values, every interactive sample, the large template view | `--size 1600x900 --theme dark` | `N of N ok`, console clean |
| `program-drive.ts` | presses through the program on the catalogue (ADR-008): choosing a project and leaving it, 개요, a part added, deleted and refused, values collected, previewed and written, search over values; the chooser inside the window at 1600, 1280 and 390, and the columns as drawers at 390; the columns' edges: drag, keys, limits, remembered after a reload; the theme menu offers light and dark | | `N of N ok`, console clean |
| `touch-targets.ts` | at phone width under a finger (a coarse pointer), every tap target of a UI part reaches `--size-hit-touch` both ways on its own hit area (ui.css, "touch"), or meets the next target, and no neighbour takes taps from its visible box; targets that wait for a decision are listed in its `WAITING` | `--width 390 --list --no-rule` | `OK` |
| `theme-shot.ts` | under a theme: UI elements still in default colours, pages that did not follow (sample) or lost their paper (dark), drawing paper not white; topics of all three systems and the template viewer | `<theme> [topic ... \| templates]` | `OK` |
| `frame-sticky.ts` | the app frame's screen with a sticky header first in it, in the PC form at 1440 and the phone form at 390, with and without a top bar: the header stands at the screen's top before and after scrolling, edge to edge, and the next part follows a role gap below | | `OK` |
| `touch-fields.ts` | under a finger (a phone with touch, so `pointer: coarse`), every field one types into in a UI item (its defaults, each single-prop variant, its stage) is set at `--type-input-touch` (16px) or more, since iOS Safari zooms into a smaller field; disabled and read-only fields are left out | | `OK` |
| `draw-shot.ts` | a picture of every drawing item and each single-property variant | `<topic> [--theme dark]` | `OK` |
| `draw-props-probe.ts` | every drawing item once per property value: no text or mark outside the sheet's view | | `OK` |
| `pv-fit-probe.ts` | the right panel's drawing preview opens fitted with the whole mark inside; 크게 / 실제 크기 / 맞춤 work; each drawing description is one short line | `--size 1920x1080` | `OK` |
| `pv-scroll-probe.ts` | a large drawing preview (A1, true size) scrolls to its top and left edges | | both edges `true` |
| `tpl-shot.ts` | the template viewer (`src/pages/Templates.tsx`, `src/pages/template-viewer.ts`): without ids the overview; with ids each template at full size. Prints how far anything leaves the page or the content area and what lies under the previous and next buttons or the page number | `W H [id[/frame] ...]` | `errors: []`, "past the page 0", "under a button or the page number: nothing"; past the content area 0 except where the layout README allows it |
| `tpl-act.ts` | drives the viewer: opens a template by press, switches the frame, grid and slots, a tab inside a page, the keys, close | | every line shows its state, `errors: []` |
| `deck-shot.ts` | a page made with `Layout.deck` (a run of template pages): every page shown, shot and measured (past the page, past the content area, under the buttons, cut text, pictures not loaded), then the presses: next, back, step bar, mark, address, a link inside a page, a picture opened and closed, a picture paged to its next; with `--pictures`, every picture of the content file reachable | `<page.html> [W H] [--pictures <content.json>[#key]]`, paths from the repository root | `OK` |
| `tpl-sheet.ts` | puts `tpl-shot.ts` screenshots side by side on one sheet (laid out and shot in Edge) | `<out> W <id>_<frame> ...` | |

The template ids with their frames, for `tpl-shot.ts`, are listed once in `run-all.ts` (`TEMPLATES`).

`deck-shot.ts` is not part of `run-all.ts`: the page it checks is a project's (`examples/<project>/index.html`), and a project's pictures are not in git, so it runs only on a PC that has them. Run it at 1920 x 1080 and at 1600 x 900 after a change to the page, to `src/lib/layout/deck.ts` or to a template the page uses.

The pack tool (`scripts/pack/pack.ts`, checked by `scripts/pack/check-packed.ts`, which `run-all.ts` runs on `sample-deck.html`) prepares a page's pictures with the `media-to-web` skill when no `--media` folder is given. That skill is Python: `pack.ts` starts it as a separate process with `uv run` (so `uv` is needed for that case only), found at `$MEDIA_TO_WEB` or in the Claude skills folder of the PC.
