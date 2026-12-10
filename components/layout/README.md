# Layout system

The frame of a page and the parts pages are made of, taken from the office's two finished documents. Page templates built on it are in `../templates/`; open `../templates/index.html` to see them.

Nothing here names a project. Nothing here carries a client's identity: no client logo, no brand graphics, no brand palette or accent, no brand typeface. The logo slot holds the office's own mark.

## Sources

Every value is taken from one of these, and comments in the code cite them by file and line.

| Label | What | Files cited |
|---|---|---|
| A | The two A3 landscape documents of a competition entry: the proposal (32 pages) and the performance proposal (11 pages). Both are built by one generator and share one frame. | `DESIGN.md` (the written rules, in pt on a 1191 x 842 page), `tokens.yaml` (the type scale), `build.py` (the frame's CSS), `perform_pages.py` (the CSS of the table pages) |
| B | The 16:9 web deck of a later proposal (89 screens), and its A3 print (93 pages) as a cross-check. | The style blocks of its `index.html`; cited as `deck.css` with the line numbers of the extracted copy |

Where they are: A in the SHW_lifethings repository (`projects/seolhaewon-clubhouse/proposal/DESIGN.md` and `tokens.yaml`, `pipeline/proposal/build.py` and `perform_pages.py`); B in the 기아360 project folder (`06-1_AI/웹 페이지 261123/docs/explore/index.html`). The code and the pages of this folder name neither; only this paragraph does.

The source files are not in this repository. Each PC keeps line-numbered copies and a screenshot of every source page under `_check_refs/` (not in git): `_check_refs/src/` for the CSS, `_check_refs/own/` for the pages, `_check_refs/own/types_1.jpg` and `types_2.jpg` for the page types side by side.

A length given in pt in `DESIGN.md` is multiplied by 1920 / 1191 = 1.612 to give px here.

## Files

| File | What |
|---|---|
| `tokens.raw.css` | Level 1: raw values (`--raw-doc-*` from A, `--raw-deck-*` from B) |
| `tokens.semantic.css` | Level 2: roles (`--layout-*`); the 16:9 frame re-points the ones that differ |
| `themes/document.css` | The shared roles of the UI system (`--color-ink`, `--font-sans`, `--line-hair` ...) pointed at document values; the dark page |
| `fonts.css` | The three bundled families (Noto Sans KR, Inter, JetBrains Mono) |
| `layout.css` | The frame: stage, page, furniture, title and lead, type-role classes, grid and slots |
| `parts.css` | Parts more than one template uses |
| `parts.a3.css`, `parts.deck.css` | Parts only A or only B has |
| `schedule.css`, `schedule.js` | The schedule table and its markup (`Layout.h.schedule`) |
| `layout.js` | `Layout.template`, `Layout.page`, `Layout.ready`, `Layout.fit`, and the helpers `Layout.h` |
| `brand/` | The office's mark, in ink and in white. It is in the repository because the repository is private; leave it out when the system is published anywhere else |

A page needs, in this order: `fonts.css`, `tokens.raw.css`, `tokens.semantic.css`, `themes/document.css`, `layout.css`, `parts.css` (and the part files its templates use), then `layout.js`, and `<html data-theme="document">`.

## Values: the same three levels as the UI system

Same structure and naming as `components/ui/` (its README, "Systems"): raw values, then roles, then components that read roles only. Colours, fonts, radii and rules use the UI system's own role names, so a page and an application screen can share a theme file later. What only a document has is one group of its own, `--layout-*`.

Naming is the UI system's too: class prefix `layout-`, a piece is `layout-part__piece`, a variant is a `data-*` attribute, a state is `data-state`, a value private to one rule starts with `--_`. A template's own classes are `template-<id>__piece`.

Where the document values differ from the UI system's, on purpose:

| | UI system | Layout system | Why |
|---|---|---|---|
| Type scale | An application scale; body 13 px, nothing at 10 px or below | A document scale of its own role group: 46 / 25 / 17.6 / 15.2 / 14 / 11, and 10 inside a numbered mark | A page is read at arm's length or projected; the sizes are A's (`tokens.yaml:15-30`) |
| Unit | rem | px on a fixed sheet that is scaled as a whole | Every length can be checked against its source |
| Rules | 0.5 px hairline | 1 px rule, 2 px strong rule | A's tables; a half pixel does not survive scaling |
| Dark | A theme of the whole application | A mode of one page: `data-mode="dark"` on `.layout-page` | A document mixes light and dark pages |
| Accent | The UI system's own | `#ff4d1a`, the office's, from B | One accent only, for the current item and key dates |
| Fonts | `components/ui/fonts/` | `components/fonts/` | The same three families, held twice for now (see "Open points") |

## Frames

Two frames. A page is `.layout-page[data-frame]` inside a `.layout-stage`; `Layout.fit(stage)` scales it to the stage.

| | `a3` (A) | `wide` (B) | Source |
|---|---|---|---|
| Page | 1920 x 1358 (1191 x 842 pt) | 1920 x 1080 | A `DESIGN.md:7-9`, `build.py:289-291`; B fills the window, taken at 1920 x 1080 |
| Side margin | 96 | 96 = `max(28px, 5vw)`; 132 with `inset: "document"` | A `build.py:283` (`--mx`); B `#lead`; B `deck.css:701` (110 on its 1600 stage) |
| Title top | 180.6 | 118 | A `build.py:283` (`--mt`), `DESIGN.md:72`; B `#lead` |
| Title block | 130.5 high, title line 67.7, lead at most 1240 wide | 121.5 high; lead 10 under the title | A `build.py:310-312`; B `.scH`, `.scL` |
| Content area | x 96 to 1824, y 311.1 to 1260.6 | y 239.5 to 984. A few parts stand below it on purpose, as in B: the line under a page (bottom 30), the legend and the side panel (bottom 84) | A `DESIGN.md:9-21` (x 60 to 1132, y 193 to 782 pt) |
| Grid | 12 columns, 6 rows, gutter 32.24 (20 pt) both ways | The same 12 and 6 over its content area | A `DESIGN.md:9-21`. B has no written grid; it follows A's |
| Corners of pictures | Square (the bars of a schedule alone are rounded) | Radius 10 | A `DESIGN.md:25`; B `.rc figure` |
| Corners of cards | 14 | 12 | A `build.py:330-344`; B `.scard` |

Fixed positions never move between pages of one frame: logo, step bar, title, lead, content top, page number, previous and next.

`Layout.h.slot(name, "1 / 5", "1 / 7", html)` places a slot on columns 1 to 4 and rows 1 to 6. A page may take another column count for its content (`--_cols: 10` for a row of five); the outer frame never changes. The viewer's "그리드" button draws the columns over a page.

### The strip under the content

Under the content's bottom line the page belongs to the furniture: the page number at the centre (A3) and the previous and next buttons at the two ends. No template may put content there, so that nothing ever lies under a button.

| | `a3` | `wide` |
|---|---|---|
| Content ends | y 1260.6 | y 984; a part may hang to y 996 where B does (legend, side panel) |
| Page number | y 1270.7 to 1291 | none |
| Buttons | y 1279.4 to 1332 | y 1000 to 1054 |
| Allowed in the strip | nothing | one centred line under the page, at most 900 wide (`layout-footline`), between the buttons |

A caption under a picture that stands on the bottom line therefore ends on the line: the picture gives up the caption's height (`building`; A's own page hangs the caption under the line). `../templates/tools/tpl_shot.py` reports, for every template it opens, what lies under a button or the page number; it must say "nothing".

## Type roles

One scale. A text takes its size from its role, never a size of its own (`DESIGN.md:27-48`, `tokens.yaml:15-43`).

| Role | Class | Size / line height | Used for |
|---|---|---|---|
| `title` | `layout-title` | 46 / 1.12, tracking -0.02em | The page's title |
| `head` | `layout-heading` | 25 / 1.7 | The name of a block |
| `subhead` | `layout-subhead` | 22 / 1.65 | Row names of a schedule |
| `lead` | `layout-lead` | 17.6 / 1.55 (B: 19) | The one line under the title |
| `small` | `layout-small` | 15.5 / 1.55 | Table cells, card text |
| `body` | `layout-text` | 15.2 / 1.75 | Running text |
| `label` | `layout-label` | 14 / 1.45 | Captions, keys, legends, table heads |
| `remark` | | 12.5 / 1.6 | Sources and credits |
| `note` | `layout-note` | 11 / 1.45 (B: 11.5) | Notes, units, the step bar |
| `mark` | | 10 | The figure inside a numbered mark |
| `figure`, `display` | | 40 / 1.12, 92 / 1.1 | Cover and closing only (`DESIGN.md:47`) |
| `number` | `layout-number__figure` | A: the head step; B: 52 / 1.05, weight 900 | A number shown for itself |

Weights: A has no light weight: the title is regular (400), text is medium (500), notes are one step lighter (350), emphasis inside a role is bold (700) (`DESIGN.md:45-46`). B sets titles and emphasis at 800. Both are kept: the `wide` frame re-points `--layout-weight-title` and `--layout-weight-strong`.

## Furniture

The same on every page except cover and closing (`furniture: false`). Set once in `Layout.furniture`.

| Part | Class | A | B |
|---|---|---|---|
| Logo slot | `layout-brand` | Left margin, top 61.9 (`build.py:293`, `DESIGN.md:70`) | Left 22, top 10, 58 x 58 (`#brand`) |
| Step bar | `layout-steps` | Right, top 65.9; group names over a line, a dot a page; names only the current page when the document is long (`data-names="current"`) (`build.py:296-306`, `DESIGN.md:71`) | Right 24, top 14; names every page (`#tabs`) |
| Current dot | `data-state="current"` | Accent, with a halo | The same |
| Page number | `layout-page-number` | Centred, 67 from the bottom, "n/total" (`build.py:325`, `DESIGN.md:74`) | None |
| Previous, next | `layout-nav` | Pills, 26 from the bottom, at the side margins (`build.py:324-327`) | Pills at 28 from the sides; the next button names the next page (`.pnext`) |

## Light page and dark page

`mode: "dark"` on a template gives `data-mode="dark"` on the page; the theme re-points the roles for that page alone. A's dark is warm (`#15120f`, `build.py:443`), B's is blue-black (`#05070c`); the frame picks. A picture that fills the page goes into the page's `layout-bleed` layer and the template lays a shade of the page's ground over it.

## Parts

| Part | Class | In |
|---|---|---|
| Picture, or its grey place | `layout-picture` | `parts.css` |
| Picture with caption | `layout-figure`, `layout-caption` | `parts.css` |
| Row of pictures | `layout-pictures` | `parts.css` |
| Key-value table | `layout-facts` | `parts.css` |
| Head of a block | `layout-block-head` | `parts.css` |
| Place of a drawing, slots for its marks | `layout-drawing`, `layout-draw` | `parts.css` |
| Numbered mark (stand-in) | `layout-mark` | `parts.css` |
| Legend row | `layout-legend` | `parts.css` |
| List parted by hairlines | `layout-lines` | `parts.css` |
| Numbered card | `layout-card` | `parts.css` |
| Big number with its note | `layout-number` | `parts.css` |
| Schedule table with bars, labelled lines, brackets | `layout-schedule` | `schedule.css` |
| History row, photo tiles, key list, phase, time axis | `layout-history`, `layout-tiles`, `layout-keys`, `layout-phase`, `layout-axis` | `parts.a3.css` |
| Tabs, threads between columns, the line under a page, list of parts, index, key-text pairs, numbered points, tagged caption, picture wall | `layout-tabs`, `layout-threads`, `layout-footline`, `layout-chapters`, `layout-toc`, `layout-pairs`, `layout-points`, `layout-tagged`, `layout-wall` | `parts.deck.css` |

A picture that is not given is a grey box. That is the rule for samples: grey boxes, generic words, few of them.

### Marks of the drawing system

North arrow, scale bar, numbered mark, leader, legend, caption, view title and title block belong to the drawing system (class prefix `draw-`). A template never draws them. It leaves a slot: `<span class="layout-draw" data-draw="north-arrow">`, or `Layout.h.drawing()` for a drawing box with north arrow and scale bar at its lower left (10 pt in, `DESIGN.md:82-84`). Until that system is in, a slot shows as a dashed outline, and `layout-mark` stands in for the numbered mark (a circle of 10 pt, filled for a place, outlined for a step of a sequence, `DESIGN.md:111`).

## Page types and templates

Twenty-three page types cover both documents. One template each, in `../templates/<id>.js` and `<id>.css`.

| Template | Name shown | In | Frames | What the page is |
|---|---|---|---|---|
| `cover` | 표지 | both | a3, wide | One centred block: name, kind of document, place and date, the office's mark |
| `bleed` | 사진 가득 | both | a3, wide | A picture fills the page; a small block of words on it |
| `picture-text` | 사진과 글 | both | a3, wide | Pictures left; fact table and running text right |
| `plan-key` | 도면과 열쇠 단 | both | a3, wide | A drawing left; legend, numbered places and a small table right |
| `picture-row` | 사진 줄 | both | a3, wide | A row of pictures with name, line and key-values; a table may stand under it |
| `terms` | 낱말 표 | both | a3, wide | A few words set out to be read across |
| `schedule` | 일정표 | both | a3, wide | One schedule table |
| `work-table` | 업무 표 | both | a3, wide | Phase, work, outputs, period |
| `roles` | 역할 단 | both | a3, wide | Who does what, in columns |
| `profile` | 회사 소개 | both | a3, wide | The office: mark, statements, facts, record by year |
| `closing` | 닫는 쪽 | both | a3, wide | One word in the cover's place |
| `opener` | 여는 쪽 | A | a3 | Dark picture, a centred name, a history row at the foot |
| `building` | 건물 쪽 | A | a3 | One building on a full picture: text, table, key plan, plan, two pictures in the left four columns |
| `map-tiles` | 지도와 사진 | A | a3 | A map with numbered marks; a grid of pictures with the same numbers |
| `comparison` | 나란히 비교 | A | a3 | Three or four columns of drawing, values and picture |
| `phases` | 단계 | A | a3 | A map with stage marks; a picture and lines per stage |
| `time-axis` | 시간 축 | A | a3 | Pictures above and below a line of hours |
| `contents` | 차례 | B | wide | The list of parts |
| `big-number` | 큰 숫자 | B | wide | A dark stage with a diagram and one large figure |
| `card-grid` | 카드 격자 | B | wide | Tabs, a grid of numbered cards, one card opened |
| `stage-card` | 무대와 옆 카드 | B | wide | A view fills the page; a white card at its right |
| `flow` | 흐름 | B | wide | Columns of lines joined by threads |
| `picture-wall` | 사진 벽 | B | wide | A dark stage and a mosaic of small pictures |

Each template's file starts with what it is, which document has it, its source lines and the parts it uses, then declares its slots. The viewer's "슬롯" button outlines the slots of the open page.

### Where the two documents differ

Both are kept, as variants of one template, chosen by the frame or by a slot.

| Template | A | B |
|---|---|---|
| `cover` | Lines under the sub-title 30 below it | 96 below it; a short line over the title |
| `bleed` | Title and lead in the frame's place; key drawing and three numbered lines at the left | A small line, the title and one line at the lower left, on a shade |
| `picture-text` | Title in the frame's place; halves of the grid; a drawing under the text | Title at the head of the right column; 1.25 to 1; a foot line with the work's number |
| `plan-key` | Legend, outlined marks with name and line side by side, a table | Filled marks of 26 with a name, a note and figures under it |
| `terms` | Rows: a word, the words it leads to, a picture | Columns on a dark page: a word, an accent line, a list |
| `schedule` | Also a dense table for many rows (`density: "dense"`) | The roomy table only |
| `work-table` | Also two tables side by side at the label step (`columns: 2`) | One table |
| `roles` | Groups and people, both | Groups and people, both |
| `profile` | Lists parted by hairlines | Lists close-set, no rules |
| `closing` | Letters set tight | Letters spaced out |
| Side margin of table pages | 96 | 132 (`inset: "document"`) |

## Writing a template

The contract is at the head of `layout.js`. In short:

```js
Layout.template({
  id: "picture-row", name: "사진 줄", documents: "both", frames: ["a3", "wide"],
  slots: { title: "...", pictures: "2 to 6 of { src, name, line }" },
  sample: function (frame, h) { return { title: h.words.title, pictures: [{}, {}] }; },
  body: function (s, frame, h) { return '<div class="layout-grid">' + h.slot("pictures", "1 / 13", "1 / 5", "...") + "</div>"; }
});
```

`Layout.page("picture-row", { frame: "a3", slots: { ... } })` returns the page's HTML; call `Layout.ready()` once pages are in the document.

Rules that have already cost time:

- The page element itself carries the class `template-<id>`. Never style the bare class as a box; give every element a `template-<id>__piece` class.
- Before naming a new `layout-` part, search this folder for the name. `layout-stage` is the box a page stands in.
- Custom properties inherit. A private value set on a container reaches everything inside it, so private values of different parts need different names. A slot's columns were once written as `--_c`, the name a mark reads its colour from, and every mark inside a slot lost its fill; a slot now writes `--_col` and `--_row`.
- Colours, fonts and type sizes come from roles. Lengths in px are fine with a comment saying where they come from: a source line, or "by eye from page N".

## Planning a screen before building it

A step of the procedure, done with the person who asked, before any page is built. One row per screen:

| Screen | Template | What leads | Second level | Small print | On press | Left out |
|---|---|---|---|---|---|---|
| name of the screen | one id from the table above | the one thing seen first | what is read next | what may be read last, at label or note size | what a press opens or changes; "nothing" is an answer | what the source has and this screen will not show |

Rules for filling it:

- One thing leads. If two things lead, it is two screens.
- No text without a reason: every line on the screen has a row in this table.
- "Left out" is filled in as carefully as the rest; it is where a crowded screen is thinned.
- Show the plan as this table, agree it, then build. Show a built screen only with its real pictures in place.

## What is left out of the sources

The client's logo, the stitch and frame graphics, the gold accent and the brand palette, and the brand typeface of A; the client's marks and programme names of B. Where A used its gold accent for a current item or a key date, the office's accent stands; elsewhere ink.

## Open points

- Fonts are held twice: `components/fonts/` (read by `fonts.css` here and by the example pages) and `components/ui/fonts/` (the UI system's). They are the same three families; one copy should go.
- `components/deck.css`, `work-graph.js` and `schedule.js` are the earlier page frame and graph that `examples/shw/` still stands on. A page built from now on uses this folder; the example moves over when its screens are rebuilt.
- `layout-mark` and the `layout-draw` outlines are stand-ins until the drawing system (`draw-`) is in.
- B uses weights 600 and 700 beside its 800; they have no role yet and stand as numbers in `parts.deck.css`. The same holds for the two greys of B's stage ground and the grey of the threads, which take the nearest role.
- Some source screens are not built as variants yet: the white card grid with a dots table, the tile screen with a large title at the lower left, the quote panel of the stage card, the reel of the picture wall, the second list on the big-number screen.
- B has no written grid. Its templates stand on A's 12 columns where they fit and on measured positions where they do not; each template's CSS says which.
