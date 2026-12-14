# design-system design

How the project looks. This repository is the design system itself: the UI system's look is drawn after shadcn/ui (MIT), built as this system's own values and parts, and the layout and drawing systems' look is taken from the office's own documents (`AGENTS.md`); AI tools compose and polish it, with the user picking each change from before and after (`docs/adr/ADR-007-ai-tools-for-the-preset.md`). Where the UI look comes from, value by value, is `docs/ui.md`, "Where the look comes from".

Design system: this repository. How the three systems share one value frame, and what each keeps on purpose, is in `docs/ui.md`, "Systems"; each system's own rules are in `docs/ui.md`, `docs/layout.md` and `docs/drawing.md`.

| What | Where |
|---|---|
| Values: raw values and roles per system | `src/tokens/ui/`, `src/tokens/layout/`, `src/tokens/drawing/`; `src/tokens/tokens.css` imports them all, `src/tokens/tokens.ts` lists the roles with their Korean names |
| The UI, drawing and layout systems | `src/lib/ui/`, `src/lib/drawing/`, `src/lib/layout/` |
| Page templates | `src/lib/templates/` |
| Fonts | `public/fonts/` |
| The project's logo, also the favicon: a near-black tile with four white squares, the last one smaller (the parts of a system). Drawn by hand on a 24-unit grid and checked at 16 px | `public/logo.svg` |
| The browser build for pages opened from disk | `public/lib/design-system.js` (`docs/layout.md`, "Files") |
| Figma variables and components, generated | `public/figma/` |
| The catalogue and the template viewer | `src/pages/` over `src/lib/catalog/` and `src/pages/template-viewer.ts` |

## Chart colours

The roles `color/sequential-1` to `-5` and `color/diverging-low-2`, `-low-1`, `-mid`, `-high-1`, `-high-2` (group 색: 차트, issue #76) are for charts drawn with the `dataviz` skill: a sequential ramp for magnitude, and a diverging ramp for polarity around a baseline. The category colours stay for identity (`docs/ui.md`, "Category colours are not accents").

The office's work has no chart ramp of its own, so the ramps are made from the system's own colours: the categorical overlay's blue (`--raw-cat-1`, `#4e79a7`), light blue (`--raw-cat-11`, `#a0cbe8`) and orange (`--raw-cat-2`, `#f28e2b`), the inks, a dark surface and the pressed grey. The overlay's values are Tableau 10's and Tableau 20's, and Tableau's own ramps for that set are blue for magnitude and orange against blue for polarity; the ramps here follow that pairing. A step that is not one of those colours is an OKLab mix of two of them, written as a hex in `src/tokens/ui/tokens.raw.css` (`--raw-blue-*`, `--raw-orange-*`, named by OKLCH lightness in hundredths).

### Steps

Step 1 is always the least: palest on a light ground, darkest on a dark one, so a chart never reverses the order by theme. In the mixes, *t* is the share of the second colour.

| Role | Light | Source | Dark | Source |
|---|---|---|---|---|
| `sequential-1` | `#a0cbe8` | category 11 | `#384c61` | category 1 → dark surface `#222222`, t 0.5 |
| `sequential-2` | `#76a1c7` | category 11 → category 1, t 0.5 | `#4e79a7` | category 1 |
| `sequential-3` | `#4e79a7` | category 1 | `#76a1c7` | category 11 → category 1, t 0.5 |
| `sequential-4` | `#3b5876` | category 1 → ink `#121212`, t 0.3 | `#a0cbe8` | category 11 |
| `sequential-5` | `#2c3d4f` | category 1 → ink `#121212`, t 0.55 | `#dae6ee` | category 11 → dark ink `#f2f2f0`, t 0.7 |
| `diverging-low-2` | `#426286` | category 1 → ink `#121212`, t 0.2 | `#5e89b4` | category 11 → category 1, t 0.8 |
| `diverging-low-1` | `#a0cbe8` | category 11 | `#426286` | category 1 → ink `#121212`, t 0.2 |
| `diverging-mid` | `#e5e4e0` | the pressed grey, `--raw-light-bg-active` | `#363636` | the pressed grey, `--raw-dark-bg-active` |
| `diverging-high-1` | `#efb788` | category 2 → pressed grey `#e5e4e0`, t 0.45 (category 11's lightness) | `#845328` | category 2 → ink `#121212`, t 0.45 |
| `diverging-high-2` | `#794c26` | category 2 → ink `#121212`, t 0.5 | `#b67339` | category 2 → pressed grey `#363636`, t 0.3 |

The dark values are set by `themes/dark.css`. A document page keeps its own light or dark steps under any UI theme (`src/tokens/layout/themes/document.css`).

### How to use them

- Continuous magnitude (a heatmap, a choropleth) takes all five sequential steps; the first may fade towards the ground. Discrete ordered marks (stages, tiers) start at `sequential-2`, which still stands off the ground.
- The diverging ramp has the same number of steps on each side; `diverging-mid` is the baseline, the neutral grey, never a hue. Discrete marks on either side of a baseline (bars above and below zero) take the ends, `diverging-low-2` and `diverging-high-2`; the inner steps and the middle are for continuous fills, since the light inner steps are under the 2:1 a discrete mark needs.
- Some steps are under 3:1 against the ground (light `sequential-1` and `-2`, `diverging-low-1` and `-high-1`; dark `sequential-1`, `diverging-low-1` and `-high-1`; `diverging-mid` in both, on purpose, as it means nothing), so a chart that uses them carries visible labels or a table view, as the `dataviz` skill requires. Every chart with these ramps has a legend; a number on a fill wears the ink roles, never a chart colour.
- The state colours and the point colour keep their meanings. No chart step is one of their values, and none is within ΔE 11 (OKLab × 100, normal vision) of `ok`, `danger`, `accent`, `accent-strong` or a document page's accent `#ff4d1a`; the darkest orange step stands at 8.0 from the light `warn`, which moved nearer when the state colours changed (issue #251). Under colour blindness the orange arm comes close to the warm state and point colours, and the blue steps sit near `info`; the pairs under the `dataviz` skill's colour-blind target of ΔE 8 are below. They are accepted because a state always carries its sign and label, a chart its legend, and chart text wears ink, never a chart colour; `info` is the colour of links and notes, and category 1 already sits as near it (6.7).

| Chart step | Near | Colour-blind ΔE | Normal ΔE |
|---|---|---|---|
| light `diverging-high-2` `#794c26` | `danger` `#c9302d` | 2.1 | 15.8 |
| dark `diverging-high-2` `#b67339` | `danger` `#ff6467` | 6.0 | 14.8 |
| light `diverging-high-2` `#794c26` | `accent-strong` `#b4532f` | 6.6 | 11.8 |
| light `diverging-high-2` `#794c26` | `ok` `#24744d` | 5.4 | 14.3 |
| light `diverging-high-2` `#794c26` | `warn` `#92600b` | 7.8 | 8.0 |
| light `diverging-low-2` `#426286` | `info` `#32669a` | 3.3 | 3.4 |
| light `sequential-3` `#4e79a7` | `info` `#32669a` | 6.4 | 6.7 |
| light `sequential-4` `#3b5876` | `info` `#32669a` | 6.0 | 6.3 |
| dark `diverging-high-2` `#b67339` | a document page's accent `#ff4d1a` | 2.8 | 13.8 |
| dark `sequential-3` `#76a1c7` | `info` `#7fa6ea` | 5.0 | 5.3 |

### Checks

Run with the `dataviz` skill's validator (`scripts/validate_palette.js`) on 2026-12-15, against the light ground `#ffffff` and the dark surface `#18181b` (issue #285). A document page's grounds did not change with the UI system's look (issue #251): the light ground `#fafaf8` and the dark `#222222` were checked on 2026-12-14, with the same passes and fails but for the darkest step (1.80:1 there). A ramp is checked as a ramp (`--ordinal`: lightness in order, steps at least 0.06 apart, light end at 2:1, one hue); the categorical checks are only read for how far the two sides of the diverging ramp are apart, since they fail a ramp by design. On the hover fill (`#f4f4f5`, `#27272a`) the same steps pass, but for the darkest (1.68:1), so it stays for continuous fills.

| What | Command (`--ordinal` unless stated) | Result |
|---|---|---|
| Sequential, light, steps 1–5 | `"#a0cbe8,#76a1c7,#4e79a7,#3b5876,#2c3d4f" --mode light --surface "#ffffff"` | FAIL on light end (1.72:1); in order, gaps ≥ 0.06, one hue (13°). Hence step 1 only for continuous fills |
| Sequential, light, steps 2–5 | `"#76a1c7,#4e79a7,#3b5876,#2c3d4f" --mode light --surface "#ffffff"` | all pass, light end 2.73:1 |
| Sequential, dark, steps 1–5 | `"#384c61,#4e79a7,#76a1c7,#a0cbe8,#dae6ee" --mode dark --surface "#18181b"` | all pass, dark end 2.00:1, just at the floor. Step 1 stays for continuous fills, as in the light theme |
| Sequential, dark, steps 2–5 | `"#4e79a7,#76a1c7,#a0cbe8,#dae6ee" --mode dark --surface "#18181b"` | all pass, dark end 3.90:1 |
| Diverging arms, light | `"#a0cbe8,#426286"`, `"#efb788,#794c26"` | FAIL on pale end (1.72:1, 1.78:1); in order, one hue (14°, 2°). Hence the inner steps only for continuous fills |
| Diverging arms, dark | `"#426286,#5e89b4"`, `"#845328,#b67339"` | all pass (2.80:1, 2.74:1) |
| Light, the two ends apart | `"#426286,#794c26" --mode light` (categorical) | colour-blind ΔE 14.2, normal 15.1 |
| Light, the two inner steps apart | `"#a0cbe8,#efb788" --mode light` (categorical) | colour-blind ΔE 12.9, normal 15.1 |
| Dark, the two ends apart | `"#5e89b4,#b67339" --mode dark` (categorical) | colour-blind ΔE 17.2, normal 19.2 |
| Dark, the two inner steps apart | `"#426286,#845328" --mode dark` (categorical) | colour-blind ΔE 14.1, normal 15.6 |

## The program's screens

What each screen shows and does is `docs/SPEC.md`, "Screens", which names the screens by their Korean titles. This section says how they look and which parts they are made of.

### References

The screens stand on the catalogue's page and its frame (ADR-008). The references give the structure of the screens and the flow between them. The look is this design system's own (`docs/ui.md`, "Where the look comes from"); nothing of the references' look, icons or pictures is used.

| Product | Where | What is taken |
|---|---|---|
| GitHub Desktop | https://desktop.github.com/, its diff view: https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop | A desktop program over repositories on this PC: the repositories in a side column, the checked-out branch always in the top bar, and a change shown file by file, line by line, before it is kept. A project's name and branch at the top of the left column, and the change dialog |
| Tokens Studio for Figma | https://tokens.studio/plugin, https://docs.tokens.studio/ | Values listed by group with a sample beside each; a reference shown with what it resolves to; a theme's value beside the base value; a value changed in its row. The rows of 값 |
| Supernova | https://www.supernova.io/, https://learn.supernova.io/ | A design system seen at a glance, with the source and version stated. 개요 |
| Storybook | https://storybook.js.org/docs/essentials/controls | A component shown live, its props set beside it. A card of 부품 and its right column, as the catalogue shows them |

### Look

- The program is the application medium (`docs/ui.md`, "One theme mechanism, three media"): the shared roles on `:root` and the default theme.
- The window is made for a desktop screen 1280 to 1920 wide, in the catalogue's frame (`src/lib/catalog/catalog.css`). Below `--screen-pc-from` it takes a phone form, one region at a time (SPEC, "The frame").
- The head of the left column keeps the bar's height, so the project's name and branch stand on one line in it; a long branch is cut, never the window.
- A card of a part only the preset has draws its picture at 40% and its name in `--color-ink-2` at normal weight: what the project has leads, and every name stays readable.
- One thing leads on each screen (SPEC). The screen's main action is the one primary button; in the change dialog it is 쓰기, and a delete's 쓰기 is the filled danger button (`danger-filled`): the one place a red button stands, the final confirmation. A button that only starts a deletion (지우기) is the quiet `danger` form, red words on a plain outline. Category colours are not used: nothing on these screens is a category.
- Names of values, paths, branches, values and diffs are set in `--font-mono`; everything else in `--font-sans` with the UI type roles (`--type-title` for a screen's title, `--type-body`, `--type-label` for small print).
- A change made outside the program is marked with an `info` tag (밖에서 바뀜) beside the row's name, since a table row has no tone of its own; an uncommitted file in a preview with a `warn` tag.

### Parts of each screen

Ids are the catalogue's (`src/lib/catalog/catalog.json`); a part in *italics* was missing and is listed below.

| Screen | Parts |
|---|---|
| The frame | the catalogue's own rail, columns and bar; `button` with `dropdown-menu` (프로젝트 고르기), `tree-view`, `search-bar`, `switch` (이 프로젝트 것만), `segmented-control`, `toast` (a write done) |
| Shared states | `skeleton` (reading), `error-state` (folder missing, unreadable file, errors), `locked-state` with four `button`s (no design system), `snackbar` (an agent's change), `banner` (`tinted` `danger`: AI access off), `tag` (`info`: 밖에서 바뀜), `status-dot` (AI access, in the list of projects) |
| Change dialog | `modal` at *size `l`*, *`diff-view`*, `tag` (`warn`: uncommitted; branch), `list` (what else changes; what uses it), `banner` (`tinted` `danger`: stale, expired, not written), `button` (primary 쓰기, `danger-filled` 쓰기 for a delete, secondary 취소), `button-loading` (`primary`, and *`danger`* for a delete), `skeleton` (making the preview) |
| 프로젝트 고르기 | `dropdown-menu`, `alert-dialog` (`neutral`: unlink) |
| 프로젝트 연결 | `modal`, `text-field` (what is wrong with the folder is its helper text), `radio` (a web part), `banner` (already linked), `button`, `button-loading` |
| 개요 | the cards of 부품; at the right the facts as name and value, `list` (`compact`: a value group and its count) |
| 값 | a row per value, the catalogue's: a colour with its swatch and code, a size as a `slider` with its number; at the right the change, `link` (the value referred to), `list` (`compact`: what changes with it), `button` (변경에서 보기, 되돌리기) |
| 변경 | the changed values, each with what it was and is, `button` (primary 미리보기, ghost 전부 되돌리기) |
| 값 추가 | `modal`, `text-field`, `select` (group; value file), *`color-picker`* |
| 부품 | a card per item, the catalogue's: its live sample, its name, `tag` (쓰임, 안 쓰임); at the right `tag`, the path, `button` (primary 이 프로젝트에 추가, the quiet `danger` 지우기), the files that use it, the properties, the values |
| 코드에서 찾기 | `top-tabs` with `badge`, `filter-chips` (kind), `table` with `checkbox` and *`value-swatch`*, `link` (the row's name), `progress-bar` (`indeterminate`, reading), `button` (디자인 시스템에 넣기), `modal` with `text-field` and `select` per entry, `first-use-empty`, `no-filter-results`; at the right the places |
| 대응 파일 | `table` per kind with `text-field`s, `button` (primary 저장, `ghost`: add a row, remove), `banner` (`tinted` `danger`: a row half filled) |
| Figma 변수 | `accordion` per collection with `badge`, `table` (`compact`), *`value-swatch`*, `tag` (alias), `button` (primary 복사), `toast` (copied), `first-use-empty` |
| 활동 | `table` (`compact`), `link` (what was changed), `tag` (state), `first-use-empty`; at the right *`diff-view`* |

### Missing parts

Each is a part of the UI system, designed from its roles and built with the screens (issue #60), registry entry and React component together (ADR-005). A new item is written into the plan (`src/lib/catalog/plan.json`) as a draft; a new value of an existing item is not, since the plan lists items only.

The side column is made of existing parts (`tree-view`, `list`, `divider`): a part of its own would only repeat them. What is missing is the frame that holds the column, the top bar and the screen, without layout code in the program's pages (`AGENTS.md`).

| Part | Topic | What it is | Props | Roles |
|---|---|---|---|---|
| `app-frame`, 앱 틀 | navigation (the pattern is the term `sidebar-layout`) | The frame of an application's window or a web screen: a side column `--screen-side` wide, a top bar, and the screen, which scrolls inside the frame. The side column and the top bar are drawn only when given; the screen takes their room. It is also the web screen frame of issue #19, in two forms: the PC form adds an icon rail and an aside; the phone form is the top bar (the screen's sticky header, with a `back-navigation` a level down), the one screen and a `tab-bar` at the bottom, and `auto` switches at `--screen-pc-from`. It is a UI item, not a layout template: the templates are fixed pages scaled as a whole, and a web screen reflows | `form`: pc, phone, auto; `aside`: none, right (a column at the right, `--screen-aside` wide); `rail`: false, true (an icon rail at the left, `--screen-rail` wide, wider for a tab bar with names); `skip-link`: false, true (a link first in the frame, unseen until the keyboard reaches it, that moves the focus to the screen) | `--screen-rail`, `--screen-side`, `--screen-aside`, `--screen-phone`, `--screen-pc-from` (as rem in the media query), `--color-ground`, `--color-ground-2`, `--color-surface`, `--color-line`, `--line-hair`, `--space-3`, `--space-4`, `--space-5` (the inner margin: 24 on a PC, 16 in the phone form) |
| `value-swatch`, 값 견본 | indicators | The sample of one value by its group: a colour chip with a hairline in the control edge (3:1 against the ground in both themes, so a chip as dark or as light as the ground still shows where it ends), a line of type at the size, a bar of the length, a corner of the radius, a line of the thickness | `kind`: color, type, space, radius, line; `size`: m, s | `--color-line-control`, `--color-ink`, `--color-ink-3`, `--color-ground-2`, `--line-hair`, `--radius-s`, `--space-1`, `--space-2` |
| `color-picker`, 색 고르기 | form | A colour field: a swatch and the value as text; pressing the swatch opens a panel with the colour plane and the project's colour values, to write a literal or a reference | `state`: default, hover, focus, error, disabled; `expanded`: false, true | the roles of `text-field` and `popover`, and `value-swatch` |
| `diff-view`, 바뀐 내용 | code (a new topic, 코드 보기) | A change file by file: a head per file on the quiet ground (its path, whose folders are cut before the file name; how many lines were added and removed; a mark when it has uncommitted changes), then the lines with their numbers, removed and added lines marked by sign and ground, and in words for a screen reader | `layout`: unified, split; `state`: default, collapsed | `--font-mono`, `--type-label`, `--color-ground-2`, `--color-recessed`, `--color-ok`, `--color-danger`, `--color-ok-subtle`, `--color-danger-subtle`, `--color-ink-2`, `--color-ink-3`, `--color-line`, `--line-hair`, `--radius-m`, `--space-1`, `--space-2`, `--space-3` |
| `button-loading` variant `danger` | loading | The filled danger button while it writes, for a delete's 쓰기 | `variant`: primary, secondary, danger | as `button-loading`, and `--color-danger` |
| `modal` size `l` | feedback | A third size of the existing `modal`, for a dialog that holds a diff; its width is set from the frame's roles when it is built | `size`: m, s, l | as `modal` |

### React components the screens use

By ADR-005. A React component exists for every part named in "Parts of each screen", the missing ones included, and `popover`, which `color-picker` opens: one folder each under `src/components/`, listed under `components` in `design-system.map.json`, each with its test against the registry (`src/lib/catalog/markup.ts`). They were built with the mockups (issue #53) so that the screens stage (issue #60) composes them.

On the catalogue's page React draws what is not the catalogue's own: the screens of the rail (`src/pages/ProgramScreen.tsx` and a file per screen), what they say at the right, and the dialogs; the catalogue draws the cards, the values and their columns (`src/lib/catalog/catalog.ts`, `project-view.ts`). Both read one state (`src/lib/program/session.ts`). Every screen and state opens by its address: `src/lib/program/frames.ts` lists them, with what to press for a dialog, and `/sitemap` links them.
