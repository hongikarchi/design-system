# UI system

The office's UI parts as working HTML, CSS and TypeScript, sorted by the names the industry uses. A person names what
they want ("여기는 스낵바 말고 토스트로") and an agent builds exactly that.

The catalogue is `src/pages/Catalog.tsx` over `src/lib/catalog/catalog.ts`, made for a desktop window 1600 to 1920 wide.
Nothing else may depend on it.

## Files

What a file holds is said in its head comment. What the names do not say:

- `src/tokens/tokens.ts` (`ui`, `drawing`, `layout`) lists the roles with their Korean names; the editor and the Figma
  export read it. `src/tokens/tokens.css` imports every value file of the three systems in one line.
- `src/tokens/ui/themes/`: `dark` is the default look's own dark mode; `sample` is a neutral second look that proves the
  re-skin and is set by the checks only; `neobrutalism` and `bento` are looks a product can choose
  ("Themes").
- Written by a script, never edited by hand: `src/lib/ui/parts.css` (from `ui.css`, for a page that keeps its own look:
  nothing in it reaches an element outside our parts), `src/lib/catalog/catalog.json` and `markup.json`,
  `public/figma/components.json` (each component's HTML with the CSS files it needs) and `public/figma/variables*.json`,
  `public/lib/design-system.js` (the browser build of the three systems). The commands: "Checks".
- A behaviour is one file that needs neither the registry nor a topic nor React and does nothing when it is imported:
  `src/lib/ui/<name>.ts` for the shared ones, `src/lib/ui/behaviours/<topic>/<part>.ts` for one part
  (`wire<Part>(el)`). The kanban board and the frames of `layout` but the split view still have theirs in
  `topics/<topic>.ts` and cannot be taken alone.
- `src/lib/ui/topics/<topic>.samples.css` holds the frames the samples stand in (`demo-` classes). Only the catalogue
  and the Figma export load it; no project does.

## Systems

Three systems share one set of values and one theme mechanism; templates (`src/lib/templates/`) sit on top of them. This
section is the one place that says how they fit.

| System | Class prefix | Role prefix | Where |
|---|---|---|---|
| UI | `ui-` | the shared roles (`--color-*`, `--type-*`, `--space-*` ...) | `src/lib/ui/` |
| Drawing (marks and rules on drawings) | `draw-` | `--draw-*`, lengths in paper mm | `src/lib/drawing/` |
| Layout (frame, grid, type roles, parts of a page or deck) | `layout-` | `--layout-*`, px on a 1920-wide page | `src/lib/layout/` |

The systems are listed once, in `ui.ts` (`UI.system(...)`). A topic or a token group names its own
(`system: 'drawing'`); without that, a topic belongs to `ui` and a token group is shared.

### One value frame

- **Raw values** shared by all are in `src/tokens/ui/tokens.raw.css`. A system has a raw file of its own only for values
  that are not the shared ones (`--raw-doc-*`, `--raw-deck-*`, `--raw-draw-*`); a value that is the same thing is read
  from the shared file, not repeated.
- **Roles** shared by all are in `src/tokens/ui/tokens.semantic.css`. A system adds one group of its own, only for what
  has no shared role.
- **Components** read roles only, of the shared group and of their own system's.
- Every page loads, in this order: `public/fonts/fonts.css`, `tokens.raw.css`, `tokens.semantic.css`, the system's own
  raw and role files, its medium, its parts.

### One theme mechanism, three media

A theme is `data-theme` on the root and a file in `src/tokens/ui/themes/` that re-points roles of any system. Two things
are a medium rather than a theme, because they must look like what they are inside any screen:

| Medium | Set on | Under a UI theme |
|---|---|---|
| A drawing sheet | `[data-draw-theme]` on the sheet (`paper` by default) | Never changes: no `draw/*` role points at a `color/*` role |
| A document page | `.layout-page` (`src/tokens/layout/themes/document.css`), `data-mode="dark"` for a dark page | Unchanged unless the theme has a page block, as `sample.css` has |

A role made of shared colour roles (`--layout-color-bar`) is declared on `.layout-page` too, because a `var()` resolves
where it is declared.

### Category colours are not accents

`--color-category-1` to `-12` tell categories apart (lanes of a graph, parties, kinds of a thing). They stand beside the
one point colour, and the one-accent rule does not cover them. Values and order are VIDE's categorical overlay (its
`Design.md` §02), the same in both themes and on pages. A category colour always stands with the category's name. A
project may re-point them in its own theme file, with the reason at its head (`docs/making-a-page.md`, step 2). The six
pale grounds of a face (`avatar`, `tone` `tint-1` to `tint-6`) are mixed from them.

### Chart colours

`--color-sequential-1` to `-5` (magnitude; step 1 is the least in both themes) and `--color-diverging-low-2` to `-high-2`
(polarity around a neutral middle) are a role group of their own. Where the steps come from and how to use them:
`docs/DESIGN.md`, "Chart colours". What a product says in its own theme:

| To say | Roles | Who draws with them |
| --- | --- | --- |
| gain and loss | `--color-diverging-high-1`, `-2` and `--color-diverging-low-1`, `-2` | `swing-bars`, `heat-grid` and `linear-meter` with `sides`, and the flow roles below unless they are set |
| what comes in, goes out, is left, falls short | `--color-flow-whole` (the first amount), `-in`, `-out`, `-left`, `-short` | `waterfall-chart` |
| no patterns anywhere | `--figure-pattern: 0` (1 by default) | every chart with patterns that tell its parts apart |
| light faces under an edge of ink in place of full colours | `--figure-light: 1` (0 by default) | every chart filled by `category`: "Figures" |
| which thing it is | `category` on the part: "Figures" | the charts named there |

### Kept different on purpose

| | UI | Layout (documents) | Drawing | Why |
|---|---|---|---|---|
| Type sizes | 12 to 24, body 14 | 11 to 46 (`--layout-type-*`) | mm (`--draw-text-*`) | An application, a page read at arm's length or projected, a drawing on paper |
| Unit | rem, px | px on a fixed page scaled as a whole | paper mm | Each is checked against its source in its own unit |
| Lines | hairline, 2 px for the current tab | 1 px, 2 px strong | pen weights per scale | Each from its own source |
| Colours | zinc greys, near-black action, coral `#d0664a` for a few marks | ink `#16181d`, the office's accent `#ff4d1a` | ink `#231f20` | The documents' and the firm's own values; same roles, another medium |
| Dark | a theme of the whole screen | a mode of one page | no dark paper (`deck-dark` is a sheet theme) | A document mixes light and dark pages |

## Names: one rule for HTML and Figma

| Thing | In Figma | In HTML and CSS |
|---|---|---|
| Component | `Feedback / Toast` (`<Topic en> / <Item en>`) | `class="ui-toast"` (the system prefix + item id) |
| Piece of a component | layer `action` | `class="ui-toast__action"` |
| Variant property | `Type=Info` | `data-type="info"` on the root |
| State | `State=Hover` | `data-state="hover"`, and the real `:hover` |
| Value (variable) | `color/ink` | `var(--color-ink)` |
| Theme | a variable mode | `<html data-theme="name">` (or `data-mode`, see Figma) + `themes/name.css` |

- Ids, property names and values are kebab-case English; in Figma the same words have a capital and spaces (`has-icon`
  is `Has icon`), which `UI.figmaProp()` writes.
- An id is unique in the whole catalogue and never changes once a project uses it.

## Three levels of value

1. `tokens.raw.css` holds raw values. Only `tokens.semantic.css` and themes read it.
2. `tokens.semantic.css` names roles: what a value is for. These are the Figma variables.
3. Components read roles only. A colour, a font or a size written directly in `ui.css` or `topics/*.css` is a defect,
   because a theme could not change it (`scripts/check/check.ts` reports it).

A value private to one component is a custom property that starts with `--_`; a project never reads it, since it may
change with any version. A part's own geometry (a 0.5rem dot) is in rem, with no px above 2. The one exception is the
topic 디자인 스타일 (design styles), whose sheets show foreign looks on purpose and say `lint: raw-values-allowed`; a new
style is drawn in `design-styles.samples.css`, so that no product carries it.

**Written by parts, read by a project.** `--screen-pad` and `--screen-pad-top` say how far a row that stays in view is
pulled out of what scrolls: at its sides to the edges, at its top to the edge or to the head that already stays there.
The screen, side column and aside of `app-frame`, a pane's body in `split-view`, the body of `detail-panel` and a sticky
tab row write them; outside those, and in a dialog, they are 0. A page's own scrolling box inside one of them writes its
own inner margin into both.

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

**The grey ground** (`ground="recessed"` of `app-frame`, `split-view`, `grouped-list`, `month-view`) writes
`--color-ground`, `--color-ground-2` and `--color-hover` again for what lies on it; on the sheet, a chosen row and an
opened card `--color-ground` is `--color-surface`. So a part needs no rule for either, as long as what covers something
or rings a badge is `--color-ground` and no fixed colour. What floats keeps the values of the page around. A
`grouped-list` on the grey is the screen's own list and has stronger titles there.

**A picture button** shows its name in a tooltip (`TooltipAnchor` round the button and the `Tooltip`). The name is the
button's `aria-label`; a tooltip with the same words is `aria-hidden`, so they are read once.

**Written by a page on one part:** `--number-field-unit`, the room of a number field's unit where neither the script nor
React measures it, 1em a letter (`style="--number-field-unit: 4em"`).

## Where the look comes from

Since 2026-12-14 (the user, issue #251, after a blind comparison of nine versions of one page) the default theme is drawn
after shadcn/ui (https://github.com/shadcn-ui/ui, MIT; its notice is `src/lib/ui/LICENSES/shadcn-ui.txt`): the values of
its zinc theme and the sizes, weights and anatomy of its components (style new-york-v4), restated in this system's roles
and classes. No file of it is copied, nothing is taken from a catalogue site of other people's components, and the
component files never name their source.

This system's own:

- the fonts (Inter with Noto Sans KR, JetBrains Mono), the role names, the category and chart colours, the screen widths
  and the sizes under a finger;
- the coral point colour, only for the few marks `tokens.semantic.css` allows it, not for the focus ring;
- quiet text (`--raw-light-text-3`) and the warning colour, moved to reach 4.5:1;
- the edge of a field, a checkbox and a radio (`--color-line-control`) and the focus ring, moved to reach 3:1 (the user,
  2026-12-14); every other outline keeps `--color-line`;
- a delete button is quiet (red words in a plain outline); the filled red one stands only in a final confirmation.

How a screen is composed from the parts, and how Korean text is set on it: `docs/screens.md`.

## Bringing a part into the look

How a part is redrawn or added. Why, and who picks: `docs/adr/ADR-007-ai-tools-for-the-preset.md`.

1. Shoot the part before: every variant, light and dark (`/?open=<id>`), and one real screen that uses it, at 1440 and
   at 390.
2. Read the component of the same job in shadcn/ui, from its author's registry
   (`https://ui.shadcn.com/r/styles/new-york-v4/<name>.json`) or repository. A site's terms are read before it is read by
   script.
3. Redraw it by the rules below. Where its markup must change, change its `render` and `stage`, its React component and
   that component's test together, then write the exports again ("Checks").
4. Shoot it again, compare in both themes, and run the checks of the change (`AGENTS.md`, "Rules"). A check that
   expected the old look is edited by the smallest line; one that guards a rule is kept, and the part is fixed.
5. Pick from before and after, as ADR-007 says; what is not picked is taken out.
6. Once a group is merged, bring it into a real project's copy with the program's own 프리셋 새 버전 받기 and look at its
   screens at 1440 and 390: faults show there that the cell does not show.

### Rules a redrawn part keeps

- **Names.** The id, the classes and every existing property value stay; new ones may be added, none is renamed or
  removed. A part never writes `data-write`: it is the program's hook for the button that writes a change.
- **Values.** Roles only; no shadow but `--shadow-float`, rings and offset lines. From a Tailwind class to a role: `h-9`
  `--size-control`, `h-8` `--size-control-s`, a row `--size-row`, `text-sm` `--type-body`, `text-xs` `--type-small`,
  `rounded-md` `--radius-s`, `rounded-lg` `--radius-m`, `rounded-xl` `--radius-l`, `border` `--line-hair` in
  `--color-line`, `bg-muted` and `bg-accent` `--color-hover` or `--color-recessed`, `text-muted-foreground`
  `--color-ink-3`, `bg-primary` `--color-cta`.
- **Weight and selection.** 500 for controls, labels and table heads (`--weight-control`), 600 for titles
  (`--weight-title`). What is chosen or current stands on a ground (`--color-selected`, `--color-press`), never in a
  heavier weight.
- **Edges and focus.** An outline is `--color-line`; the edge of what is typed into or ticked is `--color-line-control`.
  Focus is the shared band of `ui.css`; a field also takes its edge in `--color-focus`, a wrong one in `--color-danger`.
- **States.** Default, hover, pressed, focus and disabled are told apart, and selected, wrong, waiting where they apply
  ("States").
- **Text.** 4.5:1 on every ground the part puts it on, in both themes: measure it. Quiet text is `--color-ink-3`, on the
  press ground `--color-ink-2`; `--color-ink-4` is for disabled marks only.
- **Status and tone.** A status is a sign and a word; the state colour goes on the sign, the words stay in ink. A tinted
  ground is for where a person must act, not the default ([openstatus], [Oxide]).
- **Numbers and codes.** Mono only for codes and identifiers. Numbers that are compared are the text face with tabular
  figures (`ui-tabular`), a column of them and its head on one right edge ([Vercel], [Primer]).
- **Destructive.** A button that starts a deletion is the quiet `danger`; `danger-filled` only on the one that carries it
  out in the final confirmation.
- **Under a finger.** What is pressed is `--size-hit-touch` high under a coarse pointer and in the phone form of
  `app-frame`: with room round it by an unseen area; where it touches its neighbours, and for a text field and a button,
  by being seen that large. With a mouse nothing grows, at any width. Where so many stand in a row that they do not fit
  (the days of a calendar at 320), each is that high and as wide as there is room. A link in running text does not grow;
  a field's text is `--type-input-touch`. A control a part draws without a `ui-` class is named in the touch block of
  `ui.css`, or it gets no press area. No hover look stays after a tap ("States").
- **Scrolling.** A part that scrolls and can hold visually hidden words (`.ui-vh`) is positioned, so they do not widen
  the page. In a column that scrolls, its children do not shrink. A row of actions wraps before it is cut.
- **Cell and words.** The sample fits its cell: a piece, not the whole. The `use` line is one plain sentence for a
  person; names of properties belong to the component's comment.
- **Said once.** What the heading, the filter or the column says is not said again on each row; a fact stands whole in
  one place of a screen ([Twenty], [openstatus]).
- **Kept room.** What only some rows have (a mark, a button) keeps its room in every row; nothing moves when a row is
  pointed at, chosen or sorted by ([Twenty], [Oxide]).
- **Long words.** Words that are there to be read wrap; they are cut only where the row must stay one line, and the whole
  is then one step away, on a phone too ([Primer], [Twenty]).
- **Lines.** A line has one owner: a framed part put into a frame gives up its own ([Twenty], [Linear]).
- **Heads.** Where rows run past the screen, their head stays in sight ([Cloudscape]).
- **Worst content.** A part is also looked at with a very long name, with none, one and a thousand rows, at 320 wide and
  at 200% zoom ([openstatus]).

The rules with a source were found in other teams' work screens (issue #476).

[Cloudscape]: https://cloudscape.design/components/table/
[Linear]: https://linear.app/now/behind-the-latest-design-refresh
[openstatus]: https://github.com/openstatusHQ/openstatus/blob/main/docs/DESIGN.md
[Oxide]: https://github.com/oxidecomputer/design-system/blob/main/design.md
[Primer]: https://primer.style/product/components/data-table/guidelines/
[Twenty]: https://github.com/twentyhq/twenty/blob/main/DESIGN.md
[Vercel]: https://vercel.com/design.md

## An item

The fields are listed once, in the comment at the top of `src/lib/ui/topics/basics.ts`. Three topics are the standard
every other one is held to: `basics` (plain parts), `form` (controls with state), `feedback` (things that open over the
page). `kind: 'term'` marks vocabulary that is not a part to reuse; `avoid: true` a pattern shown so that people
recognise it and do not build it. Sample text is in plain Korean and names no project, client or person.

### States

A forced state shares its rule with the real one, so a specimen and the live component do not drift:

```css
.ui-button:active, .ui-button[data-state="pressed"] { ... }
```

Hover is the exception, in every part: a tapped element keeps `:hover` until the next tap elsewhere. A hover look is two
rules, one after the other, with the same declarations:

```css
.ui-link:hover:where(:active), .ui-link[data-state="hover"] { ... } /* the finger is still down; a specimen */
@media (hover: hover) { .ui-link:hover { ... } } /* a pointer */
```

- `:hover:where(:active)` is left out where the part's own pressed look sets all that the hover look sets.
- What takes a hover look back (a disabled part, a chosen one) is written the same way, and a look at rest does not lean
  on `:not(:hover)` outside the query.
- A `:hover` that is not a look (a tooltip) says so: `/* look: ok, <reason> */`.
- `lint-look.ts` fails on a hover look that forgets this, in the layout system's sheets too.

Focus is drawn once in `ui.css`, for `:focus-visible` and `[data-state="focus"]`.

**Windows' high contrast** (`forced-colors: active`) puts a few system colours in the place of ours and drops shadows. One
rule in `ui.css` ("high contrast") gives what is chosen, on or current the system's pair, by the marks of state it lists
(`aria-current`, `aria-selected`, `data-active` ...).

- A part whose chosen look is one of these marks on the element itself needs nothing more. One that says it otherwise (a
  dot, a shadow, a mark on another element) has a short `@media (forced-colors: active)` block beside its own rules.
- The focus ring stands inside what is chosen; where the letters leave no room, the part's block puts it outside, in
  `CanvasText`.
- A mark with nothing in it (a dot, a bar, a caret) is lost with its ground: its part draws it there with a border of the
  same size, an empty track with a hairline inside its edge. A drawing that needs a gradient (the slider) keeps it with
  `forced-color-adjust: none`, in system colours. A colour of ours stays only where the colour is what is said (a swatch,
  the lane of a graph).
- A project's own control keeps what high contrast gives it, and so does what a project puts into a chosen part of ours
  with a class or a style of its own, a picture or a field. A part of ours that a project gives a ground of its own keeps
  that ground.
- Nothing moves, and nothing outside such a block changes for it.

### Behaviour

`data-ui="name"` on an element runs the part registered with `UI.part('name', fn)`; the shared parts and attributes are
listed at the top of `ui.ts`. Everything works from the keyboard: real `<button>`, `<input>`, `<a>`, `<details>`,
`<dialog>` first, ARIA roles only where no element exists. What a page has to know:

**Layers over the page**

- A layer is a `<dialog class="ui-layer ui-…">` opened with `UI.open()`. One opened with `showModal()` does not follow a
  phone's keyboard.
- A sheet on a phone and a window in the middle on a PC is `responsive-modal` (React `ResponsiveModal`; HTML
  `ui-layer ui-bottom-sheet ui-responsive-modal`): one content whose form the stylesheet changes at 40rem of window, so a
  page writes no second tree. Where the page behind is watched while one chooses (the period of a chart), `place="bottom"`
  (HTML `data-place="bottom"`) stands that window at the foot of the page and leaves the page undimmed, on a phone
  too; a press on the page still closes it.
- While a phone's keyboard is up, layers stand in what is still seen, with the answers in sight where they fit
  (`above-keyboard.ts`), and so does a menu, a list or a popover beside its opener, on the page itself too. Where no
  button of the foot leaves without saving, say so (`data-footer-exit="none"`, React `footerExit="none"`): the head with
  its close button then stays in sight.
- On a page with `viewport-fit=cover` a layer keeps clear of the phone's safe areas by itself: a page adds no
  `env(safe-area-inset-…)` inside one, and padding of its own on the layer replaces the part's.
- Escape closes the innermost open panel first, wherever the focus is in the same layer, then what is around it
  (`press-focus.ts`).
- A refused save brings the first `aria-invalid="true"` field into view (`refused-field.ts`). A page that sets no
  `aria-invalid`, or has neither a foot (`…__foot`) nor a `<form>`, does so itself.
- A project's own closing movement is written on `dialog.ui-….is-closing`; an opening rule of its own
  (`dialog.ui-modal[open]`) adds `:not(.is-closing)`, or the closing is not seen.

**The app frame** (`AppFrame`; HTML `data-ui="app-frame"`, or `wireAppFrame(frame)`) follows the keyboard too, so a pinned
foot and a comment box at the screen's end stay over it.

- A notice above it: a column of `100dvh` in which the frame has `flex: 1; min-height: 0`, or a frame of
  `calc(100dvh - 40px)` under a notice of 40 px. A frame that keeps `100dvh` under a notice makes the page scroll, and its
  foot can stay partly behind the keyboard.
- A page that scrolls by itself, and a frame grown higher than the window (`height: auto`), are left to the browser.

**Single parts**

- `date-field` opens a calendar from a button in its well (HTML: the registry's `<dialog>`, wired by `wireLayers()`,
  `wireDateField` and `wireInlineCalendar`). `calendar="false"` leaves it out, for a date known by heart; a well narrower
  than 12rem shows none. In its place React's `end` takes the page's own button, with `inputMode="none"` where that opens a
  calendar and a touch screen is to show no keyboard. In half a row on a phone `end` has room for an icon button only, not for
  one with words. `placeholders` names the empty boxes (연도, 월, 일; HTML: `placeholder` on each).
- `file-upload` with `folder` (HTML: `webkitdirectory` on the input) has a whole folder chosen. What is dropped on it is for
  the page's own `drop`, which alone can look into a folder.
- `photo-attachment` `state="local"`: the photo is on the device only, and nothing is said of an upload.
- `photo-viewer` goes on to the next photo: React `count`, `index` (from 0), `onIndexChange`; HTML all photos in the
  stage, all but one `hidden`, each with `data-title` and `data-caption`, and `ui-step` says `{ index }`.
- `infinite-scroll` is the end of a long list. React: `state` is the page's, `onMore` asks for rows. HTML: the page
  answers `ui-more` with `detail.done(end)` or `detail.failed()`; after a failure nothing is asked for until the button is
  pressed. `frame="none"` for a list that scrolls with the page or a panel.
- `inline-error` takes a text button after its message: `ui-inline-error__action` with the message in
  `ui-inline-error__message`; React `action`, `onAction`.
- Shares of a whole, best up to six and twelve at most, are a `split-bar`, or `share-tiles` where the large part is asked;
  more, or shares that need no picture of the whole, a `meter-list` (`max={100}`, `unit="%"`, `note` the amount; without
  `note` the row says 한도 100%). Not for counts that a filter, a tab or a tile already shows. A share is said to be 0% or
  100% only where it is nothing or all: 1% 미만, 99% 넘음. A part of a `split-bar` below zero has its amount and no share.
- A `linear-meter` names its mark with `maxWords` (법으로 정한 한도 60%, the amount with it) and the end of its track with
  `endWords` (대지 전체). The note then stands only past the limit or at the target. `sides` (모자람, 남음) puts zero in the
  middle, the track running to `scale` both ways; a limit then counts on both sides (한도 ±300만원), a target on its own. On
  one line (`layout="inline"`, `meter-list`) there is no room for these words: the sign and the colour say the side.

**Figures** (`line-chart`, `column-chart`, `rank-bars`, `split-bar`, `mini-chart`, `heat-grid`, `stacked-areas`,
`step-flow`, `dot-map`, `before-after`, `limit-dots`, `slope-chart`, `waterfall-chart`, `swing-bars`, `share-tiles`, `seat-squares`,
`count-dots`, `dot-rows`, `share-rings`; which answers which question: `docs/screens.md`,
"Figures")

- They have no edge and no ground: put them in a `box` with `content="text"`. They are as wide as their place;
  `height="fill"` takes its height, for a screen that holds everything without scrolling.
- A month is `{ month: '2026-12', value }`, a day `2026-12-14`. What is not known is `value: null`, never 0; the last month
  with a figure is the current one. A month to come has `forecast: true`, one that has begun and is not finished
  `unfinished: true` (`column-chart`): it is drawn apart, with its word over the chart, in the table and for a screen
  reader.
- Beside `null` stand, in every figure that takes it, `reason`, why nothing is known (모름: 분실), and `known`, what is known
  of an amount whose exact number is not (`known: '3명 미만'`). `known` is said as it is, without 모름, in the tooltip, the
  table, for a screen reader and in the words under a chart, and before the `reason` where both are given (3명 미만, 적은 수는
  가림). Either way the amount is not drawn and is in no sum, average or share. In a `column-chart` of `things` what is
  `known` stands in the place of the column, where it has room. `line-chart` has a gap there, and only its
  table says it; `swing-bars`, `split-bar`, `seat-squares` and `mini-chart` take `known` only.
- A forecast of a `line-chart` may say how low and how high each month can come (`low`, `high`): a light range that opens
  from the current month, with 높으면, 예상 and 낮으면 and their amounts at its end, and two more columns in the table. Give
  it only when the two come from something, such as how far earlier forecasts missed.
- Known months of a `line-chart` may have `low` and `high` too: the line of what came then runs inside the range or out of
  it. A month may have the range alone, with `value: null`, and all months may be a forecast. `rangeWords`
  (`{ high: '한 번씩 더', low: '그대로' }`) says in a few words what the two edges stand for, and with `middle` what the
  expected line does. Where the expected amount is that of an edge it is written once, after both names. `zero` is for a sum that may
  fall below zero: zero is then in the scale, with a line of its own.
- Several levels that are not parts of one whole are `series` of a `line-chart`, up to about six: a `name`, its `points` and a
  `category` each. The names stand at the ends of the lines, under 28rem over the chart; each line has its own dashes, which
  `fill="plain"` leaves out as below. One line for each chart still reads best where only the way each goes matters.
- `area` fills a `line-chart` of one line lightly down to zero, which is then in its scale: for an amount that is there (stock,
  savings), not for a price or a score.
- `size="s"` is the low form for a card about 130px high, its heading included, and 16 to 22rem wide: `line-chart` (one line),
  `dot-rows` up to three rows, `share-rings` up to four rings; also `heat-grid`, `step-flow` and `waterfall-chart` (its
  rows are then 2rem, as is the place a finger can hit, and never overlap). Names, amounts and what a mark
  says stay; the numbers of a scale are fewer or none, a line has a dot only at the current month, the last one expected and one
  alone between two gaps (the others show when pointed at), and the count of a ring is said on hover, focus and a tap only.
- `things` of a `column-chart` are columns that are no months, in the order given: a `name` each, in up to two lines, and
  the amount over each. Where not all amounts have room only the one of `mark` stays, or the greatest; each column says its
  own. With `axis` the amounts stand beside the chart instead. Up to about twelve, one amount each. `before` is a level mark
  at the amount of the last period, named over the chart by `beforeLabel` (지난주), as in `rank-bars`; the amounts then all
  stand under the columns, over the names, so that none reads as the amount of a mark; `unfinished` is drawn as
  for a month. `of` is the larger amount a column is a part of (seats sold of the seats there were): a hollow column around
  it, named over the chart by `ofLabel`, with the amounts under the columns too. `mark: 'category'` in place of `true` fills
  the marked column with the full colour of its `category` and makes the others light.
- `category` (1 to 12) on a part of `stacked-areas`, `share-tiles`, `split-bar` or a `series` of a `column-chart` is the hue
  it has in every chart, whatever its place in the order. A part without one keeps the hue of its place, or takes the next
  free one where a given hue is that or almost that (5 and 9, for one); 그 밖 stays grey. `category="rest"` is that grey for
  a rest the page gathers itself, in `split-bar` (after steps or hues alike), `share-tiles`, `stacked-areas` and for the
  `mini-chart` of that rest; it has no pattern and is paler with `--figure-light`. In `stacked-areas` and `column-chart` the
  pattern still goes by the place, since two hues may share one.
- `fill="plain"` on these and on the `series` of a `line-chart` leaves out the patterns, `--figure-pattern: 0` in the theme does so for a whole product.
  Then colour alone tells the parts apart, so the names stand beside them. With high contrast the patterns are always there.
- `--figure-light: 1` fills categories with their light face (`--color-category-N-face`), each mark in an edge of ink:
  `stacked-areas`, `share-tiles`, `split-bar`, `rank-bars`, `mini-chart`, `count-dots`, `dot-rows`, `share-rings`, `dot-map`
  and the `series` and `things` of a `column-chart`, with the swatches of their names. The theme says so for a product, an element for what is in it, `style` for one chart; no part
  has a prop for it. Two faces can be near each other in hue: the edge parts them, and the names stand beside them. What
  says no category keeps its colours (steps of an order, gain and loss, meters), a marked column stays ink, and high contrast draws
  as without it. What a mark says by its drawing it still says: a cross of `count-dots` is ink, a dot that is not sure keeps
  its broken edge on the ground, a month to come its dashes. Two faces are hardly told apart in a dot of 11px: groups in
  a `dot-map` need names there, or `size`.
- A name is written whole, in more lines where it has to be: two that begin alike would read the same when cut.
- Charts side by side take one scale: `sharedScale(a, b, c)` gives `min` and `max`. A chart has one scale, never two.
- `target` is one line across with its words, always shown; the amount of the current month is left out where no place is
  free.
- `view="table"` shows `line-chart`, `column-chart`, `heat-grid`, `stacked-areas`, `step-flow`, `dot-map`, `before-after`, `limit-dots`, `slope-chart`, `waterfall-chart`, `swing-bars`, `share-tiles`, `seat-squares`, `count-dots`, `dot-rows` and `share-rings` as a table; the page switches with a `segmented-control` (차트, 표)
  in the panel's head and keeps the choice.
- A month of a `column-chart` (`points` or `series`) is chosen by a press with `selected` and `onSelect(month)`, as a row of a
  `git-graph` is: Enter and Space choose too, arrows, Home and End move as before, and plain HTML says `ui-pick`. The months are
  then buttons and still one stop of the Tab key, at first on the chosen one. The chosen month has a ground and its name underlined.
  The table view chooses nothing: a page that needs it there puts its own table with links. `things` are not pressed.
- Two or three amounts a month are `series` of a `column-chart`; more are a table. `axis` gives a value axis, for a panel
  whose head has no total.
- A `mini-chart` stands at the foot of a `stat-tile` (`chart`). It has no axis, so every point says its time and amount on
  hover, focus and a tap; where a point has less than 0.625rem, one mark says the first and the last known. `words` on a
  point are the page's own in place of both (3월 318명, 하루 쉼). In a tile `height="fill"` takes the height that is left,
  out to the tile's edges, for a line; `height="inset"` stays within its padding, so that bars are clear of its round
  corners. Where an axis from zero or numbered marks are needed, a small card holds a `line-chart` (`height="fill"`,
  `zero`, `marks`) instead. `category` gives the whole chart one hue, and
  `gainLoss` gives bars over and under zero the theme's two. `value: null` is a gap in the line or an empty place, and is counted in the words. Squares go
  up to about 40; more are a `linear-meter`.
- A `heat-grid` is for an amount that depends on two things, where the place of the many is asked before the number. One
  thing only, such as the months of a year, is a `column-chart`; exact amounts looked up one by one, amounts of different
  kinds side by side, or three columns and fewer are a `table`.
- Its amounts run from zero to the greatest in five even steps; `min` and `max` give grids side by side one scale. `sides`
  (손해, 이익) makes it two hues around zero, as deep for as far on both sides; zero is the middle and belongs to neither.
  `depths={3}` or `{4}` gives each side more than its two depths. `amountsIn="만"` puts every cell in that unit, which the
  legend then says once.
  Words on a step are black or white by its lightness, also on a project's own ramp.
- `mark` frames one cell, the one of now or the one the title speaks of, and `words` says which in the legend. What is not
  known is `null` (모름), `{ reason: '안 올림' }` or `{ known: '3명 미만' }`: a dashed cell without
  colour. In the cell `known` stands without its reason. A word in place of a number (휴무) is such a `reason`; the
  strongest cell is framed with `mark` and `words: '가장 많음'`. `{ value: 0, words: '본전' }` puts the page's own words in
  the place of an amount that is known; the amount is still said on hover and in the table, and after it these words, or
  `note` in their place (`{ value: 12, words: '많음', note: '비가 와서 안에 앉은 손님' }`; `words` may be left out). A cell whose count still runs is
  `{ value: 12, unfinished: true }`: in the colour of what there is so far, with a dashed edge, and 진행 중 in the legend.
- `href` on a value (`{ value: 12, href: '/day/3' }`, also on an empty cell) makes the cell of a `heat-grid` a real link, and
  so does `href` on a part of `share-tiles`: Enter, a middle click and the browser's own menu work as on any link. The chart
  stays one stop of the Tab key: the stop is the link itself, and the arrows go from link to link and over the cells that are
  none. The name in the table view is a link too. A tap follows the link at once, so what a cell says on a tap is not seen
  there; let the `caption` say that the cells open something. A page for phones gives such a grid the table view or leaves
  `narrow="fit"` out, because cells that show their colour alone cannot tell their amount there. A page with a router of
  its own takes a plain left click, without a modifier key, at the chart: `onClick` on the root, `closest('a')`,
  `preventDefault()`. The tile of 그 밖 N개 is no link. A tile too small for its name
  has its link in the list under the tiles as well, where the whole row is pressed.
- Too narrow for its columns, a `heat-grid` scrolls sideways under the names of its rows. It does not turn into lists: it is
  read down as well as across, and its line runs through both. Keep those names short. With `narrow="fit"` it shows up to
  about twelve columns at once on a phone. Where the numbers do not fit, none is cut: all cells show their colour alone, say
  their number when pointed at, and the legend says so. High contrast draws no colour, so there it scrolls. `size="s"` has
  lower rows, for a small card.
- `stacked-areas` are for the parts of one whole over time, two to six. Areas are never laid over one another: they are
  read as stacked. Several levels that are not parts of one whole (the price of three things, visitors of two places) are
  `series` of a `line-chart`, or a `line-chart` each on one scale. Two or three amounts compared month by month are
  `series` of a `column-chart`, the shares of one time a `split-bar`. A part under zero cannot be stacked.
- The part that moves least lies at the foot and the one that moves most on top, because only the lowest layer and the
  whole have a level edge to read by; `order="given"` keeps the caller's order, first at the foot, for charts side by
  side. Colour and pattern go by the order given either way. Past `limit` (6) the smallest are one grey layer,
  그 밖 N개. A time of which one part is not known is a gap in all layers, as the whole is not known either; its words
  stand there only where they fit whole, and are always said by the time itself and the table.
- The names stand at the right, each at its layer with its share at the end, moved apart where layers are thin; under 28rem
  they are a legend over the chart. Keep them short; long ones go with `names="under"` into a list under the chart, each
  whole, for which the plot gives way in a place with a height.
- A point of a `line-chart` or of a part of `stacked-areas` takes a `name` where it is no single month or day (37주, 9월
  3주): the axis shows it, as many as have room, and the tooltip and the table say its date beside it. `month` is then the
  first day of it.
- `atLeast` on such a point: only the least it can be is known. It is drawn at that amount with an arrow up and said as
  이상, and so is the whole it is part of. Its share is 이상, those of the other parts are 이하, and where two parts of one
  time are known only so, neither has a share.
- `marks` (`line-chart`, `stacked-areas`) says what was done and when: `{ month, words }`, a number over an upright line.
  A day between two points stands at its own place; in a chart of months it stands on its month, and what lies outside the
  chart is left out. The words stand beside the numbers where all of them fit, otherwise in a list under the chart, never
  cut; the number says them on hover, on focus and on a tap, and the table has them in a column. On a page that lists them
  itself give each the `number` it has there and the chart `notes="page"`: its own list is then for a screen reader only.
  Mark what we did, not what the figures did; a mark beside a rise is no proof, so the title does not say that it caused
  it.
- A `split-bar` runs from strong to pale: an order, such as size or risk. Parts without an order take a `category` each;
  one with a `tone` beside them keeps its step (6 is grey, for what is put aside). Without stripes the seventh part looks
  like the first, so with `fill="plain"` these need a `category`. `digits={1}` gives the shares one decimal.
  `amounts="beside"` keeps the amount in the line of its name in a narrow place too, so that a row is no higher for it;
  `amounts="none"`, also of `share-tiles`, is for values that are shares already. Parts that belong together take a
  `group` and say their share of it too (식비 가운데 62%), of what is known in it.
- A `waterfall-chart` takes the whole and the steps, never the rest: the rest is their sum. A step taken off is a negative
  amount, one that adds a positive one. What is not known is `null` with its `reason` (고지서가 아직 안 옴); the rest then
  says what it is counted without. A tiny step is drawn larger than it is, and its amount says the truth. Where a column
  would be too narrow for its amount and its name in two lines, or the whole for 27rem, the columns turn into rows: nine
  short names stand in about 535px. `orientation="vertical"` asks for the rows in a wide place
  too, for many steps or long names.
- A row of `rank-bars` that is not known is `null` with its `reason` or what is `known`: the words in place of the amount, no
  bar. `unfinished` is drawn as for a month, with 진행 중 beside the name. `before` is named by a `RankBarsLegend` in the
  panel's head, in the same words as `beforeLabel`.
- `swing-bars` change one thing at a time and sort themselves, the longest first; `note` says by how much (2,500원 올림). The
  side says what is done, `sides` in its words (반대로 하면, 이렇게 하면); the sign and the colour say gain or loss. A side that
  is not known is `null`, one that cannot be done is left out (`value` or `opposite`): it is not drawn, is no stop of the
  keys, and the table says 없음. An amount of 0 is known and stays a stop. Without any `opposite` there is one side. `digits={1}` gives the amounts one
  decimal. With `height="fill"` the bars grow with their rows, up to 2.5rem. Under 30rem each name stands over its bars;
  `narrow="line"` keeps one line for each row down to 18rem, or 12rem with one side only, for short names. One amount a row
  is `rank-bars`.
- `step-flow` is for the same people going through two to ten steps in order. It runs across from 28rem where each step has
  room for its name in two lines and for the share beside its bar (eight short names in about 635px), otherwise down;
  `size="s"` is the low form for a card, both ways. Things without an order are `rank-bars`; where
  one person stands now is a `step-indicator`.
  - Its thickness is the count, never eased. A later step too thin to be seen keeps 2 % of the room, and its count says the
    rest; zero comes to a point.
  - When every later step is under a tenth of the first, the first is broken: an open bar, a torn gap, and one true scale
    for all steps after it. Under a tenth a step is thinner than a line of its own words, and the next one a hairline. No
    other step is ever broken, and no note is needed.
  - A step that does not follow from the one before (others are counted, or it is known from elsewhere) has `apart`: the
    body ends, 따로 셈 stands in the gap, and the shares after it are of that step, by its name.
  - The share between two steps is of the step just before. `atLeast` makes a count a lower bound (이상): the share out of it
    is 이하, the share into it 이상, and between two such steps there is none.
  - `words` on a step (평균 3일) stand between it and the one before in the place of the share, which is still said on hover
    and in the table. `category` colours the bar of a step, for what has that hue in a chart beside it. `unit` on a step is
    its own (신청 320건, then 명); between two units no difference is said, only the share.
  - `digits={1}` gives every share to one decimal (36.9%).
  - A step larger than the one before it widens the body and says 늘어남 in place of a share: a share of those who went on
    cannot pass 100 %. What it says on hover gives how many more.
  - An unknown step is `value: null` with a `reason`: dashed edges straight to the next known step, and no share on either
    side.
  - `markWeakest` marks the piece with the lowest share, 가장 낮음. It stays unmarked when the next lowest is less than ten
    points away, or when a share is unknown or its bound leaves the order open.
  - `orientation="vertical"` runs it down in a wide place too, for a small card.
- `dot-map`, `before-after`, `limit-dots` and `slope-chart` are four parts, one for each question, since they take different figures; the
  dots, their sizes and the words for what is not known are the same in all.
  - A thing with an unknown amount is `null` with a `reason`. It is not drawn; the words under the chart count and name it
    (five by name, then 그 밖 N개). `counted` is the word they are counted in (곳, 명, 일).
  - Above sixty known things one dot stands for ten near one another, and the legend says so. Tens never reach over a line
    of the map, so that a dot's side is the side of all its things; a marked one stays a dot of its own. In
    `before-after` both sides change together.
  - Dots at one place stand side by side: two are seen as two.
- `dot-map`: up to eight dots all have names, of more only those with `mark`. A name finds a free place round its dot or, a
  little further off, with a fine line to it; on a phone one that finds none is said by its dot.
  - The lines stand at `split`, or at the middle value, and the axis says which. An amount on a line counts as over it, or
    right of it. The names of the quarters stand over and under the plot, where no dot reaches.
  - `size` names a third amount, `size` of every dot, drawn as its area; two round amounts under the chart show the scale.
    Smaller dots lie over larger ones. They never stand for ten, so above sixty the third amount is left out. One so small
    that it would vanish is drawn 0.25rem wide.
  - `unsure` is for amounts that are there but rest on too little, with the `reason` (세 건뿐): a ring with a broken edge,
    확실하지 않음. What is not known at all stays `null`.
  - `equal` is for one unit only and is always a square; in a higher panel it stands in the middle. Its two sides are
    생각보다 많음 and 생각보다 적음, or the caller's `{ over, under }`.
  - That things crowd in one place is no proof that one amount makes the other; the title does not say so.
- `before-after`: an average of fewer than five is a broken line and says on how many it stands (3번의 평균). The times stand
  evenly in their order, and one that is not known leaves its place empty. Under 28rem the sides stand under each other on one
  scale. No word in it speaks of a cause or a proof, and the title does not either.
  - With a `date` on every time it runs along the days at any width: a dot stands at its day, each side is as wide as its
    days, and the two names with their averages stand side by side over it. The side after begins at its first day.
  - `zone` shades the amounts `under` or `over` a limit and says what they are (90명 아래: 한산한 날); so does every dot in
    it. It may stand with `even`, which is a line.
- `limit-dots`: each time has a `date`, and a `name` only where that says more than its day. Where not every time has a `date`
  they stand evenly in the order given, by their names. Times with the same `stretch` (창구를 늘린 뒤) are one part of the
  chart, with its average drawn and said as in `before-after`. How many broke the limit
  is said over the chart, after the averages. `limit` is `{ over: 30, words: '한도' }`,
  or `under` for what should not fall below it; an amount equal to the limit has not broken it. Those that did are large
  and dark, up to eight with their days beside them where there is room, and stay single also where the others stand for ten. No line joins the
  dots, for nothing was measured between them.
- `slope-chart`: the scale runs from the least amount to the greatest, not from zero, for it is read by which way a line
  goes. With `zero` it begins at zero and has a line there, for how large the amounts are. Where the two are not an earlier
  and a later time (예상, 실제), `change` on a thing says its difference in the page's words (예상보다 12,000원 적음). Names go on in the next line, stand apart where they would touch, and the chart grows with them. More than ten
  things are a `table` or `rank-bars`.
- `share-tiles` sort themselves, the largest at the top left; the areas are true, and a small change of the amounts moves no
  tile to another place. Colour and pattern go by the order given. A tile without room for its words has a number, one too
  small for that only its colour, and the list under the tiles says the rest. Past `limit` (12) the smallest are one grey
  tile, 그 밖 N개, which says what it holds on hover, focus and a tap; the table names every part. `digits={1}` gives the
  shares one decimal. `lead="share"`, for a small card, has the share larger than the name; the amount is then said on hover,
  focus and a tap and in the table only. `mark` frames the part the title speaks of. `null` (with its `reason`) is said under the tiles, and the
  shares are then of what is known; 0 is named in the list. `atLeast` on a part of which only the minimum is known adds 이상
  to it, to its share and to the sum, and 이하 to the other shares; with two such parts the shares have no such word and a note
  says so. With `height="fill"` they go down to 14rem, with `low` to 6rem,
  where more of them are named in the list only, as many as have room, and its last row says how many more there are (외
  3개); under about 7.75rem there is no room for that row either.
- `seat-squares` are for seats, places and tickets: `of`, `taken`, and `held` for those not paid yet. More taken than there
  are seats stand under a line and are said (2명 넘침). In a `stat-tile` they take `size="s"`: the squares alone, with
  the counts on hover, focus and a tap. `goal` is how many it takes: the free seats up to it have a broken edge, the taken
  ones past it a hole, and both are said as part of the others (그중 더 필요한 자리 3); a held seat counts toward it.
  `taken: 11.5` fills half a square. Above 40 seats the part draws none and shows the counts only.
- `count-dots` keep the order given. Up to 60 in all a dot is one; above that it is 10, 50, 100 and so on, the same for
  every group, and the chart says so under it (점 하나가 10명), with a smaller dot for a rest. `crossed` is for a group that
  dropped out: a cross each, in place of a dot. `per` says for how many a dot stands; `per={1}` draws up to 150 one by one,
  for a few among a hundred (7 of 114), and past that many dots the chart chooses again. `change` is how a group differs from another time, in the page's words
  (지난달보다 5명 많음). There is no total: whether who dropped out is in it only the page knows, and the `caption` says it.
- `dot-rows` keep the order given, so sort them where no other order is meant. The scale runs from zero to the next round
  number over the largest; `max` is the end of a scale that has one (100점, 5점) and its last line. `min` gives another beginning, for a scale
  that has no zero or whose lower part nobody uses; two near amounts then look further apart than they are. `target` and
  `average` are a line each through all rows, named over the chart. The page gives the average: one of groups of
  different size is not the average of their amounts. `mark` is the one or two the title speaks of.
- `share-rings`: `of` is the size of the group, `value` how many of it are so. The area of a ring goes with `of`. A
  group under about a fifth of the largest has the least size in which a share can be read, and the chart names it
  (실제 크기보다 크게 그린 고리: 50대 이상). The rings wrap, and under 17rem the words stand beside them.
- In all three, for a dot of a `dot-map` and for one of the `things` of a `column-chart`, `category` gives the hue; each is
  named beside what is drawn, so they have no pattern. Where the dots of a `dot-map` have no names the page says what the
  hues are, and a dot that stands for ten stands for ten of one category. `atLeast` is an amount of which only the least is known (12명 이상).
- A panel's title may be its finding, a sentence; the `caption` under it then says of what, of when and in which unit
  (달마다 들어온 문의 · 2025.12–2026.11 · 건). `note` stays the short word after a title. A title claims only what the numbers
  carry: a few counts, values that are nearly equal and a period that is not over make no finding. Then the title is the
  name of the figure.
- Panels side by side stand in a `panel-grid` with `columns` (2, 3 or 4 of one width; `2-1` or `1-2` for two thirds and one
  third, `7-5` or `5-7` for nearly equal, all equal under 52rem and one column under 40rem): heads, figures and lower
  edges are level. The longest title sets the height of all heads in its row, so write them about equally long, two lines at most, and give
  every panel of a row a `caption`. Charts in them take `height="fill"`; rows of two with widths of their own are a list
  (`columns={['7-5', '5-7', '2-1']}`), which closes up where a panel is missing; rows with another number of panels are
  another `panel-grid`.
- The marks of a chart are one stop of the Tab key; arrows, Home and End go through them. The numbers of what was done are a
  stop of their own. In a `heat-grid` the arrows go
  both ways, Home and End along the row.

**Movement.** A sample whose subject is movement sits inside `[data-demo-motion]`; it replays when pressed and does not
loop. Under reduced motion a transition takes 1 ms, not 0, so that `transitionend` still comes: a size read right after a
change is therefore the old one, and code that needs the new one finishes the transition first.

### Classes that are not components

`demo-` classes are props of a sample, `cat-`, `cell`, `insp` … the catalogue page. Neither is copied into a project.

### The cell

A sample must fit its cell at 1600 and at 1920 wide: about **14rem wide and 6.5rem high** (`wide: true` gives it the full
width). The caption has room for the use line and the differences in three lines.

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
| Panels and cards             | `box` `tone="highlight"`, `category`, `face`, `note`, `caption`, `rule`; `stat-tile` `size="l"`, `frame="flush"`, `chart`                                                                                                                                                                    |
| Fields and states            | `tag` `category`, `width="even"`; `status-tag` `look="sign"`, `"quiet"` or `"text"` (as the words of its row), `sign="pie"`; `linear-meter` and `meter-list` `bound="none"`, `status`, `category`; `gauge` `form="ring"`                                                 |
| Figures                      | `line-chart`, `column-chart`, `rank-bars`, `split-bar`, `mini-chart`, `heat-grid`, `stacked-areas`, `step-flow`, `dot-map`, `before-after`, `limit-dots`, `slope-chart`, `waterfall-chart`, `swing-bars`, `share-tiles`, `seat-squares`, `count-dots`, `dot-rows`, `share-rings`                                                                               |
| Rows with an amount          | `list` `leading="square"` (the icon in a small square), `lines="after"` (a short `meta` after the title), `amount`                                                                                                                                                       |
| A board                      | `kanban-board` `look="framed"` with a `status` per lane, `refuses` on a lane that takes no card; `laneWidth="least"`: lanes that stay wide enough to read, `narrow="tabs"`: on a phone one lane under tabs (in plain HTML `data-lane-width`, `data-narrow`); `task-card` |
| A schedule and a calendar    | `schedule-bars`, with `label` for the name a row's link or button is read by; `month-view` `namesShown`, `height="fill"` in a column with a height                                                                                                                       |
| What waits for what          | `dependency-map`; `waits` on a thing whose links do not say what it waits for, `circles` where things may wait on each other                                                                                                                                             |
| Files and accounts           | `grid-view` and a compact `table`; `masked-value` `look="line"` in a cell                                                                                                                                                                                                |
| The search over the screen   | `command-palette` `size="l"`; `status` on a group that is still looked for or could not be, `onRetry` where it can be tried again                                                                                                                                        |
| Dates                        | `due-date`, `month-view`, `inline-calendar`, `date-range-picker` `dates="numbers"` (2026.12.30)                                                                                                                                                                          |
| Going a month back and forth | `month-picker` `form="row"`: the month between two arrows, for a list or a sum of one month; `dates="numbers"` (2027.03); `min`, `max`: the first and the last month that can be chosen                                                                                  |
| A phone and a wide window    | `app-frame` `topBarIn="phone"` (in plain HTML `data-top-bar-in`): the top bar in the phone form alone, where the side column says the same; `bottom-sheet` `closable="true"`: a button that closes it beside the title                                                   |
| A tablet                     | `app-frame` `rail="tablet"` (in plain HTML `data-rail`): the tab bar under 600 of the window, the rail with names to 1279, the side column from 1280                                                                                                                     |
| Two panes in their own place | `split-view` `form="place"`: two panes from 672 of its own width, one under it; `SplitAlone` (`ui-split-view__alone`): what is seen only where one pane is                                                                                                               |
| A screen that fits its place | `panel-grid`: figures, lists or a month by their weight, or with `columns` side by side; `form-sections`: a long form. Both measure where they stand, not the window                                                                                                                                     |
| Two panes side by side       | `split-view` `ground="panels"`: each pane is a panel, in which the lanes of a board and a month draw no edge of their own; a page that takes a pane's edge off sets `--pane-edge: 0px` on it, and the lanes keep theirs                                                  |
| A screen's title             | `split-view` `scale="large"`: the name at the headline size, 1.7 times the text or more; `sticky-header` `scale="large"`: the same size in the row that stays at the top                                                                                                 |
| A folded row                 | `accordion` `value` (in plain HTML `data-has-value`): what is chosen inside it now stands at the end of the row, so it is read without opening                                                                                                                           |
| Words on one edge            | `button` (`ghost`) and `back-navigation` `flush="start"` or `"end"`, `list` `flush="true"`: the words or the icon stand on the edge of the text around them, and the press ground hangs over it by space/2; the place needs a margin of space/3 or more there            |
| A table on a sheet           | `table` `frame="none"`: no edge of its own; in a pane its words start on the line of the others                                                                                                                                                                          |

### The look `bento`

White round tiles on a grey ground, nothing drawn between them, and one dark tile. Light only: `data-mode="dark"` beside it is
not supported. Asked for nothing, the window is drawn as panels, as in `neobrutalism`.

- The dark tile says "this matters most": the first `box` of a `panel-grid` without `columns` (not one with a `category` or
  `tone="highlight"`), or on a `kanban-board` the head of the first lane with `status="ask"`. A screen without such a lead has
  none.
- What is chosen is grey, a row as well as a place of the menu: it only says "this is open", and it moves with every press.
- Colour is a state or a category, nothing else.

It must not become a wall of coloured or dark tiles, tiles of odd sizes for the pattern's own sake (the size says the weight),
shadows or gradients under the tiles, or edges drawn again where the gap already parts.

`--panel-gap`, which a look may set, is how far the panels of a window lie apart.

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
| `--color-flow-whole`, `-in`, `-out`, `-left`, `-short` | what an amount does in a chart: the first one, what comes in, goes out, is left, falls short of zero; ink, gain and loss |
| `--figure-pattern` | how strong the patterns in charts are: 1, or 0 for none |
| `--figure-light` | what charts fill a category with: 0 its full colour, or 1 its light face in an edge of ink |
| `--color-off-target`                                                                                            | a share that is not what it should be (`split-bar`): the warning colour, or a stronger one                              |
| `--shadow-drop`                                                                                                 | the shadow of the list under the head of the side menu                                                                  |
| `--shadow-raised`, `--shadow-control`                                                                           | the shadow of a panel and of a button; none by default                                                                  |
| `--radius-tag`, `-chip`, `-meter`, `--size-meter`, `--size-tray`                                                | the corners and sizes of small parts                                                                                    |
| `--focus-mix`                                                                                                   | how much of the focus colour lies in the band round what has the focus: half by default, all of it in a look with edges |

A theme that re-points an older role on a part of a page (not on the root) re-points these there too: a `var()` resolves
where it is declared.

## Using it in a project

| What | Where it lives in the project | Rule |
|---|---|---|
| The system | a copy brought by `code-manager`'s `design-system add` (`docs/making-a-page.md`, "Outside this repository") | Not edited in the project. A fix goes back here. |
| The project's look | `ui/themes/<project>.css` | Roles only. Loaded after `tokens.semantic.css`. |
| A part only this project has | `ui/project/<name>.css` and `.js` | Class `ui-<project>-<name>`; registered with `UI.topic` so it shows in the catalogue. |
| A part the project wants different | first a theme value; if that is not enough, `ui/project/overrides.js` and `.css` | The override replaces that one entry and nothing else (below). |

What a project must not fork: the browser build, any file of `src/lib/ui/`, and the role names of `tokens.semantic.css`.
Renaming a role or an id breaks the link to that project's Figma file.

An override is written after the topics are loaded, one entry at a time; its CSS, after `topics/*.css`, styles only the
added variant (`.ui-button[data-variant="outline"]`) and reads roles only:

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

**The press area under a finger.** A control with a `ui-` class, a project's own included, gets an unseen press area of
`--size-hit-touch` on its `::after`, which a project therefore leaves free.

- There is none under `all: unset !important` or `display: contents`, in running text, and in the parts the touch block
  of `ui.css` leaves out. A control without such a class gets none: give it the size of a finger, use `ui-button`, or
  name it as a part.
- Where a link's own `::after` has to cover its card, or a badge or an open panel inside a control has to lie over what
  is outside it, give that control `will-change: auto !important`, and a link that covers its card `position: static` as
  well.
- Rows of a project's own that each end with a `ui-kebab` or another small icon button stand `--size-hit-touch` apart
  under a coarse pointer, or the area of one takes the edge of the one above it.

### Taking one part

A page without React that has a look of its own takes the files of one part and leaves the rest. The project builds with
Vite and TypeScript, as the files are not built here.

- The values: `src/tokens/ui/tokens.raw.css`, `tokens.semantic.css`.
- What all parts share: `src/lib/ui/parts.css` in place of `ui.css`.
- The part's look: `topics/<topic>.css` of the part and of each part inside it (a dialog with buttons and a field takes
  `feedback`, `basics` and `form`).
- The part's behaviour: its file ("Files") and the files that one imports, down to the last.
- Its HTML: `public/figma/components.json`, copied into the page.

As a mapping for `code-manager`'s `design-system add --map <file>`, here for a select and a dialog:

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

- What only the page knows (its events, the names of a comment box, what follows a sign-in) goes in as a second argument,
  described at the function. Such a part is called through an arrow, since `forEach` would hand it the index:
  `all('.ui-inline-calendar').forEach((el) => wireInlineCalendar(el, { events: { '2026-12-14': '설계 회의' } }))`.
- A part inside a part is wired on its own (the month in a date picker's panel), and so is what works on the same element
  (`wireMenu(el); wireAccessLevel(el);`): the head comment of the part's file names it.
- A calendar draws itself when it is wired, from the `data-` values on its element; an element with nothing inside is
  enough.
- Put the part in a box with the class `ui-page`: it gives the part the ground, the ink and the type that `ui.css` gives a
  whole page. A finished screen goes in one such box, a `<dialog>` too. When every screen has moved, load `ui.css` in
  place of `parts.css` and take the boxes out.
- The page's own rules for bare elements (`h2 { font-family: ... }`) still reach those elements inside a part: limit them
  to the page's own classes.
- A timeline's HTML marks its first entry as the latest (`data-latest`): leave it out for a day's schedule (React
  `latest={false}`).
- Sizes are in rem: a page that sets another `font-size` on `html` gets larger or smaller parts.
- The value names on `:root` (`--color-ink`, `--space-4` ...) and classes that begin with `ui-` are ours: a page that has
  such names already (jQuery UI's classes) renames them first.
- A toast and a snackbar are put at the end of `body`, or in the open dialog, so outside the box they take the page's
  typeface. They stand above the tab bar of an `app-frame`; a bar of the page's own at that place is not known to them.

## Figma

No Figma library file is kept: Figma is built on demand from the data here. `public/figma/variables*.json` give the
variables, one file per mode; `public/figma/components.json` gives every component's variants as HTML with their Figma
names; `src/lib/catalog/catalog.json` gives the properties, parts, roles and shared icons. A project that changes only
its theme re-uses all of it and exports only its own variable mode; a project with an override runs
`scripts/export-catalog.ts` on its own copy, and only that entry differs.

How a design is moved is the office's skills: `html-to-figma`, `figma-to-html`, and `link-figma-and-html`, whose switch
says which side leads once a project's Figma file exists; until then the values start in the CSS here. What this
repository adds:

- Every role in `src/tokens/tokens.ts` is a Figma variable under its path (`color/ink` is `--color-ink`), and every
  theme file also answers to `data-mode`, so a page built by the skill switches it unchanged.
- Component and variant names: `<Topic en> / <Item en>` with properties `Type=Info`, `State=Hover`, the same words as
  `data-*` in HTML. The skills' role layers (`<role>:<name>`) are not used inside components; they are for the pages a
  project builds from them.
- Icons: each shared icon is a component `Icons / <Name>` (`chevron-right` is `Icons / Chevron right`), listed with its
  drawing in `icons` of `catalog.json`; `Basics / Icon` is the frame of its sizes that an icon goes into.
- `shadow/float` (written as `Effect(...)`) and `motion/ease` are set by hand: the skill lists them and converts
  neither. A font role holds its first family only.
- `layout/tracking-*` are `em` strings and become STRING variables.
- Bind each variant in its own mode: set the variant's explicit mode before binding, or the dark and CAD variants find
  no match. A deck needs the `document` modes.

**The program's screens.** `scripts/figma-screens.ts` draws each address of `src/lib/program/frames.ts` as SVG for
`upload_assets`, and `scripts/figma-screens-fixup.js`, run with `use_figma`, sets weights, rows and prototype links
(issue #89). The skill has an SVG route of its own (`html-to-figma`); what stays this repository's is the frame list and
the links. Limits: only what is in the window is drawn, so what lies below it and its links are missing (issue #146);
gradients other than linear ones are not drawn; mixed sans and mono text on one line drifts by a few pixels; LINKS go in
parts, since `use_figma` takes 50,000 characters a call.

## Checks

After a change to the registry or the values, write the exports again:

```
node scripts/export-catalog.ts            catalog.json, markup.json, public/figma/components.json
node scripts/export-figma-variables.ts    public/figma/variables.json, variables-<mode>.json
node scripts/sync-tokens.ts               each item's `tokens` list, and parts.css
npm run build:lib                         public/lib/design-system.js
```

An item's `tokens` list holds the roles its own stylesheet block uses. Terms and the lists their files mark as set by hand
are left alone, and a role that comes only through another component inside it is that component's. `npm run check` fails
while a list is out of step.

The checks and how to run them are listed once, in `scripts/check/README.md`. A look line judged acceptable carries
`/* look: ok, <reason> */`.
