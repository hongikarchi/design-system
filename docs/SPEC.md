# design-system specification

How the program behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders on this PC, is ADR-003; how Claude controls it is ADR-004. Which PRD Success item each section serves, and the milestone and issue that build it, is `docs/PLAN.md`, "Milestones". Whatever a screen reads or changes, it does through the API below ("Screens").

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
- A web-template project whose `tokens.css` still begins with the template's line `Design system: not set` has placeholder values only: it counts as having no design system: writes other than `create_design_system` and `update_project_map` are refused as for a project with no layout (`no_layout`), and `create_design_system` replaces the placeholders.
- Values written in other forms (Tailwind settings, SCSS variables, theme objects in code) are found by `list_code_values` but not changed: issue #54.

### The `tokens.ts` mirror

- When the project has a `src/tokens/tokens.ts` in the web template's shape (an exported `tokens` object of values), a value written into the CSS is written into it in the same change, so that the project's `tokens.test.ts` keeps passing. Any other `tokens.ts` is left alone.
- The key of a value is its name without `--`: the first word and the second as nested keys, the remaining words joined in camelCase (`--type-body-font-size` is `type.body.fontSize`, `--space-8` is `space['8']`). A length in `px` is written as a number; a reference is written as the literal it resolves to.
- `create_design_system` writes `tokens.ts` only when the project has a `tsconfig.json`.

### Where a new value goes

- In the web template, into `src/tokens/tokens.css`.
- In a mapped project with one value file, into it; with several, into the file given as `file`, and `create_value` refuses without it (`file_required`, listing them).

### `design-system.json`

- `design-system.json` at a project's root records what came from a preset, in the format code-manager's `design-system add` writes (the source and its commit, the mapping, and each file's origin and SHA-256). The program and that command read and write the same file and keep each other's records: `create_part` adds the part's entries to the recorded mapping as well as its files, so that the command's `update` knows them.

## Presets

- A preset is a named set of values, parts and fonts a project can take, laid out as a source for code-manager's `design-system` command: a folder with a `design-system.map.json`.
- The presets are inside the program and installed with it (ADR-003). The first preset is this repository's own: its values (`src/tokens/`), the UI, drawing and layout systems and the page templates (`src/lib/`), the React components of its parts (`src/components/`, ADR-005), and its fonts (`public/fonts/`).
- A preset's version is the commit of the repository it was built from. What a project takes from a preset is recorded in its `design-system.json` with that version and each file's hash, so that a later version can tell which files the project has changed since.
- `create_part` brings the part with what it needs and the project lacks: the parts it imports, the values it uses, the values those refer to, and the fonts and images they name, each followed to the end. `create_design_system` brings everything the preset's map names, as code-manager's `design-system add` does. A value the project already has under the same name is kept as the project's and listed in the preview when its content differs from the preset's.
- A preset's parts are what its map names under `components` and `lib` ("Values and parts"). In the first preset these are one part per React component (`src/components/<name>/`, ADR-005) and the four systems of `src/lib/` (`ui`, `drawing`, `layout`, `templates`), which are taken whole. A preset may also carry its catalogue (the first preset's `src/lib/catalog/catalog.json`): per item, its system, its kind, its variants and its markup. `get_preset` returns it with the parts, and says for each item which part brings it: its own component, or the system it belongs to.
- Making a new preset, sharing it between PCs, and bringing a preset's newer version into a project are not specified: issue #56.

## Watching projects

- Every API operation reads the project's files from disk when it is called; nothing is answered from a copy that can be stale.
- While the program runs, it watches each linked project's value files, parts, `design-system.json`, `design-system.map.json` and the checked-out branch. A change from anywhere (a hand edit, `git pull`, a branch switch, an agent) shows on the screen within 2 seconds: the program tells the screen through its event stream ("API and MCP tools"), and the screen reads again.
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
- Every preview and write since the program started is kept in memory with its diff, its source and its state (previewed, written, expired, stale, refused) until the program closes, for `list_activity`; an expired preview's diff can be read there but not written.
- **Every preview and every write is shown on the program's screen** as it happens, with its diff and where it came from (the screen or an agent), whoever made it. The screen writes on the person's confirmation. An agent shows the diff in the conversation before the second step (the `design-system` skill, ADR-004). Whether the agent waits for the person's yes is the person's own permission mode in Claude Code or Codex; the program does not wait for a yes on an agent's write.
- A write changes all its files or none.
- Writes to one project run one at a time, whether they come from the screen or an agent; a write that comes while another is running waits for it.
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
| `get_project` | a project's design system at a glance: its layout, values by group, parts, fonts, the preset and version they came from, and the entries of its `design-system.map.json` when it has one | no |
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
| `list_activity` | the previews and writes since the program started, newest first, each with its project, operation, source (the screen or an agent), state and diff ("Writing"); `project` narrows it to one project | no |

- Besides the operations, the API serves the screen one event stream, which no MCP tool wraps: a project's watched files or branch changed, a preview was made, a write was done, each with its project and source. An agent learns the same by reading again and from `list_activity`.
- A tool that reads is marked `readOnlyHint: true`; a tool that writes is marked `destructiveHint: true`.
- A tool's description says what it reads or changes and which tool to call before it: `list_projects` before any tool that takes `project`, `list_presets` before any that takes `preset`, and the same tool with `dry_run` before a write.

## Screens

The program has one window. Every action on a screen that reads or changes a project, a preset or the activity is one of the operations of "API and MCP tools", and every operation is reachable from a screen (the table at the end of this section); what the screen learns of changes comes from the API's event stream. Moving between screens, searching, filtering, sorting and copying are the screen's own. How the screens look and which parts each is made of is `docs/DESIGN.md`, "The program's screens". The words the screens say are Korean; the Korean names below are the screens' titles.

Each screen is described by what leads (the one thing seen first), what comes next, the small print, what a press does, its states and what it leaves out (the per-screen form of `docs/layout.md`, "Planning a screen before building it").

### The frame

- A side column, a top bar and the screen. The side column lists the linked projects (a missing root is marked), then 프리셋 (Presets) and 활동 (Activity). Under the open project it lists that project's screens: 개요 (Overview), 값 (Values), 부품 (Parts), 코드에서 찾기 (From code), 대응 파일 (Map) and Figma 변수 (Figma).
- The top bar names the open project and shows its root, its layout and its checked-out branch. It also shows whether AI access is on; when the port is taken it says that AI access is off and why ("Installing and running").
- The program opens on the project that was open last, or on 프로젝트 (Projects) when none is linked or that one is unlinked.
- A project's screens show what is on disk: a change from anywhere shows within 2 seconds ("Watching projects"), and the rows changed by anything other than this screen's own write are marked as changed until the person leaves the screen. A branch switch updates the top bar the same way.
- When an agent makes a preview or a write (the event stream), a short notice names the project and the operation; pressing it opens that entry's diff in 활동.

### States every screen shares

| State | What shows |
|---|---|
| Loading | the screen shows that it is loading in the places the answer will fill; nothing is called empty before the answer comes |
| Empty | a sentence that says what is missing and the one action that fills it; each screen below names it |
| Error | the error's sentence where it happened, and the next operation of "Errors and limits" as a button where one is named (`project_not_found` opens 프로젝트) |
| Root missing (`root_missing`) | every screen of that project is replaced by a notice that the folder is gone, with 다시 보기 (`get_project`) and 연결 끊기 (`delete_project`) |
| Unreadable file (`unreadable_file`) | the notice names the file and the line, with 다시 보기 |
| No design system (layout none, or the web template's placeholders) | values and parts cannot be changed (`no_layout`): 개요, 값 and 부품 say so and offer the ways in ("개요") instead of their own add actions; 대응 파일 stays open for writing and 코드에서 찾기 for reading |

### Change dialog (변경 미리보기)

Every write made on the screen passes through this one dialog, in the two steps of "Writing".

1. The action calls its operation with `dry_run: true`. The dialog then shows the diff file by file, the branch it will be written on, which of those files have uncommitted changes, and, for `update_value`, every other value and part that changes through references.
2. 쓰기 calls the operation again with the preview's id and the same input. 취소 closes the dialog and writes nothing.

| State | What shows |
|---|---|
| Making the preview | the dialog shows that the preview is being made; 쓰기 is not offered yet |
| Refused before a preview (`invalid_value`, `value_exists`, `part_exists`, `file_required`, `has_design_system`, `no_layout`) | the dialog does not open; the sentence shows at the field or action that caused it, with the next step where one is named (`value_exists`: change that value instead) |
| `in_use` | no diff: the list of what uses the value or part. A value in the list opens it in 값, a part in 부품; a file is named with its path |
| Writing | 쓰기 shows that it is writing; a write to the same project that comes meanwhile, from the screen or an agent, waits for it ("Writing"), and a dialog whose write waits says so |
| `preview_stale` | the files that changed since (the error names them), and 다시 미리보기; the old diff cannot be written |
| `preview_unknown` (the dialog was left open past the 10 minutes a preview is held) | that the preview expired, with 다시 미리보기 |
| Any other error | its sentence; nothing was written, since a write is all or nothing |
| Written | the dialog closes, a short notice says how many files were written, and the screen shows the new state |

### 프로젝트 (Projects)

- **Leads:** the linked projects (`list_projects`), one row each: name, root, layout, branch. A missing root is marked on its row.
- **On press:** a row opens its 개요. 프로젝트 연결 opens the link dialog. 연결 끊기 on a row unlinks it (`delete_project`) after a confirmation that nothing in the folder changes; it writes only the program's own list, so it has no diff.
- **Empty:** on first use, one sentence on what the program does, and 프로젝트 연결.
- **Left out:** each project's values and parts (개요).

### 프로젝트 연결 (Link a project), a dialog

- **Leads:** the folder to link, typed as a path. Where the program's window offers the system's folder dialog (the packed app, ADR-003, issue #68), 폴더 고르기 opens it and fills in the path; in a browser the path is typed.
- **On press:** 연결 calls `create_project`. With `part_required`, the dialog lists the repository's web parts, one is chosen, and `create_project` is called again with `part`. On success the new project's 개요 opens.
- **Errors:** `not_a_repository` at the folder; `already_linked` with 열기, which opens that project.

### 개요 (Overview)

- **Leads:** the project's design system at a glance (`get_project`, PRD **See**): every colour, type size and spacing with its name, each shown by a sample of the value itself, then the parts by name and the fonts.
- **Next:** the radii, lines and other values, by count.
- **Small print:** the layout, where the values are, and the preset and version they came from.
- **On press:** a value opens 값 at that value; a group opens 값 at that group; a part opens 부품 at that part.
- **No design system:** a notice that values and parts cannot be changed yet, with the four ways in: 대응 파일 만들기 (opens 대응 파일), 프리셋으로 시작 (opens 프리셋 with this project as the target), 빈 디자인 시스템 만들기 (`create_design_system` without a preset, through the change dialog) and 코드에서 찾기.
- **Left out:** where each value is declared (값) and what uses each part (부품).

### 값 (Values)

- **Leads:** the values of one group at a time (`list_values`); every group is offered with its count, in the order of "Values and parts" (colour, type and font, space, radius, line, other). A value shows a sample of itself, the name, the value (a reference shows the name it points to and what that resolves to) and each theme's value.
- **Small print:** the file and line where the value is declared.
- **On press:**
  - 바꾸기 on a row: a new literal, or a reference to another value of the project, and the theme when the value has themes; then `update_value` through the change dialog.
  - 값 추가: name, group and value, and the value file when the project has several (`file_required` lists them); then `create_value`.
  - 지우기 on a row: `delete_value`; when it is refused, the change dialog lists what uses it.
  - A reference opens the value it names.
  - The search field filters every group by name.
- **Empty:** a group with no values says so, with 값 추가. A search with no match says so, with 검색 지우기. With no design system, the ways in of 개요.
- **Left out:** which parts use a value (부품 shows the values of each part).

### 부품 (Parts)

- **Leads:** the project's parts (`list_parts`): name, where it lies, whether it is used, how many values it uses.
- **Next:** for the chosen part, the values it uses (each opens 값) and the files that use it.
- **On press:** 프리셋에서 추가 opens 프리셋 with this project as the target. 지우기 calls `delete_part` through the change dialog; when it is refused, the dialog lists what uses it.
- **Empty:** no parts yet, with 프리셋에서 추가. With no design system, the ways in of 개요 instead.
- **Left out:** the part's code.

### 코드에서 찾기 (From code)

- **Leads:** two lists, shown one at a time: 값, the literal values found in the code (`list_code_values`), and 컴포넌트, the components found outside the parts (`list_code_parts`).
- **값 tab:** each entry shows its kind (colour, type size, spacing), a sample, how often it is used and where (file and line). It can be filtered by kind and sorted by use. Chosen entries are kept with 디자인 시스템에 넣기: each gets a name and a group (the group its kind suggests), and the value file when the project has several (`file_required`), then one `create_value` through the change dialog per entry, in turn (PRD **Build back**). In a project with no design system the button offers the ways in of 개요 instead.
- **컴포넌트 tab:** each component with the files that use it, read-only; one line says that turning a component into a part is an agent's work in the project's code ("Building a design system back from code").
- **Small print:** the files skipped for size.
- **Loading:** the reading takes as long as the code is large; the screen says it is reading and can be left.
- **Empty:** nothing found, said per tab.
- **Left out:** the literals inside the value files (값 has them).

### 대응 파일 (Map)

- **Leads:** the project's `design-system.map.json` (its entries from `get_project`) as rows by kind (`tokens`, `components`, `lib`, `fonts`, `images`, `public`): a path of the project and where it goes. A one-line note per kind says what it is.
- **On press:** rows are added, changed and removed on the screen; 저장 calls `update_project_map` through the change dialog. After the write the layout is read again and the top bar and 개요 show it.
- **Empty:** a project with no map shows the kinds with no rows, and the note that a map is how a project whose values already live elsewhere is managed.
- **Left out:** the map's JSON text.

### Figma 변수 (Figma)

- **Leads:** the project's values as Figma variables (`get_figma_variables`): one collection per group, each variable with its Figma name, type, and value or alias (PRD **Figma**).
- **On press:** 복사 copies them all as JSON, the form an agent writes from. A line says that an agent writes them into the project's Figma file with its own Figma connection ("Figma").
- **Empty:** a project with no values says so: with 값 추가 (opens 값) when it has a layout, with the ways in of 개요 when it has no design system.

### 프리셋 (Presets)

- **Leads:** the presets (`list_presets`): name, version, how many values and parts.
- **A preset** (`get_preset`): its values by group and its catalogue's items, each shown as it looks with its variants, and each marked with the part that brings it ("Presets"). For the office preset this is what the catalogue shows today (`src/pages/Catalog.tsx`), which becomes this screen and reads the preset through `get_preset`.
- **With a target project** (opened from 부품 or 개요, or chosen here with 프로젝트 고르기, which offers 프로젝트 연결 when no project is linked):
  - 이 프로젝트에 추가 on an item calls `create_part` for the part that brings it, through the change dialog (PRD **Add a part**). When that part is a whole system, the button says so ("UI 시스템 전체 추가"). A part the project already has (`part_exists`) offers to open it in 부품.
  - 전체 적용 calls `create_design_system` with the preset, only for a project with no design system (PRD **Apply a preset**); for one that has a design system the button is not offered, and a line says to add parts instead.
- **Left out:** the preset's files.

### 활동 (Activity)

- **Leads:** every preview and write since the program started (`list_activity`), newest first: time, project, operation, where it came from (the screen, or an agent) and its state (previewed, written, expired, stale, refused).
- **On press:** an entry opens its diff. An agent's preview is shown here as it is made; the person does not confirm an agent's write on the screen ("Writing").
- **Empty:** nothing previewed or written since the program started.
- **Left out:** anything from before the program started; the history of a project's files is in git.

### Flow

- 프로젝트 → 프로젝트 연결 → the new project's 개요. 프로젝트 → a row → 개요.
- 개요 → 값, 부품, 코드에서 찾기, 대응 파일, Figma 변수, and each of them back through the side column. 개요, 값 or 부품 with no design system → 대응 파일, 프리셋 (with the target), the change dialog of 빈 디자인 시스템 만들기, or 코드에서 찾기.
- 부품 → 프리셋 (with the target) → the change dialog → back to 프리셋, and 부품 shows the new part.
- Every action that writes → the change dialog → back to the screen it came from. 활동 is reached from the side column and from the notice of an agent's change.
- No screen is a dead end: every screen keeps the side column, and every empty, error and read-only state names the action that leads on.

### Where each operation is used

| Operation | Screen |
|---|---|
| `list_projects` | the side column, the top bar, 프로젝트 |
| `create_project` | 프로젝트 연결 |
| `get_project` | 개요, the top bar, 대응 파일, 다시 보기 |
| `delete_project` | 프로젝트, the root-missing notice |
| `update_project_map` | 대응 파일 |
| `list_values` | 값 |
| `create_value` | 값, 코드에서 찾기 |
| `update_value` | 값 |
| `delete_value` | 값 |
| `list_parts` | 부품 |
| `create_part` | 프리셋 (with a target) |
| `delete_part` | 부품 |
| `list_presets` | 프리셋 |
| `get_preset` | 프리셋 |
| `create_design_system` | 프리셋 (전체 적용), 개요 (빈 디자인 시스템 만들기) |
| `list_code_values` | 코드에서 찾기, 값 tab |
| `list_code_parts` | 코드에서 찾기, 컴포넌트 tab |
| `get_figma_variables` | Figma 변수 |
| `list_activity` | 활동, the notice of an agent's change |

## Errors and limits

Every error is returned as a code, a sentence that says what happened, and the operation to call next where there is one.

| Code | When | Next |
|---|---|---|
| `project_not_found` | the `project` id is not linked | `list_projects` |
| `root_missing` | the project's root is gone | `list_projects`, `delete_project` |
| `not_a_repository` | the folder given to `create_project`, or a linked root, is not inside a git working folder | |
| `part_required` | `create_project` is given a repository whose `structure.json` names several web parts and no `part`; the message lists them | `create_project` with `part` |
| `already_linked` | `create_project` is given a root that is already linked | `list_projects` |
| `no_layout` | a write other than `create_design_system` or `update_project_map` is asked of a project with no layout, or with the web template's placeholders only ("Layouts") | `update_project_map`, `create_design_system` |
| `file_required` | `create_value` in a mapped project with several value files, without `file`; the message lists them | `create_value` with `file` |
| `unreadable_file` | a value file or the map cannot be parsed; the message names the file and line | |
| `value_not_found`, `part_not_found`, `preset_not_found` | the name or id does not exist | the matching `list_` operation |
| `value_exists`, `part_exists` | `create_value` or `create_part` is given a name the project already has | `update_value`, `list_parts` |
| `invalid_value` | a value does not fit its group (a colour that is not a colour, a size without a unit) | |
| `in_use` | `delete_value` or `delete_part` is refused; the message lists what uses it | |
| `has_design_system` | `create_design_system` is given a project that has a design system ("Layouts") | `create_part` |
| `preview_required` | a write came without a `preview` id | the same operation with `dry_run` |
| `preview_unknown` | the `preview` id is not held, or was made for other input | the same operation with `dry_run` |
| `preview_stale` | a file of the diff changed after the preview; the message names the files | the same operation with `dry_run` |

- `list_code_values` and `list_code_parts` skip files larger than 1 MB and list them as skipped.
- The program does not limit how many projects are linked.

## Installing and running

- The program is installed as an app on Windows and on macOS and opened like any other app. How it is packed, how it reaches the team's PCs and how it is signed are chosen when the first version is built (ADR-003, issue #61).
- Only one copy of the program runs on a PC; opening it again brings the running one to the front.
- When the program's port (ADR-004) is taken by another program, the screen still opens and says that AI access is off and why; the API and tools cannot be reached until the port is free and the program is restarted.
- When the program is not running, the tools cannot be reached; the `design-system` skill then has Claude ask the person to open it.
