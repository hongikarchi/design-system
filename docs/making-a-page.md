# Making a page from the design system

How a document page (a report, a deck, a record of how something was made) is built from this repository's design system. The worked example is `examples/shw/`. The person who asked sees two things on the way: the per-screen plan (step 3) and the finished screens.

## 1. Content apart from look

Everything the page says is written into one file before any screen exists: `examples/<project>/content/<name>.json`, with the pictures in `examples/<project>/assets/` (not in git). It is the only source of facts; the page's code selects from it and joins fields, and never rewrites a sentence. `make-content.mjs` writes the JSON as `content.js`, so that the page opens from disk without a server.

What the file must hold for the templates to be filled:

- For every screen, the closing ones too: a title and, where the template has one, a lead of one line.
- For every item shown (an event, a work, a step): a short name of about twelve letters, one line, and the longer text apart from them. A name that is a sentence breaks the row.
- Dates in one format, and for a span both ends.
- Who did it, as a key into one table of the parties.
- The pictures as a table: key, file, width and height, the caption (also the `alt` text), what it belongs to, and whether it must be seen whole (drawings, sheets).
- Figures as value, what it counts, and one line.
- A source the project can name for every fact, and no layout: no column counts, sizes or order of screens.

## 2. Design system and theme

The page takes the default: `<html data-theme="document">` and the files listed in `docs/layout.md`, "Files". A project theme file (roles only, the reason at its head) is written only when a value must differ; `examples/shw/theme.css` re-points four category roles for its parties. The page sets no colour, font or size outside it.

**Outside this repository.** `code-manager` copies the system into a project (`design-system add <source>`), led by `design-system.map.json` at this repository's root: the values to the project's `src/tokens/`, the modules to its `src/lib/` (so their imports of `src/tokens` still hold), the React components to its `src/components/`, and the fonts, the office's mark and the browser build under its `public/`. The components' names and props, and how a project swaps its own stand-ins for them, are ADR-005; their tests come with them, and so does what those compare against, `src/lib/catalog/markup.*`. `npm run check:map` (`scripts/check-map.ts`) fails when a file the map sends needs one it does not send. The map's kinds, and what the project's checks ask of the brought files, are in the `code-manager` skill.

## 3. Per-screen plan

Before anything is built, one row per screen, shown to the person who asked, in plain language, where the project's work is tracked. The table's form and rules are in `docs/layout.md`, "Planning a screen before building it". Fill it by reading the content file against that document's "Page types and templates" and each template's `slots` (`src/lib/templates/<id>.ts`), which say what a page can hold.

- A deck is one frame throughout; the A3-only templates (`opener`, `building`, `map-tiles`) cannot stand in a 16:9 deck.
- Nothing that is left out of a screen is out of reach by accident: the plan says where it is found, or that it is left out.
- Where no template fits, the row says so. That is a finding for the system, not a reason to hand-build a screen.
- With a new template, building the two hardest screens with real pictures first, and showing them, is the cheapest way to see what is wrong.

## 4. Build from templates

The project writes two files and no CSS but its theme:

- `index.html` loads the fonts, values, theme, layout and template CSS, the browser build, `content.js`, then `index.js` (the order is in `docs/layout.md`).
- `index.js` maps the content to slots: one function per kind of screen that returns the template's `slots`, a list of pages, and one call of `Layout.deck(host, pages, options)`.

In `index.js` may stand: which template shows what; the few words the page itself needs; choices about single pictures; arithmetic on the content (a date to a column). Not: lengths, colours, class names, markup, `style`.

When a template does not fit, take the nearest one and write down what was lost, or add a variant to the template in `src/lib/templates/`: generic, naming no project, its slot described at the head of the file.

## 5. Check

```
npm run check:all -- --changed
node scripts/check/deck-shot.ts examples/<project>/index.html 1920 1080 --pictures examples/<project>/content/<name>.json
node scripts/check/deck-shot.ts examples/<project>/index.html 1600 900 --pictures examples/<project>/content/<name>.json
```

The first covers what was changed in the system for the page; `deck-shot.ts` shoots, measures and presses every screen of the deck (its head says what) and ends with `OK`. Then read the screenshots, every screen at both sizes: the measures do not see a picture cropped through its subject, a label over another label, a name left out of a crowded lane graph, a screen that is mostly empty, or a name broken over two lines. `ui-review` is for responsive product screens, not for a fixed sheet.

## 6. Pack and hand over

Nothing is uploaded without the user's word.

```
node "<ds>/scripts/pack/pack.ts" <page.html> --out <scratch>/<name>.html
node "<ds>/scripts/pack/check-packed.ts" <page.html>
```

`<ds>` is a checkout of this repository. `pack.ts` makes one HTML file that opens by double-click on any PC, fonts and pictures embedded, the page's own files unchanged; `check-packed.ts` opens it alone and presses through it. Pictures are prepared with the `media-to-web` skill, the large version at 1600 px (the user, 2026-12-11).

- The pictures decide the weight. Twelve screens with 42 pictures came to 12.2 MB at 1600 px, 8.2 MB at 1200 and 1.7 MB with `--small-only`.
- The small version is 480 px and a picture in a row of four is 408 px wide on a 1920 page: look at its sharpness on the real screen.
- What goes up is the packed file, with `output-to-server`: it shows the list first, and the user says go.

Figma, either way, is `docs/ui.md`, "Figma". A template build writes no `figma-map.json` yet, so its layers carry no role names; every slot has a `data-slot` such a map could be made from.

## What was missing

Found while building the example and still open:

- No chart part in the layout system.
- The label levels of a schedule table are written by hand (the lane graph places its own).
- `picture-row` has no place for a date; `roles` lines have no number or mark, so a route of steps reads as a list; `comparison` has no form without a drawing.
- A slot does not say how much it holds (letters, lines, rows): what fits is found by building and looking.
- The lane graph leaves out a short name where it finds no clear place, and no check counts them.
- The deck and the opened picture have no cell in the catalogue, and `deck-shot.ts` is not in the full check set, because a project's pictures are not in git.
- The mapping from content to slots is code per project, the one place where a fact can be bent; "select and join, never rewrite" is checked by reading only.
- No tool splits a deck into a light file and a folder of large pictures.
