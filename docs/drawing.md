# Drawing system

The marks and rules that go on architectural drawings: north arrow, scale bar, numbers, entry marks, leaders, room names, keys,
view titles, the sheet frame and the CAD marks. Prefix `draw-`. Shown in the catalogue as "도면 시스템".

Values come from the office's earlier drawing rules: the firm's CAD rules in paper mm and the deck rules in pt (1 pt = 0.3528
mm). Client items (colours, logo, typeface) are left out, and no sample drawing names a project.

## Files

`src/lib/drawing/`: what each file does and which functions it gives is in its head comment (`draw.ts`, `cad-marks.ts`,
`cad-records.ts`, `keymap.ts`, `building.ts`, `rules.ts`, `samples.ts`); the marks of one topic and their registry entries are in
`topics/<topic>.css` and `.ts` (`orient`, `marks`, `labels`, `frames`, `cad`, `building`). The values and the drawing themes are in
`src/tokens/drawing/tokens.draw.css`, their Korean names in `src/tokens/tokens.ts` (`drawing`). The Figma export writes them as
a collection of their own (`public/figma/variables-draw*.json`). Page templates use the marks through the layout helpers
(`docs/layout.md`, "Marks of the drawing system").

## CAD records

Every part that is a block or a styled object in the office's CAD files carries what it is there (issue #320), so that the
shared skill that turns a drawing into the office's DWG (drawing-to-cad, AccountSwitch) writes it without guessing. The field
names were agreed with that side.

- **One place:** `src/lib/drawing/cad-records.ts` (`cadStandard` for the whole set, `cadRecords` per item), written by
  `scripts/export-catalog.ts` as `src/lib/catalog/cad.json`, the file the converter reads.
- **Units:** model mm at 1/100; at 1/n multiply by n/100. A block's definition and its attributes' places and heights are in
  block units, multiplied by the insert scale first. A dimension's or leader's style is `LFTH_<s>`, s the nearest of `dimScales`.
- **Nothing guessed.** A value that was not handed over stands in the record's `missing`, and the converter stops there. `none`
  names what the office's file was looked through for and does not have; the converter goes on. Tests fail a `firm` part without
  a record, a needed field that is neither given nor named missing, and a cad.json that is not the records.
- **Ours as the office's** (the user, 2026-12-15): where the office has no block, the attributed blocks made for the first
  project on this standard are the standard: 축기호, 도면명, 방위, 주출입구, 부출입구, 단면기호-ATT, 실명박스-면적; and 상세기호 for the
  callout, made here, with its range and leader as plain lines outside the block (`lines`).
- **A pattern's scale follows the drawing's** (the user, 2026-12-15): the table's value holds at 1/100, twice that at 1/200,
  half at 1/50, so the spacing on the paper is the same at every scale (`standard.patternScale`).
- `LEVEL-PL` has the tag FL on both attributes, so it is filled by order; the delivered set writes SL below and FL above.
- `patterns` is the office's table "축척별 재료 표기"; it names 1/10 and larger, 1/20 and 1/30, up to 1/50, and 1/100 and
  smaller. A scale between is not in it.
- Which building part lies on which layer is the drawing's own (a project's), not a part's.

## In the catalogue

- **A cell shows the part alone, at its true size on paper, centred on white paper** (the user, 2026-12-15, issue #318): no
  cropped site, roads, colour fills or zoom note. A view larger than the cell is fitted whole. Whole drawings and A3 sheets
  stay whole.
- `item.zoom` ("크게" in the right panel) is chosen so that the smallest paper text is at least 11 px.
- `use` is one plain line saying when to use the mark; rules that are not values go in `rules`, shown folded as "규칙".

## Rules

- **Unit.** Every length is paper mm, written as a bare number. A drawing is an SVG whose user unit is one paper mm, so a role
  is used as `calc(var(--draw-...) * 1px)`.
- **Paper stays white in every UI theme.** No `draw/*` role points at a `color/*` role, and UI themes never set `--draw-*`. Only
  a drawing theme re-points drawing roles, on an element with `data-draw-theme`: `paper` (default), `deck-dark` (a drawing on a
  dark deck page), `cad` (a monochrome plot: every pen black, fills drop out, weight alone gives the order).
- **Pens of site drawings**, for scales smaller than 1:300 (the user kept them, 2026-12-14). Weights are given at 1:1200; at
  another scale a pen is rule A `w x 1200/scale` or rule B `w x sqrt(1200/scale)` (default), never below 0.02 mm nor above
  `draw/weight-cap` 0.50 (`UI.draw.pen`). On screen no line is thinner than `draw/weight-floor`, 0.05.
- **Marks are paper-sized** at every scale; only the scale bar's length follows the scale.
- **One look for every mark** (issue #318): the site plan's and the deck's marks take the building drawings' ink and the light
  CAD face, and there is one north arrow. The office's set has no deck, scale bar or numbered marks, so those keep their own
  values. A site plan that needs heavier marks takes another value, not another shape.
- **A CAD form and a deck form** each have their sizes: entry mark, view title, north arrow (its size only) and leader.
- **Text heights are the em.** A role is used as a font size; a figure or a capital stands 0.73 of it high.
- **No backing.** No halo or white box behind any text or mark; move or shrink the text instead. Two exceptions, both of the CAD
  drawing: a room's name on a building plan stands in a box, and a bubble, section mark or callout is filled with paper.
- **No scale bar on CAD sheets.** A CAD sheet gives its scale as text in the view title.

## Building scales

For drawings at 1/300 and larger (issue #265; the user compared the same drawing in the earlier and the new values and chose the
new, 2026-12-14).

- **Pens are fixed on the paper.** A cut is as heavy at 1/5 as at 1/100: `draw/weight-build-*`, colours `draw/build-*`. The pen
  rule of the site scales would bring cut, outline and opening all to the 0.50 cap at 1/100.
- **Line types** and what each says are `LINES`, pattern pitches per scale `HATCH` (`building.ts`). What is taken down is red and
  also has its own pattern, so that it reads on a black and white print.
- A cut at 1/100 is a grey area with a black edge, since a pattern would close up; at 1/20 and 1/5 the material shows.
- **Figures carry no comma** (3000, +4200).

Where the values come from. "Measured": on the office's delivered working drawings (A3, 2023). "By eye": their shape, with sizes
from a drawing set the office made in 2026, which the user took as the model. "Chosen": in that set or here.

- **Pens.** Measured: 0.254 cut, 0.191 thin parts, 0.127 marks and leaders. By eye: 0.42 site boundary. Chosen: 0.127 edges
  seen, 0.10 dimensions, 0.09 furniture, 0.07 context and dashed lines, 0.06 axes and glass seen in an elevation, 0.16 taken
  down, 0.05 patterns.
- **Dashes.** By eye: the order of strokes in the site boundary and the axis. Chosen: above, hidden, door swing, taken down.
- **Text.** Measured: no comma in figures. By eye: heights. Chosen: the light face.
- **Marks.** By eye: the shapes. Chosen: their sizes, the callout and the break line.
- **Patterns.** By eye: concrete, earth, insulation. Chosen: steel, the grey of a cut, every pitch.
- **Sheet.** Measured: the frame, the strip's width, its lines. By eye: the strip's cells. Chosen: the band at the foot.

## The sheet

A3 landscape: the frame 10 inside the paper, 20 at the left; a strip 45 wide at its right (`frames.ts`, `stripCells`, `AT`).

- **No person's name in any cell.** DRAWN BY holds the office's name.
- The first cell holds the office's mark as its drawing set draws it (`public/images/brand/sheet-mark-*.svg`; the user,
  2026-12-15, issue #318); screens and boards keep `mark-*.png` (the user, 2026-12-14). `mark: 'empty'` leaves the cell free.
- The cell under it holds the office's web address and address by default (the user, 2026-12-15, knowing the repository is
  public). Name, marks and addresses are `UI.draw.office`, one place; another office or a project sets its own there.
- `UI.draw.a3.sheet(svg, cells, { over, notes })` draws the sheet round a drawing; `over` is what no switch hides (the key map),
  `notes` the sheet's own notes. `UI.draw.a3.field` is the field the drawing stands in.

## The key map

Every elevation, section and detail has one (the user, 2026-12-14, issue #287): a small plan that says where one is looking. A
plan has none.

- **Place and size:** 52 x 41, at the upper right of the field, 5 inside its frame, the same on every sheet (`SIZE` in
  `keymap.ts`). KEY MAP stands under it at the right.
- It lies the way the plan lies on its sheet, and always has the north arrow. (That a key map with north up has none is the rule
  for the key plan of a deck page.)
- One mark says where: an **elevation** the viewed face as a heavy line and one arrow; a **section** the section mark of the
  plan; a **detail** a circle and the cut it is taken on.
- **The project gives data, not a drawing:** `KeyPlan` once for the set, and per sheet what it looks at (`Looking`). `seen` and
  `scale` give the map a window on the plan and a scale (issue #318); left out, the window is the building.
- **No room is said, not solved by shrinking.** `keyMap.draw` takes what the drawing covers (`taken`) and throws, naming the part
  and by how much it reaches in. Then move the drawing or change its scale.
- **Checked on the drawn sheet:** `keyMap.read` measures the page and `keyMap.check` fails when a line lies in the map's place or
  the place or size differs between sheets. A project runs the two on its own sheets (as `scripts/check/draw-props-probe.ts`).

Place, size and the kinds of mark are the user's; pens and words are the 2026 drawing set's (issue #318).

## What can be switched, and the side of use

- **What is taken down is on from the start** in a drawing where it can be switched (the user, 2026-12-14). Such a part is drawn
  through `building.layer(id, svg)`; `LAYERS` holds what is on from the start, and `switchLayer` switches it on a page.
- **A print follows the screen** (the user, 2026-12-15): what is switched off is not printed. While it is off,
  `building.offNote` says so beside the key, on the screen only. `LAYERS.removed.print = always` prints it whatever the switch
  says.
- **A hollow triangle beside equipment or furniture points to the side people use it from** (the user, 2026-12-14):
  `cad.useSide`. The drawing's key says what it means (`UI.draw.key` with the rows of `UI.draw.keyRows`). The filled triangle is
  an entry.

## Leaders and dimensions

The office's rules (the user, 2026-12-14, issue #270); `rules.ts` holds them and fails on a break. They hold for every leader:
CAD, site plan and deck.

- **Shape: one bend at most.** Usually one long straight line at 45 degrees from the thing, then a short level shelf at the words
  (`SHELF`, 3 mm). Where the words stand beside the thing, one level line. A right angle only where neither reaches; moving the
  words is better. Never a cut corner, never upright + 45 + level.
- **Place: near the thing,** where its 45 degree line arrives. A short leader comes before aligned words.
- A leader crosses no other leader, no other words and no room that is not its thing's, and as little of other materials as it
  can. A dot lies in a surface, a material or a room; an arrow touches an edge, a line or a thin part, from outside it.
- **The drawer gives the leader** (issue #318): a note's `rise` (how far down the paper its words stand, 0 for a level line) and
  `shelf` are drawn as they are, with no longest leader; `rules.checkLeaders` still fails a crossing or words on words.
- **Where no rise is given, the part finds the place.** `building.leaders(notes, where)` takes the things, the free paper
  (`words`), the rooms and the materials (`over`), and throws, naming the note, when no shape fits: give more free paper or
  another place on the thing. `level: true` asks for a level line; `square: true` allows a right angle.
- Dimensions go in steps of 10 mm and a chain adds up to its total: `chain` rounds the places, not the lengths between them. A
  detail, 1/20 and larger, prints the true mm (the user, 2026-12-14; `stepAt`).
- A figure whose space is too small moves along its line (`put` of `cad.dimension`; issue #318).
- A clear width, what one really passes through, is rounded down, never up (the user, 2026-12-14, issue #275): `clear`, or the
  third argument of `chain`, where the wall beside it takes up the difference.
- Levels go in the same steps, rounded from ±0 (issue #275), so that levels and storey heights agree. `level` and `planLevel`
  take the true height and the scale.
- A minimum set by law is never rounded up; name it in `exact` (`checkChain`).

## Open

- **1:800 or 1:1200 for a building on its site.** One line of the older source rules says 1:800; the rest says 1:1200, which is
  used.
- **Hair pen at the base scale.** The firm table gives 0.01 mm for 1 m contours and parking, but the firm floor is 0.02, which
  the pen rule plots.
- **Inferred:** the size of the stage point, from the number mark; the outline pen 0.25 of the site drawings, the pen of room
  text in the source.
- **Not yet:** the zoning palette (whether it is office-generic is open); the full firm set for stairs, doors, windows, trees and
  parking; a binary `.ctb` writer (the pen table per scale is data only); materials other than concrete, steel, insulation and
  earth.
