# Checks

Every check of the design system (UI, drawing, layout and templates) and of the program is here, with one entry point. Run from the repository root, after `npm install`. They are TypeScript that Node runs directly, driving Microsoft Edge through Playwright (no browser is downloaded), or Google Chrome where Edge is not installed, as on a Mac. Pictures and logs go to `_check_shots/` (git-ignored).

**What a script checks, its options and when it passes is said in the comment at its head and nowhere else.** `plan.ts` lists the checks of the full set, each with its command and what it has to print.

## Everything at once

```
npm run check:all
```

One line per check (`ok` or `FAIL`, the time, the check's last line) and `all passed` at the end; the full output of each is in `_check_shots/logs/`. A browser that did not answer at its start is named under its check, also when the check passed. The options are at the head of `run-all.ts`. When it runs: `AGENTS.md`, "Rules".

Not in it are `deck-shot.ts`, since the pictures of a project's page are not in git (run it at 1920 x 1080 and at 1600 x 900 after a change to `examples/<project>/index.html`, to `src/lib/layout/deck.ts` or to a template the page uses), the scripts that only take pictures, and those that need a packed program, which `release.yml` runs: `packed-files.ts`, `packed-program.ts`, `packed-mac.ts`, `installed-preset.ts`, `windows-update.ts`, `mac-update.ts`, `from-released-windows.ts`, `from-released-mac.ts`; it runs `prerelease.ts` too, which asks a released program. `measure-window.ts` needs a packed program too and checks nothing: it is run by hand, to compare the start, the memory and the size of two versions.

## The checks of a change

```
npm run check:all -- --changed
```

Runs the checks that cover what differs from where the work left `origin/main`: commits, staged and unstaged edits, new files. It says first which checks it runs and for which files, and which it leaves out; with `--list` after it, it says only that.

Which path asks for which checks is one table, `COVERS` in `plan.ts`. `npm run check` is always among them; when it is the only one, no browser opens and the run does not wait for its turn. A path no row knows, and what every part stands on, ask for the full set. A new check needs a row there, or, when its page is made of components, a line in `PAGES`: which components ask for it is then read from the imports of that page.

**What a pull request no longer checks:** a change of a screen (`src/pages/`, `src/lib/screens/`) leaves out the server's own checks, the server's tests, every answer of the server, and whether values from code keep the look; the full set once before a release checks them.

## On GitHub

`.github/workflows/checks.yml` runs the same set on GitHub's Windows machines, so that no PC is held by it. A push of a branch `design-system_batch-*` runs the checks of what the branch changed; a newer push ends the older run. By hand: `gh workflow run checks.yml --ref <branch> -f set=full` (or `set=changed`). The full output of each check, and the pictures when one failed, stay with the run for five days.

- The checks are split over twelve machines, and a red one leaves the others running. The last job, `result`, lists every check of all shares, the failed ones first, and is red when any share is: go by it, or by `gh run watch --exit-status`. `npm run check:all -- --share 2/12 --list` says what a share holds.
- `shares` in `plan.ts` works out which check goes where, from the times in `SECONDS`. A new check of a minute or more needs its time there, or its share runs longer than the others. One that is the longest of all is cut in parts (`PARTS`; the check deals its list with `mine` of `part.ts`).
- A share with a check that starts the program's server builds it, or takes the one an earlier run built from the same source: `kept-server.yml` keeps that of `main`, which every branch finds.

## One run at a time

A PC runs one check at a time, whichever worktree it is started from: two beside each other are both slow and run out of time. A second `check:all`, or any single check that opens a browser, says what it waits for and its place in the line, and starts when the one before it is done. How: the head of `turn.ts`.

- A run that crashes or is stopped frees the turn at once. One that hangs gives it up after 40 minutes (`check:all`) or 15 (a single check); one check inside `check:all` is stopped after 10, with everything it started, and the next one runs.
- Another program on the turn's port (47189), which answers something else or nothing for 60 seconds, is named and passed by.
- A browser has 60 seconds to show a first page. One that does not is started once more; the second time the check fails.
- A check that ends in any way takes its browser and its preview server with it.

## Writing a check

- Wait for what the check looks at, never for a number of milliseconds (`wait.ts`): `ok` is given a question and asks it until the answer is yes, `drawn` waits for a served page, `settled` for the end of what a press set moving. `DESIGN_SYSTEM_SLOW=4 node scripts/check/<script>` runs the pages four times slower, as on a busy PC; a check that passes only on a quiet one fails there.
- What checks share: `edge.ts` (the repository root, starting the browser), `served.ts` (the catalogue and the template viewer, built and served; `DESIGN_SYSTEM_URL` names another address, such as the dev server's), `bundled.ts` (a page of components made for one check), `phone-keyboard.ts` (the keyboard that is played), `own-server.ts` (the program's server for one script).
- Its head says what it holds, with the issues it came from, how it is called and when it passes.

## Which look a check reads

`bento` is read by `bento.ts`, `key-figures.ts`, `heat-grid.ts`, `stacked-areas.ts`, `steps-and-swings.ts`, `tiles-and-seats.ts`, `dots-and-rings.ts`, `dot-figures.ts`, `step-flow.ts`, `panels.ts` and `dense-tables.ts`. These read `neobrutalism` and not `bento`: `device-parts.ts`, `device-screens.ts`, `edges-look.ts`, `figures.ts`, `in-place.ts`, `long-words.ts`, `overlays-keyboard.ts`, `panels-unasked.ts` and `phone-wide.ts` (but for its side menu). `forced-marks.ts` reads neither; with `bento` it counts the grey of a field as part of the icon in it. To try one with `bento`, run a copy of it beside it with the name changed; what it says of black edges, hard shadows and yellow does not hold for `bento`.

## Token lists

A pull request that changes a topic's stylesheet or an item's `tokens` list runs `node scripts/sync-tokens.ts` first; the rule is in `docs/ui.md`, "Checks".

## Line ends

`.gitattributes` keeps every text file LF on every PC, whatever `core.autocrlf` says, so the format and token checks see the same bytes on Windows. A checkout made before it on a PC with `core.autocrlf=true` still has CRLF files. Commit or set aside any local edits first (the second command throws away changes to tracked files; untracked and ignored files stay), then run, one line at a time in any shell:

```
git rm -rq --cached .
git reset -q --hard
```

## Pictures of templates and packed decks

The template ids with their frames, for `tpl-shot.ts`, are listed once in `plan.ts` (`TEMPLATES`).

The pack tool (`scripts/pack/pack.ts`, checked by `scripts/pack/check-packed.ts`) prepares a page's pictures with the `media-to-web` skill when no `--media` folder is given. That skill is Python: `pack.ts` starts it with `uv run` (so `uv` is needed for that case only), found at `$MEDIA_TO_WEB` or in the Claude skills folder of the PC.
