# design-system specification

How the program behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders on this PC, is ADR-003; how Claude controls it is ADR-004. Which PRD Success item each section serves, and the milestone and issue that build it, is `docs/PLAN.md`, "Milestones". Whatever a screen reads or changes, it does through the API below ("Screens").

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
  - What a value comes to is its references followed to the end. One that goes more than 100 references deep, or takes in more than 20,000 characters again of values it took in before, is shown as it is written, and so is every further one once all together come to 20 million characters or have had a million references followed, where a long reference counts once more for every 200 characters it is written with, its fallback included, and for every 200 of the value it takes in. However deep a reference leads, a write refuses it as leading back to itself only when it does.
  - Its name is its role. The program gives a name no meaning beyond its group: which value is a project's point colour is what the project's own names say.
  - Its group is the first word of its name that names one (`color`, `type` or `font`, `space`, `radius`, `line`), else the form of its value (a colour is `color`, a length `space`), else `other`.
  - A value is a literal or a reference to another value (`var(--other)`). `update_value` writes what it is given at the declaration it names: changing a reference to a literal, or a literal to a reference, is the caller's choice. The preview lists every value and part that changes with it, through references.
  - A value declared again under a selector other than `:root` (a theme) is listed with each theme's value. A value's uses are looked for in the code under the root: a part or a value counts as used in doubt too, such as by a name put together in code. `update_value` changes the `:root` declaration unless it is given `theme`; the other themes are left as they are. A theme is called by the one name its selectors give an attribute (`:root[data-theme='dark'], :root[data-mode='dark']` is `dark`); without one, or when two themes would share it, by its whole selector.
- A part is a folder of the project's parts: in the web template, a folder of `src/components/`, or of `src/lib/` that `design-system.json` records as brought from a preset; in a mapped project, one destination folder under the map's `components` or `lib`, with every file and folder the map sends to it (so `name.ts` and `name.css` mapped to one folder are one part). It uses the values its files name with `var(--…)`. A part is used when a file of the project outside it imports from it, whether a page or another part. A page, stylesheet or script (including a build script) outside the part that names a file by a built address counts too. When the address cannot be resolved, match its longest available path tail down to the file name, counting ambiguous matches as uses. This precaution protects deletion and does not infer update dependencies.

### Layouts

Where the values, parts and fonts are depends on how the project is laid out. The layout is read from the folder each time, in this order:

| Layout | Told by | Values | Parts | Fonts |
|---|---|---|---|---|
| Mapped | a `design-system.map.json` at the root | the CSS files among what it names under `tokens` | what it names under `components` and `lib` | what it names under `fonts` |
| The code-manager web template | `src/tokens/tokens.css` | `src/tokens/tokens.css` and what it imports | `src/components/<name>/`, and the `src/lib/` folders brought from a preset | `public/fonts/` |
| None | neither | none: the project is read-only until it gets a map or a design system | none | none |

- `design-system.map.json` is the mapping file of code-manager's `design-system` command: it names which of a project's files and folders are its values (`tokens`), parts (`components`, `lib`), fonts (`fonts`) and the files a page loads as they are (`images`, `public`), so the same file also lets the project serve as a source for that command. The program never guesses a layout; a map is written with the person (`update_project_map`), shown before it is written like any other change.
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
- A preset's version is the commit of the repository it was built from. What a project takes from a preset is recorded in its `design-system.json` with that version and each file's hash, so that a later version can tell which files the project has changed since.
- A project with placeholders or nothing gets its design system first: `create_part` is refused there (`no_layout`) and names `create_design_system`, whose empty form is enough for a part to be added.
- `create_part` brings the part with what it needs and the project lacks: the parts it imports, the values it uses, the values those refer to, and the fonts and images they name, each followed to the end. `create_design_system` brings everything the preset's map names, as code-manager's `design-system add` does. A value the project already has under the same name is kept as the project's and listed in the preview when its content differs from the preset's.
  - A part the project already has is kept too, and so is any file of its own where the preset has another; the preview's notes list the ones that differ. Only what the web template left as a stand-in (its button, its empty `.gitkeep` files) gives way.
  - A value comes with its declarations under every theme, into the value file "Where a new value goes" names; in a mapped project with several, `create_part` takes `file` too.
  - A part lands where the web template has it (`src/components/<name>/`, `src/lib/<name>/`, fonts and pictures under `public/`), in a mapped project as well, since the parts find each other by those paths; its entries are then added to the project's `design-system.map.json`.
  - The fonts are loaded without a hand edit: where nothing of the project loads their stylesheet yet, the value file the part's values go into imports it by its served address (`@import '/fonts/fonts.css'`, before every rule), and the first preset's `src/tokens/tokens.css` does so itself. This holds in a project built by Vite, which the web template is; its build then holds the font files twice, once as served and once for the stylesheet, and a page loads one of them. In another project it is a note of the preview. The stylesheet a page loads lies in `public/fonts/` itself; one in a family's own folder is brought in by it, and nothing asks for it to be loaded.
  - When the project took another version of the preset and a file the part reads differs between the two, `create_part` is refused (`older_version`, naming the files): the part would lack its look or fail its test. `update_design_system` comes first. A file the part reads that the project changed itself stays, and a note names it.
  - What loads the same fonts twice on a page is named in a note, by file and line, for `update_design_system`, `create_part` and `create_design_system`: a link of a page, an import of a stylesheet or a script, whether of the preset's stylesheet, of a package or of a font service, or a declaration of the project's own. Which line goes is the project's to choose.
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

- Every API operation reads the project's files from disk when it is called; nothing is answered from a copy that can be stale. What was worked out of a file is kept only while the file on disk has the same time and size, which is looked at each time. A project of some hundred files so opens in under 3 seconds, and again in about one: its values first, then its parts with who uses them.
- While the program runs, it watches each linked project's value files, parts, `design-system.json`, `design-system.map.json` and the checked-out branch. A change from anywhere (a hand edit, `git pull`, a branch switch, an agent) shows on the screen within 2 seconds: the program tells the screen through its event stream ("API and MCP tools"), and the screen reads again.
- A root that is gone, or no longer inside a git repository, stays in the list marked as missing until it returns or is unlinked.

## Writing

- The program writes only inside a linked project's root, and only into the places its layout names, `design-system.json` and `design-system.map.json`. It never writes outside the root, not even elsewhere in the same repository.
- One operation writes into the project's own code besides: `create_values_from_code` ("Building a design system back from code") replaces, in files git tracks under the root, the literals it found with the values that take their place, and adds the one line that loads the value file. It changes nothing else in those files, and only the files its preview lists; a file it is told to leave out stays as it is (user, 2026-12-15, #321).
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
- A preview is held in memory until it is written, for 10 minutes, or until the program closes, whichever comes first. Several previews of the same files may be held; once one is written, the others become stale.
- Every preview and write since the program started is kept in memory with its diff, its source and its state (previewed, written, expired, stale, refused) until the program closes, for `list_activity`; an expired preview's diff can be read there but not written.
- **Every preview and every write is shown on the program's screen** as it happens, with its diff and where it came from (the screen or an agent), whoever made it. The screen writes on the person's confirmation. An agent shows the diff in the conversation before the second step (the `design-system` skill, ADR-004). Whether the agent waits for the person's yes is the person's own permission mode in Claude Code or Codex; the program does not wait for a yes on an agent's write.
- A write changes all its files or none.
- Writes to one project run one at a time, whether they come from the screen or an agent; a write that comes while another is running waits for it.
- The program writes into the folder on the branch that is checked out. It does not create branches, commit, push or open pull requests: the person or the agent does that, in the way chosen for that change (ADR-003). Whether the program should do it itself: issue #55.
- Uncommitted changes in the project do not stop a write; the preview says which of the files to be written have them. The files are compared as they lie on the disk, without the filters the repository's settings name: a file git keeps in another form (Git LFS) may be told as uncommitted once it was written again with the same content.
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
  - An HTML page with a changed use, or that loads a changed stylesheet, gets a `<link rel="stylesheet">` to the value file, by its path from the page, unless it loads it already. Keep the first stylesheet on its own line when possible. Inline heads, including those with attributes, take the link inside the head without depending on line breaks. If the opening head is missing, refuse the whole change (`page_needs_values`) and list the pages. Excluding a page that would lose its values is refused until included again. Where no HTML page is known (a project whose pages are built), a note names the files that do not load it, for the project's entry to import it.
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

The program's screen and its MCP server use the same API, served on this PC only (ADR-004 names the address and port). Each MCP tool wraps one API operation of the same name. `project` is a linked project's id, `preset` a preset's id. Every operation that writes into a project's root takes `dry_run` and `preview` ("Writing").

- An operation is called with `POST /api/v1/<its name>`, its input a JSON object; the MCP server is at `/mcp`. Both answer the same, but for changes: an agent gets a change told shorter ("Writing").
- The shape of every input, answer, error and event is in one file, `contracts/operations.ts`, which the server answers in and the screens import (ADR-009). The table says what an operation is for; the file says its fields.

| Tool | What it does | Writes |
|---|---|---|
| `list_projects` | the linked projects: id, name, root, layout, branch, and whether the root is missing | no |
| `create_project` | links a project (`path`, and `part` when the repository has several web parts) and reads its design system | the program's own list only |
| `get_project` | a project's design system at a glance: its layout, values by group, parts, fonts, the preset and version they came from, and the entries of its `design-system.map.json` when it has one | no |
| `delete_project` | unlinks a project; nothing in its root changes | the program's own list only |
| `update_project_map` | writes or changes the project's `design-system.map.json`, in code-manager's format | `design-system.map.json` |
| `list_values` | a project's values, by group, with their roles, themes, references and where each is declared | no |
| `create_value` | adds a value (`name`, `value`, `group`, and `file` where "Where a new value goes" asks for it) | value files |
| `update_value` | changes one or more values (`changes`: for each its `name`, `value`, and `theme` when not `:root`), all in one preview and one write | value files |
| `delete_value` | removes a value nothing under the root uses; refuses when any file or another value uses it, and lists them | value files |
| `list_parts` | a project's parts, with the values each uses and the files that use it | no |
| `create_part` | adds a part from a preset (`preset`, `part`, and `file` where "Where a new value goes" asks for it), with what it needs ("Presets") | parts, value files, fonts, pictures, `design-system.json`, and in a mapped project `design-system.map.json` |
| `delete_part` | removes a part nothing uses; refuses when a page or another part does, and lists them | parts, `design-system.json`, and in a mapped project its entries of `design-system.map.json` |
| `list_presets` | the presets: id, name, version, how many values and parts | no |
| `get_preset` | a preset's values and parts | no |
| `update_design_system` | brings a preset's version of now into a project that took an earlier one (`preset`, and `file` where "Where a new value goes" asks for it): "A newer version of a preset" | parts, value files, fonts, pictures, `design-system.json`, and in a mapped project `design-system.map.json` |
| `update_look` | puts a look on the project's page, or takes it away with `default` (`look`, and `file` where "Where a new value goes" asks for it): "The look of a project" | `data-theme` in the root `index.html`, the look's file, value files, `design-system.json` |
| `create_design_system` | gives a project with no design system the web template's places, filled with a whole preset (`preset`) or empty without one | value files, parts, fonts, `design-system.json` |
| `list_code_values` | the literal values in a project's code, near ones together, each with its use and a suggested name ("Building a design system back from code") | no |
| `create_values_from_code` | puts chosen values in and changes the code to use them (`values`, `leave_out`, and `file` where "Where a new value goes" asks for it); gives a project with no design system one in the same change | value files, `tokens.ts`, the code files of the change |
| `undo_write` | writes back the files of a write of `create_values_from_code`, `update_design_system` or `update_look` as they were before it (`write`), for 24 hours after it | the files of that write |
| `list_code_parts` | the components in a project's code outside its parts | no |
| `get_figma_variables` | a project's values as Figma variables ("Figma") | no |
| `get_ai_connection` | whether Claude Code and Codex are on this PC with the program's skill, and which linked projects name the program in their own files ("설정") | no |
| `connect_ai` | names the program in a project's `.mcp.json` and `.codex/config.toml`, at the top of its repository ("설정") | yes |
| `get_preview` | a previewed change read file by file (`preview`, `path`, `from`), also one written or expired: a file's whole diff in pages, or the files of a folder ("Writing") | no |
| `list_activity` | the previews and writes since the program started, newest first, each with its project, operation, source (the screen or an agent), state and diff ("Writing"); `project` narrows it to one project | no |

- Besides the operations, the API serves the screen three things no MCP tool wraps. `GET /api/v1/ai_access` says whether agents can reach the program, at which port, and why not when they cannot. `GET /api/v1/pages/<project>/<write>/<before | now>/<path>` serves a project's file as it is now, or as it was before a write of `create_values_from_code`, so that 화면 비교 opens a page of the project with what it loads, a file whose name has a `%` the page did not escape (`100%.png`) included; it serves only files git tracks under the root and those the write made, and only to the program's own page. `GET /api/v1/events` is one event stream: a project's watched files or branch changed, a preview was made, a write was done, each with its project and source. An agent learns the same by reading again and from `list_activity`.
- One more answer is for the program's own window, which asks it before it updates the program by itself ("Installing and running"). `GET /api/v1/quiet` gives `{ "seconds": 612, "undo": 0 }`: the whole seconds since the last call ended, or since the server started, and 0 while one runs; and how many writes `undo_write` can still be asked for. A call is an operation, from the screen or an agent, refused ones included, or a file of a compared page. A connection, a list of the tools, the event stream and the page's own files are none, nor is a call an agent made in a wrong form: it is turned back before it reaches the operation.
- A tool that reads is marked `readOnlyHint: true`; a tool that writes is marked `destructiveHint: true`.
- A tool's description says what it reads or changes and which tool to call before it: `list_projects` before any tool that takes `project`, `list_presets` before any that takes `preset`, and the same tool with `dry_run` before a write.

## Screens

The program has one window. Every action on a screen that reads or changes a project, a preset or the activity is one of the operations of "API and MCP tools", and every operation is reachable from a screen (the table at the end of this section); what the screen learns of changes comes from the API's event stream. Moving between screens, searching, filtering, sorting and copying are the screen's own. How the screens look and which parts each is made of is `docs/DESIGN.md`, "The program's screens". The words the screens say are Korean; the Korean names below are the screens' titles. The program is the catalogue's page with a project open (ADR-008).

Each screen is described by what leads (the one thing seen first), what comes next, the small print, what a press does, its states and what it leaves out (the per-screen form of `docs/layout.md`, "Planning a screen before building it").

### The frame

- The page is the catalogue's: a rail of icons, the left column with the tree, the bar, the cards in the middle, and the right column with what is chosen.
- **프로젝트 고르기** stands in the head of the left column and opens the list of linked projects. A project whose folder is gone (폴더 없음) or that has no design system (디자인 시스템 없음) says so in the list. With none linked the header shows 사무실 기본 and 프로젝트 연결 opens the link dialog directly. The list ends with 프로젝트 연결 and whether AI access is on; while a project is open also with 프로젝트 고르지 않음 and 이 프로젝트 연결 끊기.
- **With no project open** the page is the catalogue of the office preset: the cards, the tree, the values, and 변경 with the changed values taken away as a theme file. With no linked projects, a short line above the samples explains who can edit a project's colours, type and buttons visually and save to its files. When the left column is closed, 프로젝트 연결 is beside this line.
- **With a project open** the head of the left column shows its name and checked-out branch (the bar shows the name while that column is closed), and the same page shows the project: 개요, 부품 and 값 below. The switch in the bar, 이 프로젝트 것만, leaves only the parts the project has.
- A short line distinguishes the preset samples from the project's parts and explains 이 프로젝트 것만. The sample controls let the person try the appearance. Adding files does not place a component on a page.
- A card draws its sample once it is within one screen of what is seen, and keeps it; its place and size do not change. One exception: where the page has a single column for the cards of a frame with a wide drawing (a window about 360 to 520 or 1024 to 1180 px wide), three to five cards take their width from their samples, before they are seen. So the browser's own search in the page finds the name of every card, and the words inside a sample only once it is drawn. Printing draws them all, each as it stands when its movement has ended.
- The catalogue's layout system links to /templates, a viewer for document and presentation layouts. A way back to the catalogue remains available in the program window.
- **설정**, at the foot of the rail above the theme button, opens with or without a project ("설정").
- **The rail leads to five screens of the project:** 모습, 코드에서 찾기, 디자인 파일 위치, Figma 변수 and 활동. Each takes the middle in place of the cards, and the right column where it has something to say of the chosen row; a press in the tree, a search or 탐색 brings the cards back.
- The address names the open project, the screen, the place in the tree and the search; opening it again opens the same.
- **변경** in the rail collects the values changed on the page, per project, with their count on its icon. A change made while the dark theme is shown is the dark value's when the value has one, and says so; otherwise it is the `:root` value's. A value that does not fit (`invalid_value`) is said over 미리보기. They stay until they are written or taken back, also when the page is closed. 저장 전 미리보기 opens the change dialog for all of them at once; 되돌리기 takes one back, 전부 되돌리기 all.
- Narrower than `--screen-pc-from`, the cards take the window, the rail lies at the bottom, and the left and right columns lie over the cards one at a time, opened from the bar. A press in the tree shows the cards again; a pressed card or row opens the right column.
- The left and the right column are made wider or narrower by their edge: dragged, or with the arrow keys by 16 px when it has the focus; Home gives the column its own width back, End its widest. The left one goes from 200 to 480 px, the right one from 280 to 640, and the cards between them always keep 340. The widths are remembered in this browser, with a project open or not. A column closed from the bar has no edge, and neither has the phone form.
- **Whose values are worn where.** An open project's values, with the changes not yet written, are worn only where the project is shown: the cards' samples, the values' samples, the preview in the right column and a template's large view, and what a sample opens over the page (a menu, a dialog, a message). Everything else is the program and keeps the program's own look, so that no project can make the program unreadable.
- The theme button in the rail offers light and dark: for the program, and for the project when it has values of its own under that theme. A project without dark values is shown as it is while the program is dark.
- A project's screens show what is on disk: a change from anywhere shows within 2 seconds ("Watching projects"), and what was changed by anything other than this screen's own write is marked as changed until the person leaves the screen. A branch switch shows the same way.
- When an agent makes a preview or a write (the event stream), a short notice names the project and the operation; pressing it opens that entry's diff in 활동.
- When the program's port is taken a notice over every screen says that AI access is off and why ("Installing and running").

### The sample content

The screens work on the program's server. For looking at them and checking them without one there is a sample: `src/lib/program/sample.ts`, behind the same door as the server, `src/lib/program/api.ts`. It answers in `npm run dev:sample`, in the browser checks, and wherever the address has `?sample`. What is written there holds until the page is reloaded, and no file is read or written. `?sample=<situation>` makes the operations fail, wait or find nothing as they would, so that every state below can be opened; `/sitemap` links them all, and `/wireframes` draws the screens as boxes.

### What every screen shares

- The bar above says which screen it is, once; the screen's main action stands beside its note or over its tabs.
- A row's name in a table is plain text; a press anywhere on the row chooses it.
- On a phone no table of a screen runs off the side: it leaves out a column or puts a row on several lines, as each screen below says.

### States every screen shares

| State | What shows |
|---|---|
| Loading | the screen shows that it is loading in the places the answer will fill; nothing is called empty before the answer comes. A project being opened shows its values as soon as they are read; its parts follow, and until then no card says whether the project has it, and 개요 says that the parts are being read |
| Empty | a sentence that says what is missing and the one action that fills it; each screen below names it |
| Error | the error's sentence where it happened, and the next operation of "Errors and limits" as a button where one is named (`project_not_found` opens 프로젝트 고르기) |
| Root missing (`root_missing`) | every screen of that project is replaced, and the tree taken away, by a notice that the folder is gone, with 다시 보기 (`get_project`) and 연결 끊기 (`delete_project`) |
| Unreadable file (`unreadable_file`) | the notice names the file and the line, with 다시 보기 |
| No design system (layout none, or the web template's placeholders) | values and parts cannot be changed (`no_layout`): 개요, 값 and 부품 say so and offer the ways in ("개요") instead of their own add actions; 디자인 파일 위치 stays open for writing and 코드에서 찾기 for reading |

### Change dialog (변경 미리보기)

Long previews keep the footer in view and summarize added and existing files before the scrollable list. For a part with supporting files, a short line explains the additional changes using the preview itself. Every write made on the screen passes through this one dialog, in the two steps of "Writing".

1. The action calls its operation with `dry_run: true`. The dialog then shows the diff file by file, the branch it will be written on, which of those files have uncommitted changes, and, for `update_value`, which may hold several values at once ("값"), every other value and part that changes through references. Where a run of changed lines begins is said in words (187번째 줄부터); agents get git's own form.
2. The confirmation (프로젝트에 저장 except for the explicit undo confirmation) calls the operation again with the preview's id and the same input. 취소 closes the dialog and writes nothing.

| State | What shows |
|---|---|
| Making the preview | the dialog shows that the preview is being made; 프로젝트에 저장 is not offered yet |
| Refused before a preview (`invalid_value`, `value_exists`, `part_exists`, `file_required`, `has_design_system`, `no_layout`) | the dialog does not open; the sentence shows at the field or action that caused it, with the next step where one is named (`value_exists`: change that value instead) |
| `in_use` | no diff: the list of what uses the value or part. A value in the list opens it in 값, a part in 부품; a file is named with its path |
| `older_version` | no diff: that the project's version of the preset is older, the files it is told by, and 프리셋 새 버전 받기; once that is written, the part is asked for again |
| Preset update (`update_design_system`) | plain text before the files: 직접 고친 값과 파일은 그대로 남습니다. 손대지 않은 프리셋 파일이 바뀌어 화면 모양이 달라질 수 있습니다. Name any returning values here |
| Files that stay (`kept`, 프리셋 새 버전 받기) | first, before the changed files: the project's own files that stay, with the words that they are not written; each opens with what differs from the preset's |
| Writing | 프로젝트에 저장 shows that it is writing; a write to the same project that comes meanwhile, from the screen or an agent, waits for it ("Writing"), and a dialog whose write waits says so |
| `preview_stale` | the files that changed since (the error names them), and 다시 미리보기; the old diff cannot be written |
| `preview_unknown` (the dialog was left open past the 10 minutes a preview is held) | that the preview expired, with 다시 미리보기 |
| Any other error | its sentence; nothing was written, since a write is all or nothing |
| Fonts loaded twice, new parts (`fonts_twice`, `new_parts`) | before the files, since many files would hide them: the first as a tinted banner with the lines, the second by the parts' names |
| Another change it names (`notes`) | a sentence each, under the diff |
| Values from code (`create_values_from_code`) | titled 값 N개 저장, with a sentence on what saving does (the design system made, when there is none, and the files below changed to use the values). Only what the person decides on is shown: first what shifts (`shifts`), a row each with what it is now and becomes, its name, its number of uses and 합치지 않기, which takes it out of the merge and makes the preview again; then the files (`files`), a row each with a tick to leave it out, how many uses change and how many shift, the first five shown and the rest folded. A file's lines open under the table when its row is pressed. The uses not changed are not listed here: they stay in 코드에서 찾기. The write button is 프로젝트에 저장 |
| `page_needs_values` | show the affected paths and explain that the link has no insertion point. Offer only 닫기 |
| Written | the dialog closes, a short notice says how many files were written, and the screen shows the new state |

### 프로젝트 (Projects)

- **Leads:** the linked projects (`list_projects`), one row each in 프로젝트 고르기: the name, and 폴더 없음 or 디자인 시스템 없음 where it applies.
- **On press:** a row opens its 개요. 프로젝트 연결 opens the link dialog. 연결 끊기 unlinks a project (`delete_project`) after a confirmation that nothing in the folder changes; it writes only the program's own list, so it has no diff.
- **Empty:** on first use, the direct action in the frame.
- **Left out:** each project's values and parts (개요).

### 프로젝트 연결 (Link a project), a dialog

- **Leads:** the folder to link, typed as a path. The hint names Git and the project folder or its web part before a person submits. Where the program's window offers the system's folder dialog (the packed app, ADR-003, issue #68), 폴더 고르기 opens it and fills in the path; in a browser the path is typed.
- **On press:** 연결 calls `create_project`. With `part_required`, the dialog lists the repository's web parts, one is chosen, and `create_project` is called again with `part`. On success the new project's 개요 opens.
- **Errors:** `not_a_repository` at the folder; `already_linked` with 열기, which opens that project.

### 개요 (Overview)

The whole tree (전체) with nothing chosen.

- **Leads:** the cards of 부품, each part by its own look, and under them the project's values (`get_project`, PRD **See**).
- **Next, in the right column:** how many parts the project has, used and not used; its values by group, with their counts; its fonts.
- **Small print:** the layout, the root, the value file, and the preset and version the design system came from. When the preset holds newer content (`preset.update`), it says so beside the version, names the parts that are new in it, and offers 프리셋 새 버전 받기 (`update_design_system`, through the change dialog, which shows what stays as the project's before what changes). After the update, the same section offers 저장 전으로 되돌리기 through the change dialog without a page comparison. An unknown version uses the same plain section as an available update, with an explanation and no action. When the program cannot read its presets' earlier versions (`preset_unreadable`), a tinted banner there says so and that the program has to be installed again.
- **On press:** a card opens its part; a group opens 값 at that group's first value.
- **No design system:** one way in is recommended, with its reason in a sentence, and the others stand under it, smaller (PRD **Build back**):
  - Leads: the recommended way and its button. When `list_code_values` finds values in styles, it is 넣을 값 고르기 (opens 코드에서 찾기), and the reason says over how many files the values lie; beside it, each kind's samples (the most used) and how many different ones were found. When no values are found, the reason specifies the search scope (files tracked by Git).
  - Next, under 다른 방법, a row each with a line on when it fits and its button: 기존 값 파일 연결 (opens 디자인 파일 위치), 사무실 프리셋으로 시작 (`create_design_system` with the preset, after the visual preview), 빈 채로 시작 (`create_design_system` without a preset); the recommended one is not repeated there.
  - 프리셋 보기 opens a visual sample of the office preset using its own components. Only 프리셋 적용 inside requests the file preview. Closing the sample changes nothing.
  - While the code is read, the place of the recommendation shows that it is reading.
- **Left out:** where each value is declared (값) and what uses each part (부품).

### 값 (Values)

색, 글자, 간격 in the tree.

- **Leads:** the values the project's value files declare (`list_values`), by group; each shows a sample of itself, its name and its value, and is changed in its place.
- **Next, for the chosen value, in the right column:** what it was and is now when it is changed, the value it refers to, its value under the dark theme (a colour as its swatch and code, every reference followed), and what changes with it: the other values and the project's parts, through references.
- **Small print:** the file and line where the value is declared.
- **On press:**
  - A new literal or a reference (`var(--other)`) typed in a value's place changes it on the page at once and adds it to 변경; typed back to what it was, it leaves 변경.
  - 아직 저장 전 and 변경 N개 확인 show the pending total and open 변경; 되돌리기 takes the change back.
  - 저장 전 미리보기 under 변경 asks `update_value` for one preview of every collected change; 프로젝트에 저장 in the dialog writes them all or none.
  - A value or part listed with the chosen value opens it.
  - 값 추가: name, group and value, and the value file when the project has several (`file_required` lists them); then `create_value`.
  - 지우기 on a value: `delete_value`; when it is refused, the change dialog lists what uses it.
  - The search field finds values by their names, in every group, beside the parts.
- A value worked out from another (a tint of a colour) is shown and not changed here: it follows the one it is worked out from.
- **Empty:** a group with no values says so, with 값 추가. A search with no match says so, with 찾기 지우기. With no design system, the ways in of 개요.

### 부품 (Parts)

The systems, groups and topics of the tree, shown as cards.

- **Leads:** the catalogue of the preset (`get_preset`; "Presets") as cards, each item by its own look. A card of a part the project has (`list_parts`) and does not use says 안 쓰임, one it uses says nothing; one only the preset has steps back, its name still readable.
- **Next, for the chosen card, in the right column:** where the part lies in the project, its properties, the values it uses that the project declares, changed there as in 값, and the files that use it.
- **On press:**
  - 이 프로젝트에 추가, on a part only the preset has, calls `create_part` through the change dialog (PRD **Add a part**). An item without a component of its own is brought by its whole system, and the button says so ("UI 시스템 전체 추가").
  - 지우기, on a part the project has, calls `delete_part` through the change dialog; when it is refused, the dialog lists what uses it. For a whole system the button says so.
- **The project's own parts**, which no item of the preset shows, stand first, in a group of their own: their look is only in the project's code, so the card names the folder.
- **Empty:** a project with no parts shows every card stepped back, and 개요 says so. With no design system, the ways in of 개요 instead.
- **Left out:** the part's code; the preset's files.

### 코드에서 찾기 (From code)

- **Leads:** two tables, shown one at a time: 값, the literal values found in the code (`list_code_values`), and 컴포넌트, the components found outside the parts (`list_code_parts`).
- **값 tab:** a table per kind (색, 글자 크기, 간격). Leads: the entries used at least 5 times, ticked already, each with its sample, its suggested name in a field to change it in, its value, its use (the two most common, in words), its number of uses and its near entries as samples or values. The tables of a kind are ordered by use for colours and by size for sizes. The entries used less stand in one folded row under them (4곳 이하에서 쓴 값), unticked. What only a script outside its styles has (`in_script`) stands in a table of its own, 스크립트에서 찾음, with a line that says it is a guess by its form, unticked. The kinds can be filtered. When none of the visible styles reach five uses, open the less-used group by default. The inspector says 살펴보는 값 independently of the checked count.
- **Right column, for the chosen entry:** its name and value; its near entries, each with its number of uses and a choice of three, 그대로 두기 (the default: its uses stay as they are), 합치기 (its uses take this value) and 따로 넣기 (it becomes a value of its own, ticked, with a name of its own); then the files that use it, each with its number of uses.
- **On press:** 고른 값 N개 확인, the screen's one primary button, opens the change dialog of `create_values_from_code` for the ticked entries ("Change dialog"); a name that does not fit is said at its field, before the dialog opens. After the write, 화면 비교 opens.
- **컴포넌트 tab:** each component with the files that use it, read-only; one line says that turning a component into a part is an agent's work in the project's code ("Building a design system back from code").
- **On a phone** the tables leave out the first place and the number of files; the right column has both.
- **Small print:** the files not read, for their size or because their code does not parse.
- **Loading:** the reading takes as long as the code is large; the screen says it is reading and can be left.
- **Empty:** nothing found, said per tab.
- **Left out:** the literals inside the value files (값 has them).

### 화면 비교 (Compare)

Opens after a write of `create_values_from_code`, and from that write's entry in 활동, as long as the write can be undone ("Writing"). When that ends while it is open, 코드에서 찾기 is shown.

- **Leads:** one sentence: whether anything differs other than what was chosen to shift.
- **How:** each HTML page git tracks that the write changed, or that loads a file it changed, is opened twice in the screen, as it was before the write and as it is now (`/api/v1/pages`), at the window's width, and the computed style of each element is compared with its counterpart's, a picture in it by its path in the project. A page differs where an element's style or box differs; a difference at a use that was merged is expected and named as such, any other is not. Pages whose look comes from a build (no HTML page of the change) are not compared, and the screen says so.
- **Next:** the chosen page, before and after side by side, scaled to fit, the differing elements outlined; under them each difference close up, with what it was and is.
- **Right column:** the pages, those that differ first, then those that are the same, each with its count.
- **On press:** a page shows it. 마치기 goes back to 코드에서 찾기. 저장 전으로 되돌리기 calls `undo_write` through the change dialog. The dialog summarizes restored and removed files and confirms with 이전 상태로 되돌리기.
- **Left out:** pages the write did not touch.

### 모습 (Looks)

Four steps in one place ("The look of a project"). Every picture is an example screen of a product (`docs/screens.md`, "Whole screens to start from") with the project's own values; no page of the project is run. Which of the five example screens is shown is chosen above the pictures and stays through the steps.

- **Leads:** every look a project can wear, each on the same example screen; the one the project has now says so. The small samples that dress no project stand apart below, with no button.
- **On press:** a picture shows that look **large**, with the look before and after it and 내 프로젝트에서 미리 보기.
- **Before saving:** the look of now beside the new one, that nothing is written yet, and what changes in each file; the differences below. 프로젝트에 저장 writes; 취소 goes back.
- **After saving:** what was done, the branch, and that it is not committed. 저장 전으로 되돌리기 calls `undo_write` through the change dialog, as long as it can be undone ("Writing"); the same button is at the entry in 활동.
- **Refused:** `page_by_hand` says why and what to write by hand, with no save button. `file_required` asks for the value file in its place. A stale or expired preview offers 다시 미리보기.
- **Already so:** the look is on and its files are current: nothing to save.

### 디자인 파일 위치 (Map)

- **Leads:** the project's `design-system.map.json` (its entries from `get_project`) as rows by kind (`tokens`, `components`, `lib`, `fonts`, `images`, `public`): the project's path and its 기준 위치 in the standard layout. A new map starts with an empty value row and an example destination. Mapping records positions without moving files. A one-line note per kind says what it is.
- **On a phone** a row's two paths stand under each other, each with its name.
- **On press:** rows are added, changed and removed on the screen; 저장, offered once something differs, calls `update_project_map` through the change dialog. After the write the layout is read again and 개요 shows it.
- **Empty:** a project with no map shows the kinds with no rows, and the note that a map is how a project whose values already live elsewhere is managed.
- **Refused:** a row with one of its two paths missing is said on the screen, before any preview.
- **Left out:** the map's JSON text.

### Figma 변수 (Figma)

- **Leads:** the project's values as Figma variables (`get_figma_variables`): one collection per group, each variable with its Figma name, type, and value or alias (PRD **Figma**).
- **On a phone** the type is left out.
- **On press:** 복사 copies them all as JSON, the form an agent writes from. The line beside 복사 says “Figma에 연결된 AI에게 이 값을 주세요”.
- **Empty:** a project with no values says so: with 값 추가 when it has a layout, with the ways in of 개요 when it has no design system.

### 프리셋 (Presets)

Not a screen of its own (ADR-008): its items are the cards of 부품, its name and version stand in 개요 (`list_presets`), and 전체 적용 is offered to a project with no design system ("개요"). A project that has one takes parts one at a time. While there is one preset it is not chosen; choosing between several comes with making them (issue #56).

### 활동 (Activity)

- **Leads:** a table of every preview and write since the program started (`list_activity`), of every linked project, newest first: time, operation, what it was asked to change, where it came from (the screen, or an agent), project and its state (previewed, written, expired, stale, refused).
- **On a phone** an entry is three lines: what was done and its state, what it changed, then the project, where it came from and the time.
- **On press:** an entry shows its diff in the right column, with a sentence on what its state means. A saved preset update or look offers 저장 전으로 되돌리기 here while it can be undone ("Writing"). The activity spans all projects during this run. A stale preview is 다시 미리보기 필요 and a completed save is 저장됨. An agent's preview is shown here as it is made; the person does not confirm an agent's write on the screen ("Writing").
- **Empty:** nothing previewed or written since the program started.
- **Left out:** anything from before the program started; the history of a project's files is in git.

### 설정 (Settings)

- **Leads:** AI use is optional. A short example explains that the same project operations are available in a new external AI conversation. The README explains the MCP connection. The tray and project menu report whether the program accepts requests, distinct from tool readiness and per-project setup. 도구 준비됨 describes installation and the skill. AI 연결됨 describes the project configuration. The tools are Claude Code and Codex, each found on this PC or not, with or without the program's skill (`get_ai_connection`). Registering them is AccountSwitch's (its issue #237): where something is missing the screen says so and, in the program's window, offers AccountSwitch 열기; it registers nothing itself.
- **Next:** each linked project, connected when the top of its repository names the program in `.mcp.json` and in `.codex/config.toml`; otherwise **이 프로젝트에 AI 연결**, which writes the two files through the change dialog (`connect_ai`), the same entries as the `mcp-in-project` skill writes, with the program's fixed address. What the files hold besides stays. A new conversation is needed afterwards.
- **In the program's window only** (in a browser one line says so): the version, the update, and **PC를 켤 때 같이 켜기**, off at first.
- **The update** says what the last look found and when it looked ("오늘 오후 2:05에 확인"). **업데이트 확인** stands beside it in every state but while it looks or fetches, and looks at once; a newer version is then fetched and offered as **지금 업데이트**, which ends the program and starts the new one. A version that the program put in place by itself is said beside the version ("0.19.0 · 오늘 오후 2:05에 스스로 업데이트했습니다"). A copy that is not installed says so, with no button. On macOS 업데이트 확인 asks Sparkle, which says the rest itself.
- **Left out:** registering the tools; the program's own settings folder.

### Flow

- 프로젝트 고르기 → a project → its 개요, or 프로젝트 연결 → the new project's 개요. 프로젝트 고르지 않음 → the catalogue.
- 개요 → 부품 and 값 by the cards, the groups and the tree; 코드에서 찾기, 디자인 파일 위치, Figma 변수 and 활동 by the rail.
- 개요 of a project with no design system → 넣을 값 고르기 → 코드에서 찾기 → 고른 값 N개 확인 → the change dialog (프로젝트에 저장) → 화면 비교 → 마치기 → 코드에서 찾기, with what was put in gone from it.
- 부품 → the change dialog → back to the same card, which shows the part as added or gone. 값 → 변경 N개 확인 → 저장 전 미리보기 → 프로젝트에 저장 → back to 값, with nothing left to write.
- Every action that writes → the change dialog → back to where it came from.
- No screen is a dead end: the tree and the rail stay, and every empty, error and read-only state names the action that leads on.

### Where each operation is used

| Operation | Screen |
|---|---|
| `list_projects` | 프로젝트 고르기 |
| `create_project` | 프로젝트 연결 |
| `get_project` | 개요, 디자인 파일 위치, 다시 보기 |
| `delete_project` | 프로젝트 고르기, the root-missing notice |
| `update_project_map` | 디자인 파일 위치 |
| `list_values` | 값 |
| `create_value` | 값 |
| `create_values_from_code` | 코드에서 찾기 |
| `undo_write` | 화면 비교, 개요, 모습, 활동 |
| `update_look` | 모습 |
| `update_value` | 값 and 부품, through 변경 |
| `delete_value` | 값 |
| `list_parts` | 부품 |
| `create_part` | 부품 |
| `delete_part` | 부품 |
| `list_presets` | 개요 |
| `get_preset` | 부품 |
| `create_design_system` | 개요 (프리셋 보기, 프리셋 적용, 빈 디자인 시스템 만들기) |
| `update_design_system` | 개요 (프리셋 새 버전 받기), and the next step when 부품 is refused with `older_version` |
| `list_code_values` | 코드에서 찾기, 값 tab; 개요 of a project with no design system |
| `list_code_parts` | 코드에서 찾기, 컴포넌트 tab |
| `get_figma_variables` | Figma 변수 |
| `get_ai_connection`, `connect_ai` | 설정 |
| `get_preview` | the change dialog and 활동: a file whose lines were left out |
| `list_activity` | 활동, the notice of an agent's change |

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

- The program is installed as an app on Windows and on macOS and opened like any other app. How it is packed, how it reaches the team's PCs, how it updates itself and how it is signed: ADR-006.
- The program has a window of its own and an icon in the tray (on macOS the menu bar). Closing the window keeps the program and its server running, so agents still reach it; the first time, a notice says so. The tray menu on Windows follows AccountSwitch's, in this order: **Design System 열기** (bold), 설정; **Windows 시작 시 실행**, ticked when on, the same setting as 설정's switch; the update; the AI connection's state, dimmed, asked of the server each time the menu opens; **종료**. On macOS: open, 설정, `업데이트 확인`, the AI connection's state and 끝내기. 종료 and 끝내기 end the program and its server; calls that have begun are finished first, for up to 10 seconds, and a write for up to 2 minutes, far longer than any takes: a server that has not ended by then hangs, and is ended by force.
- **The update in the tray** on Windows can always be pressed, except while it looks or fetches: `업데이트 확인` before the first look, `업데이트 확인 (지금 <version>)` when nothing newer was found and `업데이트 확인 실패 · 다시 시도` when the look failed, each of which looks again at once; `업데이트 확인 중…` and `업데이트 내려받는 중 (<version>)…`, dimmed; `재시작하여 업데이트 (<version>)` once it is fetched, which ends the program and starts the new one, with a notice as it becomes ready ("<version> 버전을 설치할 수 있습니다. 종료하면 적용됩니다."). A fetched version is also put in place when the program ends. A copy that is not installed shows `업데이트 없음 (설치본 아님)`, dimmed. Besides a press, the program looks a minute after it starts and every six hours, also while a fetched version waits: a still newer one takes its place, with a notice of its own, so that one restart is enough for the latest. Until that one is here the waiting version stays ready, and it stays so when the look finds nothing newer or the download breaks off, with nothing said.
- **On Windows the program updates itself while nobody uses it** (the user's decision, issue #576): a fetched version is put in place without a press, and the program comes back in the tray, with no window and no notice; the window then opens on the page it had, and the activity list starts anew, as at any start. It looks once a minute and does so only when all of this holds:
  - Its window is hidden, so that only the tray icon shows. A minimised window is an open one.
  - No call has run for 10 minutes (`GET /api/v1/quiet`). Being connected does not count, since sessions stay connected for days. A session that works calls again sooner: of 8,094 pauses between two calls of one turn, 51 were longer. A preview is held as long, so none that can still be written is lost.
  - No write waits for 저장 전으로 되돌리기, which the end of the program would take away. A write waits for 24 hours at most ("Writing").
  - The page holds nothing unsaved: a changed value of a project, text in a value's field, a choice in 코드에서 찾기, a row in 디자인 파일 위치, an open dialog. What was put back as it was is none, and neither is a value changed with no project open: it has nowhere to be saved, and stays through an update. The page tells the window. While the list of projects cannot be read, the changed values of any project count. Changed values are still there when the program starts again, so the window keeps that word in `desktop.json`, for a program that starts in the tray and has no page; the rest ends with the page. Without any word it does not update.
  - The server is asked last, right before it ends; a call that comes in then is answered first. Once it has ended the window is looked at again: opened by then, it keeps the program as it is, and the server comes back. The server comes back too when anything goes wrong after its end, and is started again once a minute until it runs. When another program has taken its port meanwhile, a page that is open moves to the new address.
  - It has not tried this version before. One that could not be put in place leaves the older one running, and waits for a press or for 종료.
- **The tray icon** on Windows is the program's icon at the size the display scale asks for (16, 20, 24 or 32 pixels), chosen again when Windows' settings change. AccountSwitch also has one drawing for a light and one for a dark taskbar; this program has no such pair yet.
- **While nobody sees the window** on Windows, in the tray or minimised, its page is not drawn and gives memory back to the system, once right away and once more after four and a half minutes, when the browser has tidied up (issue #576). The page itself runs on: what was typed stays, and what an agent changes meanwhile is there when the window comes back.
- **Half an hour after the window was closed into the tray**, on Windows, the browser that draws its page ends, and most of the program's memory with it (issue #612). The server and the tray icon run on, so agents and the update notice nothing. A minimised window keeps its page, as an open one does.
  - It ends only when the page holds nothing unsaved, by the page's own word, the one that also holds an update back; a page that has not said so, or does not answer within three seconds, keeps it. It is asked again every minute. A browser that hangs as it ends is killed after three seconds, since the window waits for it.
  - The next opening starts the browser again and reads the page anew, at the address it had and as large as it was: the same project, the same screen, the same search words. Until something of the page is drawn, here and at the first opening, the window says `Design System을 여는 중입니다…`; a page that does not say so is shown after three seconds. What only the page knew is gone: how far it was scrolled, what was chosen for the right column, the marks on what changed elsewhere, 화면 비교 and the 저장 전으로 되돌리기 of 개요; 활동 still offers both.
- **When the server or the browser ends by itself**, on Windows, the window comes back to the same page of the same project.
  - The server is started again, up to three times until the program is restarted. A page that is open stays, with what was typed in it, and reads everything again; one that was not there yet is opened at its address (issue #619).
  - A browser that dies, whole or only the part that draws the page, is started again and reads the page anew, at the address it had (issue #621). In the tray the next opening does it.
  - What was typed or chosen goes with a page that dies; changed values are kept, except those of the last seconds. When the page had said that it held something of the first kind, or changed values are not there any more, a line above the page says so until it is pressed: `화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.` When the window does not know of a loss it says nothing.
  - A browser that dies a fourth time, each within a minute of the one before, is not started again. The window then says that the person can close and open it, or else restart the PC, and that what was saved in the project is still there. Opening the window again tries once more.
- **PC를 켤 때 같이 켜기**, in 설정 (on Windows also the tray's Windows 시작 시 실행), is off until the person turns it on, as in AccountSwitch: an entry of the person's Run key on Windows, a login item on macOS. Started so, the program waits in the tray without a window. Removing the program removes the entry on Windows; on macOS a login item of an app moved to the bin no longer starts.
- Only one copy of the program runs on a PC; opening it again brings the running one to the front, and a start with the computer while it runs does nothing. So it is too while a fetched version waits: on Windows that is put in place when the running copy ends, or by a start with no copy running, and a start never closes one that runs. On Windows a program opened while it ends, or while a newer version is put in place, opens as soon as that is done.
- It needs git on the PC, and says so when git is missing (`git_missing`).
- When the program's port (ADR-004) is taken by another program, the screen still opens and says that AI access is off and why; the API and tools cannot be reached until the port is free and the program is restarted.
- When the program is not running, the tools cannot be reached; the `design-system` skill then has Claude ask the person to open it.
