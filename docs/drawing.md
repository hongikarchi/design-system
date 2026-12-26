# Drawing system

The marks and rules that go on architectural drawings: north arrow, scale bar, numbers, entry
marks, leaders, room names, keys, captions, view titles, and later the sheet frame and the CAD
marks. Prefix `draw-`. Tracked in issue #8. Shown in the same catalogue as the UI system
(`src/pages/Catalog.tsx`, tree "도면 시스템").

Values come from the office's earlier drawing rules: the firm's CAD rules in paper mm and the deck
rules in pt (1 pt = 0.3528 mm). Client items (the client's colours, logo and typeface) are left out.

## Files

| File                                               | What it holds                                                                                                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/tokens/drawing/tokens.draw.css`               | Level 1 raw drawing values and level 2 `draw/*` roles; the drawing themes `deck-dark` and `cad`.                                                                       |
| `src/tokens/tokens.ts` (`drawing`)                 | The `draw/*` roles with Korean names, for the values editor and the exports.                                                                                           |
| `src/lib/drawing/draw.css`, `draw.ts`              | The sheet every mark sits on (`UI.draw.sheet`), pen tiers, text, the pen rule of the site scales, the neutral site at 1:1200.                                          |
| `src/lib/drawing/cad-marks.ts`                     | The CAD marks as functions of a place on the paper: dimension, level, bubble, section mark, side of use (`UI.draw.cad`).                                               |
| `src/lib/drawing/cad-records.ts`                   | What each part is in the office's CAD files: block, attributes, layer, text, dimension and leader style ("CAD records"). Written as `src/lib/catalog/cad.json`.        |
| `src/lib/drawing/keymap.ts`                        | The key map of a sheet: its place, its drawing from a project's plan, what measures and checks it (`UI.draw.keyMap`).                                                  |
| `src/lib/drawing/samples.ts`                       | The neutral building: the plan and section at 1:300 under the marks, the four whole drawings of the item `building-view`, and the three A3 sheets of `building-sheet`. |
| `src/lib/drawing/building.ts`                      | What building drawings (1/300 and larger) share: line types, the parts that can be switched, material patterns, notes, the neutral detail (`UI.draw.building`).        |
| `src/lib/drawing/rules.ts`                         | The office's rules for leaders and dimensions as functions that draw and check (`UI.draw.rules`); tests in `tests/drawing-rules.test.ts`.                              |
| `src/lib/drawing/topics/<topic>.css`, `<topic>.ts` | Level 3: the marks of one topic and their registry entries. `topics/index.ts` registers them after the UI topics.                                                      |

The Figma export writes the roles as their own collection: `public/figma/variables-draw.json`
(paper) and `variables-draw-<theme>.json`.

## Topics

| Topic                | Marks                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `orient` 방향과 축척 | north arrow, scale bar, north and scale pair                                                                                         |
| `marks` 번호와 표시  | place mark, sequence mark, stage point, entry mark                                                                                   |
| `labels` 이름과 글   | leader label, room name, key, caption, view title                                                                                    |
| `frames` 도면의 틀   | title block (the office's strip), sheet frame, drawing box (with the pen table per scale and rule in the panel)                      |
| `cad` CAD 표시       | dimension, level mark, grid bubble, section mark, callout, hatch                                                                     |
| `building` 건물 도면 | whole sample drawings, a whole A3 sheet, key map, side of use, line types, note leader, material pattern, break line, revision table |

The CAD marks take the shapes of the office's delivered working drawings (`firm: true`, badge "CAD 블록", on the ones that are blocks there).

## CAD records

Every part that is a block or a styled object in the office's CAD files carries what it is there (issue #320), so that the shared skill that turns a drawing into the office's DWG (drawing-to-cad, AccountSwitch) writes it without guessing. The field names were agreed with that side.

- **One place:** `src/lib/drawing/cad-records.ts` (`cadStandard` for the whole set, `cadRecords` per catalogue item). `scripts/export-catalog.ts` writes it as `src/lib/catalog/cad.json`, the file the converter reads, and catalog.json carries each item's records as `cad`. The catalogue's right panel shows them under "CAD" for the form shown.
- **Units:** model mm at 1/100, as the office's files and the writer the user accepted have them; at 1/n multiply by n/100. A block's definition and its attributes' places and heights are in block units, multiplied by the insert scale first. A dimension's or leader's style is `LFTH_<s>`, s the nearest of `dimScales`.
- **A record:** `object` (block, dimension, leader, hatch); a block's name and `source`, `office` (in the office's 일반사항 DWG) or `ours`; `layer`; `attributes` in the block's order, each a `tag` and `from`, the item's part that fills it; `text` (style 돋움, layer, height); `insert` (scale at 1/100, base point, rotation); a block of ours also its `definition`. `when` picks the form of the item it is for (a level mark in plan or section).
- **Ours as the office's** (user, 2026-12-15, #320): where the office has no block, the attributed blocks made for the first project on this standard are the standard: 축기호, 도면명, 방위, 주출입구, 부출입구, 단면기호-ATT, 실명박스-면적 for a room with its area; and 상세기호, made here.
- **Nothing guessed.** A value that was not handed over stands in the record's `missing`, and the converter stops there. `cad-records.test.ts` fails a `firm` part without a record, and a record with a field its object needs that is neither given nor named missing; `tests/cad-json.test.ts` fails a cad.json that is not the records.
- **None is not missing.** `none` names what the office's file was looked through for and does not have (the sheet frame's attributes, the callout's block); the converter goes on.
- **Read from the office's files** (2026-12-15, #320): the tags of the office's blocks and the hatches from its 일반사항 DWG, the layers `steel`, `T-Steel` and `A-DOOR-plan` from a working x-plan, their width on paper from its plot style. `LEVEL-PL` has the tag FL on both attributes, so it is filled by order; the delivered set writes SL below and FL above.
- **The callout is a block of ours**, `상세기호` (user, 2026-12-15, #320): the 일반사항 DWG and the delivered set draw it loose; its look is theirs. Its range and leader are plain lines outside the block (`lines`).
- **Hatches by scale:** `patterns` is the office's table "축척별 재료 표기". It names 1/10 and larger, 1/20 and 1/30, up to 1/50, and 1/100 and smaller; a scale between is not in it. `fills` are the greys of the writer the user accepted.
- **A pattern's scale follows the drawing's** (user, 2026-12-15): the table's value holds at 1/100, twice that at 1/200, half at 1/50, so the spacing on the paper is the same at every scale (`standard.patternScale`). Nothing is missing now.
- Sheets, xrefs and the delivered folder are in `cadStandard.delivery`; which building part lies on which layer is the drawing's own (a project's), not a part's.

## On pages

The page templates (`src/lib/templates/`) use these marks through the layout helpers (`docs/layout.md`, "Marks of the drawing system"): north arrow and scale bar, place and sequence marks, leader and key, read from `UI.draw.north`, `bar`, `mark`, `leader` and `key`.

## In the catalogue

- **A cell shows the part alone, at its true size on paper, centred on white paper** (user, 2026-12-15, issue #318): no cropped site, roads, colour fills or zoom note. `zoom-notes.ts` widens the sheet's view to the cell, so only paper is added round the part; a part with nothing under it is centred on what is drawn. A view larger than the cell is fitted whole, so a mark never crosses the cell edge (checked). Long marks take two columns (`wide`). Whole drawings and A3 sheets (`building-view`, `building-sheet`, `sheet-frame`) stay whole.
- The right panel's preview opens fitted like the cell. "크게" draws the view at `item.zoom` (chosen so the smallest paper text is at least 11 px) and "실제 크기" at 1; both scroll. Checked by `scripts/check/pv-fit-probe.ts`.
- `use` is one plain line saying when to use the mark; measurements live in the 값 rows. Rules that are not values go in `rules`, shown in a folded "규칙" section.

## Rules

- **Unit.** Every length is paper mm, written as a bare number. A drawing is an SVG whose user unit is
  one paper mm, so a role is used as `calc(var(--draw-...) * 1px)`. The values editor shows mm and the
  size on screen at 100 % (1 mm = 3.78 px).
- **Paper stays white in every UI theme.** No `draw/*` role points at a `color/*` role, UI themes never
  set `--draw-*`, and a UI theme exported from the editor leaves drawing roles out. Only a drawing
  theme re-points drawing roles, on an element with `data-draw-theme`:

  | Drawing theme     | For                                                                                  |
  | ----------------- | ------------------------------------------------------------------------------------ |
  | `paper` (default) | light paper, print                                                                   |
  | `deck-dark`       | a drawing on a dark deck page: greys become white with opacity, marks white          |
  | `cad`             | a monochrome CAD plot: every pen black, fills drop out, weight alone gives the order |

  Every drawing item has a `theme` property, so each theme can be tried in the right panel.

- **Pens of site drawings.** For scales smaller than 1:300, most of all 1:1200 and on (the user kept them, 2026-12-14); a building drawing has its own ("Building scales"). Weights are given at the base scale 1:1200 (the firm's A3 pen table: walls 0.30, outlines
  0.25, openings 0.18, marks and grid 0.13, elevation 0.12, grey 0.06, roads and 5 m contours 0.02,
  1 m contours 0.01; the sheet's frame and cells are under "The sheet"). At another scale a pen is
  rule A `w x 1200/scale` or rule B `w x sqrt(1200/scale)` (default), never below 0.02 mm nor above
  `draw/weight-cap` 0.50 mm (`UI.draw.pen`). On screen no line is thinner than `draw/weight-floor`, 0.05, the thinnest the office's 2026 drawing set draws.
- **Marks are paper-sized.** A mark keeps its paper size at every scale; only the scale bar's length
  follows the scale.
- **One look for every mark** (issue #318): the site plan's and the deck's marks take the building drawings' ink and the light CAD face. There is one north arrow, the office's CAD mark. The office's drawing set has no deck or board, nor a scale bar or numbered marks, so those keep their own values: the scale bar and the deck's north arrow 0.35 (1 pt), a number ring 0.28 (0.8 pt), and the regular weight of the face on a deck or a board (`draw.css`). If a site plan at 1:1200 needs heavier marks, that is a value, not another shape.
- **A CAD form and a deck form each have their sizes.** Entry mark, view title, north arrow and leader have both (the north arrow only its size); the CAD form is the office's working drawing, the deck form the pt sizes of its deck. Only the deck leader's line is derived: the CAD leader x `draw/size-deck-k` = 0.18 mm, the half point the deck draws.
- **Text heights are the em.** A role is used as a font size; a figure or a capital stands 0.73 of it high. CAD text is set in the light face (`--draw-font-cad`, 300).
- **No backing.** No halo or white box behind any text or mark; move or shrink the text instead. Two exceptions, both of the CAD drawing: a room's name on a building plan stands in a box, and a bubble, section mark or callout is filled with paper, since it stands on a line.
- **Scale bar on CAD sheets: no.** A CAD sheet gives its scale as text in the view title. The bar is
  a deck and web mark.
- **The sample drawings name no project.** A mark is shown alone on paper. Only a part that must point at something (a leader, a place or sequence mark, a room name, an entry, a dimension, a level, a grid bubble, a section mark, a callout, a hatch) stands over a few lines of the shared site, plan or section, drawn quiet: the faint line in the context pen, no fills or patterns, cut at the sheet's view (`draw.css`, `UI.draw.sheet`).

## Building scales

For drawings at 1/300 and larger (issue #265; the user compared the same drawing in the earlier and the new values and chose the new, 2026-12-14).

- **Pens are fixed on the paper.** A cut is as heavy at 1/5 as at 1/100: `draw/weight-build-*`, colours `draw/build-*`. The pen rule of the site scales is not used; at 1/100 it brings cut, outline and opening all to the 0.50 cap.
- **Line types** and what each says are `LINES`, pattern pitches per scale `HATCH` (`building.ts`). What is taken down is red and also has its own pattern, a short stroke and two dots, so that it reads on a black and white print: the dashed lines have no dots, and the site boundary is long strokes 0.42 wide.
- A cut at 1/100 is a grey area with a black edge, since a pattern would close up; at 1/20 and 1/5 the material shows. Earth under a section is short strokes in threes.
- **Figures carry no comma** (3000, +4200). Every size of a mark is a role or stands in `cad-marks.ts` and `cad.css`.

Where the values come from. "Measured" is measured on the office's delivered working drawings (A3, 2023). "By eye" follows their shape, with sizes set by eye in a drawing set the office made after them in 2026, which the user took as the model. "Chosen" was set in that drawing set or here.

|          | Measured                                             | By eye                                                                                         | Chosen                                                                                                                                                                                                                                                                                                                                   |
| -------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pens     | 0.254 cut, 0.191 thin parts, 0.127 marks and leaders | 0.42 site boundary (0.51 there)                                                                | 0.127 edges seen (0.042 there), 0.10 dimensions (0.127 there), 0.09 furniture, 0.07 context and dashed lines (0.042 and 0.021 there, too thin for a screen), axes 0.06 in grey #999 as in the 2026 drawing set (issue #318), 0.16 taken down, 0.05 patterns in grey #8c8c8c, glass seen in an elevation 0.06 in #333 (line type `glass`) |
| Dashes   |                                                      | the order of strokes in the site boundary (long stroke 9, 20 there) and the axis (6, 12 there) | above, hidden, door swing, taken down                                                                                                                                                                                                                                                                                                    |
| Text     | no comma in figures                                  | heights, beside glyphs that stand 1.5 (figures), 2.5 (room names), 4.1 and 7.0 (title) there   | the light face                                                                                                                                                                                                                                                                                                                           |
| Marks    |                                                      | the shape of bubble, level, section, entry, north, title, tick, room box, arrow and dot        | their sizes; the callout and the break line                                                                                                                                                                                                                                                                                              |
| Patterns |                                                      | concrete, earth, insulation                                                                    | steel, the grey of a cut, every pitch                                                                                                                                                                                                                                                                                                    |
| Sheet    | the frame, the strip's width, 0.191 and 0.127        | the strip's cells                                                                              | the band at the foot                                                                                                                                                                                                                                                                                                                     |

## The sheet

A3 landscape: the frame 10 inside the paper, 20 at the left, in 0.191; a strip 45 wide at its right with cells in 0.127 (`frames.ts`, `stripCells`): mark, office, NOTE, revision table, project, drawing title, drawn by and scale, sheets and date, location, drawing number.

- **No person's name in any cell.** DRAWN BY holds the office's name.
- The first cell holds the office's mark as the office's drawing set draws it there, filling its box (42.3 x 20.2, `MARK_BOX` in `frames.ts`; `public/images/brand/sheet-mark-*.svg`, the user's choice, 2026-12-15, issue #318). Screens and boards keep their own mark (`mark-*.png`, the user's choice, 2026-12-14). Name, marks, web address and address are `UI.draw.office`, one place; another office or a project sets its own there. `mark: 'empty'` leaves the cell free. The cell under it holds the office's web address and address where the drawing set writes them, by default (the user's choice, 2026-12-15, knowing the repository is public).
- Every place and text height in the strip is the drawing set's (`AT` in `frames.ts`, `draw/text-tb-*`): the project in two lines when its value has a line break (name, then the lot), the drawing title and number larger than the other values, the location smaller.

- `UI.draw.a3.sheet(svg, cells, { over, notes })` draws the sheet round a drawing, with the strip written; `over` is what no switch hides, the key map; `notes` the sheet's own notes (the drawing set gives each sheet its own). `UI.draw.a3.field` is the field the drawing stands in.

## The key map

Every elevation, section and detail has one (user, 2026-12-14, issue #287): a small plan that says where one is looking. A plan has none.

- **Place and size:** 52 x 41, at the upper right of the field, 5 inside its frame, the same on every sheet (`SIZE` in `keymap.ts`). KEY MAP stands under it at the right.
- It lies the way the plan lies on its sheet, and always has the north arrow. The rule that a key map with north up has none is for the key plan of a deck page (`docs/layout.md`), not for this one.
- The building is pale grey; the site line and the houses next door are faint.
- One mark says where: an **elevation** the viewed face as a heavy line and one arrow; a **section** the section mark of the plan, the same part (`cad-marks.ts`, `sectionMark`); a **detail** a circle and the cut it is taken on as a short heavy line.
- **The project gives data, not a drawing:** `KeyPlan` (outline, site, neighbours, how the plan is turned, north), once for the set, and per sheet what it looks at (`Looking`). The office's drawing set gives the map a window on the plan and a scale (`seen`, `scale`; issue #318); left out, the window is the building and the scale the largest round one that leaves room for the marks.
- **No room is said, not solved by shrinking.** `keyMap.draw` takes what the drawing covers (`taken`) and throws, naming the part and by how much it reaches in. Then move the drawing or change its scale.
- **Checked on the drawn sheet:** `keyMap.read` measures every line and letter on the page and `keyMap.check` fails when one lies in the map's place, or when its place or size is another than on the other sheets. `scripts/check/draw-props-probe.ts` does this for the samples, on the screen and as printed. A project runs the same two on its own sheets.

Its pens and words are the 2026 drawing set's (issue #318): the frame in the axis pen, the site 0.13 and the houses and lots next door 0.055 in grey #777 (`lines` for those that are not closed), the viewed face 0.6, KEY MAP 1.7 high, the arrow on the line through the middle of the building, 1.4 before it. Only the place, the size and the kinds of mark are the user's. Every other size is chosen (the words 1.7 high, 8 of paper round the building, the arrow 5.4, the circle 8.8, the section mark 0.72 of the plan's).

## What can be switched, and the side of use

- **What is taken down is on from the start** in a drawing where it can be switched (user, 2026-12-14). Such a part is drawn through `building.layer(id, svg)`; `LAYERS` holds what is on from the start, and `switchLayer` switches it on a page.
- **A print follows the screen** (user, 2026-12-15): what is switched off is not printed. While it is off, `building.offNote` says so beside the key, on the screen only. `LAYERS.removed.print` is the one place to turn this: `always` prints it whatever the switch says, and the words follow.
- **A hollow triangle beside equipment or furniture points to the side people use it from** (user, 2026-12-14): `cad.useSide`, 0.6 off that side, paper-sized like every mark. The drawing's key says what it means: `UI.draw.key({ medium: 'firm' }, x, y, rows)` with the rows of `UI.draw.keyRows`. The filled triangle is an entry.

## Leaders and dimensions

The office's rules (user, 2026-12-14; the shape corrected the same day, issue #270); `rules.ts` holds them and fails on a break. They hold for every leader: CAD, site plan and deck.

- **Shape: one bend at most.** Usually one long straight line at 45 degrees from the thing, then a short level shelf at the words (`SHELF`, 3 mm, 1 more or less, unless the drawer gives another). Where the words stand beside the thing, one level line. A right angle only where neither reaches; moving the words is better. Never a cut corner, never upright + 45 + level.
- **Place: near the thing,** where its 45 degree line arrives. A short leader comes before aligned words; words share a column or even steps only where these shapes give it.
- A leader crosses no other leader, no other words and no room that is not its thing's, and as little of other materials as it can.
- A dot lies in a surface, a material or a room; an arrow touches an edge, a line or a thin part, from outside it.
- **The drawer gives the leader, as the office's drawing set does** (issue #318): a note's `rise` (how far down the paper its words stand, 0 for a level line) and `shelf` (3 after 45 degrees, `LEVEL` 6 for a level line, unless given) are drawn as they are, with no longest leader. `rules.checkLeaders` still fails a crossing or words on words.
- **Where no rise is given, the part finds the place.** `building.leaders(notes, where)` takes the things and the free paper (`words`), the rooms and the materials (`over`): `place` tries 45 degrees first, then a level line, takes the shortest, and throws, naming the note, when none fits. Then give more free paper or another place on the thing. `level: true` asks for a level line; `square: true` allows a right angle as the last resort.
- `checkShape` checks one line, `checkLeaders` a whole drawing. A board's leader (`UI.draw.leader`) refuses any other shape. The upright pins of the layout system's lane graph tie a name to a day on a time axis; they are no drawing leaders.
- Dimensions go in steps of 10 mm and a chain adds up to its total: `chain` rounds the places, not the lengths between them. A detail, 1/20 and larger (user, 2026-12-14), prints the true mm (`stepAt`).
- A figure whose space is too small moves along its line, as the office drawing set moves it (`put` of `cad.dimension`, paper mm per figure; issue #318).
- A clear width, what one really passes through, is rounded down, never up (user, 2026-12-14, issue #275): `clear` for a single one, the third argument of `chain` for those in a chain, where the wall beside it takes up the difference. `checkChain` fails on one printed wider than it is.
- Levels go in the same steps (issue #275), rounded from ±0 as the places of a chain are, so that levels and storey heights agree. `level` and `planLevel` take the true height and the scale.
- A minimum set by law is never rounded up; name it in `exact` (`checkChain`).

## Open

- **1:800 or 1:1200 for a building on its site.** One line of the older source rules says 1:800; the tables and the rest say 1:1200. 1:1200 is used; the conflict is not settled.
- **Inferred.** The stage point has no size in the source; it is derived from the number mark. The outline pen 0.25 of the site drawings was the pen of room text there.
- **Not yet:** the zoning palette (solid zone fills, read from an earlier masterplan; whether it is
  office-generic is open); the full firm set for stairs, doors, windows, trees and parking; a binary
  `.ctb` writer (the pen table per scale is data only, shown in the drawing box panel).
- **Hair pen at the base scale.** The firm table gives 0.01 mm for 1 m contours and parking, but the firm floor is 0.02 mm, so the pen rule plots it at 0.02. Which wins is open.
- **Still a local value:** the plan-earth hatch grey (a mix of two line roles).
- **Material hatches:** concrete, steel, insulation and earth for 1/100, 1/20 and 1/5 (topic `building`); 1/10 takes the pitch of 1/20, 1/50 that of 1/100. Other materials are not drawn.
