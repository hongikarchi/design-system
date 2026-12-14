# Drawing system

The marks and rules that go on architectural drawings: north arrow, scale bar, numbers, entry
marks, leaders, room names, keys, captions, view titles, and later the sheet frame and the CAD
marks. Prefix `draw-`. Tracked in issue #8. Shown in the same catalogue as the UI system
(`src/pages/Catalog.tsx`, tree "도면 시스템").

Values come from the office's earlier drawing rules: the firm's CAD rules in paper mm and the deck
rules in pt (1 pt = 0.3528 mm). Client items (the client's colours, logo and typeface) are left out.

## Files

| File | What it holds |
|---|---|
| `src/tokens/drawing/tokens.draw.css` | Level 1 raw drawing values and level 2 `draw/*` roles; the drawing themes `deck-dark` and `cad`. |
| `src/tokens/tokens.ts` (`drawing`) | The `draw/*` roles with Korean names, for the values editor and the exports. |
| `src/lib/drawing/draw.css`, `draw.ts` | The sheet every mark sits on (`UI.draw.sheet`), pen tiers, text, the pen rule, the neutral sample drawings (site 1:1200, plan 1:300, section 1:300). |
| `src/lib/drawing/building.ts` | What drawings at 1/100, 1/20 and 1/5 share: line types, material patterns, notes, the neutral detail (`UI.draw.building`). |
| `src/lib/drawing/rules.ts` | The office's rules for leaders and dimensions as functions that draw and check (`UI.draw.rules`); tests in `tests/drawing-rules.test.ts`. |
| `src/lib/drawing/topics/<topic>.css`, `<topic>.ts` | Level 3: the marks of one topic and their registry entries. `topics/index.ts` registers them after the UI topics. |

The Figma export writes the roles as their own collection: `public/figma/variables-draw.json`
(paper) and `variables-draw-<theme>.json`.

## Topics

| Topic | Marks |
|---|---|
| `orient` 방향과 축척 | north arrow, scale bar, north and scale pair |
| `marks` 번호와 표시 | place mark, sequence mark, stage point, entry mark |
| `labels` 이름과 글 | leader label, room name, key, caption, view title |
| `frames` 도면의 틀 | title block, sheet frame, drawing box (with the pen table per scale and rule in the panel) |
| `cad` CAD 표시 | dimension, level mark, grid bubble, section mark, callout, hatch |
| `building` 건물 도면 | line types, note leader, material pattern, break line, revision table |

The grid bubble, section mark and callout follow the firm's CAD blocks (`firm: true`, badge "CAD 블록"), drawn from the archived sizes.

## On pages

The page templates (`src/lib/templates/`) use these marks through the layout helpers (`docs/layout.md`, "Marks of the drawing system"): north arrow and scale bar, place and sequence marks, leader and key, read from `UI.draw.north`, `bar`, `mark`, `leader` and `key`.

## In the catalogue

- A cell fits the item's `view` whole; a mark never crosses the cell edge (checked). Long marks take two columns (`wide`).
- The right panel's preview opens fitted like the cell. "크게" draws the view at `item.zoom` (chosen so the smallest paper text is at least 11 px) and "실제 크기" at 1; both scroll. Checked by `scripts/check/pv-fit-probe.ts`.
- `use` is one plain line saying when to use the mark; measurements live in the 값 rows. Rules that are not values go in `rules`, shown in a folded "규칙" section.

## Rules

- **Unit.** Every length is paper mm, written as a bare number. A drawing is an SVG whose user unit is
  one paper mm, so a role is used as `calc(var(--draw-...) * 1px)`. The values editor shows mm and the
  size on screen at 100 % (1 mm = 3.78 px).
- **Paper stays white in every UI theme.** No `draw/*` role points at a `color/*` role, UI themes never
  set `--draw-*`, and a UI theme exported from the editor leaves drawing roles out. Only a drawing
  theme re-points drawing roles, on an element with `data-draw-theme`:

  | Drawing theme | For |
  |---|---|
  | `paper` (default) | light paper, print |
  | `deck-dark` | a drawing on a dark deck page: greys become white with opacity, marks white |
  | `cad` | a monochrome CAD plot: every pen black, fills drop out, weight alone gives the order |

  Every drawing item has a `theme` property, so each theme can be tried in the right panel.
- **Pens.** Weights are given at the base scale 1:1200 (the firm's A3 pen table: walls 0.30, outlines
  0.25, openings 0.18, marks and grid 0.13, elevation 0.12, grey 0.06, roads and 5 m contours 0.02,
  1 m contours 0.01; frame 0.50, cells 0.18). At another scale a pen is
  rule A `w x 1200/scale` or rule B `w x sqrt(1200/scale)` (default), never below 0.02 mm nor above
  `draw/weight-cap` 0.50 mm (`UI.draw.pen`). On screen no line is thinner than `draw/weight-floor`.
- **Marks are paper-sized.** A mark keeps its paper size at every scale; only the scale bar's length
  follows the scale.
- **Firm values are the source; deck sizes are derived.** For the entry mark and the leader, deck size
  = firm mm x `draw/size-deck-k` (1.2: the 2.6 mm entry triangle becomes 3.1 mm, the deck's 9 pt).
- **No backing.** No halo or white box behind any text or mark; move or shrink the text instead.
- **Scale bar on CAD sheets: no.** A CAD sheet gives its scale as text in the view title. The bar is
  a deck and web mark.
- **Building plans default to 1:1200.**
- **The sample drawings name no project.** Every mark is shown on the shared site, plan or section.

## Building scales

For drawings at 1/100, 1/20 and 1/5 (topic `building`, issue #265). The scales from 1:1200 keep their own pens and rule above; the two sets never mix on one drawing.

- **Pens are fixed on the paper.** A cut is as heavy at 1/5 as at 1/100: `draw/weight-build-*`. The pen rule of the site scales is not used; at 1/100 it would bring every pen of cut, outline and opening to the 0.50 cap.
- **Where the values come from.** Measured on the office's delivered working drawings (A3, 2023): the widths 0.254, 0.191 and 0.127. Their shape followed by eye: the order of the site boundary's and the axis's strokes, and the concrete, earth and insulation patterns. Chosen, not measured: 0.127 for edges seen (0.042 there), 0.09 for furniture and 0.07 for context (0.042 there, too thin for a screen); the boundary 0.42 (0.51 there); the lengths of all dashes; every pattern's pitch; the steel pattern; the red of what is taken down.
- **Dash patterns** and what each line type says stand in `LINES`, pattern pitches per scale in `HATCH` (`building.ts`). At 1/100 concrete and steel are a grey fill, because a pattern would close up.

## Leaders and dimensions

The office's rules (user, 2026-12-14); `rules.ts` holds them and fails on a break.

- The slanted piece of a leader is always at 45 degrees, the rest level or upright. The words of one side stand in one column at even steps. No two leaders cross (`checkLeaders`; `leaders()` refuses to draw a column that fails).
- A dot lies in a surface, a material or a room; an arrow touches an edge, a line or a thin part.
- Dimensions go in steps of 10 mm and a chain adds up to its total: `chain` rounds the places, not the lengths between them. A detail, taken as 1/20 and larger, prints the true mm. A minimum set by law is never rounded up; name it in `exact` (`checkChain`).
- The title strip carries no person's name.
- The older `leader-label` (any angle, or one right angle) is for site plans and decks; whether it takes the 45 degree rule too is the user's choice (issue #265).

## Open

- **1:800 or 1:1200 for building plans.** One line of the source rules says building plans are drawn
  at 1:800; the tables and the rest say 1:1200. 1:1200 is used; the conflict is not settled.
- **Inferred units.** The firm north arrow's circle "12" is taken as mm. The stage point has no size in
  the source; it is derived from the number mark. The outline pen 0.25 mm is the firm's room-text pen,
  used here for outlines.
- **Deck leader.** The deck drew leaders 0.5 pt (0.18 mm); derived from the firm's 0.1 mm it becomes
  0.12 mm. Not checked against a deck yet.
- **Not yet:** the zoning palette (solid zone fills, read from an earlier masterplan; whether it is
  office-generic is open); the full firm set for stairs, doors, windows, trees and parking; a binary
  `.ctb` writer (the pen table per scale is data only, shown in the drawing box panel).
- **Hair pen at the base scale.** The firm table gives 0.01 mm for 1 m contours and parking, but the firm floor is 0.02 mm, so the pen rule plots it at 0.02. Which wins is open.
- **Still local values** (not roles yet): the hatch grey (#808080 in the source, now a mix of two line roles), the section earth fill (20 % grey), the screen frame line (at least 2 px, 0.25 % of the paper height), the title block's cell layout, strip sizes and margins (inferred from the A3 field corners).
- **Inferred shapes:** the level mark (the firm block is not in the archive), the section mark pointer, the concrete hatch.
- **Material hatches:** concrete, steel, insulation and earth for 1/100, 1/20 and 1/5 (topic `building`); 1/10 takes the pitch of 1/20, 1/50 that of 1/100. Other materials are not drawn.
- **Waiting for the user's choice (issue #265):** the marks, text heights and the title strip of the existing items against the measured ones.
