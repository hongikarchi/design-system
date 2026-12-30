# Layout system

The frame of a page and the parts pages are made of, taken from the office's two finished documents. Page templates built on it
are in `src/lib/templates/`; the template viewer (`/templates` of `npm run dev`) and the catalogue ("레이아웃 시스템") show them.

Nothing here names a project or carries a client's identity: no client logo, brand graphics, palette, accent or typeface. The
logo slot holds the office's own mark; where a source used a client's accent, the office's stands, or ink.

## Sources

Comments in the code cite these by file and line.

| Label | What | Files cited |
|---|---|---|
| A | The two A3 landscape documents of a competition entry (32 and 11 pages), built by one generator | `DESIGN.md` (the written rules, in pt on a 1191 x 842 page), `tokens.yaml`, `build.py`, `perform_pages.py` |
| B | The 16:9 web deck of a later proposal (89 screens), and its A3 print as a cross-check | The style blocks of its `index.html`, cited as `deck.css` |

A is in the office's repository of that entry, B in that later project's folder. Each PC may keep line-numbered copies and
screenshots under `_check_refs/` (not in git). A length in pt in A times 1920 / 1191 = 1.612 gives px here.

## Files

What a file does is said in its head comment: `src/lib/layout/layout.ts` (the contract of a template, `Layout.page`, the
helpers `Layout.h`), `deck.ts`, `schedule.ts`, `lane-graph.ts`, `overlay.ts`. What the heads do not say:

- `public/lib/design-system.js` is the browser build of the three systems and every template (`npm run build:lib`, from
  `src/lib/browser.ts`), so a page opened by double-click needs no build. It is tracked in git
  (`docs/adr/ADR-002-browser-build-in-git.md`); `npm run check:lib` fails when it is not the build of the sources. A React page
  imports the modules instead.
- `parts.css` holds what more than one template uses, `parts.a3.css` and `parts.deck.css` what only A or only B has.
- `public/images/brand/` is the office's own public mark, and stays in this public repository by the user's choice
  (2026-12-11).
- Packing a page into one file (`scripts/pack/`): `docs/making-a-page.md`, step 6.

A page loads, in this order and by relative paths: `public/fonts/fonts.css`; `src/tokens/ui/tokens.raw.css`,
`tokens.semantic.css`; `src/tokens/layout/tokens.raw.css`, `tokens.semantic.css`, `themes/document.css`;
`src/lib/layout/layout.css`, `parts.css` and the part files its templates use (`schedule.css`, `lane-graph.css`, `deck.css`
where they stand on it); `src/lib/templates/<id>.css` of each template; then `public/lib/design-system.js`.
`<html data-theme="document">` gives the ground around the pages the document look too; the pages have it under any theme.

How values are shared with the UI and drawing systems, and what differs on purpose: `docs/ui.md`, "Systems". Class prefix
`layout-`; a template's own classes are `template-<id>__piece`.

## Frames

A page is `.layout-page[data-frame]` inside a `.layout-stage`; `Layout.fit(stage)` scales it to the stage.

| | `a3` (A) | `wide` (B) |
|---|---|---|
| Page | 1920 x 1358 | 1920 x 1080 |
| Side margin | 96 | 96; 132 with `inset: "document"` |
| Title top | 180.6 | 118 |
| Title block | 130.5 high, lead at most 1240 wide | 121.5 high |
| Content area | y 311.1 to 1260.6 | y 239.5 to 984 |
| Grid | 12 columns, 6 rows, gutter 32.24 both ways | the same, over its content area |
| Corners of pictures, of cards | square, 14 | 10, 12 |

Fixed positions never move between pages of one frame: logo, step bar, title, lead, content top, page number, previous and
next. `Layout.h.slot(name, "1 / 5", "1 / 7", html)` places a slot on columns 1 to 4 and rows 1 to 6. A page may take another
column count for its content (`--_cols: 10` for a row of five); the outer frame never changes. B has no written grid: its
templates stand on A's where they fit and on measured positions where they do not.

### The strip under the content

Under the content's bottom line the page belongs to the page number and the previous and next buttons, so that nothing ever
lies under a button.

- `a3`: nothing may stand there. A caption under a picture on the bottom line ends on the line: the picture gives up its height.
- `wide` (buttons y 1000 to 1054): one centred line between the buttons, at most 900 wide (`layout-footline`); a legend or a
  side panel may hang to y 996.
- `scripts/check/tpl-shot.ts` reports what lies under a button or the page number; it must say "nothing".

## Type roles

A text takes its size from its role, never a size of its own. Sizes in px, A's (B's where it differs).

| Role | Class | Size / line height | Used for |
|---|---|---|---|
| `title` | `layout-title` | 46 / 1.12 | The page's title |
| `head` | `layout-heading` | 25 / 1.7 | The name of a block |
| `subhead` | `layout-subhead` | 22 / 1.65 | Row names of a schedule |
| `lead` | `layout-lead` | 17.6 / 1.55 (19) | The one line under the title |
| `small` | `layout-small` | 15.5 / 1.55 | Table cells, card text |
| `body` | `layout-text` | 15.2 / 1.75 | Running text |
| `label` | `layout-label` | 14 / 1.45 | Captions, keys, legends, table heads |
| `remark` | | 12.5 / 1.6 | Sources and credits |
| `note` | `layout-note` | 11 / 1.45 (11.5) | Notes, units, the step bar |
| `mark` | | 10 | The figure inside a numbered mark |
| `figure`, `display` | | 40, 92 | Cover and closing only |
| `number` | `layout-number__figure` | the head step (52, weight 900) | A number shown for itself |

A sets the title at 400, text at 500, notes at 350 and emphasis at 700; B sets titles and emphasis at 800. Both are kept.

## Furniture

Logo slot, step bar, page number (A only), previous and next stand on every page except cover and closing
(`furniture: false`), set once in `Layout.furniture`. The step bar names only the current page when the document is long.

## Light page and dark page

`mode: "dark"` on a template gives `data-mode="dark"` on the page; the theme re-points the roles for that page alone. A's dark
is warm, B's blue-black; the frame picks. A picture that fills the page goes into the page's `layout-bleed` layer, and the
template lays a shade of the page's ground over it.

## Parts

The parts are the items of the catalogue's layout topics (`src/lib/catalog/layout/`). A picture that is not given is a grey box:
samples are grey boxes and few, generic words.

### Marks of the drawing system

North arrow, scale bar, numbered mark, leader and legend belong to the drawing system (`docs/drawing.md`). A template never
draws them: it calls a helper of `layout.ts`, which puts in the drawing system's own mark as an inline svg in paper mm.

| Helper | Gives | Options |
|---|---|---|
| `h.drawing(o)` | the drawing's box with north arrow and scale bar as one pair at its lower left | `north: false` the bar alone; `scale: false` no bar; `scale: 300` (1200 by default); `theme`; `inner` |
| `h.mark(n, kind, color, theme)` | the place mark (filled), or the sequence mark (outlined) with `kind "sequence"` | `color` re-points the mark's ink |
| `h.draw("leader", o)` | a level leader, `o.length` mm long | `dot: "start" \| "end"`, the end on the thing |
| `h.draw("legend", o)` | the drawing's key, three rows to a column | `rows: [{ kind: fill \| line \| dash \| mark, role \| color, name }]` |
| `h.draw("north-arrow" \| "north-scale-pair", o)` | the arrow alone, or the pair outside `h.drawing` | `scale`, `north` |

- Both frames take the deck forms and sizes of the marks; a paper mm is 4.57 px. The CAD forms belong to CAD sheets.
- Drawing paper stays white. On a dark page the template passes `theme: "deck-dark"` to the marks: a helper sees neither the
  page's mode nor the frame. `Layout.page(id, { mode })` against the template's own mode therefore gives the wrong marks.
- A page that uses the helpers also loads `tokens.draw.css`, `draw.css` and the CSS of the topics orient, marks and labels; one
  that shows a building drawing of the drawing system loads cad and building too. A React page imports
  `src/lib/drawing/topics`. Without the drawing system a helper writes an error to the console and leaves the mark out.

## Page types and templates

One template a page type, in `src/lib/templates/<id>.ts` and `<id>.css`; the file's head says what it is, which document has it
and its slots. `statement` stands on neither document.

| Template | Name shown | Frames | What the page is |
|---|---|---|---|
| `cover` | 표지 | both | One centred block: name, kind of document, place and date, the office's mark |
| `bleed` | 사진 가득 | both | A picture fills the page; a small block of words on it |
| `statement` | 한 문장 | both | One sentence at the title step, the words said at the moment, a small line; an optional ground picture |
| `picture-text` | 사진과 글 | both | Pictures left; fact table and running text right |
| `plan-key` | 도면과 열쇠 단 | both | A drawing left; legend, numbered places and a small table right |
| `picture-row` | 사진 줄 | both | A row of pictures with name, line and key-values; a table may stand under it (`below.columns: 2` when long) |
| `terms` | 낱말 표 | both | A few words set out to be read across |
| `schedule` | 일정표 | both | One schedule table (`density: "dense"` for many rows); or, by the `graph` slot, one lane graph |
| `work-table` | 업무 표 | both | Phase, work, outputs, period |
| `roles` | 역할 단 | both | Who does what, in columns |
| `profile` | 회사 소개 | both | The office: mark, statements, facts, record by year |
| `closing` | 닫는 쪽 | both | One word in the cover's place |
| `comparison` | 나란히 비교 | both | Three or four columns of drawing, values and picture |
| `phases` | 단계 | both | A map with stage marks; a picture and lines per stage |
| `time-axis` | 시간 축 | both | Pictures above and below a line of hours |
| `opener` | 여는 쪽 | a3 | Dark picture, a centred name, a history row at the foot |
| `building` | 건물 쪽 | a3 | One building on a full picture: text, table, key plan, plan, two pictures in the left four columns |
| `map-tiles` | 지도와 사진 | a3 | A map with numbered marks; a grid of pictures with the same numbers |
| `contents` | 차례 | wide | The list of parts |
| `big-number` | 큰 숫자 | wide | A dark stage with a diagram and one large figure; or a sheet of up to eight figures (`figures`) |
| `card-grid` | 카드 격자 | wide | Tabs, a grid of numbered cards, one card opened |
| `stage-card` | 무대와 옆 카드 | wide | A view fills the page; a white card at its right |
| `flow` | 흐름 | wide | Columns of lines joined by threads |
| `picture-wall` | 사진 벽 | wide | A dark stage and a mosaic of small pictures |

Where A and B build a page type differently, both are kept as variants of one template, chosen by the frame or a slot.

## A page of pages: the deck

A document shown on a screen is a run of template pages turned one at a time. A project writes only the list:

```js
Layout.deck(document.getElementById("deck"), [
  { id: "map", name: "전체", group: "첫째 묶음", template: "schedule", slots: { ... } },
  { id: "p1", name: "첫 시기", group: "둘째 묶음", template: "picture-row", slots: { ... } }
], { frame: "wide", brand: { ink: ".../brand/mark-ink.png", white: ".../brand/mark-white.png", label: "처음으로", inset: 0.117 } });
```

Keys, `data-go`, the opened picture and its `more` and `set` are described in `deck.ts`. Give every picture its `alt`: it is
the caption of the opened one. Every page keeps its box while it is not shown, so a template's `mount` can measure. The first
page built this way is `examples/shw/`; the way of making one is `docs/making-a-page.md`.

## Writing a template

The contract is at the head of `src/lib/layout/layout.ts`; any file of `src/lib/templates/` is an example. A new one is added to
`src/lib/templates/index.ts`, its CSS to `src/pages/catalog.css` and `templates.css`, and `npm run build:lib` puts it into the
browser build; the catalogue then shows it by itself. A new part needs an item in its topic file of `src/lib/catalog/layout/`.

Rules that have already cost time:

- The page element itself carries the class `template-<id>`. Never style the bare class as a box; give every element a
  `template-<id>__piece` class.
- Before naming a new `layout-` part, search for the name. `layout-stage` is the box a page stands in.
- Custom properties inherit: private values of different parts need different names. A slot once wrote `--_c`, the name a mark
  read its colour from, and every mark inside a slot lost its fill.
- Colours, fonts and type sizes come from roles. Lengths in px are fine with a comment saying where they come from: a source
  line, or "by eye from page N".

## Planning a screen before building it

Done with the person who asked, before any page is built. One row per screen:

| Screen | Template | What leads | Second level | Small print | On press | Left out |
|---|---|---|---|---|---|---|
| its name | one id from the table above | the one thing seen first | what is read next | what may be read last | what a press opens or changes; "nothing" is an answer | what the source has and this screen will not show |

- One thing leads. If two things lead, it is two screens.
- No text without a reason: every line on the screen has a row in this table.
- "Left out" is filled in as carefully as the rest; it is where a crowded screen is thinned.
- Agree the table, then build. Show a built screen only with its real pictures in place.

## Open points

What the first page showed to be missing: `docs/making-a-page.md`, "What was missing". Besides:

- The deck and the opened picture have no cell in the catalogue; `scripts/check/deck-shot.ts` checks them on a real page.
- Whether the legends of `plan-key` (A3) and `comparison` (`h.legend`) become the drawing key (`h.draw("legend")`), and with
  which rows. `big-number`'s is a chart's and stays.
- No template places the drawing system's view title and caption: no page names a drawing with its scale.
- B's weights 600 and 700, the greys of its stage ground and of the threads have no role and stand as numbers in
  `parts.deck.css`.
- Source screens not built as variants: the white card grid with a dots table, the tile screen with a large title at the lower
  left, the quote panel of the stage card, the reel of the picture wall, the second list on the big-number screen.
