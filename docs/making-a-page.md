# Making a page from the design system

How a document page (a report, a deck, a record of how something was made) is built from this repository's design system, step by step. It was written while rebuilding the first example, `examples/shw/`, from the templates; "What was missing" lists where the procedure or the system fell short on the way.

For agents and developers. The person who asked sees two things on the way: the per-screen plan (step 3) and the finished screens.

| Step | Comes out | Skill or tool |
|---|---|---|
| 1. Content apart from look | one content file, one picture folder | none yet |
| 2. Design system and theme | the default theme, or one theme file | `code-manager` (bringing the system into a project outside this repository) |
| 3. Per-screen plan | one table, agreed before building | none yet; the table's form is in `components/layout/README.md` |
| 4. Build from templates | `index.html`, `index.js` | `Layout.page`, `Layout.deck` |
| 5. Check | screenshots, a clean run | `run_all.py`, `deck_shot.py`; `ui-review` for a product's screens |
| 6. Pack and hand over | pictures at web weight, the deck as one HTML file, on the server | `media-to-web`, `components/layout/tools/pack/pack.py`, `output-to-server` |
| Figma, either way | frames from the page, or the page from frames | `html-to-figma`, `figma-to-html`; the trial of the round trip is `docs/figma-round-trip.md` |

The skills are the office's shared ones, installed under the user's Claude skills folder; each one's `SKILL.md` has its commands.

## 1. Content apart from look

**Done.** Everything the page says is written into one file before any screen exists: facts, dates, numbers, sentences, and a table of the pictures. The file belongs to the project and is the only source of facts; the page's code selects from it and joins fields, and never rewrites a sentence.

**Comes out.** `examples/<project>/content/<name>.json`, and `examples/<project>/assets/` with the pictures (not in git). `make-content.mjs` writes the JSON as `content.js`, so that the page opens from disk without a server.

**What the file must hold for the templates to be filled.**

- For every screen: a title and, where the template has one, a lead of one line. (The example's file has them for the phases only; the titles of its four closing screens are words in `index.js`.)
- For every item that is shown (an event, a work, a step): a short name of about twelve letters, one line, and the longer text apart from them. A template shows the name large and the line under it; a name that is a sentence breaks the row.
- Dates in one format, and for a span both ends.
- Who did it, as a key into one table of the parties (key, name, one line on what the party is).
- The pictures as a table: key, file, width and height, and a caption. The caption is the picture's `alt` text and the line under it when it is opened. Which pictures must be seen whole (drawings, sheets) belongs here too; in the example it is a list in `index.js` (`FIT`).
- Figures as value, what it counts, and one line.
- No layout: no column counts, no sizes, no order of screens. That is the plan (step 3).

**Checked.** Every fact has a source the project can name. Nothing in the file is addressed to a layout ("left column").

## 2. Design system and theme

**Done.** The page takes the default: `<html data-theme="document">` and the files listed in `components/layout/README.md`, "Files". A project theme file (`themes/<project>.css`, roles only) is written only when a value must differ, and the reason is written at its head.

**Comes out.** For the example, one file: `examples/shw/theme.css`. Its lane graph tells four parties apart by colour, and the person who asked chose those colours, so the file re-points the first four category roles (`--color-category-*`, `components/ui/README.md`, "Category colours are not accents"). Nothing else differs from the default.

**Outside this repository.** A project in its own folder takes the system with the `code-manager` skill, led by `design-system.map.json` at this repository's root. The page stays plain HTML with no build step, as here. `<cm>` is `scripts/code-manager.mjs` in the `code-manager` skill's folder; `<ds>` is a checkout of this repository on the same PC.

```
git init <project>
node "<cm>" init <project> --lang ko
cd <project>
node "<cm>" design-system add "<ds>"
```

- Use `init` without `--template web`: that template is React and its check wants a `<Name>.tsx` in every component folder.
- `design-system add` copies 280 files and records each in `design-system.json`:
  - the values go to `src/tokens/ui/`, `src/tokens/layout/` (with `themes/`) and `src/tokens/drawing/`;
  - the three systems and the templates go to `src/components/ui/`, `drawing/`, `layout/` (with `brand/`) and `templates/`;
  - the fonts go to `public/fonts/`.
- `node "<cm>" design-system update` later brings what changed, into files the project has not changed. Add `--from "<ds>"` on a PC that does not know the checkout yet.
- The page lives in `src/pages/<deck>/`:
  - `index.html`, `index.js`, its theme file and `content/`;
  - the pictures go in `public/images/<deck>/`, named in lowercase with hyphens;
  - `index.html` loads the files in the order of `components/layout/README.md`, "Files", by these relative paths: `../../../public/fonts/fonts.css`, `../../tokens/ui/tokens.raw.css` ... `../../tokens/layout/themes/document.css`, `../../components/layout/layout.css` ... `../../components/templates/<id>.js`.
- Tried on 2026-12-11 in an empty folder outside this repository:
  - the `statement` and `schedule` pages and a copy of the example's twelve screens opened from that folder;
  - there were no script errors and no outside request, and every picture loaded;
  - `update` then reported 280 unchanged.
- The project's structure check then reports one error: `design-system.json` is a loose file at the root. Only the web template lists it as a root file (see "What the skills would need"). Until the skill changes, stating it under `rules.rootFiles` of the part in `structure.json` is the user's call.
- `components/layout/tools/check_map.py` checks that the map names every file a page loads.

**Checked.** The page sets no colour, font or size of its own outside its theme file, and the theme file sets roles only.

## 3. Per-screen plan

**Done.** Before anything is built, one row per screen: the template (by id), what leads, the second level, the small print, what a press opens, what is left out, and why this template. The table's form and its rules are in `components/layout/README.md`, "Planning a screen before building it". To fill it, read the content file against the template list of that README ("Page types and templates") and each template's `slots` in `components/templates/<id>.js`: the slots say what a page can hold.

**Comes out.** The table, shown to the person who asked, in plain language, where the project's work is tracked. The example's is a comment on its issue (#3, "화면별 계획"). Building starts from the table; `index.js` then says what was built.

**Checked.**

- One thing leads on every screen.
- Every template is one the chosen frame has. A deck is one frame throughout; the A3-only templates (`opener`, `building`, `map-tiles`) cannot stand in a 16:9 deck.
- "Left out" is filled in, and nothing that is left out of a screen is out of reach. In the example: the second and later pictures of an event are not on the screens but page behind the first when it is opened, and every picture stands on the closing picture wall; still left out are the long text of most events and the changes per day.
- Where no template fits, the row says so. That is a finding for the system, not a reason to hand-build a screen.

## 4. Build from templates

**Done.** Each screen is a template filled with content. The project writes two files and no CSS:

- `index.html` loads the fonts, the shared and the layout values, the theme, `layout.css`, the part files and the CSS and JS of the templates in use, `content.js`, then `index.js` (the order is in `components/layout/README.md`).
- `index.js` maps the content to slots: one function per kind of screen that returns the template's `slots`, a list of pages, and one call of `Layout.deck(host, pages, options)`. The deck makes the step bar, the page numbers and the buttons from the list, turns the pages and opens pressed pictures.

What may stand in `index.js`: which template shows what; the few words the page itself needs (the names in the step bar, the keys of a table); choices about single pictures (seen whole or cropped, the ground of a screen); arithmetic on the content (a date to a column). What may not: lengths, colours, class names, markup.

**When a template does not fit.** Take the nearest template and write down what was lost, or add a variant to the template, in `components/templates/`, generic and naming no project, with its slot described at the head of the file. The example added these:

| Where | Variant | Why |
|---|---|---|
| `layout/schedule.js` | `go` on a line or a bar: the label is a button that leads to a page | the overview leads to the phases |
| `layout/schedule.js` | a row without bars keeps no bar lane | four rows of dated events fit one 16:9 page |
| `templates/picture-row` | the items share their rows, so pictures keep one height | texts of unequal length made pictures of unequal height |
| `templates/picture-row` | on 16:9 the pictures take the height the table leaves; `below.columns: 2`; `keys: "long"` | a row over a table on the shorter page; a long table; keys longer than two letters |
| `templates/big-number` | `figures`: up to eight figures, four a row, in place of the drawing | eight figures, no drawing |
| `layout/layout.css` | space under a two-line lead | the second line touched the content |
| `layout/deck.js`, `deck.css` | the deck and the opened picture | no page of pages existed |
| `layout/lane-graph.js`, `templates/schedule` (`graph`) | the lane graph in the schedule frame | the overview had to show hand-overs and dropped attempts, which a table of bars cannot |
| `templates/statement` | a new template: one sentence, what was said, a small line, a dimmed ground picture | the decision screen stood on a page type meant for a picture |
| `templates/comparison`, `time-axis`, `phases` | a 16:9 frame each, derived from the A3 page | they existed on A3 only. The example uses none of them: `comparison` always draws a drawing, and the three dropped attempts have none |
| `layout/layout.js` (`h.picture`: `more`, `set`), `deck.js` | the opened picture pages through the other pictures of the same thing, with a count | 17 of 42 pictures were on a screen and the rest out of reach |

**Comes out.** The page (`examples/shw/index.html`: twelve screens from seven templates: `schedule` with the lane graph, `picture-row`, `statement`, `roles`, `terms`, `big-number`, `picture-wall`).

**Checked.** No `style` attribute or class in the project folder, and no CSS file but the theme file of roles; a changed template still passes its own check (step 5).

## 5. Check

**Done.** From the repository root:

```
uv run --no-project --with playwright python -X utf8 components/ui/tools/check/run_all.py
uv run --no-project --with playwright python -X utf8 components/ui/tools/check/deck_shot.py examples/<project>/index.html 1920 1080 --pictures examples/<project>/content/<name>.json
uv run --no-project --with playwright python -X utf8 components/ui/tools/check/deck_shot.py examples/<project>/index.html 1600 900 --pictures examples/<project>/content/<name>.json
```

`run_all.py` covers the system, the templates among them; run it whenever a template or a part was changed. `deck_shot.py` opens the page, shows every screen, shoots it to `_check_shots/deck_<W>_<n>_<id>.png` and measures it: nothing past the page, nothing past the content area, nothing under the previous and next buttons or the page number, no cut text, every picture loaded. Then it presses: next, back, a step, the mark, the address, a link inside a page, a picture opened and closed, a picture paged to the next of its others. With `--pictures` it also counts the pictures of the content file that can be reached (on a screen, or by paging); all must be. It ends with `OK`.

Then read the screenshots, every screen at both sizes. The measures do not see a picture cropped through its subject, a label over another label, a screen that is mostly empty, or a name broken over two lines.

**Comes out.** The two runs' last lines, and the screenshots.

**`ui-review`.** That skill reviews a product's screens (code first, then captures at 390 and 1280 from a started dev server) and writes a report outside the repository. A fixed 16:9 sheet is not what it measures; it was not run for the example. It fits once a page is a responsive web page.

## 6. Pack and hand over

Nothing is uploaded without the user's word. For the example nothing was packed or uploaded; this is how it would go.

1. **Pictures.** `media-to-web` makes, per picture, `<name>.thumb.webp` (long edge 480) and `<name>.full.webp` (long edge 2400), and a `manifest.json` with sizes; drawings with few colours stay lossless; originals stay out of the published folder. The page then gives every picture `src` (the small file) and `full` (the large one): `Layout.h.picture` writes `full` as `data-full`, and the deck opens that file when the picture is pressed. A row of four pictures on a 1920 page is 408 px wide, so on a large screen the 480 px file is the lower limit; check sharpness on the real screen.
2. **One file.** `components/layout/tools/pack/pack.py` turns the page into one HTML file. The file opens by double-click from any folder, on any PC, with every press working.
   - It inlines every stylesheet and script.
   - It embeds only the font files the page asks for, counting the letters of every caption.
   - It embeds each picture from the `media-to-web` folder:
     - the small version in a box up to its width;
     - the large one in a larger box, and as the opened view.
   - The page's own files are not changed. The tool runs from the checkout of this repository; it is not one of the files `design-system add` copies.

   ```
   uv run --no-project --with pillow --with imageio-ffmpeg --with pyyaml python -X utf8 "<media-to-web>/scripts/media_to_web.py" public/images/<deck> --out .scratch/media
   uv run --no-project --with playwright python -X utf8 "<ds>/components/layout/tools/pack/pack.py" src/pages/<deck>/index.html --out .scratch/<deck>.html --media .scratch/media
   uv run --no-project --with playwright python -X utf8 "<ds>/components/layout/tools/pack/check_packed.py" src/pages/<deck>/index.html --media .scratch/media
   ```

   `check_packed.py` packs the page and copies the file alone into an empty folder. It then opens it, turns every page and pages an opened picture. It passes when there is no error and no request outside the file. Measured for the example (twelve screens, 42 pictures, originals 2000 px), with the large version's long edge set in a `media-to-web` config (`image: {full: <px>}`):

   | Large version | Packed file |
   |---|---|
   | 2400 (the default; these originals stop at 2000) | 16.4 MB |
   | 1600 | 12.2 MB |
   | 1200 | 8.2 MB |
   | none (`--small-only`: the opened view shows the 480 px version) | 1.7 MB |

   Code is 0.2 MB of it and the fonts 0.6 MB; the rest is pictures. The opened view is at most 88% of the screen's width, about 1700 px on a 1920 screen, so 1600 is the proposal for a file that is sent. When even that is too heavy, the split is two files: the deck with small versions only (1.7 MB), and the pictures' large versions as a folder beside it. No tool writes that yet.
3. **Upload.** For a deck, the packed file is what goes up. `output-to-server` copies the files a YAML table lists to the office's server, with dated names and no overwriting; the table is in the project, the server's root stays out of git. It shows the list first; the user says go.

## Figma, either way

Not part of this build. `html-to-figma` puts built screens on a Figma canvas and names their layers from a `figma-map.json` that the build writes; the template build writes none yet (every slot already carries `data-slot`, which is what such a map would be made from). `figma-to-html` goes the other way and starts from frames, not from templates.

## What was missing

Found while rebuilding `examples/shw/`. "Added" means it is now in the system; the rest is open.

### In the system

| # | What | State |
|---|---|---|
| 1 | No page of pages: nothing turned pages, built a step bar from a list, or kept the address | Added: `Layout.deck` |
| 2 | No opened picture | Added: `layout-viewer`, in the deck |
| 3 | A schedule could not lead anywhere, and kept an empty bar lane in a row of dates | Added: `go`; rows without bars |
| 4 | A schedule's label levels are written by hand. A row of many dates needs them worked out | Open for the schedule table. The example no longer needs it: its overview is the lane graph, which places its labels itself |
| 5 | A schedule has no mark for an item that was dropped, no line between rows (who handed over to whom, who helped), and no amounts per column (changes per day). The earlier graph of the example showed all three | Added: the lane graph (`Layout.h.laneGraph`, restored from the earlier graph) has dropped attempts, hand-overs and helpers. The amounts per column are not in it: that is a chart (6) |
| 6 | No chart part at all | Open |
| 7 | One accent, no role for the colour of a category (a party, a kind) | Added: twelve category roles from VIDE's categorical order; a project theme re-points them |
| 8 | `picture-row`: unequal pictures under unequal texts; no table in columns; a fixed key width | Added |
| 9 | `picture-row`: one picture an item, no place for a date. The example writes the date at the head of the line and shows the first picture of each event | The other pictures now page behind the first when it is opened (`more`); a place for a date is still open |
| 10 | `big-number`: one figure only | Added: `figures` |
| 11 | No template for a statement: a sentence, what was said, a short paragraph. `bleed` without a picture carries the sentence and leaves the page almost empty | Added: `statement` |
| 12 | The templates of one source document are missing in the other frame: `comparison`, `time-axis` and `phases` exist on A3 only | Added: a 16:9 frame each. In the end none fitted the example: `comparison` always draws a drawing in each column, and has no form without one |
| 13 | `roles` lines have no number or mark: a route of five steps reads as a list, not as a sequence | Open |
| 14 | A slot does not say how much it holds (letters in a name, lines in a text, rows in a table). What fits is found by building and looking | Open |
| 15 | A lead of two lines touched the content | Added: space under the head |
| 16 | The deck and the opened picture have no cell in the catalogue, and `deck_shot.py` is not in `run_all.py` because a project's pictures are not in git | Open |
| 17 | Two pictures of the content file belong to no event (`site_visit_3`, `research_3`); only the picture wall reaches them | Open: the content file should say which event they belong to |
| 18 | The lane graph's short names are left out where no clear place is found; with many events a name can go missing without notice | Open: the deck check does not count them yet |

### In the procedure

| # | What | State |
|---|---|---|
| 1 | The per-screen plan is made by reading every template's slots. A table of the templates by what each can hold (how many pictures, how much text, which frame) would make it a lookup | Open |
| 2 | The content file had no titles for the closing screens and did not say which pictures must be seen whole; both ended up as words and lists in the page's code | Open: add them to the content file's form (step 1) |
| 3 | The mapping from content to slots is code written per project. It is the one place where a fact can be bent (two fields joined, a sentence cut). The rule "select and join, never rewrite" is checked by reading only | Open |
| 4 | "Two screens first" (build the two hardest screens with real pictures and show them before the rest) was a step of the first draft of this procedure and was skipped here, because the templates already existed. With a new template it is still the cheapest way to find out | Open: decide whether it stays a step |
| 5 | No tool packs a page into one HTML file. `output-to-server` copies files as they are; the fonts are more than a hundred subset files | Added: `components/layout/tools/pack/pack.py` and its check (step 6). Open: the split into a light deck and a folder of large pictures |
| 6 | `code-manager` cannot bring this design system into another project yet: no `design-system.map.json` here, and its web template (Vite, `src/tokens`, `src/components`) is not how these pages load `components/` | Added: the map, and the way a plain-HTML project takes the system (step 2). Open: the skill's own changes, below |
| 7 | The build writes no `figma-map.json`, so `html-to-figma` cannot name the layers | Open |
| 8 | `ui-review` measures responsive product screens, not fixed sheets | Open: a sheet's review is step 5's reading of screenshots |

### What the skills would need

For the owner of the office's shared skills (the AccountSwitch repository; it is public, so nothing of a project goes there). Found on 2026-12-11 by taking this system into an empty project and packing the example.

**code-manager**

1. `design-system.json` is a root file only in the web template's rules (`templates/web/rules.json`, `rootFiles`). A project made without a template that ran `design-system add` gets an error for it. Add it to the general root list.
2. There is no template for a page without a build: plain HTML, CSS and JavaScript loading the design system by relative path, as a deck or a document page is made here. Proposed: a template, say `page`, with the following rules:
   - `src/pages/<page>/` holds `index.html`, the page's script, its theme file and `content/`;
   - `public/images/<page>/` holds its pictures;
   - there is no `package.json`;
   - no `<Name>.tsx` is asked for, and `.js` under `src` is allowed;
   - `init --template page` writes an `index.html` that loads the brought files in the design system's order.
3. `references/languages.md` has no row for such a page, so `check` says "no language found". Add a row: a page shown in a browser with no build, written in HTML, CSS and plain JavaScript.
4. The web template's rules reject this system as it is. Under `src/components` they want `<Name>.tsx` per folder, and they forbid pictures under `src`; the system carries the office's mark as `layout/brand/*.png`. Either the mapping takes a fourth kind, `images` (to `public/images`), or the unit rule accepts a folder of plain `.css` and `.js`.
5. SKILL.md, "Gotchas", says a design system from a real repository was not run yet. It now has been:
   - 280 files were copied, and `update` reported 280 unchanged;
   - the fonts' licence files travel with them;
   - `add` writes the checkout's absolute path only into git's local config, as the skill says.

**media-to-web**

1. It says how a published page asks for the two weights, but not what a page sent as one file does. Add a short section:
   - a packed deck embeds the pictures;
   - the small version goes in boxes up to its width, and the large one in larger boxes and the opened view;
   - give the sizes measured here (step 6) and the proposal of 1600 px for the large version.
   - Or point to `components/layout/tools/pack/` of the design system.
2. A budget for the whole set would help: the sum of the large versions decides whether one file can be sent (`budget_kb.total`).

**output-to-server**

1. Say that for a deck the packed HTML file is the item to upload, not the page's folder: the folder holds more than a hundred font files and the design system's files.
