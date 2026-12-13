# design-system design

How the project looks. This repository is the design system itself: its look is taken from the office's own finished work, never invented (`AGENTS.md`).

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

## The program's screens

What each screen shows and does is `docs/SPEC.md`, "Screens", which names the screens by their Korean titles. This section says how they look and which parts they are made of.

### References

The references give the structure of the screens and the flow between them. The look is this design system's own, taken from the office's finished work (`AGENTS.md`); nothing of the references' look, icons or pictures is used.

| Product | Where | What is taken |
|---|---|---|
| GitHub Desktop | https://desktop.github.com/, its diff view: https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop | A desktop program over repositories on this PC: the repositories in a side column, the checked-out branch always in the top bar, and a change shown file by file, line by line, before it is kept. The frame and the change dialog |
| Tokens Studio for Figma | https://tokens.studio/plugin, https://docs.tokens.studio/ | Values listed by group with a sample beside each; a reference shown with what it resolves to; a theme's value beside the base value; a value changed in its row. The rows of 값 |
| Supernova | https://www.supernova.io/, https://learn.supernova.io/ | A design system seen at a glance: colours as swatches, type as specimen lines, spacing as bars, with the source and version stated. 개요 |
| Storybook | https://storybook.js.org/docs/essentials/controls | A component shown live, its props set beside it. A part in 프리셋, as the catalogue already shows it |

### Look

- The program is the application medium (`docs/ui.md`, "One theme mechanism, three media"): the shared roles on `:root` and the default theme.
- The window is made for a desktop screen 1280 to 1920 wide, inside the frame `app-frame` ("Missing parts").
- One thing leads on each screen (SPEC). The screen's main action is the one primary button; in the change dialog it is 쓰기, and a delete's 쓰기 is the danger button. Category colours are not used: nothing on these screens is a category.
- Names of values, paths, branches, values and diffs are set in `--font-mono`; everything else in `--font-sans` with the UI type roles (`--type-title` for a screen's title, `--type-body`, `--type-label` for small print).
- A change made outside the program is marked with `--color-info-subtle` behind the row; an uncommitted file in a preview with a `warn` tag.

### Parts of each screen

Ids are the catalogue's (`src/lib/catalog/catalog.json`); a part in *italics* is missing and is listed below.

| Screen | Parts |
|---|---|
| The frame | *`app-frame`* (side column, top bar, screen), `tree-view` (the projects, and the open project's screens under it; the current place `selected`), `list` (`compact`: 프리셋, 활동; the current place `selected`), `divider` (`label`: the headings of the side column), `status-dot` (a missing root; AI access), `sticky-header` (project, root), `tag` (layout, branch), `banner` (AI access off), `toast` (an agent's change, a write done), `tooltip` |
| Shared states | `skeleton`, `top-loading-bar`, `first-use-empty`, `error-state` (root missing, unreadable file, errors), `locked-state` (no design system), `no-search-results`, `inline-error` |
| Change dialog | `modal` at *size `l`*, *`diff-view`*, `tag` (`warn`: uncommitted; branch), `list` (what else changes; what uses it), `banner` (`danger`: stale, expired), `button` (primary 쓰기, danger 쓰기 for a delete, secondary 취소), `button-loading` (`primary`, and *`danger`* for a delete), `skeleton` (making the preview) |
| 프로젝트 | `table`, `status-dot` (missing root), `tag`, `kebab` with `dropdown-menu` (연결 끊기), `alert-dialog` (`neutral`: unlink), `first-use-empty`, `button` |
| 프로젝트 연결 | `modal`, `text-field` with a `button` (폴더 고르기), `radio` (a web part), `inline-error`, `button`, `button-loading` |
| 개요 | `card` per group, *`value-swatch`* (`color`, `type`, `space`), `list` (parts, fonts), `badge` (counts), `tag` (layout, preset version), `locked-state` with four `button`s (the ways in), `link` |
| 값 | `top-tabs` with `badge` (groups and counts; a group's values shown one at a time), `search-bar`, `table` (`compact`), *`value-swatch`*, *`color-picker`*, `text-field`, `select` (theme, group, value file), `chip` (`input`: a reference), `kebab` with `dropdown-menu`, `modal` (값 추가), `inline-error`, `no-search-results`, `first-use-empty`, `locked-state` (no design system) |
| 부품 | `list` with a detail beside it (master and detail), `tag` (used, not used), `badge`, `link` (a value), `first-use-empty`, `locked-state` (no design system), `button` |
| 코드에서 찾기 | `top-tabs`, `filter-chips` (kind), `sort-control`, `table` with `checkbox`, *`value-swatch`*, `badge` (count), `accordion` (where used), `button` (디자인 시스템에 넣기), `modal` (name, group and value file per entry) with `text-field` and `select`, `progress-bar` (`indeterminate`, reading), `first-use-empty`, `banner` (`info`: the agent's work) |
| 대응 파일 | `table` per kind, `text-field`, `button` (`ghost`: add a row, remove), `accordion` (what a kind is), `first-use-empty` |
| Figma 변수 | `accordion` per collection, `table` (`compact`), *`value-swatch`*, `tag` (type, alias), `button` (`secondary`: 복사), `toast` (copied), `banner` (`info`: an agent writes them), `first-use-empty` |
| 프리셋 | `card` per preset, `grid-view` (items), the catalogue's item view, `select` (target project), `button` (이 프로젝트에 추가, 전체 적용), `tag` (version; the part that brings an item) |
| 활동 | `timeline`, `tag` (state, where from), *`diff-view`*, `first-use-empty` |

### Missing parts

Each is a part of the UI system, designed from its roles and built with the screens (issue #60), registry entry and React component together (ADR-005). A new item is written into the plan (`src/lib/catalog/plan.json`) as a draft; a new value of an existing item is not, since the plan lists items only.

The side column is made of existing parts (`tree-view`, `list`, `divider`): a part of its own would only repeat them. What is missing is the frame that holds the column, the top bar and the screen, without layout code in the program's pages (`AGENTS.md`).

| Part | Topic | What it is | Props | Roles |
|---|---|---|---|---|
| `app-frame`, 앱 틀 | navigation (the pattern is the term `sidebar-layout`) | The frame of an application's window: a side column `--screen-side` wide, a top bar, and the screen, which scrolls inside the frame. A component of the UI system for application screens; the web page templates of issue #19 are the layout system's and are not this | `aside`: none, right (a column at the right, `--screen-aside` wide) | `--screen-side`, `--screen-aside`, `--color-ground`, `--color-ground-2`, `--color-line`, `--line-hair`, `--space-3`, `--space-4` |
| `value-swatch`, 값 견본 | indicators | The sample of one value by its group: a colour chip with a hairline, a line of type at the size, a bar of the length, a corner of the radius, a line of the thickness | `kind`: color, type, space, radius, line; `size`: m, s | `--color-line`, `--color-ink`, `--color-ground-2`, `--line-hair`, `--radius-s`, `--space-1`, `--space-2` |
| `color-picker`, 색 고르기 | form | A colour field: a swatch and the value as text; pressing the swatch opens a panel with the colour plane and the project's colour values, to write a literal or a reference | `state`: default, hover, focus, error, disabled; `expanded`: false, true | the roles of `text-field` and `popover`, and `value-swatch` |
| `diff-view`, 바뀐 내용 | code (a new topic, 코드 보기) | A change file by file: a head per file (its path, and a mark when it has uncommitted changes), then the lines with their numbers, removed and added lines marked by sign and ground | `layout`: unified, split; `state`: default, collapsed | `--font-mono`, `--type-label`, `--color-ok-subtle`, `--color-danger-subtle`, `--color-ink-3`, `--color-line`, `--line-hair`, `--space-1`, `--space-2` |
| `button-loading` variant `danger` | loading | The danger button while it writes, for a delete's 쓰기 | `variant`: primary, secondary, danger | as `button-loading`, and `--color-danger` |
| `modal` size `l` | feedback | A third size of the existing `modal`, for a dialog that holds a diff; its width is set from the frame's roles when it is built | `size`: m, s, l | as `modal` |

### React components the screens use

By ADR-005. The screens stage (issue #60) builds a React component for every part named in "Parts of each screen", the missing ones included, and `popover`, which `color-picker` opens.
