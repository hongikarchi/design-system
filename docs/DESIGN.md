# design-system design

How the project looks. This repository is the design system itself.

- The UI look, value by value: `docs/ui.md`, "Where the look comes from". The layout and drawing systems take theirs from the office's own documents: `docs/layout.md`, `docs/drawing.md`. How the three share one value frame: `docs/ui.md`, "Systems".
- How a change of look is picked: `docs/adr/ADR-007-ai-tools-for-the-preset.md`.
- The values: `src/tokens/ui/`, `src/tokens/layout/`, `src/tokens/drawing/`; `src/tokens/tokens.css` imports them all, `src/tokens/tokens.ts` lists the roles with their Korean names.
- The logo, also the favicon: `public/logo.svg`, a near-black tile with four white squares, the last one smaller (the parts of a system). Drawn on a 24-unit grid and checked at 16 px.

## Chart colours

The roles `color/sequential-1` to `-5` and `color/diverging-low-2`, `-low-1`, `-mid`, `-high-1`, `-high-2` (issue #76) are for charts drawn with the `dataviz` skill: sequential for magnitude, diverging for polarity around a baseline. The category colours stay for identity (`docs/ui.md`, "Category colours are not accents").

The office's work has no chart ramp, so the ramps are made from the system's own colours: the categorical overlay's blue (`--raw-cat-1`, `#4e79a7`), light blue (`--raw-cat-11`, `#a0cbe8`) and orange (`--raw-cat-2`, `#f28e2b`), the inks, a dark surface and the pressed grey. The overlay is Tableau's, and so is the pairing of blue for magnitude and orange against blue for polarity. A step that is not one of those colours is an OKLab mix of two of them, written as a hex in `src/tokens/ui/tokens.raw.css`.

### Steps

Step 1 is always the least: palest on a light ground, darkest on a dark one, so a chart never reverses the order by theme. "a + 30% b" is a mix with that share of b; "cat" is a category colour.

| Role | Light | Dark |
|---|---|---|
| `sequential-1` | cat 11 | cat 1 + 50% `#222222` |
| `sequential-2` | cat 11 + 50% cat 1 | cat 1 |
| `sequential-3` | cat 1 | cat 11 + 50% cat 1 |
| `sequential-4` | cat 1 + 30% `#121212` | cat 11 |
| `sequential-5` | cat 1 + 55% `#121212` | cat 11 + 70% `#f2f2f0` |
| `diverging-low-2` | cat 1 + 20% `#121212` | cat 11 + 80% cat 1 |
| `diverging-low-1` | cat 11 | cat 1 + 20% `#121212` |
| `diverging-mid` | `#e5e4e0` | `#363636` |
| `diverging-high-1` | cat 2 + 45% `#e5e4e0` | cat 2 + 45% `#121212` |
| `diverging-high-2` | cat 2 + 50% `#121212` | cat 2 + 30% `#363636` |

A document page keeps its own light or dark steps under any UI theme (`src/tokens/layout/themes/document.css`).

### How to use them

- Continuous magnitude (a heatmap, a choropleth) takes all five sequential steps. Discrete ordered marks (stages, tiers) start at `sequential-2`: on a light ground step 1 is under the 2:1 a discrete mark needs.
- `diverging-mid` is the baseline, never a hue. Discrete marks on either side of it take the ends, `diverging-low-2` and `diverging-high-2`; the inner steps are for continuous fills.
- Gain is the high arm, loss the low one. `flow-in` and `flow-out` are their ends, `flow-whole`, `flow-left` and `flow-short` ink: a product that has its own colours for money sets these five (`docs/ui.md`, "Chart colours").
- Some steps are under 3:1 against the ground (light `sequential-1` and `-2`, `diverging-low-1` and `-high-1`; dark `sequential-1`, `diverging-low-1` and `-high-1`; `diverging-mid` in both), so a chart with these ramps carries a legend, and visible labels or a table view. A number on a fill wears the ink roles, never a chart colour; in a `heat-grid`, whose steps run from pale to dark, it is black or white by the lightness of the step (at least 4.5:1).
- No chart step is a state or point colour. Under colour blindness the orange arm comes close to `danger`, `ok`, `warn`, `accent-strong` and a document page's accent, and the blue steps to `info`, under the `dataviz` skill's target of ΔE 8 (the lowest: light `diverging-high-2` and `danger`, 2.1). That is accepted because a state always carries its sign and label, a chart its legend, and chart text wears ink.

### Checks

Measured with the `dataviz` skill's `scripts/validate_palette.js` (`--ordinal`) on 2026-12-15, against `#ffffff` and `#18181b` (issue #285). Run it again when a step or a ground changes. What fails is the pale end of the light ramps, which is why those steps are for continuous fills only: `sequential-1` and `diverging-low-1` 1.72:1, `diverging-high-1` 1.78:1. The dark `sequential-1` stands just at the floor, 2.00:1, and at 1.68:1 on the hover fill. The two sides of the diverging ramp are at least ΔE 12.9 apart under colour blindness.

## The program's screens

What each screen shows and does is `docs/SPEC.md`, "Screens". This section says how they look.

The screens stand on the catalogue's page and its frame (ADR-008). References gave structure and flow only, never their look, icons or pictures: GitHub Desktop (repositories in a side column, the branch always in sight, a change shown file by file before it is kept), Tokens Studio for Figma (the rows of 값), Supernova (개요), Storybook (a card of 부품 and its right column).

### Look

- The program is the application medium (`docs/ui.md`, "One theme mechanism, three media"): the shared roles on `:root` and the default theme.
- The window is made for a desktop screen 1280 to 1920 wide. Below `--screen-pc-from` it takes a phone form, one region at a time (`docs/SPEC.md`, "The frame").
- The project's name and branch stand on one line in the head of the left column; a long branch is cut, never the window.
- A card of a part only the preset has draws its picture at 40% and its name in `--color-ink-2`: what the project has leads, and every name stays readable.
- One thing leads on each screen, and its main action is the one primary button. In the change dialog that is 프로젝트에 저장; for a delete it is the filled danger button (`danger-filled`), the one place a red button stands. A button that only starts a deletion (지우기) is the quiet `danger` form.
- Category colours are not used: nothing on these screens is a category.
- Names of values, paths, branches, values and diffs are set in `--font-mono`; everything else in `--font-sans` with the UI type roles.
- A change made outside the program has an `info` tag (밖에서 바뀜) beside the row's name; an uncommitted file in a preview a `warn` tag.
- First-use guidance above the samples, the explanation above a part's file list and the optional AI setup are ordinary body text (#334).
- In the change dialog the confirmation and cancel stay in sight while the file list scrolls, with a short summary above it.
- Editable colour codes and numbers have their own control edge on desktop. Template counts and format labels are secondary ink with at least 4.5:1.

### Parts of each screen

A screen is composed of the React components under `src/components/` (ADR-005) and has no layout code of its own; which ones is what its file in `src/pages/` imports. The catalogue draws the cards, the values and their columns (`src/lib/catalog/`), React the screens of the rail, their right column and the dialogs; both read one state (`src/lib/program/session.ts`). `src/lib/program/frames.ts` lists every screen and state by address, and `/sitemap` links them.

### Missing parts

None is missing now. A part that a screen needs and the UI system lacks is designed from its roles and added to the system, registry entry and React component together (ADR-005), never drawn in the page. `app-frame`, the frame of a window or a web screen, is one of them: a UI item and not a layout template, since the templates are fixed pages scaled as a whole and a web screen reflows. Its properties are in `src/lib/ui/topics/navigation.ts`.
