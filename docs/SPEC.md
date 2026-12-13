# design-system specification

How the program behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders on this PC, is ADR-003; how Claude controls it is ADR-004. The screens are not specified here yet: they are planned after their references are agreed (issue #46). Whatever a screen does, it does through the API below.

## Projects

- A project is one part of a git repository's working folder on this PC that a person links to the program (`create_project`): the folder where that part's design system lives, called the project's root below. The program keeps the list of linked folders in its own settings on this PC, never in a repository.
- Which folder is the root:
  - Given a repository's top folder with a `structure.json` (code-manager's list of parts), the root is the one part whose `template` is `web`; when several are, `create_project` asks for one of them (`part`) and refuses without it (`part_required`, listing them). With no such part, the root is the top folder.
  - Given a folder inside a repository (a part's folder, such as `web/`), that folder is the root.
  - Without a `structure.json`, the root is the folder given.
- Every path below (`src/tokens/`, `design-system.json`, `design-system.map.json`, `tsconfig.json`) is from the project's root. The branch, the uncommitted changes and the files git tracks are those of the repository that holds the root. Two parts of one repository are two projects.
- A project's design system is its **values** and its **parts**:
  - A value is a CSS custom property (`--name: value;`) declared in one of the project's value files. Its name is its role. Its group is the first word of its name that names one (`color`, `type` or `font`, `space`, `radius`, `line`), else the form of its value (a colour, a length), else `other`. A value may be a literal or a reference to another value (`var(--other)`). A value declared again under another selector than `:root` (a theme) is listed with each theme's value; `update_value` changes the `:root` one unless it is given `theme`.
  - A part is a folder of the project's parts folder. It uses the values its files name with `var(--…)`. A page uses a part when a file of the project outside the parts folder imports from it.
- Where the values and parts are depends on how the project is laid out:

| Layout | Values | Parts | Fonts |
|---|---|---|---|
| The code-manager web template | `src/tokens/tokens.css`, mirrored in `src/tokens/tokens.ts` | `src/components/<name>/` | `public/fonts/` |
| Any other, with a map | the files the project's `design-system.map.json` names under `tokens` | the folders it names under `components` | the folders it names under `fonts` |
| Any other, without a map | none: the project is read-only until it gets a map or a design system | none | none |

- The layout is read from the folder each time: a `design-system.map.json` at the root wins; else `src/tokens/tokens.css` means the web template; else the project has no design system the program can change.
- `design-system.map.json` is the mapping file of code-manager's `design-system` command: it names which of a project's files and folders are its values, parts and fonts, so the same file also lets the project serve as a source for that command. The program never guesses a layout; a map is written once with the person, shown as a diff before it is written like any other change.
- In the web template, a value written into `tokens.css` is written into `tokens.ts` in the same change, so that the project's `tokens.test.ts` keeps passing. A project without a `tsconfig.json` gets no `tokens.ts`.
- Values written in other forms (Tailwind settings, SCSS variables, theme objects in code) are found by `list_code_values` but not changed: issue #54.
- `design-system.json` at a project's root records what came from a preset, in the format code-manager's `design-system add` writes (the source and its commit, the mapping, and each file's origin and SHA-256). The program and that command read and write the same file and keep each other's records.

## Presets

- A preset is a named set of values, parts and fonts a project can take, laid out as a source for code-manager's `design-system` command: a folder with a `design-system.map.json`.
- The presets are inside the program and are installed with it. The first preset is this repository's own: its values (`src/tokens/`), the UI, drawing and layout systems and the page templates (`src/lib/`), and its fonts (`public/fonts/`).
- A preset's version is the commit of the repository it was built from. A part taken from a preset is recorded in the project's `design-system.json` with that version and each file's hash, so a later version can tell which files the project has changed since.
- Making a new preset, sharing it between PCs, and bringing a preset's newer version into a project are not specified: issue #56.

## Watching projects

- Every API operation reads the project's files from disk when it is called; nothing is answered from a copy that can be stale.
- While the program runs, it watches each linked project's value files, parts folder, `design-system.json`, `design-system.map.json` and the checked-out branch. A change from anywhere (a hand edit, `git pull`, a branch switch, an agent) shows on the screen within 2 seconds.
- A root that is gone, or no longer inside a git repository, stays in the list marked as missing until it returns or is unlinked.

## Writing

- The program writes only inside a linked project's root, and only into the places its layout names, `design-system.json` and `design-system.map.json`. It never writes outside the root, not even elsewhere in the same repository.
- **Every write is shown before it is written.** Each operation that writes into a project's folder runs in two steps:
  1. With `dry_run: true` it returns the change as a diff, the branch it would be written on, whether those files have changes not yet committed, and a `preview` id. Nothing is written.
  2. Called again with that `preview` id and the same input, it writes exactly that diff. Without a `preview` id it refuses (`preview_required`). When any file of the diff has changed since the preview, it refuses (`preview_stale`) and writes nothing.
- The screen shows the diff of step 1 and writes on the person's confirmation. An agent shows it in the conversation before step 2 (the skill, ADR-004). The person's own permission mode in Claude Code or Codex decides whether the agent waits for a yes; the program does not.
- A write changes all its files or none.
- Writes to one project run one at a time, whether they come from the screen or an agent.
- The program writes into the folder on the branch that is checked out. It does not create branches, commit, push or open pull requests: the person or the agent does that, choosing for each change between a branch with a pull request and a direct edit. Whether the program should do it itself: issue #55.
- Uncommitted changes in the project do not stop a write; the preview says which of the files to be written have them.
- The program keeps no undo of its own: a written change is undone with git.

## Building a design system back from code

- `list_code_values` reads the files git tracks under the project's root, outside its value files, and lists the literal colours (hex, `rgb()`, `hsl()`), type sizes (`font-size`, `fontSize`) and spacings (`margin`, `padding`, `gap`) in CSS, SCSS, HTML and in style attributes and style objects of JavaScript and TypeScript files. Each literal comes with where it is used and how often.
- `list_code_parts` lists the components defined in the project's code outside its parts folder (React function components exported from `.tsx` and `.jsx` files), each with the files that use it.
- What belongs in the design system is chosen by a person or an agent, then written with `create_value`. Turning scattered code into a part is the agent's work in the project's code; the part then shows in `list_parts`.
- A project with neither a map nor the web template's places first gets them with `create_design_system`: with a `preset`, filled with that preset; without one, empty, ready for `create_value`. A project whose values already live elsewhere gets a map instead (`update_project_map`), so that nothing is declared twice.

## Figma

- `get_figma_variables` returns a project's values as Figma variables: one collection per group, the names with `/` between words, colours and numbers typed as Figma types, and references kept as aliases.
- The program does not connect to Figma and records no Figma file. An agent writes the variables into the project's Figma file with its own Figma connection, and finds the file from the person or the project's own notes.
- Only code to Figma is specified. Whether a change made in Figma also comes back to the code, and whether the program records each project's Figma file: issue #57.

## API and MCP tools

The program's screen and its MCP server use the same API (ADR-004). Each MCP tool wraps one API operation of the same name. `project` is a linked project's id, `preset` a preset's id. Every operation that writes into a project's folder takes `dry_run` and `preview` ("Writing").

| Tool | What it does | Writes |
|---|---|---|
| `list_projects` | the linked projects: id, name, folder, layout, branch, and whether the folder is missing | no |
| `create_project` | links a project (`path`, and `part` when the repository has several web parts) and reads its design system | the program's own list only |
| `get_project` | a project's design system at a glance: its layout, values by group, parts, and the preset and version they came from | no |
| `delete_project` | unlinks a project; nothing in its folder changes | the program's own list only |
| `update_project_map` | writes or changes the project's `design-system.map.json` (`tokens`, `components`, `fonts`) | `design-system.map.json` |
| `list_values` | a project's values, by group, with their roles and where each is declared | no |
| `create_value` | adds a value (`name`, `value`, `group`) | value files |
| `update_value` | changes a value (`name`, `value`, `theme` if not `:root`): the point colour, a type size, a spacing, a margin | value files |
| `delete_value` | removes a value nothing uses; refuses when a part or another value uses it, and lists them | value files |
| `list_parts` | a project's parts, with the values each uses and the pages that use it | no |
| `create_part` | adds a part from a preset (`preset`, `part`), with the values and fonts it needs that the project lacks | parts folder, value files, fonts folder, `design-system.json` |
| `delete_part` | removes a part no page uses; refuses when one does, and lists them | parts folder, `design-system.json` |
| `list_presets` | the presets: id, name, version, how many values and parts | no |
| `get_preset` | a preset's values and parts | no |
| `create_design_system` | gives a project with no design system the web template's places, filled with a whole preset (`preset`) or empty without one | value files, parts folder, fonts folder, `design-system.json` |
| `list_code_values` | the literal values in a project's code ("Building a design system back from code") | no |
| `list_code_parts` | the components in a project's code outside its parts folder | no |
| `get_figma_variables` | a project's values as Figma variables ("Figma") | no |

- A tool that reads is marked `readOnlyHint: true`; a tool that writes is marked `destructiveHint: true`.
- A tool's description says what it reads or changes and which tool to call before it: `list_projects` before any tool that takes `project`, `list_presets` before any that takes `preset`.

## Errors and limits

Every error is returned as a code, a sentence that says what happened, and the operation to call next where there is one.

| Code | When | Next |
|---|---|---|
| `project_not_found` | the `project` id is not linked | `list_projects` |
| `folder_missing` | the project's folder is gone | `list_projects`, `delete_project` |
| `not_a_repository` | the folder given to `create_project`, or a linked folder, is not inside a git working folder | |
| `part_required` | `create_project` is given a repository whose `structure.json` names several web parts and no `part`; the message lists them | `create_project` with `part` |
| `already_linked` | `create_project` is given a folder that is already linked | `list_projects` |
| `no_layout` | a write other than `create_design_system` or `update_project_map` is asked of a project with neither a map nor the web template's places | `update_project_map`, `create_design_system` |
| `unreadable_file` | a value file or the map cannot be parsed; the message names the file and line | |
| `value_not_found`, `part_not_found`, `preset_not_found` | the name or id does not exist | the matching `list_` operation |
| `value_exists`, `part_exists` | `create_value` or `create_part` is given a name the project already has | `update_value`, `list_parts` |
| `invalid_value` | a value does not fit its group (a colour that is not a colour, a size without a unit) | |
| `in_use` | `delete_value` or `delete_part` is refused; the message lists what uses it | |
| `has_design_system` | `create_design_system` is given a project that has a map or the web template's places | `create_part` |
| `preview_required` | a write came without a `preview` id | the same operation with `dry_run` |
| `preview_stale` | a file of the diff changed after the preview | the same operation with `dry_run` |

- Only one copy of the program runs on a PC; opening it again brings the running one to the front.
- When port 47180 is taken by another program, the screen still opens and says that AI access is off and why; the API and tools cannot be reached until the port is free and the program is restarted.
- When the program is not running, the tools cannot be reached (ADR-004).
- `list_code_values` and `list_code_parts` skip files larger than 1 MB and list them as skipped.
- The program does not limit how many projects are linked.
