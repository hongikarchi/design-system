# Figma round trip: trial of 2026-12-11 (issue #4)

The registry, six built pages and one edit were taken from this repository into Figma and back, on the office's Figma
test file (named here only as "the Figma test file"), with the office's skills `html-to-figma` and `figma-to-html` and
Figma's plugin skills (`figma-use`, `figma-generate-library`, `figma-design-to-code`), plugin 2.2.211, Pro plan,
Full seat, Windows. Everything was added as new pages and collections named `ds-trial · …`; the file's four earlier
pages and its earlier collection were not changed.

What this file is for: what works today, the exact way it was run, what it costs, and what the office's skills must
change. How a page is made from the systems is `docs/making-a-page.md`; how the three systems share values is
`docs/ui.md`, "Systems".

## Result

| Step | Result | Numbers |
|---|---|---|
| 1. Registry to Figma: variables | Works | 3 collections, 229 variables, 13 modes, scopes and WEB code syntax set; about 1 s of Figma time |
| 1. Registry to Figma: components | Works, with a naming fix-up | 31 components and 3 drawing marks as 37 component sets, 151 of 151 variants; 865 colours bound by role |
| 2. HTML to Figma: six pages | Works | 6 frames `page:<name>@pc` (1920 × 1080) on `ds-trial · deck`; 31 of 38 role elements named; 346 colours bound by role |
| 2. html-to-figma read, name, verify | Works, on one page | `shw-p4`: 7 of 8 elements verified; the 8th is the logo picture the capture merged into its button |
| 3. Figma to HTML: text | Works | the title changed in Figma arrives as `<h1 id="title" data-name="title">` with the new words |
| 3. Figma to HTML: variable | Value arrives, name does not | `color/accent` changed in mode `document` arrives as `#1a73e8`, but as `--var-color-accent`, not `--color-accent`, and the page uses the literal value |

`examples/shw/content/process.json` is unchanged: the way back ran in a scratch folder.

## How it was run

Helper scripts and every intermediate file are in the git-ignored `_tools_figma/` of the trial's worktree; none is
tracked. The ones worth keeping are listed under "For the office's skills" and "For this repository".

### 1. Registry to Figma

1. Variables: `node scripts/export-figma-variables.ts` writes the JSON per mode to `public/figma/` (this change adds
   the modes `document`, `document-dark`, `document-wide-dark`, read from `src/tokens/layout/themes/document.css`; before
   it no mode held the deck's colours). One `use_figma` per collection creates or updates `ds-trial · UI` (light,
   dark, sample, document, document-dark, document-wide-dark), `ds-trial · Layout` (a3, wide, dark, wide-dark) and
   `ds-trial · Drawing` (paper, deck-dark, cad). Each variable gets explicit scopes and WEB code syntax
   `var(--<name with - for />)`. A name found with another type is skipped and listed, never overwritten.
2. Components: each group's component sheet (an HTML page, one wrapper per variant with
   `aria-label="<Prop>=<Value>, …"`, one section per set named `set:<Topic> / <Item>`) is captured onto the
   components page with `generate_figma_design`, then one `use_figma` per group:
   - names the variant wrappers the capture merged with their only child, by page order, only when the section's
     count of wrappers equals the registry's count of variants and every named wrapper sits at its own index;
   - replaces the missing `Consolas` with `JetBrains Mono` (the PC drew the mono text in Consolas);
   - binds a colour only where the variant's role (read in the browser by re-pointing each role at a sentinel colour),
     the layer's box (within 1.5 px) and the variable's value in the default mode all agree;
   - makes each wrapper a component and combines them with `combineAsVariants` into a set named `<Topic> / <Item>`.

| Group | Variants | Bound | Not found by box | Note |
|---|---|---|---|---|
| basics | 52 / 52 | 226 | 14 | 6 wrappers named by order; the capture's own bindings removed (see below) |
| feedback | 30 / 30 | 105 | 19 | 3 wrappers named by order; 5 translucent fills have no single colour |
| form | 48 / 48 | 78 | 52 | 23 wrappers named by order; a merged wrapper's offsets differ, so its boxes miss |
| marks | 21 / 21 | 456 | 79 | the dark and CAD variants are not bound: their colours are the other modes' |

Time: Figma's own time per group is under 2 s for the build and 10 to 25 s for the capture. The agent's time was
about 15 minutes for the 229 variables and 151 variants, almost all of it spent passing script text: the build data
is 15 to 31 KB per group and has to go through the conversation into `use_figma`. `public/figma/components.json` has 272 entries;
the trial covered 34 of them. At the same pace the full set would take about two hours of agent time. With a runner
that reads the build scripts from files, the Figma side alone would be about two minutes for captures and builds.

### 2. HTML to Figma

1. `_tools_figma/freeze.py` freezes each deck screen and template into one self-contained document at 1920 px, with
   its `figma-map.json` (html-to-figma's format, kind `document`, role elements from `data-slot`) and the colour role
   of each painted element. html-to-figma's own `prepare` was not used (below).
2. Each document, with Figma's capture script added to a copy, is served on `127.0.0.1` and opened in Paseo's
   browser at `<page>#figmacapture=<id>&figmaendpoint=…bindVariables%3Dfalse…`; `generate_figma_design` with
   `nodeId` set to the deck page's id is polled until it gives the frame.
3. `shw-p4`: html-to-figma `uploaded`, `read-js`, `name-js`, `name.js`, `read-js` again, `verify`:
   ```
   uv run --no-project --with beautifulsoup4 python -X utf8 "<skills>/html-to-figma/scripts/html_to_figma.py" <cmd> --map _tools_figma/run-deck/figma-map.json --out _tools_figma/run-deck
   ```
   The other five pages: the same naming rules run inside Figma by one `use_figma` (names that carry a role name
   only; nothing matched by box or words; no read-back verify), because every read must be pasted back to disk by
   the agent (20 to 60 KB per read, twice per page).
4. One `use_figma` per page (five in one call) sets the frame's modes (UI `document`, Layout `wide`) and binds
   colours by role, box and mode value, as in step 1.

| Page | Layers | Roles named | Colours bound | Not found by box |
|---|---|---|---|---|
| shw-p4 (AI 설계) | 125 | 7 of 8 | 54 of 75 | 21 |
| shw-dc (11.30 결정) | 73 | 7 of 8 | 30 of 51 | 21 |
| shw-map (overview graph) | 370 | 3 of 5 | 73 of 285 tried | 88; the 86 axis-label paints were not sent |
| tpl-schedule | 168 | 4 of 5 | 88 of 109 | 20 |
| tpl-picture-row | 146 | 4 of 5 | 64 of 76 | 12 |
| tpl-statement | 63 | 6 of 7 | 37 of 42 | 5 |

The missing role on every page is `img:mark-ink`: the logo picture and its button are one layer after the capture.
On `shw-map`, `text:lead` was not found. The accent dot of `shw-p4`'s navigation sat 1.9 px off its browser box (the
navigation shifts with the font) and was bound with a 3 px window for its position; nothing else used more than 1.5 px.

### 3. Figma to HTML

On `page:shw-p4@pc`, the title's text was changed and `color/accent` in mode `document` of `ds-trial · UI` was set
from `#ff4d1a` to `#1a73e8`. Then, with a scratch config (`kind: document`, `output: pages`) and the
`figma-to-html` tool:

```
uv run --no-project --with pyyaml --with pillow --with jsonschema python -X utf8 "<skills>/figma-to-html/scripts/figma_to_html.py" <cmd> --config _tools_figma/f2h/config.yaml
```

`figma-js --frames 'page:shw-p4@pc'`, run with `use_figma` and saved; `preflight`; `get_design_context` saved and
`take shw-p4 <file>`; `convert`; `get_variable_defs` saved and `tokens <file>`.

- Preflight gave two errors, F1 and F5, both on `button:logo`: the merged logo has no picture layer, name or
  description. They were accepted as exceptions in the scratch config so the conversion could run.
- The title arrives as `<h1 id="title" data-name="title" data-node-id="78:78">AI에게 설계를 맡겨 보다</h1>`, and
  `figma-map.json` lists it as role `h1`, name `title`.
- `get_variable_defs` answers with the variables' WEB code syntax as keys (`var(--color-accent)`), so `tokens` writes
  `--var-color-accent: #1a73e8`. The converted document writes colours as literals (`background-color:#1a73e8`), not
  `var(--…)`. A shadow the capture made from the accent (`#ff4d1a38`) stays the old colour: shadows are not bound.

## Limits found

| What | Detail |
|---|---|
| Which import tool a client offers | The previous session saw only `html_to_figma`; this one only `generate_figma_design`. It depends on the client |
| The capture binds variables by itself | `generate_figma_design` sends `bindVariables=true` by default and binds by value to any local variable, also to collections that are not the trial's (`space/8` of an earlier collection on 208 layers, `layout/weight-number` on font weights). `bindVariables=false` in the endpoint address turns it off |
| A wrapper and its only child become one layer | Its `aria-label` is lost; 32 of 151 variant wrappers and the logo on every page |
| Fonts the PC draws instead | `JetBrains Mono` was not on the PC, so the capture used Consolas, which Figma lacks |
| `use_figma` takes code only as text | 50,000 characters per call; every script's data passes through the conversation. This, not Figma, sets the time |
| Reads come back through the conversation | html-to-figma's and figma-to-html's reads must be written to disk by the agent; a checksum guards figma-to-html's |
| Modes per component | A variant drawn in another theme (dark, CAD) is not bound, because binding compares with the default mode |
| Shadows | Not bound to variables by the capture or by the trial's scripts |

## For the office's skills

The skills side is public: nothing here names a project or a file.

1. `html-to-figma`: say that the import tool depends on the client (`generate_figma_design` or `html_to_figma`) and
   describe both; today `references/figma-tools.md` says `html_to_figma` is not offered.
2. `html-to-figma`: always pass `bindVariables=false` in the capture's endpoint, and say why (value matching binds
   to unrelated variables).
3. `html-to-figma` `prepare`: freeze one screen of a deck (the map's `anchor`) and a fixed-width sheet (1920 px)
   instead of pinning 390 / 820 / 1440.
4. `html-to-figma`: a wrapper with one child loses its name; `prepare` should give the wrapper a box of its own (or
   put the role name on the child) so the capture keeps it, and `name-js` should offer naming by page order when the
   counts match.
5. `html-to-figma` and `figma-to-html`: a way to save `use_figma` returns without passing them through the
   conversation (a runner that writes the return to a file), and to run a script from a file.
6. `figma-to-html` `tokens`: accept `get_variable_defs` keys written as WEB code syntax (`var(--color-accent)`) and
   name the token `--color-accent`, not `--var-color-accent`.
7. `figma-to-html` `convert` (document): write a bound colour as `var(--token, literal)` instead of the literal, so a
   variable change reaches the page through `tokens.css`.
8. `figma-to-html` preflight: a picture-only button whose picture was merged into it (F1 + F5) needs its own advice:
   fix the source page, not Figma.
9. Both skills: check the fonts the PC draws before capturing (`JetBrains Mono` here) and list the families Figma
   lacks.

## For this repository

- Keep the three new variable modes (`public/figma/variables-document*.json`); the deck cannot be bound
  without them.
- `freeze.py`, `sheet.py`, the generators of the variable, build and bind scripts, the page-order naming and the
  data packing are candidates for `scripts/`, once `main`'s restructure (issue #22) is finished.
- `layout/tracking-*` are `em` strings (`-0.02em`) and go in as STRING variables; as a percentage they would be numbers.
- Bind each variant in its own mode (set the variant's explicit mode before binding) so dark and CAD variants bind.

## Trial of 2026-12-14: the program's screens, by AI alone (issue #53)

The program's screens (`docs/SPEC.md`, "Screens") were put on a new Figma file of the office's team, one page of
wireframes and one of mockups, with prototype links, by an agent with no person at hand; macOS, Chrome, the claude.ai
Figma connector.

| Step | Result | Numbers |
|---|---|---|
| Wireframes as React pages (`/wireframes?screen=<id>`) | Works | 26 frames, every screen and its main states |
| Mockups from the design system's components (`/app`, `/sitemap`) | Works | 65 screen, state and dialog frames and a sitemap; no page CSS |
| html-to-figma's capture (step 2) | Blocked | the connector offers neither `generate_figma_design` nor `html_to_figma` (issue #89; the skill's fix is AccountSwitch #158) |
| DOM drawn as SVG, put on the canvas with `upload_assets` | Works | `scripts/figma-screens.ts`: text stays text, each `data-figma` element a named group, frames named `page:<screen>[-<state>]@pc` |
| Weights, layout and links fixed with `use_figma` | Works | `scripts/figma-screens-fixup.js`: 312 links and one flow start (wireframes); 874 texts restyled, 992 links and two flow starts (mockups) |
| Review by a second agent, given the docs and the file but not the builder's notes | Works | 12 findings; 11 fixed (below) |

How it ran:

1. Each frame is an address: `src/lib/program/frames.ts` lists and names them (since ADR-008 the program stands on the
   catalogue's page, and a frame may also say what to press).
2. `node scripts/figma-screens.ts shoot --list <screens.json> --out <dir>` opens each address in Chrome at 1440 × 900
   and draws it as SVG; a `data-to` on an element becomes a link in `links.json`.
3. `upload_assets` with the frame count and the page's id gives the upload addresses; `node scripts/figma-screens.ts
   upload --out <dir> --urls <urls.json>` posts each SVG under its frame's name.
4. `scripts/figma-screens-fixup.js`, its constants filled, run with `use_figma`.

Limits found:

- Figma's SVG import rounds weights (500 to Regular, 600 to Bold); the drawing marks each text with its weight and the
  fix-up sets the style.
- Linear gradients are drawn as SVG gradients (the colour picker's plane and hue bar); other gradients are not.
- Mixed sans and mono text on one line drifts by a few pixels, since Figma measures the fonts a little differently.
- Only what is in the 1440 × 900 window is drawn; a link on a row below the fold has no layer and is skipped (96 of
  the mockups' 1 088 links).
- `use_figma` takes at most 50 000 characters of code. The mockups' links (over a dialog only the dialog's own
  controls are linked) were packed for this run by a throwaway script (frames by short name, a link named after its
  target written once) to fit one call; the fix-up script itself takes LINKS in parts, one run each.
- A dialog focuses its first control when it opens; the drawing blurs it first so no focus ring shows.
- An icon turned by CSS (an open accordion's chevron) lost its turn; the drawing now wraps it in a rotate.

The review's findings and what was done:

| Finding | Done |
|---|---|
| Two frames shared one name (`change-create`) | Each dialog state has its own name; a test keeps names unique and by the scheme |
| The in-use dialog was drawn over the values screen | It is drawn over the parts screen; a value in use has its own state |
| The values table was wider than the screen | A colour mixed from another value shows as that value's name and a percentage |
| States missing from both pages | 14 wireframes and 15 mockup states added (no design system, error, unreadable, written, empty, add with a taken name, delete, apply and others) |
| Names and paths in the browser's monospace | `code`, `kbd`, `samp` take the mono role in `src/lib/ui/ui.css` |
| A project with no design system showed the web layout's tags | The tags are hidden there |
| Header title and accordion label drifted from their row | Fixed in the system (`navigation.css`, `basics.css`) |
| Wireframe dialogs had no way back | Each cancel links back |
| No way from presets to choosing a target | The select links to the target state |
| An open accordion's chevron pointed the wrong way | The drawing keeps the turn |
| A path cut by two pixels on the activity screen | Not fixed: Figma measures the mono font a little narrower |


### What the skills' fixes of 2026-12-14 change

The office's `html-to-figma` and `figma-to-html` were changed after this trial (AccountSwitch #158). The SVG route of
`html-to-figma` (`prepare --svg`, `upload --urls`, `text-js`) now does what `scripts/figma-screens.ts` and
`scripts/figma-screens-fixup.js` were written for: a session with only `upload_assets` and `use_figma`, text drawn in
its own weight, and frames kept by the project's own names (`figma.frameName`, per-page `frameNames`, a width dropped
with `widths.<w>: null`). It does not set prototype links, so the fix-up's links and flow starts stay this
repository's. Still open with the skill's SVG route: gradients, and what lies below the window (issue #146).

## Recheck of 2026-12-14: items 2, 4 and 7 against the changed skills

Run in the same session as the trial above: claude.ai Figma connector, Mac. Items 2 and 4 are about the capture
(`generate_figma_design`), which this session does not have, so only their offline parts could run.

| Item | Result | How |
|---|---|---|
| 2. Capture with `bindVariables=false` | Not confirmed live | `capture-url --url` adds `bindVariables=false` to the endpoint, inside `figmaendpoint` (checked on a sample address). Whether the capture then leaves colours unbound needs a session with `generate_figma_design` |
| 4. A wrapper merged with its only child, named by place | Not confirmed live | `name-js --by-order`: the skill's own tests pass (6). A live capture is needed to see a merged wrapper found |
| 7. `convert` writes a bound colour as `var(--token, value)` | Pass | A temporary page with one document frame, a text bound to `color/ink` and a box bound to `color/accent` (WEB code syntax `var(--color-…)`); `figma-js`, `preflight`, `get_design_context`, `take`, `convert`, `tokens`. The page has `var(--color-ink, #121212)` and `var(--color-accent, #d1664a)`, and `tokens.css` names them `--color-ink` and `--color-accent` (item 6 also passes). The page and its collection were removed afterwards |

Note on the way: `preflight` stopped the frame for a layer named `shape:…` (not a role of the scheme); a plain name
or a role from the scheme passes.
