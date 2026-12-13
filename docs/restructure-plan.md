# Restructure plan: design-system by the code-manager rules (issue #22)

Status: **approved by the user on 2026-12-11** (issue #22). One pull request per step, branch `design-system_restructure-<n>` from the latest `main`. Done so far is listed under "Progress" at the end.

Decided (user, 2026-12-11, issue #22): option 1.
- Templates, the layout and drawing runtime and the UI parts become TypeScript modules: the same logic, with the IIFE globals turned into ES modules with types. They are framework-free and live in `src/lib/`, so the web template's one-`.tsx`-per-component rule does not apply. CSS stays CSS.
- No React components now. The ones Project Manager uses come later, as thin wrappers.
- `examples/shw` is not moved.
- The pack tool's default for large pictures is a long side of 1600 px.

## The table

Sizes are lines today. "Rewritten as TS" means the same logic: `(function (root) { ... })(window)` becomes `export`, the globals (`Layout`, `UI`) become imports, and the public shapes get types (template, slots, page options, item, token). Nothing is re-designed.

| From | To | What happens | Size | Risk |
|---|---|---|---|---|
| `components/fonts/` (fonts.css, 3 families, licences, README) | `public/fonts/` | moved as is (fonts.css's relative `url()`s travel with it) | 4.0 MB, 131 files | low |
| `components/layout/brand/*.png` | `public/images/brand/` | moved as is | 2 files | low |
| `components/ui/tokens.raw.css`, `tokens.semantic.css`, `themes/` | `src/tokens/ui/` | moved as is | 319 | low |
| `components/layout/tokens.raw.css`, `tokens.semantic.css`, `themes/document.css` | `src/tokens/layout/` | moved as is | 282 | low |
| `components/drawing/tokens.draw.css` | `src/tokens/drawing/` | moved as is | 160 | low |
| `components/ui/tokens.js`, `drawing/tokens.js`, `layout/tokens.js` (role registries) | `src/tokens/tokens.ts` (one file, three exported groups); the scaffold's `tokens.css` becomes the one `@import` entry of the value files | rewritten as TS, merged | 282 | low |
| `components/layout/layout.js`, `schedule.js`, `lane-graph.js`, `deck.js`, `overlay.js` | `src/lib/layout/*.ts` | rewritten as TS with types; adds `Layout.media`, the hook the pack tool uses today by patching `h.picture` and `Layout.page` | 728 | medium: every template and the deck depend on it |
| `components/layout/*.css` (layout, parts, parts.a3, parts.deck, schedule, lane-graph, deck) | `src/lib/layout/` beside their modules | moved as is | 717 | low |
| `components/templates/<id>.js` (25) | `src/lib/templates/<id>.ts`, and `src/lib/templates/index.ts` registers them all | rewritten as TS: `Layout.template({...})` becomes `export default {...} satisfies Template` | 857 | low, mechanical |
| `components/templates/<id>.css` (25) | `src/lib/templates/<id>.css` | moved as is | 372 | low |
| `components/templates/index.html`, `index.js`, `index.css` (the template viewer) | `src/pages/Templates.tsx`, a thin shell over `src/lib/templates/viewer.ts` (since #39 `src/pages/template-viewer.ts`) | split: the viewer logic rewritten as TS, the page as a React page | 190 | medium: `tpl_shot.py` and `tpl_act.py` drive it |
| `components/drawing/draw.js`, `topics/*.js` | `src/lib/drawing/*.ts` | rewritten as TS | 1,116 | medium: `UI.draw` is used by the layout helpers |
| `components/drawing/*.css`, `topics/*.css` | `src/lib/drawing/` | moved as is | 786 | low |
| `components/ui/ui.js` (registry, icons, behaviours) | `src/lib/ui/ui.ts`, `icons.ts`, `behaviours.ts` | split and rewritten as TS | 460 | medium |
| `components/ui/ui.css` | `src/lib/ui/ui.css` | moved as is | 156 | low |
| `components/ui/topics/<topic>.js` (31) | `src/lib/ui/topics/<topic>.ts` | rewritten as TS: each `UI.topic({...})` becomes an exported definition | 8,786 | medium by size, low per file: mostly samples and words |
| `components/ui/topics/<topic>.css` (31) | `src/lib/ui/topics/<topic>.css` | moved as is | 4,623 | low |
| `components/ui/LICENSES/lucide.txt` | `src/lib/ui/LICENSES/` | moved as is | 1 file | low |
| `components/ui/catalog.js`, `catalog.css`, `index.html` (the catalogue) | `src/pages/Catalog.tsx`, a thin shell over `src/lib/catalog/catalog.ts` and `catalog.css`; `index.html` and `src/main.tsx` from the web template | split; logic rewritten as TS | 1,260 | high: 86 presses of `app_drive.py`; it opens by a double-click launcher file (decision 3) |
| `components/layout/topics/*.js` (layout catalogue topics) | `src/lib/catalog/layout/*.ts` | rewritten as TS | 708 | medium |
| `components/ui/catalog.json`, `plan.json`, `tools/plan-drafts.json` | `src/lib/catalog/` | moved as is (data the tools write and read) | 3 files | low |
| `components/ui/figma/*.json` (11 exports) | `public/figma/`, `variables_<mode>.json` renamed `variables-<mode>.json` (the naming rule; `figma-to-html` takes any name) | moved and renamed | 1.7 MB | low; the Figma tab (#4) must hear of the new place and names |
| `components/ui/tools/*.mjs` (export-catalog, export-figma-variables, import-icons, sync-plan, sync-tokens) | `scripts/*.ts`, run by Node 24 directly (type stripping) | rewritten as TS; the vm-evaluation of the registry becomes plain imports | 385 | medium: exports must give the same JSON |
| `components/ui/tools/check/*.py` (13 checks, run_all) | `scripts/check/` | moved, the page addresses changed (see Checks); language: decision below | 1,202 | medium |
| `components/layout/tools/pack/` | `scripts/pack/` | moved; default large side 1600 px; finds `Layout` in the bundle | 275 | low |
| `components/*/README.md` (ui, layout, drawing) | `docs/ui.md`, `docs/layout.md`, `docs/drawing.md` | moved, paths in them corrected | 662 | low |
| `components/fonts/README.md` | `public/fonts/README.md` | moved with the fonts | small | low |
| `CLAUDE.md` | `AGENTS.md` (the content); `CLAUDE.md` becomes the scaffold's one-line import | renamed and split | 45 | low |
| none | `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vite-lib.config.ts`, `index.html`, `src/main.tsx`, `structure.json`, `scripts/check-structure.mjs`, `docs/DESIGN.md`, `SPEC.md`, `PLAN.md`, `adr/`, `SKILLS.md`, `.prettierrc.json` | added by `code-manager init --template web --add`; placeholders the system replaces are not added (`src/components/button/`) | new | low |
| none | `public/lib/design-system.js` | added: the browser build of `src/lib` (below), tracked, with a check that it matches the sources | about 60 KB | medium: a generated file in git |
| `docs/making-a-page.md`, root `README.md`, `.gitignore` | same | paths corrected; `.gitignore` gets `.scratch/` | 195 + 40 | low |
| `examples/shw/` | stays | not moved; two lines change, see "Decks" | 3,343 | low |
| `paseo.json`, `.worktreeinclude` | stay | none | | |

## Decks without a build step

A browser cannot load `.ts`, and does not load ES modules from a page opened by double-click (`file://`). So a deck cannot import `src/lib` directly.

- The plan: `npm run build:lib` (Vite, library mode, IIFE format, `vite-lib.config.ts`) writes `public/lib/design-system.js`.
  - It holds every module of `src/lib` and sets `window.Layout` and `window.UI` as today.
  - Decided in step 5: the one file carries the UI system too (registry, behaviour, the 31 topics) and the drawing system, so a deck gets `UI` as the catalogue does. One file is what a deck and a project load, and the drawing marks of the layout helpers need the UI registry anyway. The cost: the file grows from about 100 KB to about 850 KB (unminified), which a packed deck carries inline, and the UI behaviour listens on every deck's document (`data-open`, `data-close`, `data-toast`, `data-snackbar`, `data-toggle`, `a[href="#"]`, `dialog.ui-layer`). If a deck's size matters later, the UI topics can move to a second file that only the catalogue loads.
  - It is tracked, so a deck, and a project that takes the system, need no build.
  - `npm run check:lib` builds into a temporary folder and fails when the tracked file differs from it.
- The React app imports the same modules (`import { page } from "../lib/layout/layout"`), so one source serves both.
- A deck loads three things:
  - `public/fonts/fonts.css`;
  - the CSS it uses, from `src/tokens/` and `src/lib/` (as today, file by file);
  - `public/lib/design-system.js`, in place of today's list of scripts.
- The alternative is to leave the build out of git: a deck would then open only after `npm run build:lib` on that PC. Not proposed.

**`examples/shw`** keeps opening with these changes:
- the load list in its `index.html`: the fonts from `../../public/fonts/`, the CSS from `../../src/tokens/` and `../../src/lib/`, and one script, `../../public/lib/design-system.js`;
- the brand path in its `index.js`: `../../public/images/brand/`.

Nothing else changes in it.

**The pack tool** needs:
- to find the bundle as the script that defines `Layout`, instead of `layout/layout.js`;
- to give the embedded pictures through `Layout.media`, instead of patching `h.picture` and `Layout.page`. Patching would miss calls that the ES modules make by direct import.

## Order of the moves

Each step is one pull request that leaves every check passing.

| Step | What | Checks after it |
|---|---|---|
| 0 | Pack tool: large side 1600 by default (it runs `media-to-web` with that config when no `--media` is given); `.scratch/` into `.gitignore` | `check_packed.py`, deck check of the example |
| 1 | Scaffold: `code-manager init --template web --add`, `structure.json` (web part), `npm install`; `CLAUDE.md` to `AGENTS.md`; nothing of the system moved | `run_all.py` unchanged; `npm run check` (types pass on the scaffold) |
| 2 | Pure moves with `git mv`: fonts, brand, value CSS, every `.js` and `.css` into its new folder **as `.js`**, the two pages to `src/pages/catalog.html` and `templates.html` as plain pages. Every load list and every check's path corrected in the same commit. Still opens by double-click | `run_all.py`, deck check; the structure check shows `.js` warnings only |
| 3 | Layout and drawing runtime to TS, and the browser build. The plain pages load `public/lib/design-system.js` in place of those scripts; the rest are still `.js` | `run_all.py`, deck check, `check_packed.py`, `check:lib` |
| 4 | Templates to TS (25 files), into the bundle | same |
| 5 | `ui.js` and the 31 UI topics to TS. Files are independent, so up to three helpers can take a third each | same |
| 6 | Catalogue and template viewer to React pages (`npm run dev`). The checks open them through `vite preview`, started once by `run_all.py`, instead of `file://` | `run_all.py` against the served pages; `app_drive.py` 86 presses |
| 7 | Tools to `scripts/` (TS for the `.mjs`); Python checks per the decision below; the Figma exports to `public/figma/` with the new names | exports give the same JSON (diff), `run_all.py` |
| 8 | `prettier --write` over `src`, `scripts`, `tests`: one mechanical commit, then `lint_look.py` is checked against the multi-line CSS | `npm run check`, `run_all.py` |
| 9 | Docs: system READMEs to `docs/`, paths in every doc; `docs/DESIGN.md` says where the design system is | link check by `git grep components/` returning nothing |
| 10 | Take it into an empty web project with `design-system add` and run its checks. Record what still fails | its `npm run check` |

## What checks change

| Check | Change |
|---|---|
| All Playwright checks | The page path in each script. From step 6 they open a served address: `run_all.py` starts `vite preview` once and passes its URL. One helper replaces the thirteen `PAGE = ...index.html` lines |
| `tpl_shot.py`, `tpl_act.py` | The viewer is a React page from step 6. The presses stay the same |
| `deck_shot.py`, `check_packed.py` | Unchanged except paths; decks still open from `file://` |
| New | `npm run check` (types, tests, prettier, structure) and `npm run check:lib`, both in `run_all.py` |
| `lint_look.py` | Reads CSS from `src/lib` and `src/tokens`; it must hold after prettier splits rules over lines (step 8) |

## Time

About 16 to 22 hours of agent work in ten pull requests, plus the full check set (5 minutes) on each.

| Steps | Time | Note |
|---|---|---|
| 5 | about 5 h | can run as three helpers in parallel |
| 3, 4 | about 6 h together | |
| 6 | about 3 h | |
| All the others | 1 h or less each | |
| Python checks rewritten in TypeScript, if chosen | add 4 to 6 h | |

## Where the code-manager rules would fail, and how each was settled

In this repository after the move:

1. `examples/` is a root folder the web template does not allow (`strictRoot`). Meanwhile: state `examples` under `rules.rootFolders` of the part in `structure.json`, with the reason "leaves for its own project" (the user's call), until it moves out.
2. Python tools in `scripts/`. The rule is that a tool is in the language of the part it serves, and none of Python's three reasons fits: Playwright exists for Node with the same Edge channel. **Decision for the user:**
   - (a) rewrite the checks in TypeScript (4 to 6 h; the recommendation, in step 7 or after it);
   - (b) keep Python under a decision record naming it an off-table choice.
   - **Decided (user, issue #22): (a).** Done in step 7 (checks): no Python is left in `scripts/`.
3. `public/lib/design-system.js` is a generated file in git. The checker may not flag it; the code-manager rules say built output stays out of git. Recorded as a decision (ADR) with the reason: decks open without a build.

In an empty web project that takes the system:

4. `design-system add` placed files only under `src/tokens`, `src/components` and `public/fonts`, so the modules landed under `src/components/` and failed the unit rule there. **Settled by AccountSwitch #157:** the map has `lib`, `images` and `public` kinds, and `design-system.map.json` at this repository's root uses them (#43). A project takes the modules, the mark and the bundle through `design-system add`; nothing is copied by hand ("Step 10, fourth run").
5. Prettier in that project checked the brought files with its own settings. **Settled by AccountSwitch #157:** `design-system add` writes the places the map fills into the project's `.prettierignore`, so the project keeps its own `.prettierrc.json` ("Step 10, fourth run").

## Decisions (user, 2026-12-11, issue #22)

1. **Order: the import path first.** Steps 0 to 4, then 10, in a first run. Steps 5 to 9 in a second run.
2. **The browser build is tracked:** `public/lib/design-system.js` stays in git, with an ADR giving the reason (decks open without a build step), and `check:lib` guards it.
3. **The catalogue (step 6) opens by a double-click launcher file** in the repository, not only by `npm run dev`.
4. **`examples/` stays at the root** until it moves to the new deck project, as an exception in `structure.json` `rules.rootFolders` with a one-line reason.
5. **The language of the check tools: TypeScript** (decided by the user before step 7, issue #22; done in step 7 (checks)). Until then they stayed Python: moved only as far as steps 0 to 4 needed, and kept running.

Between steps 2 and 4 every page keeps opening as before: the catalogue by double-click, the template viewer, and `examples/shw`. A step that changes where decks load from changes `examples/shw` and the pack tool in the same pull request.

The Figma trial (#4) has an unmerged change to `export-figma-variables.mjs` and three new `variables_document*.json`. Step 2 moves and renames those. After it merges, the coordinator is told the new paths, and that tab re-applies its change there.

## Progress

| Step | Pull request | What moved |
|---|---|---|
| 0 | #23 | nothing moved: pack default 1600 px, this plan, `.scratch/` ignored |
| 1 | #24 | nothing of the system moved: the web scaffold (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/pages/Home.tsx`, placeholder `src/tokens`, `tests/`, `structure.json`, `scripts/check-structure.mjs`, `docs/` set, `SKILLS.md`); `CLAUDE.md` to `AGENTS.md`; `npm run check` in `run_all.py`; `components/` a temporary exception until step 2 |
| 2 | #26 | every file of `components/` with `git mv`, unchanged but for paths: fonts to `public/fonts/`, brand to `public/images/brand/`, value CSS and the `tokens.js` registries to `src/tokens/{ui,layout,drawing}/`, the systems and templates to `src/lib/{ui,layout,drawing,templates}/`, the catalogue to `src/pages/catalog.html` with `src/lib/catalog/` (logic, data, the layout catalogue topics), the template viewer to `src/pages/templates.*`, Figma exports to `public/figma/` (`variables-*.json`), tools to `scripts/`, `scripts/check/`, `scripts/pack/`, the system READMEs to `docs/ui.md`, `layout.md`, `drawing.md`. `.prettierignore` keeps the moved files out of the format check until step 8 |
| 3 | #27 | the layout runtime to TypeScript: `src/lib/layout/{layout,schedule,lane-graph,deck,overlay}.ts` (same logic, types for a template, its slots, a page and the furniture; `Layout.media` added for the pack tool). The browser build `public/lib/design-system.js` (`npm run build:lib`, `vite-lib.config.ts`, entry `src/lib/browser.ts`) replaces the five scripts on every page, the example and the pack fixture included; `npm run check:lib` guards it (ADR-002). The pack tool finds the build and sets `Layout.media`. **Deviation:** the drawing runtime (`draw.js`) waits for step 5: it writes into the UI registry (`UI.draw`), which converts there, and decks load without the UI system. The catalogue exports are byte-for-byte unchanged |
| 4 | #28 | the 24 page templates to TypeScript: `src/lib/templates/<id>.ts` (`export const <name> = {...} satisfies Template`, with small interfaces for each template's slot items) and `index.ts`, which registers them in the catalogue's order; all in the browser build, so pages load no template script, only the templates' CSS. The catalogue exports are byte-for-byte unchanged. `AGENTS.md` says the repository is public (since 2026-12-11) and adds the rule on public text |
| 5 | #30 | the UI system to TypeScript: `ui.js` split into `src/lib/ui/ui.ts` (registry, markup helpers, the shared types `Topic`, `Item`, `Props`, `El`, `UiApi`), `icons.ts` and `behaviours.ts`; the 31 topics to `src/lib/ui/topics/<topic>.ts` (`export const <name>: Topic = {...}`) and `index.ts`, which registers them in the catalogue's order after loading `behaviours.ts`. The drawing runtime deferred from step 3: `src/lib/drawing/draw.ts` (with `DrawApi`, the type of `UI.draw`) and the five topics with their `index.ts`. All in the browser build (see "Decks without a build step"): the catalogue and the template viewer load no UI or drawing script any more, only their CSS; the three `tokens.js` registries load after the build, in the order ui, drawing, layout. The catalogue exports are byte-for-byte unchanged. Tools follow the new files: `theme_shot.py` finds topics as `.ts`, `sync-tokens.mjs` reads and writes `.ts` topics, `import-icons.mjs` writes `icons.ts`. **Deviations:** the `empty` topic sorts its token lists by an order written in the file (the same lists as before): it read the order from the token registry when it loaded, and the registry now loads after the build; its export is named `emptyTopic`, as `empty` is a helper inside it. The lane graph marks a hollow mark with `data-hollow` instead of `data-open`, which the UI behaviour reads as a dialog to open and which now listens on decks too. The catalogue's `note` still names `src/lib/ui/topics/*.js`, so that the export stays the same; step 7 rewrites the tools and the note |
| 6 | #32 | the catalogue and the template viewer as React pages, served by `npm run dev` (`src/main.tsx` picks the page by path: `/templates` the viewer, any other the catalogue; each page is loaded on its own so only its stylesheets apply). `src/pages/Catalog.tsx` renders the regions and calls `startCatalog()` of `src/lib/catalog/catalog.ts` (the old `catalog.js`, typed); `src/pages/Templates.tsx` calls `startViewer()` of `src/lib/templates/viewer.ts` (with `viewer.css`). Each page imports one stylesheet list (`src/pages/catalog.css`, `templates.css`: the old `<link>`s as `@import`s, in the same order); the fonts are linked in `index.html`. `src/lib/catalog/registry.ts` registers what the catalogue shows (the browser build's modules, the three `tokens.js`, the layout catalogue topics, now `src/lib/catalog/layout/*.ts` with `index.ts`). `scripts/export-catalog.ts` bundles that module with Vite in memory and runs it as before; the exports are byte-for-byte unchanged. Decision 3: `open-catalog.cmd` at the root (allowed in `structure.json`) installs the packages once and starts the dev server with the catalogue open. The checks open the served pages through `scripts/check/served.py`: `run_all.py` builds and starts `vite preview` once (`DESIGN_SYSTEM_URL`), a single check starts its own; `theme_shot.py` adds a theme as a style element. `src/pages/Home.tsx` and its test gave way to `route.test.ts`. **Deviations:** the note in `components.json` still names `scripts/export-catalog.mjs`, so that the export stays the same; the layout catalogue keeps the brand paths `../../public/images/brand/` in its samples (they are in the export), and the catalogue page points them at `/images/brand/` when it starts (`setBrandDir`); the scaffold's placeholder `src/tokens/tokens.css` is no longer imported by `src/main.tsx` (its roles would clash with the UI roles) |
| 7 (tools) | #31 | the Node tools to TypeScript that Node runs directly (type stripping, so `engines` is now Node 22.18 or newer): `scripts/{check-lib,export-figma-variables,import-icons,sync-plan,sync-tokens}.ts`, same logic with types. `tsconfig.node.json` (Node types, `erasableSyntaxOnly`) type-checks them with `vite.config.ts` and `vite-lib.config.ts` as part of `npm run typecheck`; `@types/node` added. `tsconfig.json` keeps only `src` and `tests`, so Node's types (its `setTimeout`) stay out of the browser code. Every output is byte-for-byte unchanged: the 13 `public/figma/variables*.json`, `plan.json`, the topics' `tokens` lists (also after emptying every list and letting old and new tool rewrite them), `icons.ts` (old and new tool on the same lucide package). `sync-tokens.ts` reads a layout catalogue topic as `src/lib/catalog/layout/<topic>.ts` where step 6 has converted it (`index.ts` and `sample.ts` are not topics), otherwise as `.js`; tried on a copy with every topic renamed to `.ts`: the same rewrites. `import-icons` keeps reading the lucide files as text with `new Function` on the array literal: importing them would run the package. **Deviations:** `export-catalog.mjs` waits for step 6, which changes the catalogue. The note in `plan.json` and the comments in `src/lib/catalog/layout/*.js` still name `tools/sync-*.mjs`, because those files belong to step 6; `sync-plan.ts` writes the note unchanged |
| 7 (tokens) | #33 | the three role registries `src/tokens/{ui,drawing,layout}/tokens.js` to one `src/tokens/tokens.ts` that exports `ui`, `drawing` and `layout` (`TokenGroup[]`, with the types `TokenGroup` and `TokenRole`; `ui.ts` takes its `TokenGroup` from there), same data in the same order. `src/lib/catalog/registry.ts` imports them and registers them with `UI.tokens` in the order ui, drawing, layout, after the modules (nothing reads them while loading). `scripts/export-figma-variables.ts` and `scripts/sync-tokens.ts` import them instead of reading the files with a regular expression; `tsconfig.node.json` allows the `.ts` import. The scaffold's placeholder goes: `src/tokens/tokens.css` is now the one `@import` list of the value files, and `tokens.test.ts` checks that it imports every value file and that every role is declared in one. Every output is byte-for-byte unchanged: `catalog.json`, `components.json`, the 13 `public/figma/variables*.json`, `public/lib/design-system.js`, the topics' `tokens` lists (also after emptying every list and letting the old and the new `sync-tokens` rewrite them). **Deviations:** the catalogue, the template viewer and the decks keep listing the value files one by one, in their own order among the systems' CSS, so nothing they load changes; `tokens.css` is the entry for a new page. The `note` in `catalog.json` still names `tokens.js` and `export-catalog.mjs`, so that the export stays the same. The `empty` topic keeps its written order of roles |
| 7 (checks) | #34 | the Python check and pack tools to TypeScript that Node runs directly, with Playwright for Node (`playwright` 1.66.0, the version the Python runs used) on the same Edge channel: `scripts/check/{run-all,served,check,app-drive,deck-shot,draw-props-probe,draw-shot,lint-look,pv-fit-probe,pv-scroll-probe,theme-shot,tpl-act,tpl-sheet,tpl-shot}.ts`, `scripts/pack/{pack,check-packed}.ts`, and `scripts/check/edge.ts` (the root, starting Edge, calling a browser-side function kept as text). Same presses, waits, assertions, screenshots and printed lines; the browser-side code is the same text (`draw-shot` writes its page's template strings as joined strings). The full set is `npm run check:all` (about 4.5 minutes). Old and new sets were run on the same commit: every item passes in both, and the logs are the same line for line except Python's way of printing a list or `True` (now JSON and `true`; `run-all.ts` reads `"leftOk":true` for the preview scroll); the 86 catalogue presses at both sizes, the template presses and both template runs are identical. `examples/shw` deck check: the same failures in both (pictures absent on this PC), the same page lines, `42 of 42` pictures reachable. The packed sample deck is byte-identical but for the name in its hook comment (`pack.ts`). `pack.ts` still starts the Python `media-to-web` skill with `uv run` when no `--media` is given. `tpl-sheet.ts` lays its sheet out in Edge instead of Pillow. `tsconfig.node.json` covers `scripts/check` and `scripts/pack` (`allowImportingTsExtensions`). **Deviation:** the comment in `src/lib/layout/layout.ts` still names `scripts/pack/pack.py`; `src/lib` belonged to another tab at the time |
| 8 | #36 | nothing moved: `npm run format` over `src`, `scripts`, `tests` and the root files in one mechanical commit (172 files), then the follow-ups in their own commits. `.prettierignore` keeps only what must stay as it is: `catalog.json` and `plan.json` (written by `export-catalog.ts` and `sync-plan.ts`; Prettier would fold their arrays) and the value files `src/tokens/{ui,layout,drawing}/` (`export-figma-variables.ts` reads them as text: formatted, the dark and sample modes came out with the default values, because the selectors it looks for changed their quote marks, and pen widths such as `0.30` became `0.3`; they stay as they were; since #38 they are formatted too). `lint-look.ts` reads a stylesheet declaration by declaration instead of line by line; with every `look: ok` removed, the old check on the old CSS and the new check on the old and on the formatted CSS find the same 13 errors (the old check on the formatted CSS finds 25). `sync-tokens.ts` and `import-icons.ts` write their files in Prettier's form; emptying every `tokens` list and letting the old tool (then Prettier) and the new one rewrite them gives the same files. `layout.css` needed a second Prettier pass (its first was not stable). `public/lib/design-system.js` rebuilt (only quotes around keys changed). Comments that named removed `.js`, `.py` and `.mjs` files name the `.ts` ones (`layout.ts` names `pack.ts`). The notes in the exports name `export-catalog.ts`, the three systems' topics and `src/tokens/tokens.ts`: `catalog.json`, `components.json` and the browser build differ in that note line only; the 13 `public/figma/variables*.json` are byte-for-byte unchanged. `import-icons.ts` was not run (the lucide package is not installed on this PC) |
| 9 | #35 | nothing moved: the Markdown files name the files and commands as they are now. `docs/ui.md`, `docs/layout.md` and `docs/drawing.md` give repository paths instead of the paths relative to their old folders; `docs/ui.md` loses a repeated block and points to `scripts/check/README.md` for the checks instead of listing them again; `docs/DESIGN.md` says where the design system is; `docs/making-a-page.md` says what a project can take until #157; `AGENTS.md` names `npm run check:all` and about four and a half minutes; `README.md` points to `AGENTS.md`, counts 24 templates and no longer calls the repository private. Left on purpose: this plan's table, its Progress rows and "Time", the ADRs and `docs/figma-round-trip.md` (records of their time); `src/components/` where it names the web template's folder; the `.py` names of the office's skills. **Deviations:** stale names in code comments and generated notes are left for a code change: `src/lib/layout/layout.ts` (`pack.py`), `scripts/pack/sample-deck.html` (`check_packed.py`), `scripts/export-figma-variables.ts` (`figma/variables.json`), the `note` of `catalog.json`, `components.json` and `ui.ts` (`export-catalog.mjs`, `topics/*.js`, `tokens.js`); `docs/layout.md` still says the brand marks are tracked because the repository is private, which is the user's call |
| 10 | #29 | nothing moved: the trial below, recorded |
| 10 again | #37 | nothing moved: the trial repeated after steps 5 to 9 ("Step 10 again"); `docs/layout.md` gives the true reason the office's mark is tracked |
| 10, third run | #42 | nothing moved: the trial after #38 and #39 ("Step 10, third run") |
| 10, fourth run | #43 | nothing moved: `design-system.map.json` at the root (allowed in `structure.json`), and the trial after AccountSwitch #157 ("Step 10, fourth run") |

## Step 10: the empty web project trial (2026-12-11)

Done in a temporary folder outside the repository, from `main` after step 4.

1. `git init app`, `node "<code-manager>/scripts/code-manager.mjs" init app --template web --lang ko`, `npm install`.
2. `design-system add "<this checkout>" --map <draft map>`, with the draft map below. It is kept out of the repository until #157 lets a map send modules to `src/lib`. 204 files came in.

   ```json
   { "tokens": { "src/tokens/ui": "ui", "src/tokens/layout": "layout", "src/tokens/drawing/tokens.draw.css": "drawing/tokens.draw.css" },
     "components": { "src/lib/layout": "design-system/layout", "src/lib/templates": "design-system/templates" },
     "fonts": { "public/fonts": "." } }
   ```

3. A React page imported the value CSS, the layout and template CSS, `Layout` from `layout/layout.ts` and the templates' `index.ts`. It showed the `statement` and `schedule` pages with `Layout.page`, `Layout.fit` and `Layout.ready`.

| Check of the new project | Result |
|---|---|
| `tsc --noEmit` (strict, the brought TypeScript included) | passes |
| `npm test` | passes |
| `npm run build` | passes |
| The page in a browser (`vite preview`) | both templates shown, the fonts and roles applied; one 404, the browser asking for a favicon |
| `prettier --check` | **fails**: 67 brought files are not in Prettier's form yet. Step 8 formats them here, and they then come in formatted |
| Structure check | **1 error**: `src/components/design-system/` has no `DesignSystem.tsx` (the unit rule). The map has no `lib` kind to send modules to `src/lib` (AccountSwitch #157). Warnings: the `tokens.js` registries came with the folder mapping (a map naming the CSS files one by one leaves them out); the scaffold's own `public/fonts/.gitkeep` |

What remains for the second run:
- steps 5 (the UI and drawing systems to TypeScript), 6 (the catalogue and the template viewer as React pages, with a double-click launcher), 7 (tools; the language of the checks decided first), 8 (Prettier), 9 (doc paths);
- the map file in this repository once #157 adds a `lib` kind (and `images`);
- then this trial again, expected to pass whole.

## Step 10 again (after steps 5-9)

Done on 2026-12-11 in a temporary folder outside the repository (deleted afterwards), from `main` after #36, the same way as above: `git init`, `code-manager init --template web --lang ko`, `npm install`, this repository's `.prettierrc.json` (item 5), then `design-system add`. The page imported the value CSS, the layout and template CSS, `Layout` and the templates' `index.ts`, and showed `statement` and `schedule` with `Layout.page`, `Layout.fit` and `Layout.ready`.

What changed in the draft map, because of steps 5 to 7: the UI and drawing systems are modules now, so `src/lib/ui` and `src/lib/drawing` go to `design-system/ui` and `design-system/drawing`; the three `tokens.js` registries are one `src/tokens/tokens.ts`, mapped with `tokens.css` and `tokens.test.ts` (both replace the scaffold's placeholders; the scaffold's own test does not fit the system's `tokens.ts`). 288 files came in.

```json
{ "tokens": { "src/tokens/ui": "ui", "src/tokens/layout": "layout", "src/tokens/drawing/tokens.draw.css": "drawing/tokens.draw.css",
              "src/tokens/tokens.ts": "tokens.ts", "src/tokens/tokens.css": "tokens.css", "src/tokens/tokens.test.ts": "tokens.test.ts" },
  "components": { "src/lib/ui": "design-system/ui", "src/lib/drawing": "design-system/drawing",
                  "src/lib/layout": "design-system/layout", "src/lib/templates": "design-system/templates" },
  "fonts": { "public/fonts": "." } }
```

### The modules route (the map above)

| Check of the new project | Result | Cause of a failure | Waits on |
|---|---|---|---|
| `tsc --noEmit` | **fails**, 3 errors | `ui.ts` imports `../../tokens/tokens`: under `src/components/design-system/` the modules sit one folder deeper than under `src/lib/`, so the path misses `src/tokens` (and a parameter typed from it becomes an implicit `any`) | AccountSwitch #157 (a `lib` kind keeps `src/lib/ui` at `src/lib/ui`) |
| | | `viewer.ts` imports `../browser`: the template viewer, a page of this repository, lives in `src/lib/templates/` and comes with the folder; `browser.ts` does not | this repository (the viewer is not part of the system; move it out of `src/lib/templates/`). Done in #39: `src/pages/template-viewer.ts` and `.css`, beside `Templates.tsx` |
| | | With both worked around by hand (path fixed, viewer left out), `tsc` passes | |
| `npm test` | passes (the system's `tokens.test.ts` included) | | |
| `npm run build` | passes | | |
| The page in a browser (`vite preview`) | both templates shown, the fonts and roles applied, no failed request (the fonts linked in `index.html` by hand) | | |
| `prettier --check` | **fails**: 7 brought files | the value files `src/tokens/{ui,layout,drawing}/` are kept out of Prettier on purpose (step 8: `export-figma-variables.ts` reads them as text) | this repository (make the export read formatted CSS, then format them). Done in #38: the export reads any layout, 15 declarations keep their number text with `prettier-ignore`, the value files are formatted |
| Structure check | **1 error**: `src/components/design-system/` has no `DesignSystem.tsx` (the unit rule). Warning: the scaffold's `public/fonts/.gitkeep` | no `lib` kind to send modules to `src/lib` | AccountSwitch #157 |

### The bundle-only route (item 4)

`design-system add` with only the `tokens` and `fonts` of the map above (144 files). A map with a `lib` kind is refused ("takes only tokens, components, fonts"), so `public/lib/design-system.js` and the CSS of the layout and the two templates were copied into `public/lib/` by hand and linked in `index.html`; the page used `window.Layout`, typed by three lines of its own (the bundle ships no types).

| Check of the new project | Result | Cause of a failure | Waits on |
|---|---|---|---|
| `tsc --noEmit` | passes | | |
| `npm test` | passes | | |
| `npm run build` | passes (`public/lib/` copied as it is) | | |
| The page in a browser (`vite preview`) | both templates shown, `Layout` and `UI` on `window`, no failed request | | |
| `prettier --check` | **fails**: the same 7 value files | as above | this repository |
| Structure check | passes (0 errors; the `.gitkeep` warning) | | |
| Bringing the bundle | by hand, outside `design-system.json`, so `design-system update` will not follow it | no `lib` (or other) kind for `public/lib` | AccountSwitch #157 |

Result: neither route passes whole yet. Left for this repository: the value files in Prettier's form, and the template viewer out of `src/lib/templates/`. Left for AccountSwitch #157: a `lib` kind (and one for `public/lib`). With the two of this repository done, the bundle-only route is expected to pass whole.

## Step 10, third run (after #38, #39)

Done on 2026-12-11 the same way as "Step 10 again", in a temporary folder outside the repository (deleted afterwards), from `main` after #41, with the same two maps. 286 files came in by the modules route (the template viewer's two files no longer come with `src/lib/templates/`), 144 by the bundle-only route. The page now also imports `layout/schedule` (the `schedule` template draws with `Layout.schedule`, which `browser.ts` imports for the bundle) and gives its `.layout-stage` a width and a 16:9 ratio (`Layout.fit` scales the page to the stage's box; the template viewer sizes its stages in its own CSS).

### The modules route

| Check of the new project | Result | Cause of a failure | Waits on |
|---|---|---|---|
| `tsc --noEmit` | **fails**, 2 errors | `ui.ts` imports `../../tokens/tokens`, one folder short under `src/components/design-system/` (and a parameter typed from it becomes an implicit `any`). The `viewer.ts` error is gone. With the path fixed by hand, `tsc` passes | AccountSwitch #157 |
| `npm test` | passes | | |
| `npm run build` | passes | | |
| The page in a browser (`vite preview`) | both templates shown, the fonts and roles applied, no failed request, no page error | | |
| `prettier --check` | passes (the 7 value files are in Prettier's form now) | | |
| Structure check | **1 error**: `src/components/design-system/` has no `DesignSystem.tsx` (the unit rule). Warning: the scaffold's `public/fonts/.gitkeep` | no `lib` kind to send modules to `src/lib` | AccountSwitch #157 |

### The bundle-only route

| Check of the new project | Result | Cause of a failure | Waits on |
|---|---|---|---|
| `tsc --noEmit` | passes | | |
| `npm test` | passes | | |
| `npm run build` | passes | | |
| The page in a browser (`vite preview`) | both templates shown, the same as the modules route, `Layout` and `UI` on `window`, no failed request | | |
| `prettier --check` | passes | | |
| Structure check | passes (0 errors; the `.gitkeep` warning) | | |
| Bringing the bundle | by hand, outside `design-system.json` | no `lib` (or other) kind for `public/lib` | AccountSwitch #157 |

Result: the bundle-only route passes every check whole (`npm run check` of the new project passes); bringing the bundle is still by hand. The modules route fails only where it waits on AccountSwitch #157: the `ui.ts` path to `src/tokens` and the unit rule. Nothing is left for this repository.

## Step 10, fourth run (after AccountSwitch #157)

Done on 2026-12-14 in a temporary folder outside the repository (deleted afterwards), from this repository with `design-system.map.json` in place (#43), with the `code-manager` skill as it is after AccountSwitch #157 (its pull request #181): `git init app`, `code-manager init app --template web --lang ko`, `npm install`, then `design-system add "<this checkout>"` with no `--map` (the tool read the map at the root). The project kept the scaffold's own `.prettierrc.json`.

289 files came in: the values to `src/tokens/`, the four module folders to `src/lib/`, the fonts to `public/fonts/`, the office's mark to `public/images/brand/`, the browser build to `public/lib/`. The tool replaced the scaffold's three placeholder token files, removed its empty `.gitkeep` files, wrote `design-system.json` and a block of `.prettierignore` naming the places the map fills. The project's own page imported the value, layout and template CSS, `Layout`, `layout/schedule`, the templates' `index.ts` and `UI`, and drew `statement` and `schedule` with `Layout.page`, `Layout.ready` and `Layout.fit`; `index.html` linked `fonts/fonts.css` and set `data-theme="document"`. No brought file was edited.

| Check of the new project | Result |
|---|---|
| `tsc --noEmit` | passes (`ui.ts` finds `../../tokens/tokens` from `src/lib/ui/`) |
| `npm test` | passes (3 files, the system's `tokens.test.ts` included) |
| `prettier --check` | passes |
| Structure check | passes, 0 errors and 0 warnings; it notes the 289 brought files |
| `npm run build` | passes; `dist/` holds the fonts, the mark and `lib/design-system.js` |
| The page in a browser | not opened this time |

Result: the modules route passes whole, with nothing fixed or copied by hand. The bundle comes through the map's `public` kind, so `design-system update` follows it. Nothing is left for this repository or for AccountSwitch #157's code-manager items.
