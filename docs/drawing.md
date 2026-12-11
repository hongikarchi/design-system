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
- **Material hatches per scale band:** only a simplified concrete pattern; the full set (1/10, 1/20-30, 1/50, 1/100 and smaller) is not drawn.
