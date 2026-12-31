# design-system specification

How the program behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders on this PC, is ADR-003; how Claude controls it is ADR-004. What is still to build: `docs/PLAN.md`. Whatever a screen reads or changes, it does through the API below ("Screens").

## Projects

- A project is one part of a git repository's working folder on this PC that a person links to the program (`create_project`): the folder where that part's design system lives, called the project's root below. The program keeps the list of linked roots in its own settings on this PC, never in a repository.
- Which folder is the root:
  - Given a repository's top folder with a `structure.json` (code-manager's list of parts), the root is the one part whose `template` is `web`; when several are, `create_project` asks for one of them (`part`) and refuses without it (`part_required`, listing them). With no such part, the root is the top folder.
  - Given a folder inside a repository (a part's folder, such as `web/`), that folder is the root.
  - Without a `structure.json`, the root is the folder given.
- Every path below (`src/tokens/`, `design-system.json`, `design-system.map.json`, `tsconfig.json`) is from the project's root. The branch, the uncommitted changes and the files git tracks are those of the repository that holds the root. A path that a file of the project names (an import, a key of `design-system.json`, an entry of git's list) is read only inside the root; one that leads out of it is passed over. Two parts of one repository are two projects; one root is linked once.

### Values and parts

- A project's design system is its **values**, its **parts** and its **fonts**.
- A value is a CSS custom property (`--name: value;`) declared in one of the project's value files. Value files are read with the local files they `@import`, which are value files too.
  - What a value comes to is its references followed to the end. One more than 100 references deep, or so large that following it would cost too much, is shown as it is written; a write refuses a reference as leading back to itself only when it does.
  - Its name is its role; the program gives it no meaning beyond its group.
  - Its group is the first word of its name that names one (`color`, `type` or `font`, `space`, `radius`, `line`), else the form of its value (a colour is `color`, a length `space`), else `other`.
  - A value is a literal or a reference to another value (`var(--other)`). `update_value` writes what it is given at the declaration it names: changing a reference to a literal, or a literal to a reference, is the caller's choice. The preview lists every value and part that changes with it, through references.
  - A value declared again under a selector other than `:root` (a theme) is listed with each theme's value. A value's uses are looked for in the code under the root: a part or a value counts as used in doubt too, such as by a name put together in code. `update_value` changes the `:root` declaration unless it is given `theme`; the other themes are left as they are. A theme is called by the one name its selectors give an attribute (`:root[data-theme='dark'], :root[data-mode='dark']` is `dark`); without one, or when two themes would share it, by its whole selector.
- A part is a folder of the project's parts: in the web template, a folder of `src/components/`, or of `src/lib/` that `design-system.json` records as brought from a preset; in a mapped project, one destination folder under the map's `components` or `lib`, with every file and folder the map sends to it (so `name.ts` and `name.css` mapped to one folder are one part). It uses the values its files name with `var(--…)`. A part is used when a file of the project outside it imports from it, whether a page or another part. A file outside the part that names one of its files by a built address counts too, in doubt as well: this protects deletion and says nothing of what an update brings.

### Layouts

Where the values, parts and fonts are depends on how the project is laid out. The layout is read from the folder each time, in this order:

| Layout | Told by | Values | Parts | Fonts |
|---|---|---|---|---|
| Mapped | a `design-system.map.json` at the root | the CSS files among what it names under `tokens` | what it names under `components` and `lib` | what it names under `fonts` |
| The code-manager web template | `src/tokens/tokens.css` | `src/tokens/tokens.css` and what it imports | `src/components/<name>/`, and the `src/lib/` folders brought from a preset | `public/fonts/` |
| None | neither | none: the project is read-only until it gets a map or a design system | none | none |

- `design-system.map.json` is the mapping file of code-manager's `design-system` command: it names which of a project's files and folders are its values (`tokens`), parts (`components`, `lib`), fonts (`fonts`) and the files a page loads as they are (`images`, `public`). The program never guesses a layout; a map is written with the person (`update_project_map`), shown before it is written like any other change.
- A web-template project whose `tokens.css` still begins with the template's line `Design system: not set` has placeholder values only: it counts as having no design system: writes other than `create_design_system` and `update_project_map` are refused as for a project with no layout (`no_layout`), and `create_design_system` replaces the placeholders.
- Values written in other forms (Tailwind settings, SCSS variables, theme objects in code) are found by `list_code_values` but not changed: issue #54.

### The `tokens.ts` mirror

- When the project has a `src/tokens/tokens.ts` in the web template's shape (an exported `tokens` object of values), a value written into the CSS is written into it in the same change, so that the project's `tokens.test.ts` keeps passing. Any other `tokens.ts` is left alone.
- The key of a value is its name without `--`: the first word and the second as nested keys, the remaining words joined in camelCase (`--type-body-font-size` is `type.body.fontSize`, `--space-8` is `space['8']`). Where the second word is a value itself, all the words after the first make one key (`--color-accent-strong` beside `--color-accent` is `color.accentStrong`); a value that still has no place is written into the CSS only, and the preview says so. A length in `px` is written as a number; a reference is written as the literal it resolves to.
- `create_design_system` writes `tokens.ts` only when the project has a `tsconfig.json`.

### Where a new value goes

- In the web template, into `src/tokens/tokens.css`.
- In a mapped project with one value file, into it; with several, into the file given as `file`, and `create_value` refuses without it (`file_required`, listing them).

### `design-system.json`

- `design-system.json` at a project's root records what came from a preset, in the format code-manager's `design-system add` writes (the source and its commit, the mapping, and each file's origin and SHA-256). The program and that command read and write the same file and keep each other's records: `create_part` adds the part's entries to the recorded mapping as well as its files, so that the command's `update` knows them.
- The source's commit is that of the first thing taken. A file taken later at another version carries its own `commit`; a source or a file taken as it stood on disk, not as that commit has it, is marked `uncommitted`. Values added to a project's own value file are the project's from then on and are not recorded: the record holds whole files only.

## Presets

- A preset is a named set of values, parts and fonts a project can take, laid out as a source for code-manager's `design-system` command: a folder with a `design-system.map.json`.
- The presets are inside the program and installed with it (ADR-003). The first preset is this repository's own: its values (`src/tokens/`), the UI, drawing and layout systems and the page templates (`src/lib/`), the React components of its parts (`src/components/`, ADR-005), and its fonts (`public/fonts/`).
- A preset's version is the commit of the repository it was built from.
- A project with placeholders or nothing gets its design system first: `create_part` is refused there (`no_layout`) and names `create_design_system`, whose empty form is enough for a part to be added.
- `create_part` brings the part with what it needs and the project lacks: the parts it imports, the values it uses, the values those refer to, and the fonts and images they name, each followed to the end. `create_design_system` brings everything the preset's map names, as code-manager's `design-system add` does. A value the project already has under the same name is kept as the project's and listed in the preview when its content differs from the preset's.
  - A part the project already has is kept too, and so is any file of its own where the preset has another; the preview's notes list the ones that differ. Only what the web template left as a stand-in (its button, its empty `.gitkeep` files) gives way.
  - A value comes with its declarations under every theme, into the value file "Where a new value goes" names; in a mapped project with several, `create_part` takes `file` too.
  - A part lands where the web template has it (`src/components/<name>/`, `src/lib/<name>/`, fonts and pictures under `public/`), in a mapped project as well, since the parts find each other by those paths; its entries are then added to the project's `design-system.map.json`.
  - The fonts are loaded without a hand edit: where nothing of the project loads their stylesheet yet, the value file the part's values go into imports it by its served address (`@import '/fonts/fonts.css'`, before every rule), and the first preset's `src/tokens/tokens.css` does so itself. This holds in a project built by Vite, which the web template is; in another project it is a note of the preview.
  - When the project took another version of the preset and a file the part reads differs between the two, `create_part` is refused (`older_version`, naming the files): the part would lack its look or fail its test. `update_design_system` comes first. A file the part reads that the project changed itself stays, and a note names it.
  - What loads the same fonts twice on a page is named in a note, by file and line, for `update_design_system`, `create_part` and `create_design_system`. Which line goes is the project's to choose.
  - What lies outside the places of a design system is not written: that `docs/DESIGN.md` still says no design system is set is a note of the preview.
- A preset's parts are what its map names under `components` and `lib` ("Values and parts"). In the first preset these are one part per React component (`src/components/<name>/`, ADR-005) and the four systems of `src/lib/` (`ui`, `drawing`, `layout`, `templates`), which are taken whole. A map may also send single files of a `lib` folder (the first preset's `src/lib/catalog/markup.*`, which the components' tests read): they come with the parts that import them and are not offered as a part. A preset may also carry its catalogue (the first preset's `src/lib/catalog/catalog.json`): per item, its system, its kind, its variants and its markup. `get_preset` returns it with the parts, and says for each item which part brings it: its own component, or the system it belongs to.
- Making a new preset and sharing it between PCs are not specified: issue #56.

### A newer version of a preset

`update_design_system` brings the version the program holds into a project that took an earlier one, all in one preview and one write; when the write fails, nothing of it is left. `get_project` says whether there is something to bring (`preset.update`): the content the project took is compared, not the version's number. What a project took is what its `design-system.json` records, whether the program or code-manager's `add` wrote it.

- Match the source commit against installed preset histories even without `source.preset`. When present, that id restricts the search. For an unknown commit, `preset.problem` reports `preset_version_unknown` and the overview explains that the version cannot be compared. With a problem, `update: false` does not mean the project is current.
- A recorded source entry narrower than the preset's folder (or no recorded mapping) means a file selection. In that case the recorded files set the limit across all kinds, including fonts and pictures. A selection within a folder stays a selection across updates, including in the record and project map. Follow definite imports and asset references of the files being brought, transitively, without bringing unrelated siblings. For an individual stylesheet only newly introduced `var()` references require missing values. Existing references and local declarations do not expand the selection. A `needed_files` note names each extra file and what needs it. Outside a file selection a whole part still brings whole parts it needs (`comes_with`).
- For commits before the first preset map, the packed history retains only their identifiers with an empty tree. File hashes still allow comparison. No historical value or part list is assumed.

| What | What happens |
|---|---|
| A file the project has not changed (its hash is the recorded one) | moves to the new version |
| A file the preset renamed in letter case only | is one file on Windows and macOS, and moves to the new version under its new name in the record; the disk may keep the old letters |
| A new file under a folder taken whole | comes with that folder unless the project made a file selection |
| A new part | does not come by itself; `create_part` adds it. `get_project` (`preset.new_parts`) and a note of the preview name those the project does not have. One that the new version of a part in the project needs comes with it |
| A file the project changed | stays; `kept` in the preview holds its difference from the preset's, which is shown and not written. Nothing is told when the preset did not change it since |
| A value file in which the project changed values only | moves to the new version with the project's values put back in, those it added too. A value the preset changed as well is named in a note with both contents. A value the project deleted from such a file comes back and a preview note names it |
| A value file changed in more than its values | stays like any changed file; values the parts need and the project lacks go where a new value goes |
| Values that came one by one into the project's own value file | one the project left as it came gets the preset's new content, under every theme; one it changed stays and is named; `tokens.ts` follows |
| A file or part the preset dropped | goes, unless a file of the project's own still uses it or the project changed it: then it stays, is named, and is looked at again at the next update |
| A value the preset dropped that the project's own files still name | goes into the project's own value file with the content it had |
| A part or file the preset renamed or moved without changing it | comes at its new place; the old one is handled as dropped. One renamed and changed at once counts as dropped and new |
| A part or file the project took out | stays out and is named once, unless a part the project has needs it now |

- Which values the project changed is told by what the preset held at the version the project took, read from the history of the preset's repository. Where that history is not at hand, every value in doubt counts as the project's: its file stays, and the note names it. The packed program brings what it needs of that history with it (issue #68).
- The record then holds the new version; a file that stays keeps the version and hash it was taken at (`commit` at the file), so that the next update knows it as changed. `source.preset` names the preset.
- An update broken off by the program or the PC ending is finished by running it again: files that already hold the new content are taken as they are.

## The look of a project

A look is a theme file of the preset (`docs/ui.md`, "Themes"). A page wears it when its `<html>` tag names it, `data-theme="<look>"`, and its stylesheets hold the look's file. `update_look` sees to both in one preview and one write (user, 2026-12-31, #750). The looks are the preset's theme files but for `sample`, which is for a check of the parts, and `default`, which has no file and is no name on the tag. `get_project` says the look of now (`look`): its name, or why the program cannot tell.

- **The page** is `index.html` at the project's root, and no other. Only `data-theme` of its `<html>` tag is set, changed or, for `default`, taken away; every other byte stays, line ends and encoding too.
- **What the look needs** comes with it: its file where the project lacks it or has it as an earlier version brought it, the values it names that the project has not, the line that imports it, and the entry in `design-system.json`, so that a newer version of the preset brings the file later. A look's file the project changed itself stays, and a note says so (`kept`).
- **Nothing is written, and `page_by_hand` says why** (`reason`), where the program could not be sure of what it writes:

| Reason | The page |
|---|---|
| `no_page` | there is no `index.html` at the root |
| `no_tag` | it has no `<html>` tag, or one that cannot be read |
| `several_tags` | it has more than one |
| `templated` | the tag, or what stands before it, is filled in by a template |
| `other_value` | the tag has a `data-theme` that is none of the looks, or two, or a `data-mode` |

- A project whose own code sets `data-theme` as it runs overrides what the page says; the program does not see that.
- `undo_write` takes the write back ("Writing").

## Watching projects

- Every API operation reads the project's files from disk when it is called; nothing is answered from a copy that can be stale. What was worked out of a file is kept only while the file on disk has the same time and size. A project of some hundred files so opens in under 3 seconds, and again in about one: its values first, then its parts with who uses them.
- While the program runs, it watches each linked project's value files, parts, `design-system.json`, `design-system.map.json` and the checked-out branch. A change from anywhere (a hand edit, `git pull`, a branch switch, an agent) shows on the screen within 2 seconds.
- A root that is gone, or no longer inside a git repository, stays in the list marked as missing until it returns or is unlinked.

## Writing

- The program writes only inside a linked project's root, and only into the places its layout names, `design-system.json` and `design-system.map.json`. It never writes outside the root, not even elsewhere in the same repository.
- One operation writes into the project's own code besides: `create_values_from_code` ("Building a design system back from code") replaces, in files git tracks under the root, the literals it found with the values that take their place, and adds the one line that loads the value file. It changes nothing else in those files (user, 2026-12-15, #321).
- One more writes one attribute into the project's page: `update_look`, into the root `index.html` ("The look of a project"; why: ADR-012).
- **Every write is shown before it is written.** Each operation that writes into a project's root runs in two steps:
  1. With `dry_run: true` it returns the change as a diff, the branch it would be written on, which of those files have changes not yet committed, and a `preview` id. Nothing is written.
     A change of more than 20 files (a whole preset) names its wholly new and deleted files with how many lines each has, without the lines; the files that change are shown with their lines, up to 3,000 in all, and the rest like the new ones.
     `get_preview` reads any file of a change in full, a page at a time, for as long as the activity holds it.
     Over MCP the change is told within about 40,000 characters, since a conversation cannot hold more: how many files and bytes in total; new, changed and deleted files one by one, each kind up to 60, else by folder; what stays as the project's, with its difference from the preset's; the diffs as text, up to 8,000 characters of a file and 24,000 in all, what stays as the project's first, then what changes. `left_out` says in a sentence what is missing and that `get_preview` reads it; the agent says so when it shows the change. The second step answers how many files were written, and `list_activity` how many files each entry has. What is written is the whole preview, never only what the summary showed.
  2. Called again with that `preview` id and the same input, it writes exactly that diff.
- A write refuses, and writes nothing:
  - without a `preview` id (`preview_required`);
  - with a `preview` id the program does not hold, or one made for other input (`preview_unknown`);
  - when any file of the diff changed after the preview, or another branch was checked out (`preview_stale`);
  - when a path of the change leaves the project's root, by `..` or by a link, lies in git's own folder, whatever name the path gives it, or lies outside the places its layout names (`outside_project`). This is asked at the preview and again right before the write.
- A preview is held in memory until it is written, for 10 minutes, or until the program closes, whichever comes first. Once one of several previews of the same files is written, the others become stale.
- Every preview and write since the program started is kept in memory with its diff, its source and its state (previewed, written, expired, stale, refused) until the program closes, for `list_activity`; an expired preview's diff can be read there but not written.
- **Every preview and every write is shown on the program's screen** as it happens, with its diff and where it came from (the screen or an agent), whoever made it. The screen writes on the person's confirmation. An agent shows the diff in the conversation before the second step (the `design-system` skill, ADR-004). Whether the agent waits for the person's yes is the person's own permission mode in Claude Code or Codex; the program does not wait for a yes on an agent's write.
- A write changes all its files or none.
- Writes to one project run one at a time, whether they come from the screen or an agent; a write that comes while another is running waits for it.
- The program writes into the folder on the branch that is checked out. It does not create branches, commit, push or open pull requests: the person or the agent does that, in the way chosen for that change (ADR-003). Whether the program should do it itself: issue #55.
- Uncommitted changes in the project do not stop a write; the preview says which of the files to be written have them. A file git keeps in another form (Git LFS) may be told as uncommitted once it was written again with the same content.
- Use git to undo a write, with three exceptions decided by the user: `create_values_from_code` (2026-12-15, #321), `update_design_system` (2026-12-16, #345) and `update_look` (2026-12-31, #750). For 24 hours after the write by the PC's clock (less than 24 hours before it too, when the clock was set back), or until the program closes, whichever comes first (2026-12-27, #613), 저장 전으로 되돌리기 calls `undo_write` through the change dialog. After that the files as they were are let go, `undo_write` is refused as for a write the program does not hold, and a screen that is open takes the button back by itself; a preview of the undo made before the end is held for its 10 minutes as any other. It restores changed and deleted files, including the preset record, and removes files the write added. Any difference since the write, including a recreated or missing file, makes the undo stale.

## Building a design system back from code

- `list_code_values` reads the files git tracks under the project's root, outside its value files, and lists the literal colours (hex, `rgb()`, `hsl()` and CSS colour names), type sizes (`font-size`, `fontSize`, and the size in a `font` shorthand) and spacings (`margin`, `padding`, `gap`) in CSS, SCSS, HTML and in style attributes and style objects of JavaScript and TypeScript files. Literals that are the same colour or size written differently (`#fff`, `#ffffff`, `rgb(255 255 255)`) are one entry. Each entry comes with where it is used and how often.
  - An entry's value is the writing used most. A colour is the same by its channels and opacity; a size by its number and unit, with the fixed units (`pt`, `cm`) taken as pixels. `rem` and `em` stay apart from `px`: they follow the page.
  - A shorthand gives each of its literals. `calc()`, `min()`, `max()` and `clamp()` count whole, and only with no reference in them. Not listed: `0`, keywords (`auto`, `small`), `transparent` and `currentcolor`, and anything in a comment, a string or an address.
  - A colour name counts only where a colour is expected, or as the whole of a CSS or SCSS variable; elsewhere `red` may name something else.
  - In HTML the attributes that give a colour or a type size (`fill`, `stroke`, `bgcolor`, `font-size`) count, and its scripts are read like JavaScript files. In a script, a style object is one given to `style`, or one with a key only style objects have (`fontSize`, `borderRadius`); a bare number in it is pixels. The style attributes of HTML a script writes as text count.
  - A variable (CSS or SCSS) that a `font-size` or `font` takes its size from gives that size, directly or through another variable.
  - A script's colours and type sizes outside every style are found too, and an entry that only they give is marked `in_script`, to be listed apart for a person to pick from (user, 2026-12-14, #54): the colours and sizes it draws with (arguments, defaults, a canvas), objects and lists of colours, and the SVG and stylesheets it writes as text. Nothing there says what a text is, so it counts by its form and the name it stands under: an address (`href`, a selector), a key, something compared with, a word (`#add`) and a number (`#1234`) are no colours, and a colour name or `0x` number is one only under a name that speaks of colour. Spacings are not looked for there.
  - A bare `font-size` in an SVG counts as pixels only where the drawing is at the screen's size: not when its `viewBox` is in units of its own (metres, millimetres), and not under 5.
  - A built file in git (a bundle, a minified copy) repeats its sources: it adds only the values no other file has, and its repeats are not counted as uses.
  - The `tokens.ts` mirror is left out with the value files.
- `list_code_parts` lists the components defined in the project's code outside its parts (React function components exported from `.tsx` and `.jsx` files), each with the files that use it: those that import it by its name, directly or through a file that passes it on.
- Near-identical entries are put together: an entry joins another of its kind that is used at least 5 times and at least twice as often as it, when the two are a colour within 3 of each other in CIELAB (ΔE 1976), or sizes of the same unit within 1 px. It is listed under that entry as `near`, not on its own; nothing is merged by this, only shown together.
- Each entry says how it is used, by the properties its uses stand in, counted (`use`: text, ground, line, inner spacing, outer spacing, gap, type size), and comes with a suggested `name`: a colour by its most common use and its lightness among the colours of that use (text: `--color-ink`, `--color-ink-2`, … from the darkest; grounds: `--color-ground`, … from the lightest; lines: `--color-line`, …; a colour of chroma above 20 in any use: `--color-accent`, …, the most used first), a type size and a spacing by its number (`--type-16`, `--space-24`; a size not in `px` keeps its unit: `--space-1-5rem`). The names are a start; the person changes them (user, 2026-12-15, #321: numbers for sizes, colours by use).
- `create_values_from_code` puts chosen entries in and changes the code to use them, in one preview and one write (PRD **Build back**). It is given, per value, its `name`, its `group`, the entry's `value`, and the near entries to take in (`merge`); and the files to leave as they are (`leave_out`).
  - A project with no design system gets one in the same change, as `create_design_system` without a preset gives it; the values go where a new value goes.
  - Each use of a value, and of the near entries it takes in, becomes `var(--name)` where it is written, in every file of the change. A bare number of a style object becomes the string `'var(--name)'`.
  - Not changed, and listed in the preview with why: uses in a file left out; uses only a script has outside its styles (`in_script`); attributes that take no `var()` (`fill`, `stroke`, `bgcolor`, `font-size` written as an attribute); uses in a built file; and a literal whose text in the file is not what was read (the file changed meanwhile, which the preview catches as stale).
  - An HTML page with a changed use, or that loads a changed stylesheet, gets a `<link rel="stylesheet">` to the value file, by its path from the page, unless it loads it already. The whole change is refused, listing the pages, when an opening head is missing (`page_needs_values`) or a page that would lose its values is left out (`page_excluded`). Where no HTML page is known (a project whose pages are built), a note names the files that do not load it, for the project's entry to import it.
  - The preview says, besides the diff, what shifts: each near entry taken in, with the value it becomes, its name and its number of uses (`shifts`); and per file how many uses change and how many of those shift (`files`). A value taken in exactly looks the same; one merged does not, by the difference shown.
  - A name the project already has is refused as for `create_value` (`value_exists`), and so is a value that does not fit its group (`invalid_value`).
- What belongs in the design system is chosen by a person or an agent, then written with `create_values_from_code`, or one at a time with `create_value`. Turning scattered code into a part is the agent's work in the project's code; the part then shows in `list_parts`.
- A project with no design system gets one with `create_values_from_code`, or first with `create_design_system`: the web template's places, filled with a `preset`, or empty without one and ready for `create_value`. A project whose values already live elsewhere gets a map instead (`update_project_map`), so that nothing is declared twice.

## Figma

- `get_figma_variables` returns a project's values as Figma variables: one collection per group, the names with `/` between words, colours and numbers typed as Figma types, and references kept as aliases.
  - A colour is `#rrggbb`, with two more digits when it is not opaque. A length in `px` and a number without a unit are numbers, a `rem` as 16 pixels. A list of font families is its first family, since a text in Figma has one. Anything else is a text as CSS has it: a time, a shadow, a size that depends on the window, a colour only a browser can work out.
  - A reference has its variable's name as `alias`, and beside it what it comes to. A value that mixes others in is its result.
  - What `:root` declares is given. What a theme gives a value instead is not: whether a theme becomes a mode in Figma is not specified.
- The program does not connect to Figma and records no Figma file. An agent writes the variables into the project's Figma file with its own Figma connection, and finds the file from the person or the project's own notes.
- Only code to Figma is specified. Whether a change made in Figma also comes back to the code, and whether the program records each project's Figma file: issue #57.

## API and MCP tools

The program's screen and its MCP server use the same API, served on this PC only (ADR-004 names the address and port). Each MCP tool wraps one API operation of the same name. Every operation that writes into a project's root takes `dry_run` and `preview` ("Writing").

- An operation is called with `POST /api/v1/<its name>`, its input a JSON object; the MCP server is at `/mcp`. Both answer the same, but for changes: an agent gets a change told shorter ("Writing").
- The shape of every input, answer, error and event is in one file, `contracts/operations.ts`, which the server answers in and the screens import (ADR-009). What each tool does, and which to call before it, is its description in `contracts/tools.json`.

- Besides the operations, the API serves the screen three things no MCP tool wraps. `GET /api/v1/ai_access` says whether agents can reach the program, at which port, and why not when they cannot. `GET /api/v1/page_address` says where the compared pages are: they are served from an address of their own, which gives a project's file as it is now, or as it was before a write of `create_values_from_code`, so that 화면 비교 opens a page of the project with what it loads; it serves only files git tracks under the root and those the write made, none that a link leads to outside the root, and shows them only in the program's own page (`docs/rust-server.md`, "The address of compared pages"). `GET /api/v1/events` is one event stream: a project's watched files or branch changed, a preview was made, a write was done, each with its project and source. An agent learns the same by reading again and from `list_activity`.
- One more answer is for the program's own window, which asks it before it updates the program by itself ("Installing and running"). `GET /api/v1/quiet` gives `{ "seconds": 612, "undo": 0 }`: the whole seconds since the last call ended, or since the server started, and 0 while one runs; and how many writes `undo_write` can still be asked for. A call is an operation, from the screen or an agent, refused ones included, or a file of a compared page. A connection, a list of the tools, the event stream, the page's own files and a call in a wrong form are none.
- A tool that reads is marked `readOnlyHint: true`; one that writes, also into the program's own list only, `destructiveHint: true`.

## Screens

The program has one window; it is the catalogue's page with a project open (ADR-008). Every action that reads or changes a project, a preset or the activity is one of the operations of "API and MCP tools", and every operation is reachable from a screen, `get_preview` from the change dialog and 활동. How the screens look and which parts each is made of: `docs/DESIGN.md`, "The program's screens". The Korean names below are the screens' titles.

### The frame

- A rail of icons, the left column with the tree, the bar, the cards in the middle, and the right column with what is chosen.
- **프로젝트 고르기**, in the head of the left column, opens the list of linked projects, with 폴더 없음 or 디자인 시스템 없음 where it applies. It ends with 프로젝트 연결 and whether AI access is on; while a project is open also with 프로젝트 고르지 않음 and 이 프로젝트 연결 끊기. With none linked the head shows 사무실 기본, and 프로젝트 연결 opens the link dialog directly.
- **With no project open** the page is the catalogue of the office preset, and 변경 gives the changed values as a theme file. With no linked project a short line above the samples says who can edit a project's colours, type and buttons here and save to its files.
- **With a project open** the head shows its name and branch, and the same page shows the project: 개요, 부품 and 값. The switch 이 프로젝트 것만 leaves only the parts the project has. A short line tells the preset's samples from the project's parts; adding files does not place a component on a page.
- A card draws its sample once it is within one screen of what is seen, and keeps it; its place and size do not change (but for a single column of cards about 360 to 520 or 1024 to 1180 px wide, where three to five take their width from their samples). The browser's own search finds every card's name, and the words inside a sample only once it is drawn. Printing draws them all.
- The layout system links to `/templates`, with a way back to the catalogue in the program window.
- **The rail** leads to 모습, 코드에서 찾기, 디자인 파일 위치, Figma 변수 and 활동, each in place of the cards, and at its foot to **설정**, with or without a project. A press in the tree, a search or 탐색 brings the cards back.
- The address names the open project, the screen, the place in the tree and the search; opening it again opens the same.
- **변경** collects the values changed on the page, per project, with their count on its icon. A change made while the dark theme is shown is the dark value's when the value has one, and says so; otherwise it is the `:root` value's. They stay until they are written or taken back, also when the page is closed. 저장 전 미리보기 opens the change dialog for all of them at once; 되돌리기 takes one back, 전부 되돌리기 all.
- Narrower than `--screen-pc-from`, the cards take the window, the rail lies at the bottom, and the left and right columns lie over the cards one at a time, opened from the bar.
- The left (200 to 480 px) and right column (280 to 640) are resized by their edge, dragged or with the arrow keys, Home and End; the cards always keep 340. The widths are remembered in this browser.
- **Whose values are worn where.** An open project's values, with the changes not yet written, are worn only where the project is shown: the samples, the preview in the right column, a template's large view, and what a sample opens over the page. Everything else is the program and keeps its own look, so that no project can make the program unreadable.
- The theme button offers light and dark: for the program, and for the project when it has values of its own under that theme.
- A change on disk from anywhere shows within 2 seconds ("Watching projects"); what was changed by anything other than this screen's own write is marked until the person leaves the screen.
- When an agent makes a preview or a write, a short notice names the project and the operation; pressing it opens that entry in 활동.
- When the program's port is taken a notice over every screen says that AI access is off and why ("Installing and running").

### The sample content

For looking at the screens without the server there is a sample, `src/lib/program/sample.ts`, behind the same door as the server (`src/lib/program/api.ts`). It answers in `npm run dev:sample`, in the browser checks, and wherever the address has `?sample`; no file is read or written, and what is written holds until the page is reloaded. `?sample=<situation>` makes the operations fail, wait or find nothing. `/sitemap` links every state, and `/wireframes` draws the screens as boxes.

### States every screen shares

| State | What shows |
|---|---|
| Loading | said in the places the answer will fill; nothing is called empty before the answer comes. An opened project shows its values first; until its parts follow, no card says whether the project has it |
| Empty | a sentence that says what is missing and the one action that fills it |
| Error | the error's sentence where it happened, and the next operation of "Errors and limits" as a button where one is named |
| Root missing (`root_missing`) | every screen of that project is replaced by a notice that the folder is gone, with 다시 보기 (`get_project`) and 연결 끊기 (`delete_project`) |
| Unreadable file (`unreadable_file`) | the notice names the file and the line, with 다시 보기 |
| No design system (layout none, or the web template's placeholders) | 개요, 값 and 부품 say so and offer the ways in ("개요") instead of their own add actions; 디자인 파일 위치 stays open for writing and 코드에서 찾기 for reading |

On a phone no table of a screen runs off the side: it leaves out a column (its content is in the right column) or puts a row on several lines.

### Change dialog (변경 미리보기)

Every write made on the screen passes through this one dialog, in the two steps of "Writing". Long previews keep the footer in view and summarize added and existing files before the scrollable list.

1. The action calls its operation with `dry_run: true`. The dialog shows the diff file by file, the branch it will be written on, which of those files have uncommitted changes, and, for `update_value`, every other value and part that changes through references. Where a run of changed lines begins is said in words (187번째 줄부터); agents get git's own form.
2. 프로젝트에 저장 calls the operation again with the preview's id and the same input. 취소 writes nothing.

| State | What shows |
|---|---|
| Refused before a preview (`invalid_value`, `value_exists`, `part_exists`, `file_required`, `has_design_system`, `no_layout`) | the dialog does not open; the sentence shows at the field or action that caused it, with the next step where one is named |
| `in_use` | no diff: the list of what uses the value or part; a value opens in 값, a part in 부품, a file is named with its path |
| `older_version` | no diff: that the project's version of the preset is older, the files it is told by, and 프리셋 새 버전 받기; once that is written, the part is asked for again |
| Preset update (`update_design_system`) | before the files: 직접 고친 값과 파일은 그대로 남습니다. 손대지 않은 프리셋 파일이 바뀌어 화면 모양이 달라질 수 있습니다. Returning values are named here. Then the project's own files that stay (`kept`), with the words that they are not written |
| Writing | the button shows that it is writing; a write to the same project that comes meanwhile waits for it, and its dialog says so |
| `preview_stale` | the files that changed since, and 다시 미리보기; the old diff cannot be written |
| `preview_unknown` | that the preview expired (10 minutes), with 다시 미리보기 |
| Any other error | its sentence; nothing was written |
| Fonts loaded twice, new parts (`fonts_twice`, `new_parts`) | before the files: the first as a tinted banner with the lines, the second by the parts' names. Any other `notes`: a sentence each, under the diff |
| Values from code (`create_values_from_code`) | titled 값 N개 저장, with a sentence on what saving does. First what shifts (`shifts`), a row each with what it is now and becomes, its name, its number of uses and 합치지 않기, which takes it out of the merge and makes the preview again; then the files (`files`), a row each with a tick to leave it out, how many uses change and how many shift, the first five shown. The uses not changed stay in 코드에서 찾기 |
| `page_needs_values` | the affected paths, and that the link has no insertion point. Only 닫기 |
| Written | the dialog closes, a short notice says how many files were written, and the screen shows the new state |

### 프로젝트 (Projects)

One row each in 프로젝트 고르기 (`list_projects`); a press opens its 개요. 연결 끊기 (`delete_project`) asks once, saying that nothing in the folder changes; it has no diff.

### 프로젝트 연결 (Link a project), a dialog

- The folder is typed as a path; the hint names Git and the project folder or its web part. In the program's window 폴더 고르기 opens the system's folder dialog (issue #68).
- 연결 calls `create_project`. With `part_required` the dialog lists the repository's web parts, and one is chosen. On success the new project's 개요 opens.
- `not_a_repository` shows at the folder; `already_linked` with 열기, which opens that project.

### 개요 (Overview)

The whole tree (전체) with nothing chosen.

- **Leads:** the cards of 부품, and under them the project's values (PRD **See**). In the right column: how many parts, used and not used; values by group with their counts; fonts; the layout, the root, the value file, and the preset and version.
- **The preset's version.** When the preset holds newer content (`preset.update`), it says so, names the new parts, and offers 프리셋 새 버전 받기 (`update_design_system`); after the update the same section offers 저장 전으로 되돌리기. An unknown version gets an explanation and no action. When the program cannot read its presets' earlier versions (`preset_unreadable`), a tinted banner says so and that the program has to be installed again.
- **No design system:** one way in is recommended, with its reason in a sentence, and the others stand under it, smaller, as 다른 방법 (PRD **Build back**):
  - When `list_code_values` finds values in styles, the recommended way is 넣을 값 고르기 (코드에서 찾기), with each kind's most used samples and how many were found. When none are found, the reason says where was searched (files tracked by Git).
  - 기존 값 파일 연결 (디자인 파일 위치), 사무실 프리셋으로 시작 (`create_design_system` with the preset), 빈 채로 시작 (without one).
  - 프리셋 보기 opens a visual sample of the office preset. Only 프리셋 적용 inside requests the file preview.

### 값 (Values)

색, 글자, 간격 in the tree.

- **Leads:** the declared values (`list_values`), by group; each shows a sample, its name and its value, and is changed in its place, with a literal or a reference (`var(--other)`). The change shows on the page at once and is added to 변경; typed back to what it was, it leaves it. A value that does not fit (`invalid_value`) is said over 미리보기.
- **For the chosen value:** what it was and is now, the value it refers to, its value under the dark theme, the values and parts that change with it, and the file and line where it is declared.
- 값 추가 (`create_value`) takes name, group, value, and the value file when the project has several. 지우기 is `delete_value`. The search field finds values by name in every group, beside the parts.
- A value worked out from another (a tint of a colour) is shown and not changed here.

### 부품 (Parts)

The systems, groups and topics of the tree, shown as cards.

- **Leads:** the catalogue of the preset (`get_preset`). A card of a part the project has (`list_parts`) and does not use says 안 쓰임, one it uses says nothing; one only the preset has steps back, its name still readable. The project's own parts, which no item of the preset shows, stand first in a group of their own, by name and folder: their look is only in the project's code.
- **For the chosen card:** where the part lies in the project, its properties, the values it uses, changed there as in 값, and the files that use it.
- 이 프로젝트에 추가 calls `create_part` (PRD **Add a part**), 지우기 `delete_part`. An item without a component of its own is brought, and taken out, by its whole system, and the button says so ("UI 시스템 전체 추가").

### 코드에서 찾기 (From code)

- Two tables, one at a time: **값**, the literal values found in the code (`list_code_values`), and **컴포넌트**, the components found outside the parts (`list_code_parts`), read-only.
- **값:** a table per kind (색, 글자 크기, 간격), colours by use and sizes by size. The entries used at least 5 times are ticked already, each with its sample, its suggested name in a field, its value, its two most common uses, its number of uses and its near entries. The others stand folded under them (4곳 이하에서 쓴 값), unticked, open by default when no entry reaches five. What only a script has outside its styles (`in_script`) stands apart, 스크립트에서 찾음, unticked, with a line that says it is a guess by its form.
- **For the chosen entry:** each near entry with a choice of three, 그대로 두기 (the default), 합치기 (its uses take this value) and 따로 넣기 (a value of its own); then the files that use it.
- 고른 값 N개 확인, the screen's one primary button, opens the change dialog of `create_values_from_code`; a name that does not fit is said at its field, before the dialog opens. After the write, 화면 비교 opens.
- The files not read, for their size or because their code does not parse, are named. The screen can be left while it reads.

### 화면 비교 (Compare)

Opens after a write of `create_values_from_code`, and from that write's entry in 활동, as long as the write can be undone ("Writing").

- **Leads:** one sentence: whether anything differs other than what was chosen to shift.
- Each HTML page git tracks that the write changed, or that loads a file it changed, is opened twice, as it was before and as it is now, at the window's width, and tells each element's computed style and box (`contracts/measure.js`), which is compared with its counterpart's. A difference at a use that was merged is expected and named as such. Pages whose look comes from a build are not compared, and the screen says so. A page that does not tell is shown before and after all the same, under 눈으로 비교할 화면, and one sentence names it.
- The chosen page stands before and after side by side, the differing elements outlined, each difference close up under them; the right column lists the pages, those that differ first.
- 마치기 goes back to 코드에서 찾기. 저장 전으로 되돌리기 calls `undo_write` through the change dialog, confirmed with 이전 상태로 되돌리기.

### 모습 (Looks)

Four steps in one place ("The look of a project"). Every picture is an example screen (`docs/screens.md`, "Whole screens to start from") with the project's own values; no page of the project is run. The example screen is chosen above the pictures and stays through the steps.

1. Every look a project can wear on the same example screen; the one of now says so. The small samples that dress no project stand apart below, with no button.
2. A pressed picture shows that look large, with its neighbours and 내 프로젝트에서 미리 보기.
3. Before saving: the look of now beside the new one, that nothing is written yet, and what changes in each file. 프로젝트에 저장 writes; 취소 goes back.
4. After saving: what was done, the branch, and that it is not committed, with 저장 전으로 되돌리기 (`undo_write`).

`page_by_hand` says why and what to write by hand, with no save button. `file_required` asks for the value file in its place. When the look is on and its files are current, there is nothing to save.

### 디자인 파일 위치 (Map)

The project's `design-system.map.json` as rows by kind (`tokens`, `components`, `lib`, `fonts`, `images`, `public`): the project's path and its 기준 위치 in the standard layout. Mapping records positions and moves no file. Rows are added, changed and removed on the screen; 저장, offered once something differs, calls `update_project_map` through the change dialog. A row with one of its two paths missing is said on the screen, before any preview. A project with no map shows an empty value row, an example destination, and the note that a map is for a project whose values already live elsewhere.

### Figma 변수 (Figma)

The project's values as Figma variables (`get_figma_variables`), by collection, each with its Figma name, type, and value or alias (PRD **Figma**). 복사 copies them all as JSON, the form an agent writes from; the line beside it says “Figma에 연결된 AI에게 이 값을 주세요”.

### 프리셋 (Presets)

Not a screen of its own (ADR-008): its items are the cards of 부품, its name and version stand in 개요, and 전체 적용 is offered to a project with no design system. While there is one preset it is not chosen; choosing between several comes with making them (issue #56).

### 활동 (Activity)

A table of every preview and write since the program started (`list_activity`), of every linked project, newest first: time, operation, what it was asked to change, where it came from (the screen, or an agent), project and state (previewed, written, expired, stale, refused). An entry shows its diff in the right column with a sentence on what its state means, and 저장 전으로 되돌리기 where it can be undone. An agent's preview is shown as it is made; the person does not confirm an agent's write here ("Writing").

### 설정 (Settings)

- AI use is optional, and a short example says what a new AI conversation outside the program can do with the same operations. The screen tells three things apart: whether the program accepts requests, **도구 준비됨** (Claude Code and Codex, each found on this PC or not, with or without the program's skill; `get_ai_connection`), and **AI 연결됨** (the project's configuration).
- Registering the tools is AccountSwitch's (its issue #237): where something is missing the screen says so and, in the program's window, offers AccountSwitch 열기; it registers nothing itself.
- A linked project is connected when the top of its repository names the program in `.mcp.json` and in `.codex/config.toml`; otherwise **이 프로젝트에 AI 연결** writes the two entries, with the program's fixed address, through the change dialog (`connect_ai`). What the files hold besides stays. A new conversation is needed afterwards.
- **In the program's window only** (in a browser one line says so): the version, the update, and **PC를 켤 때 같이 켜기**, off at first.
- **The update** says what the last look found and when. **업데이트 확인** looks at once; a newer version is then fetched and offered as **지금 업데이트**, which ends the program and starts the new one. A version that the program put in place by itself is said beside the version. A copy that is not installed says so, with no button. On macOS Sparkle says the rest itself.

### Flow

- A project with no design system: 개요 → 넣을 값 고르기 → 코드에서 찾기 → 고른 값 N개 확인 → the change dialog → 화면 비교 → 마치기 → 코드에서 찾기.
- 값 → 변경 N개 확인 → 저장 전 미리보기 → 프로젝트에 저장 → 값. Every other write: the change dialog, and back to where it came from.
- No screen is a dead end: the tree and the rail stay, and every empty, error and read-only state names the action that leads on.

## Errors and limits

Every error is returned as a code, a sentence that says what happened, and the operation to call next where there is one.

| Code | When | Next |
|---|---|---|
| `project_not_found` | the `project` id is not linked | `list_projects` |
| `root_missing` | the project's root is gone | `list_projects`, `delete_project` |
| `not_a_repository` | the folder given to `create_project`, or a linked root, is not inside a git working folder | |
| `git_missing` | git is not installed on this PC; the program reads a project's files and branch with it | |
| `part_required` | `create_project` is given a repository whose `structure.json` names several web parts and no `part`; the message lists them | `create_project` with `part` |
| `already_linked` | `create_project` is given a root that is already linked | `list_projects` |
| `no_layout` | a write other than `create_design_system` or `update_project_map` is asked of a project with no layout, or with the web template's placeholders only ("Layouts") | `create_design_system`; with no layout also `update_project_map` |
| `file_required` | `create_value`, `create_part` or `update_look` in a mapped project with several value files, without `file`; the message lists them | the same operation with `file` |
| `unreadable_file` | a value file or the map cannot be parsed; the message names the file and line | |
| `value_not_found`, `part_not_found`, `preset_not_found` | the name or id does not exist | the matching `list_` operation; for a part of a preset `get_preset` |
| `value_exists`, `part_exists` | `create_value` or `create_part` is given a name the project already has | `update_value`, `list_parts` |
| `invalid_value` | a value does not fit its group (a colour that is not a colour, a size without a unit) | |
| `in_use` | `delete_value` or `delete_part` is refused; the message lists what uses it | |
| `preset_unreadable` | the program's own copy of a preset does not give what its earlier versions held; `get_project` then says it as `preset.problem`, and `update_design_system` is refused, since it would take everything in doubt for the project's. The program has to be installed again | |
| `preset_version_unknown` | the recorded commit is absent from the matching preset history. `get_project` gives this in `preset.problem` with the commit, leaving the project readable | |
| `older_version` | `create_part` in a project that took another version of the preset, when a file the part reads differs; the message names the files | `update_design_system` |
| `look_not_found` | the preset has no look of that name; the message lists them | `update_look` |
| `page_by_hand` | `update_look` could not be sure of what it writes into the page; `reason` says why ("The look of a project") | |
| `not_from_preset` | `update_design_system` or `update_look` in a project that took nothing from a preset | `create_part` |
| `has_design_system` | `create_design_system` is given a project that has a design system ("Layouts") | `create_part` |
| `preview_required` | a write came without a `preview` id | the same operation with `dry_run` |
| `preview_unknown` | the `preview` id is not held, or was made for other input | the same operation with `dry_run` |
| `preview_stale` | a file of the diff changed after the preview, or while it was worked out, so that none is made (the message names the files); or another branch was checked out | the same operation with `dry_run` |
| `outside_project` | a write would leave the project's root, by `..` or by a link, or the places its layout names, or go into git's own folder; the message names the path | |
| `write_failed` | the system refused to write a file; what was already written is put back, and the message names a file that could not be | |
| `invalid_input` | the input is not what the operation takes; the message names the fields | |
| `failed` | the program itself failed | |

- The sentence is written for agents, in English. A screen says the same in Korean, from the code, what the sentence lists and, for `invalid_value`, the reason that comes with it.
- When the program's server does not answer, every action of the screen says so (`unreachable`, a code only the screen knows), and the screen reads everything again as soon as the server is back.
- `list_code_values` and `list_code_parts` skip files larger than 1 MB and list them as skipped. The size is counted without the pictures and fonts packed into a file as `data:` addresses, which are never searched, so a page with its pictures in it is read; a file larger than 32 MB as it stands is not opened at all. Listed as skipped too are the files they could not read whole (a script that does not parse).
- The program does not limit how many projects are linked.

## Installing and running

- The program is installed as an app on Windows and on macOS. How it is packed, how it reaches the team's PCs, how it updates itself and how it is signed: ADR-006.
- **Tray.** The program has a window and an icon in the tray (on macOS the menu bar). Closing the window keeps the program and its server running, so agents still reach it; the first time, a notice says so. Its menu, in AccountSwitch's order: **Design System 열기**, 설정; **Windows 시작 시 실행**, on macOS **Mac 시작 시 실행** (the same setting as 설정's switch); the update; the AI connection's state, dimmed; **종료**, on macOS **끝내기**.
- **Ending.** 종료 and 끝내기 end the program and its server. Calls that have begun are finished first, for up to 10 seconds, and a write for up to 2 minutes; a server that has not ended by then hangs, and is ended by force.
- **The update in the tray** on Windows can always be pressed, except while it looks or fetches: `업데이트 확인`, `업데이트 확인 (지금 <version>)` when nothing newer was found, `업데이트 확인 실패 · 다시 시도`; `재시작하여 업데이트 (<version>)` once it is fetched, with a notice as it becomes ready. A copy that is not installed shows `업데이트 없음 (설치본 아님)`. On macOS it is `업데이트 확인…`, which Sparkle answers in a window of its own, until a version is fetched. A fetched version is also put in place when the program ends. On Windows the program takes only what is signed with its own key, as Sparkle does on macOS. The program looks a minute after it starts and every six hours, also while a fetched version waits: a still newer one takes its place once it is here, so that one restart is enough for the latest.
- **The program updates itself while nobody uses it** (the user's decision, issue #576): a fetched version is put in place without a press, and the program comes back in the tray or the menu bar with no window and no notice; the window then opens on the page it had, and the activity list starts anew. It looks once a minute and does so only when all of this holds:
  - Its window is hidden. A minimised window is an open one.
  - No call has run for 10 minutes (`GET /api/v1/quiet`). Being connected does not count, since sessions stay connected for days. A session that works calls again sooner (51 of 8,094 measured pauses were longer), and a preview is held as long, so none that can still be written is lost.
  - No write waits for 저장 전으로 되돌리기, which the end of the program would take away (24 hours at most, "Writing").
  - The page holds nothing unsaved: a changed value of a project, text in a value's field, a choice in 코드에서 찾기, a row in 디자인 파일 위치, an open dialog. A value changed with no project open is none: it stays through an update. The page tells the window, which keeps the word on changed values in `desktop.json`, for a program that starts in the tray and has no page. Without any word it does not update.
  - The server is asked last, right before it ends; a call that comes in then is answered first. A window opened by then keeps the program as it is. The server comes back when anything goes wrong after its end, and is started again once a minute until it runs.
  - It has not tried this version before. One that could not be put in place waits for a press or for 종료.
- **While nobody sees the window**, in the tray or minimised, its page is not drawn; on Windows it also gives memory back to the system (issue #576), which macOS sees to itself. The page itself runs on: what was typed stays.
- **Half an hour after the window was closed into the tray** the browser that draws its page ends, and most of the program's memory with it (issue #612). The server and the tray icon run on. A minimised window keeps its page.
  - It ends only when the page says that it holds nothing unsaved; no answer within three seconds keeps it, and it is asked again every minute. On Windows a browser that hangs as it ends is killed after three seconds.
  - The next opening reads the page anew, at the address it had: the same project, screen and search. Until something is drawn the window says `Design System을 여는 중입니다…`. What only the page knew is gone: the scroll, what was chosen for the right column, the marks on what changed elsewhere, 화면 비교 and the 저장 전으로 되돌리기 of 개요; 활동 still offers both.
- **When the server or the browser ends by itself** the window comes back to the same page of the same project.
  - The server is started again, up to three times until the program is restarted. An open page stays, with what was typed in it, and reads everything again (issue #619).
  - A browser that dies is started again and reads the page anew, at the address it had (issue #621). In the tray the next opening does it.
  - What was typed or chosen goes with a page that dies; changed values are kept, except those of the last seconds. When the window knows of a loss, a line above the page says so until it is pressed: `화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.`
  - A browser that dies a fourth time, each within a minute of the one before, is not started again. The window then says that the person can close and open it, or restart the PC or the Mac, and that what was saved in the project is still there.
- **PC를 켤 때 같이 켜기** is off until the person turns it on: an entry of the person's Run key on Windows, a login item on macOS. Started so, the program waits in the tray without a window. Removing the program removes the entry on Windows.
- Only one copy runs on a PC; opening it again brings the running one to the front. A start never closes one that runs, also while a fetched version waits. A program opened while it ends, or while a newer version is put in place, opens as soon as that is done.
- It needs git on the PC, and says so when git is missing (`git_missing`).
- When the program's port (ADR-004) is taken by another program, the screen still opens and says that AI access is off and why; the API and tools cannot be reached until the port is free and the program is restarted.
- When the program is not running, the tools cannot be reached; the `design-system` skill then has Claude ask the person to open it.
