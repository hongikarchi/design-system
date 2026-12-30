# UI system

The office's UI parts as working HTML, CSS and JavaScript, sorted by the names the industry uses.
A person names what they want ("여기는 스낵바 말고 토스트로") and an agent builds exactly that.

Open the catalogue with `open-catalog.cmd` (double-click) or `npm run dev`; it is the React page `src/pages/Catalog.tsx` over `src/lib/catalog/catalog.ts`. The page is made for a desktop
window 1600 to 1920 wide.

## Files

| File                                                                                                       | What it holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/tokens/ui/tokens.raw.css`                                                                             | Level 1, raw values: the palette (light and dark), the type scale, the spacing steps.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/tokens/ui/tokens.semantic.css`                                                                        | Level 2, semantic roles: what a value is for (`color/ink`, `size/control`).                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/tokens/tokens.ts` (`ui`)                                                                              | The list of roles with their Korean names; the on-screen editor and the Figma export read it. The drawing and layout roles are its two other lists.                                                                                                                                                                                                                                                                                                                                                                  |
| `src/tokens/tokens.css`                                                                                    | The one `@import` list of every value file of the three systems, for a new page that imports its values in one line.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/tokens/ui/themes/<name>.css`                                                                          | One theme: a small file that points roles at other values. `dark` is the default look's own dark mode; `sample` is a neutral second look that proves the re-skin: the checks set it (`scripts/check/theme-shot.ts`), and the catalogue offers light, dark, and `neobrutalism` and `bento`, looks a product can choose (see Themes).                                                                                                                                                                                  |
| `public/figma/variables.json`, `public/figma/variables-<mode>.json`                                        | The roles as Figma variables, one file per mode (default, then each theme), written by `scripts/export-figma-variables.ts`. Never edited by hand.                                                                                                                                                                                                                                                                                                                                                                    |
| `public/figma/components.json`                                                                             | Every component's HTML: the default and each single-property variant, with its Figma variant name and the CSS files it needs. Written by `scripts/export-catalog.ts`.                                                                                                                                                                                                                                                                                                                                                |
| `src/lib/catalog/markup.json`                                                                              | The same variants, props and HTML only, of the items that have a React component, and the shared line icons by name; their tests compare against it (`src/lib/catalog/markup.ts`). Written by `scripts/export-catalog.ts`; under `src/` so a project that brings the components does not ship it.                                                                                                                                                                                                                    |
| `src/lib/ui/ui.css`, `ui.ts`, `icons.ts`, `behaviours.ts`, `paths.ts`, `git-lanes.ts`, `days.ts`, `due.ts` | What every component shares: focus, the registry and markup helpers (`ui.ts`), icons (`icons.ts`), floating surfaces, layers and the shared parts (`behaviours.ts`), the SVG path strings of the graphs (`paths.ts`: the layout system's lane graph and the git graph of the topic `code` draw their bends, nodes and crosses with it), and the lanes of a git history from its parents (`git-lanes.ts`, for the git graph), the days of the calendars (`days.ts`), and how near a due date is, in words (`due.ts`). |
| `src/lib/ui/parts.css`                                                                                     | `ui.css` for a page that keeps its own look around our parts ("Taking one part"): nothing in it reaches an element outside them. Written from `ui.css` by `scripts/sync-tokens.ts`. Never edited by hand.                                                                                                                                                                                                                                                                                                            |
| `src/lib/ui/float.ts`, `layer.ts`, `messages.ts`, `menu.ts`, `tabs.ts`, `radios.ts`, `pick.ts`             | What `behaviours.ts` puts on `UI`, one behaviour a file, on the few words of `dom.ts`; `select.ts` is the select. None needs the registry, a topic or React, and none does anything when it is imported: a project without React takes the one it needs with the files that one imports, and calls it (`wireSelect(el)`, `wireMenu(el)`, `openLayer(dialog)`; `wireLayers()` once for a page with dialogs, sheets or drawers).                                                                                       |
| `src/lib/ui/behaviours/<topic>/<part>.ts`                                                                  | The behaviour of one part, on the same terms as the row above: one function, `wire<Part>(el)`, which the topic's script gives to `UI.part`; some take a second argument ("Taking one part"). `date/date-pop.ts`, `date/first-draw.ts`, `checkout/won.ts` and `search/match.ts` are what parts share, no parts. The kanban board and the frames of `layout` but the split view have theirs in `topics/<topic>.ts` still, and cannot be taken alone (issue #429).                                                      |
| `src/lib/ui/topics/<topic>.css`, `<topic>.ts`                                                              | Level 3, the components of one topic, and their registry entries. `topics/index.ts` registers them in the catalogue's order.                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/lib/ui/topics/<topic>.samples.css`                                                                    | The frames the topic's samples stand in (`demo-` classes; those several topics share are in `ui.css`). Only the catalogue (`src/pages/catalog.css`) and the Figma export load it; no project does.                                                                                                                                                                                                                                                                                                                   |
| `public/lib/design-system.js`                                                                              | The browser build that carries the UI system with the drawing and layout systems (`docs/layout.md`, "Files").                                                                                                                                                                                                                                                                                                                                                                                                        |
| `src/lib/catalog/catalog.css`, `catalog.ts`, `registry.ts`, `src/pages/Catalog.tsx`                        | The catalogue page. Not part of the system; nothing else may depend on it.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/lib/catalog/catalog.json`                                                                             | The registry as data, written by `scripts/export-catalog.ts`. Never edited by hand.                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Systems

The design system has three systems that share one set of values and one theme mechanism.
Templates (`src/lib/templates/`) sit on top of them. This section is the one place that says how
they fit; each system's doc (`docs/layout.md`, `docs/drawing.md`) says only what is its own.

| System                                                    | Class prefix | Role prefix                                                                                                     | Where              |
| --------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------- | ------------------ |
| UI                                                        | `ui-`        | the shared roles (`--color-*`, `--font-*`, `--type-*`, `--space-*`, `--radius-*`, `--line-*`, `--screen-*` ...) | `src/lib/ui/`      |
| Drawing (marks and rules on drawings)                     | `draw-`      | `--draw-*`, lengths in paper mm                                                                                 | `src/lib/drawing/` |
| Layout (frame, grid, type roles, parts of a page or deck) | `layout-`    | `--layout-*`, px on a 1920-wide page                                                                            | `src/lib/layout/`  |

### One value frame

- **Level 1, raw values.** The shared ones are in `src/tokens/ui/tokens.raw.css`. A system keeps a raw
  file of its own only for values that are not the shared ones: `src/tokens/layout/tokens.raw.css`
  (`--raw-doc-*`, `--raw-deck-*`), `src/tokens/drawing/tokens.draw.css` (`--raw-draw-*`). A value that
  is the same thing as a shared one is not repeated: the layout system reads `--raw-font-sans`,
  `--raw-font-mono`, `--raw-radius-lg` (cards of A) and `--raw-radius-md` (pictures of B) from the
  shared file.
- **Level 2, roles.** The shared roles are in `src/tokens/ui/tokens.semantic.css`. A system adds one role group of
  its own, only for what has no shared role: the document type scale and the page frame
  (`--layout-*`), the drawing pens, text heights and colours in paper mm (`--draw-*`).
- **Level 3, components** read roles only, of the shared group and of their own system's group.
- Every page loads, in this order: `public/fonts/fonts.css`, `src/tokens/ui/tokens.raw.css`,
  `src/tokens/ui/tokens.semantic.css`, then the system's own raw and role files, then its medium and
  parts. The fonts are one set, `public/fonts/`.

### One theme mechanism, three media

A theme is `data-theme` on the root and a file in `src/tokens/ui/themes/` that re-points roles. Two things are a
medium rather than a theme, because they must look like what they are inside any screen:

| Medium          | Set on                                                                                       | What it fixes                                                                      | Under a UI theme                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| A drawing sheet | `[data-draw-theme]` on the sheet (`paper` by default)                                        | Paper stays white; pens and text in mm                                             | Never changes: no `draw/*` role points at a `color/*` role                                                                                        |
| A document page | `.layout-page` (`src/tokens/layout/themes/document.css`), `data-mode="dark"` for a dark page | The shared colour and font roles at the documents' values; light and dark per page | Unchanged unless the theme has a page block; `themes/sample.css` has one (paper stays white, the rest from the theme), `themes/dark.css` has none |
| The application | `:root`                                                                                      | The shared roles                                                                   | The theme                                                                                                                                         |

A role made of shared colour roles (`--layout-color-bar`) is declared on `.layout-page` too, because
a `var()` resolves where it is declared.

### Category colours are not accents

`--color-category-1` to `-12` tell categories apart: the lanes of a graph, parties, kinds of a thing.
They are a role group of their own beside the one point colour, and the one-accent rule does not cover
them. Their values and order are VIDE's categorical overlay (its `Design.md` §02, `--ov-cat-1` to
`-12`), the same in both themes and on pages. A category colour always stands with the category's
name. A project may re-point them in its own theme file, roles only, with the reason at its head
(`docs/making-a-page.md`, step 2). The six pale grounds of a face (`avatar`, `tone` `tint-1` to `tint-6`) are mixed
from them into the surface, with the person's short name on them.

### Chart colours

`--color-sequential-1` to `-5` (magnitude) and `--color-diverging-low-2` to `-high-2` (polarity around a neutral
middle) are the chart scales, a role group of their own beside the categories. Step 1 is the least in both themes;
the dark theme and a dark document page set their own steps. Where each step comes from, how to use them and the
checks are in `docs/DESIGN.md`, "Chart colours".

### Kept different on purpose

|            | UI                                                                                                                            | Layout (documents)                                        | Drawing                                      | Why                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
| Type sizes | 12 / 13 / 14 body / 16 / 20, 18 for the name of an opened thing, 24 for a figure and a headline; 16 in a field under a finger | 46 / 25 / 17.6 / 15.2 / 14 / 11 (`--layout-type-*`)       | text heights in mm (`--draw-text-*`)         | An application, a page read at arm's length or projected, a drawing on paper |
| Unit       | rem, px                                                                                                                       | px on a fixed page scaled as a whole                      | paper mm                                     | Each is checked against its source in its own unit                           |
| Lines      | 1 px hairline, 2 px for the current tab                                                                                       | 1 px rule, 2 px strong rule                               | pen weights per scale                        | Each from its own source; a drawing's are pens                               |
| Colours    | zinc greys on white, a near-black action, coral `#d0664a` for a few marks                                                     | white paper, ink `#16181d`, the office's accent `#ff4d1a` | white paper, ink `#231f20`                   | The documents' and the firm's own values; same roles, another medium         |
| Dark       | a theme of the whole screen                                                                                                   | a mode of one page                                        | no dark paper (`deck-dark` is a sheet theme) | A document mixes light and dark pages                                        |

- The systems are listed once, in `ui.ts` (`UI.system(...)`). A topic says which one it belongs to:
  `UI.topic({ system: 'drawing', ... })`. Without `system` it belongs to `ui`.
- `UI.attrs(id, p)` and `catalog.json` use the item's own prefix, so a drawing mark is
  `class="draw-north-arrow"`, never `ui-`.
- A token group may name its system (`system: 'drawing'` for `draw/*` roles). Without it, the group
  is shared. A theme file sets roles of any system the same way.
- The catalogue shows the systems as the top level of its tree.

## Names: one rule for HTML and Figma

| Thing                | In Figma                                      | In HTML and CSS                                                            |
| -------------------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| Component            | `Feedback / Toast` (`<Topic en> / <Item en>`) | `class="ui-toast"` (the system prefix + item id)                           |
| Piece of a component | layer `action`                                | `class="ui-toast__action"`                                                 |
| Variant property     | `Type=Info`                                   | `data-type="info"` on the root                                             |
| State                | `State=Hover`                                 | `data-state="hover"`, and the real `:hover`                                |
| Value (variable)     | `color/ink`                                   | `var(--color-ink)`                                                         |
| Theme                | a variable mode                               | `<html data-theme="name">` (or `data-mode`, see Figma) + `themes/name.css` |

- Ids, property names and values are kebab-case English. In Figma the same words are written with a
  capital and spaces: `has-icon` is `Has icon`. `UI.figmaProp()` does this; nobody types it twice.
- An id is unique in the whole catalogue and never changes once a project uses it.
- A token path becomes a CSS custom property by replacing `/` with `-` and adding `--`.

## Three levels of value

1. `tokens.raw.css` holds raw values. Only `tokens.semantic.css` and themes read it.
2. `tokens.semantic.css` names roles. These are the Figma variables.
3. Components read roles only. A colour, a font or a size written directly in `ui.css` or
   `topics/*.css` is a defect, because a theme could not change it. The check in `scripts/check/check.ts`
   reports them. A value private to one component is a custom property that starts with `--_`: a project
   never reads it, since it may change with any version.

Two roles are written by parts, not by the value files: `--screen-pad` and `--screen-pad-top`, how far a row that stays
in view is pulled out of what scrolls, at its sides to the edges and at its top to the edge or to the head that already
stays there (a sticky header put first in the screen, a panel's head). The screen, the side column and the aside of
`app-frame`, a pane's body in `split-view` and the body of `detail-panel` write their own; outside them, and in a dialog,
they are 0. A tab row that stays (`top-tabs`, `place="sticky"`) writes `--screen-pad-top` lower for the parts after it,
so a row in them stays under the tabs; a detail panel writes its own, so the tabs go into its body. A page's own box that scrolls inside one of them writes its own inner margin into
both. A row reads them for its place only:

```css
.group-head {
  position: sticky;
  top: calc(-1 * var(--screen-pad-top));
  z-index: 1; /* over the rows, under a sticky header */
  margin-inline: calc(-1 * var(--screen-pad)); /* only for a row that runs from edge to edge */
  padding-inline: var(--screen-pad);
  background: var(--color-ground);
}
```

Three colour roles are written again by the grey ground (`ground="recessed"` of `app-frame`, `split-view`,
`grouped-list` and `month-view`): on what lies on the grey, `--color-ground` and `--color-ground-2` are the grey
(`--color-recessed`) and `--color-hover` is half way from it to `--color-press`, since the page's hover ground is that
grey. On the sheet, a chosen row or day and an opened card, `--color-ground` is `--color-surface`. So a part that stands
on either needs no rule for it, as long as what it covers something with, or rings a badge with, is `--color-ground` and
no fixed colour. What floats (a menu, a popover, a dialog) does not stand on the grey, also when it was opened there: it
has the three values of the page around the grey part.

A `grouped-list` on the grey is the screen's own list, so it also has a type of its own there: the title of the chosen
and of the opened row, and the heads, in `--weight-title`; the heads and a second line in `--color-ink-2`; on a phone
the titles in `--type-title`. On the other grounds it stays as quiet as before.

A button that is a picture alone shows its name in a tooltip (`TooltipAnchor` round the button and the `Tooltip`). The
name is the button's `aria-label`; where the tooltip says the same words it is `aria-hidden`, so they are read once.

One value is written by a page on one part: `--number-field-unit`, the room of a number field's unit where neither the
script nor React measures it, 1em a letter (`style="--number-field-unit: 4em"`).

Sizes that belong to one component's own geometry (a 0.5rem dot, a 2.25rem track) are written in
`rem`. Borders use `--line-hair` or `--line-strong`. No `px` above 2.

The one exception is the topic 디자인 스타일 (design styles): each tile shows a foreign look on
purpose. Such a stylesheet carries the comment `lint: raw-values-allowed`. The look of a new style is drawn in
`design-styles.samples.css`, so that no product carries it.

## Where the look comes from

Since 2026-12-14 (the user, issue #251) the default theme is drawn after shadcn/ui (https://github.com/shadcn-ui/ui, MIT;
its notice is `src/lib/ui/LICENSES/shadcn-ui.txt`): the values of its zinc theme and the sizes, weights and anatomy of its
components (style new-york-v4), restated in this system's roles and classes. No file of it is copied, and nothing is
taken from a catalogue site of other people's components. In a blind comparison of nine versions of one product page
the look taken from the office's application came last and this one first; the comparison and what it found weak are
on the issue.

In short: white surfaces on a white page with zinc 50 and 100 as the quiet fills, 1px lines, text in three zinc steps
that keep 4.5:1 on every ground they sit on, a near-black primary button, radii 4 / 6 / 10, one two-layer shadow for what
floats, body 14px with 12, 13, 16, 20 around it, 18 for the name of an opened thing and 24 for a figure and a headline,
controls 36 and 32 high, rows 40, spacing
4 / 8 / 12 / 16 / 24, weight 500 for controls and labels and 600 for titles, selection as a ground, the current tab as a
2px ink underline, a 3px grey ring around the focused control, state colours always with a sign.

Kept from before, and this system's own: the fonts (Inter with Noto Sans KR and JetBrains Mono), the role names and the
three levels of value, the coral point colour for the few marks `tokens.semantic.css` allows it (no longer the focus
ring), the category and chart colours, the screen widths and the sizes under a finger. Moved from shadcn/ui's own
values to reach 4.5:1: the quiet text (`--raw-light-text-3`) and the warning colour; and to reach 3:1 (the user,
2026-12-14): the edge of a field, a checkbox and a radio, which has its own role (`--color-line-control`; every other
outline keeps `--color-line`), and the focus ring (`--raw-light-ring`, `--raw-dark-ring`), whose band at half strength
keeps 3:1 on the grounds it lies on. A delete button is quiet (red words in a plain outline); the filled red button
stands only in a final confirmation. The component files never name
their source.

How a screen is composed from the parts, and how Korean text is set on it: `docs/screens.md`.

## Bringing a part into the look

How an existing part is redrawn in the look above, or a new one is added. Why and in which order of work is ADR-007
(built first, then composed and polished, picked from before and after); which script covers what is
`scripts/check/README.md`.

**Steps**

1. Shoot the part before: every variant, light and dark (`/?open=<id>`), and one real screen that uses it, at 1440 and
   at 390.
2. Read the component of the same job in shadcn/ui, from its author's own registry
   (`https://ui.shadcn.com/r/styles/new-york-v4/<name>.json`, MIT) or its repository: its anatomy, sizes, weights and
   states. Nothing is taken from a catalogue site of other people's components, and a site's terms are read before it
   is read by script.
3. Redraw the part by the rules below; where its markup must change, change its `render` and `stage`, its React
   component and that component's test together, then write the exports again (`## Checks`).
4. Shoot it again, look at the pairs in both themes, and run the checks below.
5. Pick from before and after, as ADR-007 says; what is not picked is taken out.
6. Once a group is merged, bring it into a real project's copy with the program's own 프리셋 새 버전 받기 and look at that
   project's screens at 1440 and 390: faults of a part show there that its cell does not show.

**Rules a redrawn part keeps**

| What                 | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Names                | The id, the classes and every existing property value stay. A new property or value may be added; none is renamed or removed. A part never writes `data-write`: it is the program's hook for the button that writes a change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Values               | Roles only. From a Tailwind class to a role: `h-9` `--size-control`, `h-8` `--size-control-s`, a row `--size-row`, `text-sm` `--type-body`, `text-xs` `--type-small`, `rounded-md` `--radius-s`, `rounded-lg` `--radius-m`, `rounded-xl` `--radius-l`, `border` `--line-hair` in `--color-line`, `bg-muted` and `bg-accent` `--color-hover` or `--color-recessed`, `text-muted-foreground` `--color-ink-3`, `bg-primary` `--color-cta`. A part's own geometry in rem or a private `--_name`; no px above 2; no shadow but `--shadow-float`, rings and offset lines                                                                                                                                                                                                                                                        |
| Weight and selection | 500 for controls, labels and table heads (`--weight-control`), 600 for titles (`--weight-title`). What is chosen or current stands on a ground (`--color-selected`, `--color-press`), never in a heavier weight                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Edges and focus      | An outline is `--color-line`. The edge of what is typed into or ticked (a field, a checkbox, a radio, a switch's track) is `--color-line-control`, 3:1. Focus is the shared band of `ui.css`; a field also takes its edge in `--color-focus`, a wrong one in `--color-danger`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| States               | Default, hover, pressed, focus, disabled (0.5) are told apart, and selected, wrong, waiting where they apply; a forced state shares its rule with the real one, with one exception ("States" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Text                 | 4.5:1 on every ground the part puts it on, hover, selected and press grounds included, in both themes: measure it. Quiet text is `--color-ink-3`; on the press ground it steps to `--color-ink-2`. `--color-ink-4` is for disabled marks only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Status and tone      | A status is a sign and a word; the state colour goes on the sign, the words stay in ink. A tinted ground is a property for where a person must act, not the default ([openstatus], [Oxide])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Numbers and codes    | Mono (`ui-mono`) only for codes and identifiers. Numbers that are compared are the text face with tabular figures (`ui-tabular`); a column of them and its head end on one right edge ([Vercel], [Primer]). No band, bar or ornament repeats a number shown beside it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Destructive          | A button that starts a deletion is the quiet `danger` form; `danger-filled` only on the button that carries it out in the final confirmation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Under a finger       | What is pressed is `--size-hit-touch` high under a coarse pointer and in the phone form of `app-frame`: a control with room round it by an unseen area, and one that touches its neighbours, a text field and a button by being seen that large; with a mouse nothing grows, at any width; where so many stand in a row that they do not fit on a phone (the days of a calendar at 320, the numbers of a scale), each is that high and as wide as there is room; a link in running text does not grow; a field's text is `--type-input-touch` there; the menu on a grid tile too narrow for both leaves the tile its middle; a control a part draws without a `ui-` class is named in the touch block of `ui.css`, or it gets no press area; no hover look stays after a tap: every one is written as "States" below says |
| Scrolling            | A part that scrolls and can hold visually hidden words (`.ui-vh`) is positioned, so they do not widen the page. In a column that scrolls, its children do not shrink. A row of actions wraps before it is cut                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Cell and words       | The sample fits its cell at the new sizes: show a piece, not the whole. The `use` line is one plain sentence for a person; names of properties belong to the component's comment                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Said once            | What the heading, the filter or the column says is not said again on each row, and a fact stands whole in one place of a screen, not in the header and again in a section below it ([Twenty], [openstatus])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Kept room            | What only some rows have (a mark, a button) keeps its room in every row, so the values beside it stay on one edge; nothing moves when a row is pointed at, chosen or sorted by ([Twenty], [Oxide])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Long words           | Words that are there to be read wrap; they are cut only where the row must stay one line, and the whole is then one step away, on a phone too ([Primer], [Twenty])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Lines                | A line has one owner. Two lines do not touch or run side by side: a framed part put into a frame gives up its own ([Twenty], [Linear])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Heads                | Where rows run past the screen, the head that says what they are stays in sight ([Cloudscape])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Worst content        | A part is also looked at with a very long name, with none, one and a thousand rows, at 320 wide and at 200% zoom before it is called done ([openstatus])                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

The rules with a source were found in other teams' work screens and hold here too (issue #476). A part that does not keep
one yet has its own issue, named there.

[Cloudscape]: https://cloudscape.design/components/table/
[Linear]: https://linear.app/now/behind-the-latest-design-refresh
[openstatus]: https://github.com/openstatusHQ/openstatus/blob/main/docs/DESIGN.md
[Oxide]: https://github.com/oxidecomputer/design-system/blob/main/design.md
[Primer]: https://primer.style/product/components/data-table/guidelines/
[Twenty]: https://github.com/twentyhq/twenty/blob/main/DESIGN.md
[Vercel]: https://vercel.com/design.md

**Checks for a redrawn part**, one at a time, the browser ones last: `npm run check`; `node scripts/sync-tokens.ts --check`;
`npm run build:lib` and `npm run check:lib`; `lint-look.ts`; `check.ts --app --topic sys:ui --size 1920x1080` and with
`--size 1600x900 --theme dark`; `touch-targets.ts`; `touch-fields.ts`; `touch-look.ts`; `forced-colors.ts`; `forced-marks.ts`; `long-words.ts`; `plain-page.ts`; `app-drive.ts`;
`program-drive.ts`; `frame-sticky.ts` when the frame or a header changed; `single-column-height.ts` when the
single-column frame changed. A check that expected the old look of the part is edited by the smallest line; one that
guards a rule is kept, and the part is fixed. Before the merge, the checks of the change run once (`AGENTS.md`, "Rules").

## An item

The fields are listed once, in the comment at the top of `src/lib/ui/topics/basics.ts`. Three topics are the
standard every other topic is held to: `basics` (plain parts), `form` (controls with state),
`feedback` (things that open over the page).

- `render(p)` returns the component alone for one combination of properties. The page uses it to
  draw every variant and state, and Figma is built from the same list.
- `stage(p)` returns the cell sample: the component in a small piece of a real screen, and it works
  when pressed. If it is missing, `render(defaults)` is shown.
- `kind: 'term'` marks vocabulary that is not a part to reuse (a gesture, an easing, a law of
  psychology). A term still gets a small demo. `avoid: true` marks a pattern shown so that people
  recognise it and do not build it. `themes`, on a visual style, names the themes that dress a whole product in it;
  an empty list says that it is a sample only.
- Sample text is in plain Korean and names no project, client or person.

### States

A forced state shares its rule with the real one, so a specimen and the live component do not drift:

```css
.ui-button:active, .ui-button[data-state="pressed"] { ... }
.ui-button:disabled, .ui-button[data-state="disabled"] { ... }
```

Hover is the exception, in every part. A tapped element keeps `:hover` until the next tap elsewhere, so a plain `:hover`
look stays on a phone after the finger is gone. A hover look is two rules, one after the other, with the same
declarations:

```css
.ui-link:hover:where(:active), .ui-link[data-state="hover"] { ... } /* the finger is still down; a specimen */
@media (hover: hover) { .ui-link:hover { ... } } /* a pointer */
```

- `:hover:where(:active)` is left out where the part's own pressed look sets all that the hover look sets (the button).
- What takes a hover look back (a disabled part, a chosen one) is written the same way, and a look at rest does not lean
  on `:not(:hover)` outside the query.
- A `:hover` that is not a look (a tooltip, which a finger reaches by a tap only) says so: `/* look: ok, <reason> */`.
- Nothing changes for a mouse: `:where()` adds no specificity. A computer with a mouse and a touch screen counts as one
  that hovers, so there the look stays after a tap.

The layout system's sheets keep the same rule. `lint-look.ts` fails on a hover look that forgets it and on two forms that
differ; `touch-look.ts` taps the parts, and what is pressed in a deck.

Focus is drawn once in `ui.css` for `:focus-visible` and `[data-state="focus"]`.

Windows' high contrast (`forced-colors: active`) puts a few system colours in the place of ours and drops shadows, so a
ground alone says nothing there. What is chosen, on or current takes the system's own pair for it, `Highlight` and
`HighlightText`, by one rule in `ui.css` ("high contrast") that reads the marks of state (`aria-current`,
`aria-selected`, `aria-checked`, `aria-pressed`, `data-active`, `data-state="selected"` and the few others listed there).
A disabled one takes the system's grey.

- A part whose chosen look is one of these marks on the element itself needs nothing more.
- One that says it otherwise (a dot, a shadow, a mark on another element) has a short block
  `@media (forced-colors: active)` beside its own rules, in system colours or with a border that both states have.
- The ring of the focus stands inside what is chosen. Where the letters leave no room for it, the part's own block puts
  it outside, in `CanvasText`.
- The rule holds for our parts only. A project's own control keeps what high contrast gives it, and so does what a
  project puts into a chosen part of ours with a class or a style of its own, a picture or a field; a drawing (`svg`)
  keeps its own colours on the page's ground. Plain words in it take the pair. A part of ours that a project gives a ground of its own cannot be told apart, and keeps that ground.
- A mark with nothing in it (a dot, a bar, a caret) is lost with its ground. Its part draws it there with a border of the
  same size in the ink, and a track or an empty dot with an outline of a hairline inside its own edge. An icon takes the
  colour of what it stands in: a colour it needs there is given to that element. A marked word takes the system's `Mark`
  and `MarkText`. A drawing that needs a gradient (the slider) keeps it with `forced-color-adjust: none`, in system
  colours. A colour of ours stays only where the colour is what is said: a swatch, the lane of a graph.
- Nothing moves, and nothing outside such a block changes for it: the ordinary look stays as it is.

`forced-colors.ts` compares what is marked with what is not in every sample, and in the parts of a deck, and reads what a
project puts into them. `forced-marks.ts` looks for every dot, bar, icon and word of the samples there, also in a chosen
and a disabled row, and tells the states of a mark apart; what may be lost has its reason in the script (`LEFT`).

### Behaviour

- `data-ui="name"` on an element runs the part registered with `UI.part('name', el => { ... })`.
  A part name is the item id, or `<topic>-<what>` for a sample-only behaviour.
- Shared parts and attributes are listed at the top of `ui.ts`; `behaviours.ts` puts them on `UI` (menu, tabs, radios, pick,
  `data-toggle`, `data-open`, `data-close`, `data-toast`, `data-snackbar`).
- Everything works from the keyboard: real `<button>`, `<input>`, `<a>`, `<details>`, `<dialog>`
  first; ARIA roles only where no element exists.
- A layer over the page is a `<dialog class="ui-layer ui-…">` opened with `UI.open()`. Its still
  specimen is the same classes on a `<div data-static>`. One that is a sheet on a phone and a window in the middle on a
  PC is `responsive-modal` (React `ResponsiveModal`; in plain HTML the sheet's markup with its class,
  `ui-layer ui-bottom-sheet ui-responsive-modal`): one content whose form the stylesheet changes at 40rem of window, so a
  page writes no second tree and keeps what was typed. It does all that `BottomSheet` does, below. While a phone's keyboard is up, it, `BottomSheet`,
  `Modal` and `AlertDialog` stand in what is still seen (`above-keyboard.ts`); one opened with `showModal()` does not.
  On a page with `viewport-fit=cover` a layer keeps what it holds clear of the phone's safe areas (clock, camera, home
  bar) by itself: a page adds no `env(safe-area-inset-…)` inside one; padding of its own on the layer replaces the part's.
  So does the app frame (`AppFrame`; in plain HTML `data-ui="app-frame"` on `ui-app-frame`, or `wireAppFrame(frame)` where
  only parts are taken): the pinned foot of a detail panel and a comment box at the screen's end stay over the keyboard.
  A notice may stand above it where the two fill the window together: a column of `100dvh` in which the frame has
  `flex: 1; min-height: 0`, or a frame of `calc(100dvh - 40px)` under a notice of 40 px. A frame that keeps its `100dvh`
  under one makes the page scroll, and its foot can stay partly behind the keyboard until what is seen moves. A frame of
  the project's own `position: fixed; inset: 0` keeps that position. A page that scrolls by itself, and a frame that has
  grown higher than the window (`height: auto`), are left to the browser; while its content is shorter than the window,
  such a frame stands in what is still seen as any other. A frame in a frame or in a layer goes along with what it stands in.
  On a phone on its side the title of a layer gives way: the layer scrolls under its foot (`…__foot`), so that the
  answers stay in sight with the field typed in where both fit; else the answers give way too. Where the foot has fewer
  than two buttons, so none to leave by, or the layer says that none of them leaves (`data-footer-exit="none"` beside its
  `ui-layer`; React `footerExit="none"` on `BottomSheet` and `Modal`), as where both save, the head with its close button
  stays in sight before the answers do, unless its title is so long that no field fits under it. The foot and the head
  stand there on the layer's own ground; a colour of the page's own on them wins. With such a foot, or none, the head
  stays without a keyboard too, however long the body of the modal or the sheet is, and a sticky header put into the
  modal's body stops under it. Under a title that stays, what passes ends where the body began, in the large modal and a sheet with a foot too: the space there is kept clear once
  something has gone under it (`data-over`), and nothing is drawn at the top.
  A menu, a date list or a popover open in one of them goes along with the control that opened it (`beside-opener.ts`).
  Escape closes such an open panel first, wherever the focus is in the same layer, the innermost first, and the next one
  what is around it (`press-focus.ts`, `escapeOutside`); a layer that has the focus and does not hold the panel keeps its
  own Escape. The focus goes back to the opener, or stays in the field beside the panel that has it.
  A project's own closing movement is written on `dialog.ui-….is-closing`; a project with an opening rule of its own
  (`dialog.ui-modal[open]`) adds `:not(.is-closing)` to it, or its closing movement is not seen.
  A save refused in it, `BottomSheet` or `Modal` brings the first `aria-invalid="true"` field and its message into view
  (`refused-field.ts`); a page that sets no `aria-invalid`, or has neither a foot (`…__foot`) nor a `<form>`, does so itself.
- `date-field` opens a calendar from a button in its well (React by itself; in plain HTML the `<dialog>` of the registry's
  markup, wired by `wireLayers()`, `wireDateField` and `wireInlineCalendar`). The boxes stay the way to type a date.
  `calendar="false"` leaves the button out, for a date known by heart (a birthday); a well narrower than 12rem, half a row
  of a phone, has no room for it and shows none.
- `photo-viewer` goes on to the next photo while it is open: React `count`, `index` (from 0) and `onIndexChange`, the page
  gives the photo, name and caption of that place; in plain HTML all photos stand in the stage, all but one `hidden`, each
  with `data-title` and `data-caption`, and `ui-step` says `{ index }`. The buttons, the left and right arrows and a swipe go
  on, not past the ends; at actual size the arrows and the finger move the photo itself.
- The end of a long list is `infinite-scroll`: loading, failed with a button to try again, the end. React `InfiniteScroll`:
  `state` is the page's, `onMore` asks for rows at the end and from the button. In plain HTML the page answers `ui-more` with
  `detail.done(end)`, or `detail.failed()` when the rows did not come: then nothing is asked for until the button is
  pressed. `frame="none"` for a list that stands in a panel or scrolls with the page.
- `inline-error` takes a text button after its message: `ui-inline-error__action`, the message then in
  `ui-inline-error__message`; React `action`, `onAction`.
- Shares of a whole (비율, 구성비), best up to six and twelve at most, are a `split-bar` (from the seventh with stripes);
  more of them, or shares that need no picture of the whole, a `meter-list`, one row per part: `value` the share, `max={100}`, `unit="%"`, `note` the amount (left out, the row
  says 한도 100%). Not for counts that a filter, a tab or a tile already shows.
- Which figure answers which question is `docs/screens.md`, "Figures". What the figure parts have in common:
  - They have no edge and no ground: put them in a `box` with `content="text"`, on a `category` face where the panel has a colour. They are as
    wide as their place. Where it is narrow the months lose their 월 but at the ends (1월 2 3 … 12월), then every other
    one is left out.
  - Their height is their own. With `height="fill"` they take that of the place they stand in, in a `box` what is left
    under its head, down to what can be read: for a screen that holds everything without scrolling.
  - A month is `{ month: '2026-12', value }`, `null` where there is no figure yet; the last month with one is the current
    one. A `month` of `2026-12-14` is a day. Past twelve months the years stand under the names, with days their months.
  - What is not known is not 0: `value: null`, in `column-chart` with a `reason`, which its mark says, a dash in its
    place; in `split-bar` its row says 모름 and the shares are of what is known.
  - Amounts are full in what a mark says and short (922만, 1.2억) on an axis (`src/lib/ui/figures.ts`).
  - Each month, and each mark of `rank-bars`, is named with its amount and shows it in a tooltip on hover, focus and tap.
    The marks of a chart are one stop of the Tab key; the arrows, Home and End go through them.
  - Column charts side by side take one scale, and so do lists of `rank-bars`: `sharedScale(a, b, c)` gives the `min` and
    `max` for all of them.
  - A month still to come has `forecast: true`: `line-chart` goes on to it dashed, with hollow dots and the word 예상. The
    amount of the current month stands where neither line runs (`src/lib/ui/amount-place.ts`), and is left out where no
    place is free: its dot says it. A
    `target` is one line across with its words, which are placed the same way but never left out: with no free place they
    stand on the panel's ground. A chart has one scale, never two.
  - `line-chart` and `column-chart` stand as a table with `view="table"`: a row for each month with every amount the marks
    say, full and with its unit. It is one stop of the Tab key. The page switches between the two with a
    `segmented-control` (차트, 표) in the panel's head and keeps the choice.
  - Two or three amounts a month are `series` of a `column-chart`, in the first categories' colours, each with a pattern of
    its own and its name over the chart; more are a table. `axis` gives it a value axis, for a panel whose head has no
    total.
- A sample whose subject is movement sits inside `[data-demo-motion]`; it replays when pressed and
  does not loop forever.
- Under reduced motion a transition takes 1 ms, not 0, so that `transitionend` still comes (`ui.css`). A size read right
  after a change is therefore the old one: code that needs the new one finishes the transition first, as
  `above-keyboard.ts` does.

### Classes that are not components

| Prefix                   | Meaning                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `ui-`                    | A component or a piece of one. Copied into projects.                                                                       |
| `demo-`                  | Props of a sample: a piece of a screen, grey lines for text. `demo-<topic>-…` inside a topic. Never copied into a project. |
| `cat-`, `cell`, `insp` … | The catalogue page.                                                                                                        |

### The cell

A sample must fit its cell at 1600 and at 1920 wide: about **14rem wide and 6.5rem high**
(`wide: true` gives a sample the full width instead of centring it). The caption has room for the
use line and the differences in three lines. A sample that needs more shows a piece (the top edge of
a phone, three rows of a list), not the whole screen.

## Themes

A theme is one file, `src/tokens/ui/themes/<name>.css`, with one rule:

```css
:root[data-theme='name'],
:root[data-mode='name'] {
  --color-ground: …;
  --color-ink: …;
  --radius-s: …;
}
```

It sets roles, never a component's class, with one exception: a look drawn as panels, `neobrutalism` and `bento` (below). The one selector beside the root a theme may have re-points roles
again where a part or a page points them elsewhere (`.layout-page`, the month on a grey ground, an answer that is not the advised one, what is chosen). The editor on the page changes roles live and
writes this file ("테마 파일로 받기"). Figma variables come from `scripts/export-figma-variables.ts` (see Figma).

### The look `neobrutalism`

`<html data-theme="neobrutalism">`, file `themes/neobrutalism.css`. A second look for products, picked by the user on 2026-12-28
(issue #626); no product has it without asking. The program puts it on a project's page (`docs/SPEC.md`, "The look of a project"). Black edges, flat hard shadows, a grey ground, faces of full colour.
Light only: there is no dark one, and none has been drawn. Seen at PC widths and at 390 px with invented content; the tablet has not
been looked at.

What its colours say, and nothing else may wear them:

| Colour            | Says                                                                             |
| ----------------- | -------------------------------------------------------------------------------- |
| Violet            | the main button, the current place of the menu; as a face, review and category 6 |
| Yellow            | what is chosen (a filter, a view, a row), today, and the one card that is new    |
| A category's face | the category: its tag, its card, its bar                                         |
| A state's face    | the state: the head of a lane, its bar                                           |

It is set in Pretendard, whose rules `public/fonts/fonts.css` brings with those of the other families (92 rules, 13 KB
compressed; the font files are loaded only where the look is on). A project that does not use the look may take the line
of `pretendard.css` out of its `fonts.css`: 프리셋 새 버전 받기 leaves it out, and copying `public/fonts/` by hand brings it back.

Its letters are not heavy: 450 for text, 530 for controls, 605 for titles and large figures, and nothing above.

The black edges of the menu and the panes come with the look. In `neobrutalism` an `app-frame` and a `split-view` without a
`ground`, and a `side-nav` without a `look`, are drawn as with `ground="panels"` and `look="framed"`, as React components and as
plain HTML (`data-ground`, `data-look`). A page that sets one of the three, to any value, keeps what it asked for, and so do the
other two in the same `app-frame`; `ground="page"` and `look="plain"` ask for the page without panels. In every other look
nothing set is the page, but for `bento`, which does the same. The rules stand at the end of the look's file, so they come with it into a project;
`scripts/sync-tokens.ts` writes them (`PANEL_LOOKS`) from the rules of the panels in `layout.css` and `navigation.css`, and from
those the look's own file has for `[data-ground='panels']` and `[data-look='framed']`. Change those, never the copy,
and run it.

The forms made with it work in every look. Each is asked for with a property; left out, the part is as before (but for the
panels, above):

| For                          | Parts                                                                                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The window as panels         | `app-frame` `ground="panels"`; `side-nav` `look="framed"` with `choices` (the chooser and its list; `onSwitch` where the page opens its own), `searchKeys` and `foot`; `switchOpen`: is it open, `switchPopup`: what is that                                             |
| Panels and cards             | `box` `tone="highlight"`, `category`, `face`, `note`, `rule`; `stat-tile` `size="l"`, `frame="flush"`                                                                                                                                                                    |
| Fields and states            | `tag` `category`, `width="even"`; `status-tag` `look="sign"`, `"quiet"` or `"text"` (as the words of its row), `sign="pie"`; `linear-meter` and `meter-list` `bound="none"`, `status`, `category`; `gauge` `form="ring"`                                                 |
| Figures                      | `line-chart`, `column-chart`, `rank-bars`, `split-bar`                                                                                                                                                                                                                   |
| Rows with an amount          | `list` `leading="square"` (the icon in a small square), `lines="after"` (a short `meta` after the title), `amount`                                                                                                                                                       |
| A board                      | `kanban-board` `look="framed"` with a `status` per lane, `refuses` on a lane that takes no card; `laneWidth="least"`: lanes that stay wide enough to read, `narrow="tabs"`: on a phone one lane under tabs (in plain HTML `data-lane-width`, `data-narrow`); `task-card` |
| A schedule and a calendar    | `schedule-bars`, with `label` for the name a row's link or button is read by; `month-view` `namesShown`, `height="fill"` in a column with a height                                                                                                                       |
| What waits for what          | `dependency-map`; `waits` on a thing whose links do not say what it waits for, `circles` where things may wait on each other                                                                                                                                             |
| Files and accounts           | `grid-view` and a compact `table`; `masked-value` `look="line"` in a cell                                                                                                                                                                                                |
| The search over the screen   | `command-palette` `size="l"`; `status` on a group that is still looked for or could not be, `onRetry` where it can be tried again                                                                                                                                        |
| Dates                        | `due-date`, `month-view`, `inline-calendar`, `date-range-picker` `dates="numbers"` (2026.12.30)                                                                                                                                                                          |
| Going a month back and forth | `month-picker` `form="row"`: the month between two arrows, for a list or a sum of one month; `dates="numbers"` (2027.03)                                                                                                                                                 |
| A phone and a wide window    | `app-frame` `topBarIn="phone"` (in plain HTML `data-top-bar-in`): the top bar in the phone form alone, where the side column says the same; `bottom-sheet` `closable="true"`: a button that closes it beside the title                                                   |
| A tablet                     | `app-frame` `rail="tablet"` (in plain HTML `data-rail`): the tab bar under 600 of the window, the rail with names to 1279, the side column from 1280                                                                                                                     |
| Two panes in their own place | `split-view` `form="place"`: two panes from 672 of its own width, one under it; `SplitAlone` (`ui-split-view__alone`): what is seen only where one pane is                                                                                                               |
| A screen that fits its place | `panel-grid`: figures, lists or a month by their weight; `form-sections`: a long form. Both measure where they stand, not the window                                                                                                                                     |
| Two panes side by side       | `split-view` `ground="panels"`: each pane is a panel, in which the lanes of a board and a month draw no edge of their own; a page that takes a pane's edge off sets `--pane-edge: 0px` on it, and the lanes keep theirs                                                  |
| A screen's title             | `split-view` `scale="large"`: the name at the headline size, 1.7 times the text or more; `sticky-header` `scale="large"`: the same size in the row that stays at the top                                                                                                 |
| A folded row                 | `accordion` `value` (in plain HTML `data-has-value`): what is chosen inside it now stands at the end of the row, so it is read without opening                                                                                                                           |
| Words on one edge            | `button` (`ghost`) and `back-navigation` `flush="start"` or `"end"`, `list` `flush="true"`: the words or the icon stand on the edge of the text around them, and the press ground hangs over it by space/2; the place needs a margin of space/3 or more there            |
| A table on a sheet           | `table` `frame="none"`: no edge of its own; in a pane its words start on the line of the others                                                                                                                                                                          |

### The look `bento`

`<html data-theme="bento">`, file `themes/bento.css` (벤토). A third look for products, picked on 2026-12-31 from three drafts
(issue #750); no product has it without asking. White tiles with round corners on a grey ground, no line between them, and one
dark tile. Light only: there is no dark one, and `data-mode="dark"` beside it is not supported. Seen at 1440, 1180, 820 and
390 with invented content. A page asks for nothing: as in `neobrutalism`, the window is drawn as panels.

| What             | Is                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| The dark tile    | the first `box` of a `panel-grid`; on a `kanban-board` the head of the first lane with `status="ask"`. At most one on a screen  |
| No dark tile     | a screen without such a lead has none: a list, 문의, 건물, a form. A `box` with a `category` or `tone="highlight"` is not one   |
| What is chosen   | grey, a row as well as a place of the menu. Black says "this matters", and a chosen row only says "this is open"                |
| Colour           | a state or a category, nothing else. The twelve category colours are darker than the default's, so that a bar is seen (3:1)     |
| A pane           | one tile; where it holds nothing but tiles (a `panel-grid`, a board, `form-sections`, sections of facts) they lie on the ground |
| A card in a tile | a quiet grey, without an edge or a shadow                                                                                       |

It must not become: a wall of coloured or dark tiles, more than one dark tile, tiles of odd sizes for the pattern's own sake
(the size says the weight), shadows or gradients under the tiles, a small tile that holds a word a row could hold, or edges
drawn again to part what the gap already parts.

`--panel-gap` is how far the panels of a window lie apart, 1.125rem where a look does not say; `bento` sets 0.75rem.

### Roles a look can move on its own

Their defaults point at the older roles, so the default look does not know them apart.

| Roles                                                                                                           | What they are                                                                                                           |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `--color-current`, `--color-chosen`, `--color-chosen-view`, `--color-day`, `--color-today`, `--color-highlight` | the current place, a chosen filter, a chosen view, the chosen day, today, the one new card                              |
| `--color-badge`, `--color-on-badge`                                                                             | the count in a pill and the dot, and its figure: the primary button's pair, or ink on white where a look says so        |
| `--color-news`, `--color-tag-accent`                                                                            | the dot of something new on a tab, the sign of a tag that waits for the reader: the point colour, or ink                |
| `--color-category-N-face`, `--color-info-face`, `-review-`, `-ask-`, `-danger-`, `-ok-`                         | the ground made of a category or a state, for ink on it; mixed by `--face-mix` unless the theme names the colour        |
| `--weight-body`, `-control`, `-title`, `-display`                                                               | the four weights; a part never writes a number                                                                          |
| `--line-edge`, `--line-mark`, `--color-line-filled`                                                             | the edge round a thing, round a small mark, round what is filled                                                        |
| `--color-bar`                                                                                                   | a column of a chart that is not the current one                                                                         |
| `--color-off-target`                                                                                            | a share that is not what it should be (`split-bar`): the warning colour, or a stronger one                              |
| `--shadow-drop`                                                                                                 | the shadow of the list under the head of the side menu                                                                  |
| `--shadow-raised`, `--shadow-control`                                                                           | the shadow of a panel and of a button; none by default                                                                  |
| `--radius-tag`, `-chip`, `-meter`, `--size-meter`, `--size-tray`                                                | the corners and sizes of small parts                                                                                    |
| `--focus-mix`                                                                                                   | how much of the focus colour lies in the band round what has the focus: half by default, all of it in a look with edges |

A theme that re-points an older role on a part of a page (not on the root) re-points these there too: a `var()` resolves
where it is declared.

## Using it in a project

| What                               | Where it lives in the project                                                                                                                                                                                                                      | Rule                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| The system                         | a copy brought by `code-manager`'s `design-system add`, as `design-system.map.json` at this repository's root says: `src/tokens/`, `src/lib/`, the fonts, the office's mark and `public/lib/` (`docs/making-a-page.md`, "Outside this repository") | Not edited in the project. A fix goes back here.                                      |
| The project's look                 | `ui/themes/<project>.css`                                                                                                                                                                                                                          | Roles only. Loaded after `tokens.semantic.css`.                                       |
| A part only this project has       | `ui/project/<name>.css` and `.js`                                                                                                                                                                                                                  | Class `ui-<project>-<name>`; registered with `UI.topic` so it shows in the catalogue. |
| A part the project wants different | first a theme value; if that is not enough, `ui/project/overrides.js` and `.css`                                                                                                                                                                   | The override replaces that one entry and nothing else (below).                        |

Under a finger a control with a `ui-` class, a project's own `ui-<project>-<name>` included, gets an unseen press area of
`--size-hit-touch` on its `::after`, which a project therefore leaves free. The area stays on the control under
`all: unset` and `position: static`, not under `all: unset !important` or `display: contents`; there is none in running
text and in the parts the touch block of `ui.css` leaves out. Where a link's own `::after` has to cover its card, or a
badge or an open panel inside a control has to lie over what is outside it, give that control
`will-change: auto !important`, and a link that covers its card `position: static` as well. Rows of a project's own that
each end with a `ui-kebab` or another small icon button stand `--size-hit-touch` apart under a coarse pointer, or the
area of one takes the edge of the one above it. A project's own control
without such a class gets none, wherever it stands: give it the size of a finger, use `ui-button`, or name it as a part.

### Taking one part

A page without React that has a look of its own takes the files of one part and leaves the rest. The project builds with
Vite and TypeScript, as the files are not built here.

| What                 | Files                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The values           | `src/tokens/ui/tokens.raw.css`, `tokens.semantic.css`                                                                                                                                                                                                                                                                                 |
| What all parts share | `src/lib/ui/parts.css` in place of `ui.css`                                                                                                                                                                                                                                                                                           |
| The part's look      | `topics/<topic>.css` of the part and of each part inside it: a dialog with buttons and a field takes `feedback`, `basics` and `form`                                                                                                                                                                                                  |
| The part's behaviour | its file ("Files") and the files that one imports: a select `select.ts`, `float.ts`, `dom.ts`, `press-focus.ts`, `hang-side.ts`, `uncut-list.ts`; a dialog `layer.ts`, `dom.ts`, `above-keyboard.ts`, `refused-field.ts`, `second-press.ts`; a number field `behaviours/form/number-field.ts`, `number-text.ts`, `icons.ts`, `dom.ts` |
| Its HTML             | `public/figma/components.json`, copied into the page                                                                                                                                                                                                                                                                                  |

As a mapping for `code-manager`'s `design-system add --map <file>`:

```json
{
  "tokens": { "src/tokens/ui": "ui" },
  "lib": {
    "src/lib/ui/parts.css": "ui/parts.css",
    "src/lib/ui/topics/form.css": "ui/topics/form.css",
    "src/lib/ui/topics/basics.css": "ui/topics/basics.css",
    "src/lib/ui/topics/feedback.css": "ui/topics/feedback.css",
    "src/lib/ui/dom.ts": "ui/dom.ts",
    "src/lib/ui/float.ts": "ui/float.ts",
    "src/lib/ui/press-focus.ts": "ui/press-focus.ts",
    "src/lib/ui/hang-side.ts": "ui/hang-side.ts",
    "src/lib/ui/uncut-list.ts": "ui/uncut-list.ts",
    "src/lib/ui/select.ts": "ui/select.ts",
    "src/lib/ui/layer.ts": "ui/layer.ts",
    "src/lib/ui/above-keyboard.ts": "ui/above-keyboard.ts",
    "src/lib/ui/refused-field.ts": "ui/refused-field.ts",
    "src/lib/ui/second-press.ts": "ui/second-press.ts"
  }
}
```

```ts
import './page.css'; // the page's own look, first
import './tokens/ui/tokens.raw.css';
import './tokens/ui/tokens.semantic.css';
import './lib/ui/parts.css';
import './lib/ui/topics/basics.css';
import './lib/ui/topics/form.css';
import './lib/ui/topics/feedback.css';
import { wireLayers } from './lib/ui/layer';
import { wireSelect } from './lib/ui/select';

document.querySelectorAll<HTMLElement>('.ui-select').forEach(wireSelect);
wireLayers(); // once: data-open="#id" opens a <dialog class="ui-layer ...">, data-close closes it
```

What only the page knows (its events, the names of a comment box, what follows a sign-in) goes in as a second argument;
what a part takes stands at its function. Such a part is called through an arrow, as here: `forEach` would hand it the
index. A part inside a part is wired on its own: the month in a date picker's panel, the password field in a sign-in form.
So is what works on the same element (`wireMenu(el); wireAccessLevel(el);`): the head comment of the part's file names it.
A calendar draws itself when it is wired, from the `data-` values on its element, so the today and the events of the
copied HTML make way for the page's own; an element with nothing inside is enough.

```ts
import { wireDatePicker } from './lib/ui/behaviours/date/date-picker';
import { wireInlineCalendar } from './lib/ui/behaviours/date/inline-calendar';

const events = { '2026-12-14': '설계 회의' };
const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);
all('.ui-inline-calendar').forEach((el) => wireInlineCalendar(el, { events }));
all('.ui-date-picker').forEach((el) => wireDatePicker(el));
```

- Put the part in a box with the class `ui-page`: it gives the part the ground, the ink and the type that `ui.css` gives a
  whole page. Without it a part takes the page's typeface. A finished screen goes in one such box, a `<dialog>` too.
- When every screen has moved, load `ui.css` in place of `parts.css` and take the boxes out.
- The page's own rules for bare elements (`h2 { font-family: ... }`, `input[type='text'] { ... }`) still reach those
  elements inside a part: limit them to the page's own classes.
- A timeline's HTML marks its first entry as the latest (`data-latest`, the filled dot). A day's schedule has no latest
  entry: leave the attribute out (in React, `latest={false}`).
- Sizes are in rem: a page that sets another `font-size` on `html` gets larger or smaller parts.
- The value names on `:root` (`--color-ink`, `--space-4` ...) and classes that begin with `ui-` are ours: a page that has
  such names already (jQuery UI's classes) renames them first.
- A toast and a snackbar are put at the end of `body`, or in the open dialog, so outside the box they take the page's
  typeface. They stand at the window's bottom, above the tab bar of an `app-frame` and the foot a detail panel pins
  over it (`over-tab-bar.ts`, issue #572); a bar of the page's own at that place is not known to them.

What a project must not fork: the browser build and any file of `src/lib/ui/` (`ui.ts`, `ui.css`, the
topics), and the role names of `tokens.semantic.css`. Renaming a role or an id breaks the link to
that project's Figma file.

A project override is written after the topics are loaded, one entry at a time:

```js
// ui/project/overrides.js: loaded after public/lib/design-system.js
Object.assign(UI.items.get('button'), {
  props: {
    ...UI.items.get('button').props,
    variant: ['primary', 'secondary', 'ghost', 'danger', 'outline'],
  },
  render: (p) => `<button type="button" ${UI.attrs('button', p)}>…</button>`,
});
```

Its CSS (`ui/project/overrides.css`, loaded after `topics/*.css`) styles only the added variant
(`.ui-button[data-variant="outline"]`) and reads roles only.

## Figma

No Figma library file is kept. Figma is built on demand from the data here, with the skills below:
`public/figma/variables*.json` give the variables, `public/figma/components.json` gives every
component's variants as HTML with their Figma names, and `src/lib/catalog/catalog.json` gives the
properties, parts and roles, and the shared icons (`icons`).
A project that changes only its theme re-uses all of it and exports only its own variable mode; a
project with an override runs `scripts/export-catalog.ts` on its own copy, and only that entry differs.

The rules for moving a design between Figma and code are the office's skills `figma-to-html` and
`html-to-figma` (`references/rules.md`, `references/figma-map.schema.json`, `scripts/fth_tokens.py`).
They are followed here, not restated:

| What                   | The skill's rule                                                         | Here                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Variable names         | F8: `color/text/primary` is `--color-text-primary`                       | Every role in `src/tokens/tokens.ts` is a Figma variable under its path.                                                                                                                                          |
| Variable file          | the saved answer of `get_variable_defs`: flat JSON, name to value string | `public/figma/variables.json` and `public/figma/variables-<mode>.json`; `figma_to_html.py tokens public/figma/variables.json --mode dark=public/figma/variables-dark.json` gives back the same custom properties. |
| Another mode           | `:root[data-mode="<name>"]`                                              | Every theme file also answers to `data-mode`, so a page built by the skill switches it unchanged.                                                                                                                 |
| Which side leads       | `link-figma-and-html` holds the switch                                   | The values start in CSS here; once a project's Figma file exists, that skill's switch says whether Figma or HTML leads, and the files here follow it.                                                             |
| Role layers in a frame | `<role>:<name>` (section 2)                                              | Not used inside components; they apply to the pages a project builds from them.                                                                                                                                   |

Extensions (not in the skills; this system adds them):

- Component and variant names: `<Topic en> / <Item en>` with properties `Type=Info`, `State=Hover`
  (the table above), the same words as `data-*` in HTML. The skills name role layers, not components.
- Icons: each shared icon is a component `Icons / <Name>` (`chevron-right` is `Icons / Chevron right`), listed
  with its drawing in `icons` of `catalog.json`; `Basics / Icon` is the frame of its sizes that an icon goes into.
- `shadow/float` is written as `Effect(...)` and `motion/ease` as its curve; `fth_tokens.py` does not
  convert either and lists them, so a project sets those two by hand.
- A font role holds its first family only (a Figma variable holds one family); the fallbacks live in
  `tokens.raw.css`.

## Checks

After a change to the registry or the values, write the exports again:

```
node scripts/export-catalog.ts            writes src/lib/catalog/catalog.json, markup.json, public/figma/components.json
node scripts/export-figma-variables.ts    writes public/figma/variables.json, variables-<mode>.json
```

An item's `tokens` list is written by `node scripts/sync-tokens.ts` from the roles its own stylesheet block uses (and
the shared pieces before a topic's first block), not by hand; terms (`kind: 'term'`) and the lists their files mark as
set by hand are left alone. A role the item has only through another component inside it, or through a shared piece
of `ui.css`, is that component's or piece's; an item styled in `ui.css` itself (`.ui-icon`) takes the rules that name
only its own class there. Where one mark names two items, each takes the rules that name its class. `npm run check`
fails while a list is out of step (`tests/sync-tokens.test.ts`).

The checks (registry and cell fit, the look rules, themes, the drawing probes) and how to run them
are listed once, in `scripts/check/README.md`. A look line judged acceptable carries
`/* look: ok, <reason> */`.
