# design-system specification

How the program behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders on this PC, is ADR-003; how Claude controls it is ADR-004. The screens are not specified here yet: they are planned after their references are agreed (issue #46). Whatever a screen does, it does through the API below.

## Projects

- A project is one part of a git repository's working folder on this PC that a person links to the program (`create_project`): the folder where that part's design system lives, called the project's root below. The program keeps the list of linked roots in its own settings on this PC, never in a repository.
- Which folder is the root:
  - Given a repository's top folder with a `structure.json` (code-manager's list of parts), the root is the one part whose `template` is `web`; when several are, `create_project` asks for one of them (`part`) and refuses without it (`part_required`, listing them). With no such part, the root is the top folder.
  - Given a folder inside a repository (a part's folder, such as `web/`), that folder is the root.
  - Without a `structure.json`, the root is the folder given.
- Every path below (`src/tokens/`, `design-system.json`, `design-system.map.json`, `tsconfig.json`) is from the project's root. The branch, the uncommitted changes and the files git tracks are those of the repository that holds the root. Two parts of one repository are two projects; one root is linked once.

### Values and parts

- A project's design system is its **values**, its **parts** and its **fonts**.
- A value is a CSS custom property (`--name: value;`) declared in one of the project's value files. Value files are read with the local files they `@import`, which are value files too.
  - Its name is its role. The program gives a name no meaning beyond its group: which value is a project's point colour is what the project's own names say.
  - Its group is the first word of its name that names one (`color`, `type` or `font`, `space`, `radius`, `line`), else the form of its value (a colour, a length), else `other`.
  - A value is a literal or a reference to another value (`var(--other)`). `update_value` writes what it is given at the declaration it names: changing a reference to a literal, or a literal to a reference, is the caller's choice. The preview lists every value and part that changes with it, through references.
  - A value declared again under a selector other than `:root` (a theme) is listed with each theme's value. `update_value` changes the `:root` declaration unless it is given `theme`; the other themes are left as they are.
- A part is a folder of the project's parts: in the web template, a folder of `src/components/`, or of `src/lib/` that `design-system.json` records as brought from a preset; in a mapped project, one destination folder under the map's `components` or `lib`, with every file and folder the map sends to it (so `name.ts` and `name.css` mapped to one folder are one part). It uses the values its files name with `var(--…)`. A part is used when a file of the project outside it imports from it, whether a page or another part.

### Layouts

Where the values, parts and fonts are depends on how the project is laid out. The layout is read from the folder each time, in this order:

| Layout | Told by | Values | Parts | Fonts |
|---|---|---|---|---|
| Mapped | a `design-system.map.json` at the root | the CSS files among what it names under `tokens` | what it names under `components` and `lib` | what it names under `fonts` |
| The code-manager web template | `src/tokens/tokens.css` | `src/tokens/tokens.css` and what it imports | `src/components/<name>/`, and the `src/lib/` folders brought from a preset | `public/fonts/` |
| None | neither | none: the project is read-only until it gets a map or a design system | none | none |

- `design-system.map.json` is the mapping file of code-manager's `design-system` command: it names which of a project's files and folders are its values (`tokens`), parts (`components`, `lib`), fonts (`fonts`) and the files a page loads as they are (`images`, `public`), so the same file also lets the project serve as a source for that command. The program never guesses a layout; a map is written with the person (`update_project_map`), shown before it is written like any other change.
- A web-template project whose `tokens.css` still begins with the template's line `Design system: not set` has placeholder values only: it counts as having no design system, and `create_design_system` replaces the placeholders.
- Values written in other forms (Tailwind settings, SCSS variables, theme objects in code) are found by `list_code_values` but not changed: issue #54.

### The `tokens.ts` mirror

- When the project has a `src/tokens/tokens.ts` in the web template's shape (an exported `tokens` object of values), a value written into the CSS is written into it in the same change, so that the project's `tokens.test.ts` keeps passing. Any other `tokens.ts` is left alone.
- The key of a value is its name without `--`: the first word and the second as nested keys, the remaining words joined in camelCase (`--type-body-font-size` is `type.body.fontSize`, `--space-8` is `space['8']`). A length in `px` is written as a number; a reference is written as the literal it resolves to.
- `create_design_system` writes `tokens.ts` only when the project has a `tsconfig.json`.

### Where a new value goes

- In the web template, into `src/tokens/tokens.css`.
- In a mapped project with one value file, into it; with several, into the file given as `file`, and `create_value` refuses without it (`file_required`, listing them).

### `design-system.json`

- `design-system.json` at a project's root records what came from a preset, in the format code-manager's `design-system add` writes (the source and its commit, the mapping, and each file's origin and SHA-256). The program and that command read and write the same file and keep each other's records.

## Presets

- A preset is a named set of values, parts and fonts a project can take, laid out as a source for code-manager's `design-system` command: a folder with a `design-system.map.json`.
- The presets are inside the program and installed with it (ADR-003). The first preset is this repository's own: its values (`src/tokens/`), the UI, drawing and layout systems and the page templates (`src/lib/`), and its fonts (`public/fonts/`).
- A preset's version is the commit of the repository it was built from. What a project takes from a preset is recorded in its `design-system.json` with that version and each file's hash, so that a later version can tell which files the project has changed since.
- `create_part` brings the part with what it needs and the project lacks: the parts it imports, the values it uses, the values those refer to, and the fonts and images they name, each followed to the end. `create_design_system` brings everything the preset's map names, as code-manager's `design-system add` does. A value the project already has under the same name is kept as the project's and listed in the preview when its content differs from the preset's.
- Making a new preset, sharing it between PCs, and bringing a preset's newer version into a project are not specified: issue #56.

## Watching projects

- Every API operation reads the project's files from disk when it is called; nothing is answered from a copy that can be stale.
- While the program runs, it watches each linked project's value files, parts, `design-system.json`, `design-system.map.json` and the checked-out branch. A change from anywhere (a hand edit, `git pull`, a branch switch, an agent) shows on the screen within 2 seconds.
- A root that is gone, or no longer inside a git repository, stays in the list marked as missing until it returns or is unlinked.

## Writing

- The program writes only inside a linked project's root, and only into the places its layout names, `design-system.json` and `design-system.map.json`. It never writes outside the root, not even elsewhere in the same repository.
- **Every write is shown before it is written.** Each operation that writes into a project's root runs in two steps:
  1. With `dry_run: true` it returns the change as a diff, the branch it would be written on, which of those files have changes not yet committed, and a `preview` id. Nothing is written.
  2. Called again with that `preview` id and the same input, it writes exactly that diff.
- A write refuses, and writes nothing:
  - without a `preview` id (`preview_required`);
  - with a `preview` id the program does not hold, or one made for other input (`preview_unknown`);
  - when any file of the diff changed after the preview (`preview_stale`).
- A preview is held in memory until it is written, for 10 minutes, or until the program closes, whichever comes first. Several previews of the same files may be held; once one is written, the others become stale.
- **Every preview and every write is shown on the program's screen** as it happens, with its diff and where it came from (the screen or an agent), whoever made it. The screen writes on the person's confirmation. An agent shows the diff in the conversation before the second step (the `design-system` skill, ADR-004). Whether the agent waits for the person's yes is the person's own permission mode in Claude Code or Codex; the program does not wait for a yes on an agent's write.
- A write changes all its files or none.
- Writes to one project run one at a time, whether they come from the screen or an agent.
- The program writes into the folder on the branch that is checked out. It does not create branches, commit, push or open pull requests: the person or the agent does that, in the way chosen for that change (ADR-003). Whether the program should do it itself: issue #55.
- Uncommitted changes in the project do not stop a write; the preview says which of the files to be written have them.
- The program keeps no undo of its own: a written change is undone with git.

## Building a design system back from code

- `list_code_values` reads the files git tracks under the project's root, outside its value files, and lists the literal colours (hex, `rgb()`, `hsl()` and CSS colour names), type sizes (`font-size`, `fontSize`, and the size in a `font` shorthand) and spacings (`margin`, `padding`, `gap`) in CSS, SCSS, HTML and in style attributes and style objects of JavaScript and TypeScript files. Literals that are the same colour or size written differently (`#fff`, `#ffffff`, `rgb(255 255 255)`) are one entry. Each entry comes with where it is used and how often.
- `list_code_parts` lists the components defined in the project's code outside its parts (React function components exported from `.tsx` and `.jsx` files), each with the files that use it.
- What belongs in the design system is chosen by a person or an agent, then written with `create_value`. Turning scattered code into a part is the agent's work in the project's code; the part then shows in `list_parts`.
- A project with no design system first gets one with `create_design_system`: the web template's places, filled with a `preset`, or empty without one and ready for `create_value`. A project whose values already live elsewhere gets a map instead (`update_project_map`), so that nothing is declared twice.

## Figma

- `get_figma_variables` returns a project's values as Figma variables: one collection per group, the names with `/` between words, colours and numbers typed as Figma types, and references kept as aliases.
- The program does not connect to Figma and records no Figma file. An agent writes the variables into the project's Figma file with its own Figma connection, and finds the file from the person or the project's own notes.
- Only code to Figma is specified. Whether a change made in Figma also comes back to the code, and whether the program records each project's Figma file: issue #57.

## API and MCP tools

The program's screen and its MCP server use the same API, served on this PC only (ADR-004 names the address and port). Each MCP tool wraps one API operation of the same name. `project` is a linked project's id, `preset` a preset's id. Every operation that writes into a project's root takes `dry_run` and `preview` ("Writing").

| Tool | What it does | Writes |
|---|---|---|
| `list_projects` | the linked projects: id, name, root, layout, branch, and whether the root is missing | no |
| `create_project` | links a project (`path`, and `part` when the repository has several web parts) and reads its design system | the program's own list only |
| `get_project` | a project's design system at a glance: its layout, values by group, parts, fonts, and the preset and version they came from | no |
| `delete_project` | unlinks a project; nothing in its root changes | the program's own list only |
| `update_project_map` | writes or changes the project's `design-system.map.json`, in code-manager's format | `design-system.map.json` |
| `list_values` | a project's values, by group, with their roles, themes, references and where each is declared | no |
| `create_value` | adds a value (`name`, `value`, `group`, and `file` where "Where a new value goes" asks for it) | value files |
| `update_value` | changes a value (`name`, `value`, and `theme` when not `:root`) | value files |
| `delete_value` | removes a value nothing under the root uses; refuses when any file or another value uses it, and lists them | value files |
| `list_parts` | a project's parts, with the values each uses and the files that use it | no |
| `create_part` | adds a part from a preset (`preset`, `part`), with what it needs ("Presets") | parts, value files, fonts, `design-system.json` |
| `delete_part` | removes a part nothing uses; refuses when a page or another part does, and lists them | parts, `design-system.json` |
| `list_presets` | the presets: id, name, version, how many values and parts | no |
| `get_preset` | a preset's values and parts | no |
| `create_design_system` | gives a project with no design system the web template's places, filled with a whole preset (`preset`) or empty without one | value files, parts, fonts, `design-system.json` |
| `list_code_values` | the literal values in a project's code ("Building a design system back from code") | no |
| `list_code_parts` | the components in a project's code outside its parts | no |
| `get_figma_variables` | a project's values as Figma variables ("Figma") | no |

- A tool that reads is marked `readOnlyHint: true`; a tool that writes is marked `destructiveHint: true`.
- A tool's description says what it reads or changes and which tool to call before it: `list_projects` before any tool that takes `project`, `list_presets` before any that takes `preset`, and the same tool with `dry_run` before a write.

## Errors and limits

Every error is returned as a code, a sentence that says what happened, and the operation to call next where there is one.

| Code | When | Next |
|---|---|---|
| `project_not_found` | the `project` id is not linked | `list_projects` |
| `root_missing` | the project's root is gone | `list_projects`, `delete_project` |
| `not_a_repository` | the folder given to `create_project`, or a linked root, is not inside a git working folder | |
| `part_required` | `create_project` is given a repository whose `structure.json` names several web parts and no `part`; the message lists them | `create_project` with `part` |
| `already_linked` | `create_project` is given a root that is already linked | `list_projects` |
| `no_layout` | a write other than `create_design_system` or `update_project_map` is asked of a project with no layout | `update_project_map`, `create_design_system` |
| `file_required` | `create_value` in a mapped project with several value files, without `file`; the message lists them | `create_value` with `file` |
| `unreadable_file` | a value file or the map cannot be parsed; the message names the file and line | |
| `value_not_found`, `part_not_found`, `preset_not_found` | the name or id does not exist | the matching `list_` operation |
| `value_exists`, `part_exists` | `create_value` or `create_part` is given a name the project already has | `update_value`, `list_parts` |
| `invalid_value` | a value does not fit its group (a colour that is not a colour, a size without a unit) | |
| `in_use` | `delete_value` or `delete_part` is refused; the message lists what uses it | |
| `has_design_system` | `create_design_system` is given a project that has a design system ("Layouts") | `create_part` |
| `preview_required` | a write came without a `preview` id | the same operation with `dry_run` |
| `preview_unknown` | the `preview` id is not held, or was made for other input | the same operation with `dry_run` |
| `preview_stale` | a file of the diff changed after the preview | the same operation with `dry_run` |

- Only one copy of the program runs on a PC; opening it again brings the running one to the front.
- When the program's port (ADR-004) is taken by another program, the screen still opens and says that AI access is off and why; the API and tools cannot be reached until the port is free and the program is restarted.
- When the program is not running, the tools cannot be reached; the `design-system` skill then has Claude ask the person to open it.
- `list_code_values` and `list_code_parts` skip files larger than 1 MB and list them as skipped.
- The program does not limit how many projects are linked.
