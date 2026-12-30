# The server in Rust

How the program's server moves from Node to Rust (ADR-011, issue #549): what has to stay as it is, where each fact about it is written, how the two servers are held against each other, in which order the parts come, and what is needed before the one takes the other's place. What the server does is `docs/SPEC.md`; this file says nothing of that twice. It goes when the move is done: what still holds then moves to ADR-011 and `scripts/check/README.md`.

## The rule

The Rust server gives the same answers, writes the same files byte for byte and refuses in the same words as the Node server of `main`. It may differ in these things and in nothing else:

| May differ | Why |
|---|---|
| the ids of previews and writes, and the times, which have to be the right ones: a preview is held for ten minutes, an entry of the activity has the time it came to its state | they are new at every call |
| the `x-design-system-checkout` header | it says where the server lies |
| headers of the connection (`date`, `connection`, `keep-alive`, `content-length` or `transfer-encoding`) | they say nothing of the answer |
| the order of two entries of `list_activity` written in the same millisecond | it is chance in Node too |
| what goes to the log | nobody reads it as an answer |

- An answer of Node that is wrong is mended in Node first, in a change of its own on `main`, and the Rust server follows. So the comparison never has to know an exception.
- Until step 2 of the swap a change of what the server does is made in both, in the same change. The comparison finds what was forgotten.

## Where the exact answers are written

They are not copied here: a copy would be wrong after the next change on `main`. Each fact has one place, and the comparison asks for every answer afresh.

| Fact | Where |
|---|---|
| Operations, what each is for, which of them write | `docs/SPEC.md`, "API and MCP tools"; the order in which the tools are listed: `server/src/operations/index.ts` |
| Shapes of inputs, answers, errors, events; the port and the paths | `contracts/operations.ts` |
| Error codes and what to call next | `docs/SPEC.md`, "Errors and limits"; the list of `next`: `server/src/errors.ts` |
| Error sentences | the calls of `refuse(`, `invalid(` and `outside(` in `server/src/`, about 85; what each names is in the call |
| What is said of a wrong input | zod's sentences: `The input is not right. <path>: <sentence>; <path>: <sentence>.` from the API, `Input validation error: Invalid arguments for tool <name>: …` from the tools |
| Tool descriptions and input schemas | `server/src/operations/`, put together in `registry.ts`; as the server sends them: `tools/list` |
| Every answer in full, to be read | `node scripts/check/server-answers.ts --record .scratch/answers` writes `api.json` and `tools.json`: some 16 MB, so they are made when wanted and not checked in |

### The address

`127.0.0.1` only, port 47180 or `DESIGN_SYSTEM_PORT`. All of it is asked in `scripts/check/server-wire.ts`.

| Request | Answer |
|---|---|
| any, with a `Host`, `Origin` or `Sec-Fetch-Site` that is not the server's own | 403 `invalid_input` |
| `POST /api/v1/<operation>` | 200, or the status of the error's code (`STATUS` in `server/src/http.ts`; 409 when it is not in that table). The body is JSON of at most 1 MB sent as `application/json`; an empty one is `{}` |
| the same with another method; an operation that does not exist | 405; 404 |
| `GET /api/v1/ai_access` | `{on, port}`, with the checkout header |
| `GET /api/v1/quiet` | `{seconds, undo}`, both whole numbers: what they count is in `docs/SPEC.md`, "API and MCP tools"; in code, `server/src/work.ts` |
| `GET /api/v1/events` | an event stream: `retry: 1000`, then one `data:` line for each event, and `:` every 25 seconds |
| `GET /api/v1/pages/<project>/<write>/<before or now>/<file>` | the project's file, with its type; an error is 404 when its code has no status |
| `/mcp` | "The MCP protocol"; a body of at most 4 MiB (413), at most 100 messages in one |
| any other | the page (`server/src/page.ts`), or 404 when the server has none |

- Every JSON answer has `content-type: application/json; charset=utf-8`, `cache-control: no-store` and `x-content-type-options: nosniff`, its keys in the order the Node server gives them.
- The port is taken by another program: started by the window (`--with-parent`) with a page to show, the server takes any free port, serves the page and says `{on: false, port, why: "port_taken"}`; every operation is then 503 `unreachable`. Otherwise it says so on its error output and ends with 1.
- `--with-parent`: the server ends when its input closes. It takes no new connection then, waits for the calls that have begun and for their answers to leave (at most 10 seconds), finishes a write that has begun however long that takes, and closes what is still open, the event streams too. What still comes in on an open connection meanwhile is answered too, a write whole. The window waits for its end for up to 2 minutes and then ends it by force, so nothing else may hold it up.
- Its first line of output is `design-system: <address> (agents: <address>/mcp)`. The window reads the address from it.

Where it is not the same, on purpose, and only for what no client sends:

- After a body that is too large the connection is of use for a second request; Node closes it.
- An address of the page with a `:` in a name (`/a.txt::$DATA`, a second content of a file on Windows) is 404.

### The MCP protocol

The Node server answers through the official SDK, in both forms of the protocol: the older one, opened with `initialize` (versions `2024-11-05` to `2025-11-25`), as an event stream, and the newer one (`2026-07-28`), in which every request says of itself what it is, as plain JSON. It keeps no sessions. Rust's SDK (rmcp 3.17.0) was asked the same and differs in nearly every answer: another order of keys, another type of answer, other codes and sentences. The Rust server therefore has a front of its own, small because there are only tools: `initialize`, `ping`, `tools/list`, `tools/call`, `server/discover`, `subscriptions/listen`, the notices, and the refusals. ADR-011 says when rmcp is looked at again.

Where it is not the same, on purpose, and only for what no client sends:

- Several requests in one body are answered one after the other, not as each gets ready. It shows when two of them have the same id, which JSON-RPC forbids: the first is answered, with the Node server the quickest.
- A tool that is called with a wrong `task`, or a client that says wrong things of its `tasks`, is let through: this server has no tasks.
- JSON nested more than 500 deep is no JSON, and one half of a pair of `\u` escapes becomes U+FFFD.

### Files

| File | Read | Written | Its form |
|---|---|---|---|
| `projects.json` in the settings folder | at every call | yes, through a file beside it | `server/src/project/project-list.ts` |
| `design-system.map.json` | yes | yes | code-manager's; `project/layout.ts` |
| `design-system.json` | yes | yes | code-manager's; `project/record.ts`. Entries sorted as English sorts them |
| the value files (`src/tokens/tokens.css`, or those the map names) and their mirror `src/tokens/tokens.ts` | yes | only the lines a change touches; line ends and the byte order mark stay | `project/css.ts`, `edit-css.ts`, `mirror.ts` |
| the project's code | what git lists, up to 1 MB of text and 32 MB as it lies there | only the places a write names | `server/src/code/` |
| `.mcp.json`, `.codex/config.toml` | yes | yes, the program's own entry only | `operations/ai.ts` |
| `structure.json`, `package.json`, `tsconfig*.json`, `jsconfig.json`, `docs/DESIGN.md` | yes | no | `project/layout.ts`, `link.ts`, `imports.ts` |
| git's own: `HEAD`, `commondir`, `packed-refs`, `refs/heads`, `index`, `info/exclude` | yes, to see a change without starting git | never | `project/git.ts`, `watch.ts` |
| the preset: its files, its map, its earlier versions | yes | never | `preset/presets.ts`, `history.ts`; how it is packed: ADR-010 |

Git is started as a program, never linked: the same commands with the same options as `project/git.ts` gives them, without a window, without the caller's `GIT_*` variables. A question to git is answered by git alone: filters, hooks and a file monitor are left out, and nothing is fetched.

## How the two are compared

Both ways ask a server at its address, so they do not care what it is written in. A server is named by its executable or by a `main.ts`.

| Way | Command | What it holds |
|---|---|---|
| Every operation, both ways in | `node scripts/check/server-answers.ts --server <Rust> --against server/src/main.ts` | every answer, every refusal, every file written, the answers of the address and of both forms of the MCP protocol with their status and headers, the events of a write and of a change made outside, the files of a page comparison, a second start at a taken port, that it answers at no other address, its exit code; and each server's answers against the types of `contracts/operations.ts`, by the compiler. `--project` adds a real project |
| The same while a part is missing | `node scripts/check/server-answers.ts --beside <Rust>` | the Node server is asked everything; the other one, on the same folders, whatever writes nothing there |
| The server's own tests, asked of the other one | in `server/`: `DESIGN_SYSTEM_SERVER=<Rust> npm test` | what the right answer is, for every test that goes through the operations |
| The same tests, the other one beside | in `server/`: `DESIGN_SYSTEM_BESIDE=<Rust> npm test` | on every folder a test makes, that the other server says the same |

- **`not_there`.** A server that is not finished answers what it does not have yet with status 501 and `{"code":"not_there",…}`, a tool with that text as its error. It may say so of an operation, or of one kind of input. The comparison counts it and prints the count for each operation; it is no fault. Before the swap the count is 0 and the code goes.
- **A preset and a page.** A server that lies alone is given both by `DESIGN_SYSTEM_PRESET` and `DESIGN_SYSTEM_PAGE`; a packed one finds them beside itself (on macOS in the app's layout).
- **What no address reaches** is tested in Rust: git missing, a file that goes between reading and writing or is saved while a preview is worked out, a write that fails half way and cannot be put back, a path that would leave the project, a preview whose ten minutes are over, an answer of 500. `older_version`, `page_excluded` and `preset_unreadable` are asked for only by the tests in `server/tests/`. The tables of forms (how a colour, a length, a selector or a script is read) are tested there too, taken over from the tests in `server/tests/` that call the code itself.
- **The repository's checks hold them against each other** (`scripts/check/server-next.ts`): Cargo's own checks, the server's tests asked of the Rust server, every answer with the one beside the other, and every answer and written file of each alone. All four are in the full set, and a change of `server/`, `server-next/` or `contracts/` asks for them before a merge. `release.yml` runs the first two on macOS.

## The parts

Each part is done when `--beside` and `DESIGN_SYSTEM_BESIDE` find no difference in what it covers, on Windows and on macOS, and its own Rust tests pass.

| Part | From `server/src/` | Lines | Answers after it |
|---|---|---|---|
| 1a. Skeleton | `main`, `resources`, `checkout`, `http`, `page`, `mcp`, `errors`, `operations/registry`, the check of inputs, `project/project-list` | 700 | the address, both forms of the MCP protocol, every wrong input, `list_projects`, `delete_project` |
| 1b. Reading a project | `project/` without `edit-css` and `value-form`, `figma/`, `watch` | 2,500 | `create_project`, `get_project` (`not_there` for a project with a preset), `list_values`, `list_parts`, `get_figma_variables`, `get_ai_connection`, the events of a change made outside |
| 2. Code | `code/` without `edit-code` | 1,700 | `list_code_values`, `list_code_parts` |
| 3. Writing | `write/`, `project/edit-css`, `value-form`, `code/edit-code`, the writes in `operations/` | 1,600, and the diff (some 700 of jsdiff) | `create_value`, `update_value`, `delete_value`, `delete_part`, `update_project_map`, `create_values_from_code`, `undo_write`, `connect_ai`, `get_preview`, `list_activity`, the files of a page comparison |
| 4. Preset | `preset/` | 1,800 | `list_presets`, `get_preset`, `create_part`, `create_design_system`, `update_design_system`, `update_look`, and `get_project` in full |
| 5. The rest | what is outside `server/` ("The swap") | | the packed program |

- **After 1a the server is measured at rest.** Above 10 MB the work stops and the coordinator is told.
- Halfway, for the report to the user, is the end of part 2.
- Part 2 stands on 1b only, and part 3 on 1b and, for `create_values_from_code`, on part 2. The two touch no file of each other but the list of operations, so two can work on them at once. Part 4 stands on part 3.

## Where the code lies

- **`server-next/`**, beside the Node server, which stays the one that runs and the one to compare with. Each part comes to `main` as a pull request of its own. At the swap `server/` goes and `server-next/` takes its name.
- Its entry in `structure.json`: `"language": "rust"`, with `"check": ["cargo fmt --check", "cargo clippy --all-targets -- -D warnings", "cargo test"]`. Rust is the code-manager skill's language for core logic that lives long, so the entry needs no `why`.
- Cargo's usual layout: `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, `src/`. The folders of `src/` are those of the Node server, so that a change there is found here under the same name; and one more, `js/`: what JavaScript does and an answer shows ("What JavaScript does").
- One crate and one executable. `unsafe` only where the system asks for it.

### Shapes

`contracts/operations.ts` stays the one definition; the screens go on importing it. The code-manager skill lets a part in another language check its own shapes against the contract in a test its checks run: that is `server-forms.ts`, which gives every answer a server gave in the comparison, and every tool's input, to the TypeScript compiler as the type the contract says. A key too many, a missing one or another kind of value is an error there. Nothing is generated.

The tools' names, descriptions and inputs are data for it: `contracts/tools.json`, what the Node server gives for `tools/list`. The Rust server holds it, sends it, and checks an input by it. It uses only what these inputs need (an object with no further keys, text, yes or no, a whole number, a choice, a list, a map of texts), so the check is written by hand, in zod's words. Until the swap it is a second place for what `server/src/operations/` says, so a test holds the two together (`server/tests/http.test.ts`, which also says how a change there is written into the file).

### Crates

Measured on 2026-12-26 with Rust 1.98.1, on Windows. All of them allow use in a program that is given out; their notices go into `THIRD-PARTY-NOTICES.txt`.

| Crate | Version | Licence | For |
|---|---|---|---|
| axum | 0.8.9 | MIT | the address |
| tokio | 1.55.0 | MIT | what axum runs on; one thread for the address, others for reading files |
| futures-core | 0.3.31 | MIT or Apache-2.0 | the one trait through which axum sends an answer that is not over at once; axum brings it anyway |
| serde (`derive`, `rc`), serde_json (`preserve_order`) | 1.0.230, 1.0.157 | MIT or Apache-2.0 | JSON with its keys in order; `rc` for an entry of the activity, which the list, its events and its preview share |
| sha2 | 0.11.3 | MIT or Apache-2.0 | the record of a preset's files |
| oxc_parser, oxc_ast, oxc_ast_visit, oxc_allocator, oxc_span | 0.164.0 | MIT | reading scripts, instead of Babel. The same place for each of 987,815 pieces of code in 2,314 files |
| hermes-parser (with hermes-ast, -support, -atom-table, -unicode) | 0.1.3 | MIT | reading scripts with types that only Flow has, when oxc has given up. Young and little used, so it is asked of nothing else. swc, the established one, read the same files of 4,537 and makes the executable 2.6 MB larger instead of 0.6 |
| icu_collator | 2.4.1 | Unicode-3.0 | sorting as `localeCompare(…, 'en')` does; the standard library has none |
| regex | 1.13.2 | MIT or Apache-2.0 | the 260 or so patterns of the Node server; nine files use one that looks ahead or behind, which this crate cannot: those are written by hand |

- With what they need themselves it is about 130 crates and an executable of 4 MB with next to nothing of our own in it.
- A further crate needs its reason in this table, in the change that brings it.
- The C runtime is inside the executable (`server-next/.cargo/config.toml`): a person's PC may not have its DLL.
- Not taken: `rmcp` ("The MCP protocol"); `similar`, whose diffs were the same text as Node's for 438 of 489 changes at best, so jsdiff's own way is ported; `notify`, since the server looks once a second as it does now; `git2`, since what a person's own git says is the answer.

### What JavaScript does

What a faithful port gets wrong first. Each of these shows in an answer.

| In Node | In Rust |
|---|---|
| lengths, cuts and places count UTF-16 units | count and cut so; a cut may fall inside a pair |
| `sort()` compares UTF-16 units; every sort is stable | not `str`'s order, which differs above U+FFFF |
| `localeCompare(…, 'en')`, once with `numeric` | icu_collator with the same options |
| `trim` and `\s` take U+FEFF and not U+0085; `\w`, `\d`, `\b` are ASCII; `i` folds without Unicode; `.` stops at U+2028 | say it in the pattern; the crate's own are Unicode's |
| `JSON.stringify`: whole numbers as keys come first, `1.0` is `1`, `1e21` has its exponent; `Number('')` is 0 | a writer and a reader of numbers of our own |
| `Math.cbrt`, `hypot`, `sin`, `cos`, `atan2`, `**` in the colours | the last bits may differ; what is rounded for the answer does not. If the comparison finds one, V8's own way is ported |
| bytes that are no UTF-8 become U+FFFD; UTF-16 files with a byte order mark are read | the same replacement, one for each bad piece as WHATWG says |
| `fs.realpathSync.native` | `canonicalize` puts `\\?\` before a Windows path: take it off, and `\\?\UNC\` too |
| an error of the file system is named `EPERM`, `EBUSY`, `ENOENT`… in a sentence | name the system's numbers so |
| `decodeURIComponent` throws on a wrong `%`; `querystring.unescape` leaves it as it stands | the page's answer is 400; below `/api/v1/pages/` the name keeps its `%` |
| Babel goes on after an error, tries `script` and `module`, and reads decorators | oxc's options; which files count as unreadable is compared |

### Reading scripts

A script that both servers read gives the same values, uses and parts in both: compared on the projects tried and on some 16,000 files made for it, by changing real ones and out of random pieces. Which scripts are read is not quite the same, on purpose. The one that does not read a file names it in `skipped`, so nothing is lost in silence.

| A script | Node (Babel) | Rust (oxc, then hermes) |
|---|---|---|
| with a mistake | goes on after a missing `;` or a `const` without a value; gives up at a comment without an end or at `??` beside `\|\|` | the other way round |
| with types only TypeScript has, in a `.js` file | not read | read, by a second reading as `.tsx` when the first fails |
| with types only Flow has (`{\| \|}`, `(x: any)`) | read | read, by a third reading (`code/script/flow.rs`): both servers gave the same values, uses and parts for the 1,059 files of React and React Native that Babel reads only as Flow |
| with such types and, beside them, `await` or `return` outside a function, or an export under a name in quotes | read | not read: that parser knows none of the three. None of the 1,059 files has one |
| with Flow's newer forms (`x as T` in a call, `component` after `export`) | not read | read; what `component` declares is not listed as a part |
| nested very deep | given up at some 1,000 to 5,000 levels, a long chain of operators too | given up above 10,000 brackets open at once, as the parser would run out of the stack and end the program; a chain is read |
| in UTF-16, with half a pair at its end | not read | read |

## A developer's PC

- **Rust**, through rustup; `rust-toolchain.toml` names the version, and rustup fetches it by itself. On Windows also the C++ build tools of Visual Studio (the linker and the Windows SDK), on macOS Xcode's command line tools, which the window's build needs already.
- The first build takes half a minute for trying things out and one minute as it is given out, a build after a change a few seconds (six threads, crates fetched already). The build folder grows to 1.5 GB in each worktree; it lies in `.build/`, which git ignores and removing the worktree removes.
- **Who only works on the screens needs no Rust**: `npm run dev:sample` shows them without a server, and `DESIGN_SYSTEM_SERVER` names a finished one to `npm run dev`, such as the installed program's. Without either, `npm run dev` builds the server first and says in one sentence what is missing when it cannot.

## Building and packing

- `scripts/program/build-server.ts` runs `cargo build --release` and copies the executable into `release/program/`, in the place of the packing of Node. Its page and its preset stay as they are. The names do not change, so `desktop/`, the installers and the updates do not either. With `--node-server` it packs the Node server as before ("The way back").
- **A Rust executable names the folders it was built in**, 412 times in the first trial: the account's name is in them. `--remap-path-prefix` for Cargo's folder and the repository takes them out (checked: none left); `packed-files.ts` goes on looking.
- macOS: for Apple's processors, as now; signed for the machine itself (`codesign --sign -`), as now.
- `THIRD-PARTY-NOTICES.txt`: the crates and their licences as `cargo metadata` lists them, in the place of Node and `server/`'s packages. The licence is read from the crate's own folder; one without a licence file stops the build, as today.
- `release.yml` keeps Node for the scripts. Both of GitHub's machines have rustup, which fetches the version `rust-toolchain.toml` names.

## The swap

In two steps, so that both servers can be held against each other, and the Node server packed again, for as long as the new one is young.

**Step 1, one pull request: the program runs the Rust server.** Merged when the comparisons find nothing on both systems, `not_there` is asked for nowhere, no script is left out of them, and the user has seen the figures.

1. Both programs are packed with it ("Building and packing"), and `npm run dev` builds and starts it ("A developer's PC").
2. The checks of the two servers join the full set, and what the program runs is what the server's tests are asked of (`scripts/check/server-next.ts`): Cargo's own checks; every answer with the other one beside; the answers and the written files of each alone; and `server/tests/` with the Rust server. A change of either server asks for them.
3. Measured side by side, packed the same way, in turns, on both systems, against the program with the Node server: the size of the files; the time to start; memory at rest, after finding values in code, after an update, and at its highest; processor time. It is swapped only when it is better and nothing is lost.

**Step 2, two releases later, a pull request of its own: `server/` goes** and `server-next/` takes its name, with `structure.json`, `AGENTS.md`, and ADR-009's and ADR-010's points as ADR-011 says. Until then a change of what the server does is made in both, as the rule has it, and the comparison finds what was forgotten. What uses the Node server's code from outside is changed then:

| File | Now | Then |
|---|---|---|
| `scripts/check/server-answers.ts`, `server-ask.ts` | the list of operations, the shorter form for agents | `contracts/tools.json`; what the two ways in share is told from the answers |
| `scripts/check/from-code-look.ts` | runs the operations in its own process | asks a server |
| `scripts/count-code-values.ts` | reads values and the layout itself | asks `list_code_values` |
| `package.json` | installs, starts and checks `server/` with npm | the same names, with Cargo |

The tests of `server/tests/` that go through the operations stay as the server's acceptance tests: they move to `tests/server/` and are asked of the built executable. The packages only they need move to the root's `package.json`. Those that call Node's code go; Rust's own have taken their place.

### The way back

**A new number of the program with the Node server in it.** `--node-server` at the two build lines of `release.yml` packs it as every release until 0.19 was; nothing else changes, and what the screens got meanwhile stays. It is there until step 2. A serious fault is answered that way, and not by a mend in haste.

| Way | What it costs |
|---|---|
| a new number with the Node server (chosen) | the installed files nothing; from the word to the installed copies one release run and the ten idle minutes in which a copy updates itself |
| both servers in the program, and a setting that chooses | the whole Node server again in every installation and every download, some 90 MB unpacked, for something that should never be used; and a setting to explain |
| the person installs the version before | nothing, but it does not last: an installed copy updates itself to the newest version by itself |

It holds because both servers keep the settings, the projects' files, the record of the preset and its versions in the same form: what one wrote, the other goes on with. What only lives in the server's memory ends with it, whichever comes after, as with every update: previews that were not written (ten minutes), the list of activity, and what can be undone.

Tried on Windows on 2026-12-27 with both servers packed from the same content, 39 of 39 as said here. The Rust server changed settings, linked two projects (one with a Korean name), wrote the preset into one and values into both. The Node server then opened the same folder:

- It read settings, projects, values, parts and the lists of code all the same, and left `projects.json` as it was.
- It refused the other one's preview in words (`preview_unknown`), made it again and wrote it, and wrote into the project with the preset.
- The Rust server read back what it wrote the same.

The server of 0.19.0 as it was released does so too, but for one thing: it does not know a preset that is newer than itself and says so (`preset_version_unknown`), as every version does. A new number brings the newer preset with it.

And with the packed programs themselves, on a copy of the released 0.19.0 on Windows: it wrote the preset into a project, took the package with the Rust server from a trial of the release run, and then, as the way back, the Node program under a higher number. Each time the projects and their values were the same, the Rust server updated the project's preset between the two, and Windows' list of apps stayed as it was.

## Going on

For whoever takes the port over: where it stands, how to work on it, and what holds on of the parts that are written. It is kept up while the port goes on, and goes with this file. How many parts are done, and the figures for the user: issue #549.

### Where it stands (2026-12-27)

| Part | State |
|---|---|
| 1a, 1b, 2 | done on both systems. The comparison: 110 of 114 the same, and the other four were `src/flow.js`, which it did not read then. The server's tests with this one beside, and its own, all pass |
| 3 | done on both systems. The comparison: 114 of 114 the same without `src/flow.js` |
| 4 | done on both systems. The comparison: 114 of 114 the same without `src/flow.js`, and 122 of 122 with each server alone on a copy of its own, so that the written files are compared too. Made changes (`made-writes.ts`): 607 steps on Windows and 436 on macOS, no difference |
| 5 | the packing and step 1 of the swap ("The swap") are pull request #604; the program runs the Rust server since release 0.20.0 of 2026-12-27. Step 2 is to come |

The processor time of 200 readings on Windows was 21 s against Node's 19 s. Asked again on 2026-12-27, packed, of this repository, on a PC busy at 90%: it comes from asking for eight at once, each of which reads its files on eight threads that then share the cores. One after the other, as a screen or an agent mostly asks, the same readings cost less than Node's.

| Readings (`get_project`, `list_values`, `list_parts`, `get_figma_variables`) | Node | Rust |
|---|---|---|
| 200, eight at once, twice in turns | 13.1 to 13.7 s; processor 14.0 to 14.3 s | 2.3 to 2.4 s; processor 15.5 to 15.9 s |
| 100, one after the other, once | 8.7 s; processor 6.4 s | 4.6 s; processor 5.3 s |

Times of a PC that does nothing else are not measured on Windows ("Measuring" below).

The watcher had to cost clearly less than Node's before the swap, and cost the same: on Windows most of a look went into asking each file for its time and size, which its folder's listing says too. Every second look there now takes the folders' word, 0.9 s apart, so that what a listing is behind with (a file that is still open or was written through another hard link, a network drive) shows within the 2 seconds as well. macOS has nothing to gain that way and is as it was.

Asked on macOS on 2026-12-27, of `49dd8d37` (Node 26.15.1, Rust 1.98):

| What | Result |
|---|---|
| `server-answers.ts --server <Rust> --against server/src/main.ts` | 122 of 122 without `src/flow.js`; with it 105 of 122, the differences looked at all of that one file |
| `server-answers.ts --beside <Rust>` | 110 of 114, the four of `src/flow.js` |
| the server's tests with this one beside | 207 passed, 8 skipped |
| the server's tests with this one alone | 206 passed, 8 skipped, 1 failed: it asked a Node server for what the other one held. It asks the server under test now |
| its own tests | 86 of 86 |
| `made-writes.ts`, seeds 31 and 32 | 436 steps, no difference |

Measured there on the same day, both servers with the same page and preset: an Apple M1, a project of 788 code files (this repository at 0.17.0), the middle of three runs.

| What | Node (0.18.0) | Rust (`49dd8d37`) |
|---|---|---|
| start | 67 ms | 4 ms |
| memory at rest | 29 MB | 1.1 MB |
| after the catalogue was opened | 51 MB | 13 MB |
| after finding values and parts in code | 186 MB | 21 MB |
| after the preset and an update | 270 MB | 61 MB |
| after 13 s of rest (once) | 183 MB | 61 MB |
| at its highest | 271 MB | 73 MB |
| finding values in code, the first time | 1.1 s | 0.04 s |
| preview of an update | 3.4 s | 1.1 s |
| the whole preset (741 files): preview | 0.40 s | 0.20 s |
| the whole preset: write | 0.17 s | 0.21 s |

Writing the whole preset was the one thing that took longer. Two things were changed for it on 2026-12-27, and it is still all of the files or none:

- The new contents are laid down beside their files several at once. They take their places one after the other as before, and only when all of them stand there.
- Where a folder really lies is asked once for all of its files, at the preview and again right before the write. It was a quarter of the write.

| Windows, the three in turns, the middle of four (the PC was busy with other work, at 90%) | Node | Rust before | Rust now |
|---|---|---|---|
| the whole preset (739 files): preview | 946 ms | 692 ms | 551 ms |
| the whole preset: write | 938 ms | 1,018 ms | 629 ms |

Measured again on the M1 on 2026-12-27, of `98cb7569` with the server of 0.19.0 beside it, the middle of three. Everything of it is better than Node's now, the whole preset's write by little:

| What | Node (0.19.0) | Rust (`98cb7569`) |
|---|---|---|
| start | 70 ms | 3.5 ms |
| memory at rest | 29 MB | 1.1 MB |
| at its highest | 271 MB | 71 MB |
| finding values in code, the first time | 1,086 ms | 41 ms |
| preview of an update | 3.29 s | 1.11 s |
| the whole preset: preview | 355 ms | 151 ms |
| the whole preset: write | 149 ms | 144 ms; 209 before the two changes |
| processor time of opening and updating | 4.4 s | 2.1 s |

`files` there: 122 of 122. The server's tests with this one alone: 212 passed, 8 skipped, 1 failed, and that one starts the Node server itself: Node 26 closes a connection nothing has come in on as soon as its server ends. The test sends its first line before that now, and passes with Node 24 and 26.

The packed program on Windows on 2026-12-27, the same content with either server (`--node-server`), three rounds in turns, the middle one and in brackets the least and the most. The projects are this repository and one with the preset of 0.16.0, whose update changes 230 files; one listener. The PC was busy with other work, at 90%.

| What | Node | Rust |
|---|---|---|
| the program unpacked | 126.4 MB | 41.2 MB |
| of it the server | 93.7 MB | 8.6 MB |
| start | 104 ms (103 to 108) | 27 ms (26 to 556) |
| memory at rest | 37 MB | 0.9 MB |
| after finding values and parts in code | 211 MB (208 to 242) | 21 MB (20 to 21) |
| after the preview of an update | 262 MB (236 to 279) | 34 MB (34 to 35) |
| after 13 s of rest | 234 MB (227 to 279) | 35 MB (35 to 36) |
| at its highest | 264 MB (263 to 295) | 58 MB |
| finding values in code, the first time | 1.5 s (1.4 to 2.2) | 0.17 s (0.16 to 0.18) |
| preview of an update | 4.6 s (4.3 to 4.9) | 2.6 s (2.6 to 2.7) |
| watching two projects, processor time of each second | 58 ms (50 to 66) | 38 ms (36 to 39); 53 ms before the listings |
| processor time of all of it | 8.7 s (8.5 to 9.1) | 3.5 s (3.1 to 3.5) |

The files that are given out, 0.19.0 as it was released beside a trial of the release run on 2026-12-27 (both systems green, 13 minutes):

| File | 0.19.0 (Node) | with the Rust server |
|---|---|---|
| Windows: Setup.exe | 67.5 MB | 34.3 MB |
| Windows: the zip, and the full package an update takes | 59.9 MB | 26.7 MB |
| Windows: what an installed copy fetches to get from the one before to this one | 6.7 MB | 10.0 MB, this once: the server is a new file |
| macOS: the zip | 60.5 MB | 24.2 MB |
| macOS: the image | 68.0 MB | 27.0 MB |

What stays after an update that was written, counted on Windows (the whole preset, then an update from an older version): 25 MB in use, 38 MB of the system's. What is freed goes back to the system in part only.

| What is held | MB | Why |
|---|---|---|
| the diffs of every preview and write | 16 | `list_activity` and `get_preview` show them until the program ends (`docs/SPEC.md`, "API and MCP tools"). Each line is a text of its own; the texts alone are 7 MB, so packed by file they would take less than half |
| an update's files as they were | 4 | `undo_write` puts them back. What the update wrote was held too, and now its hash is, which is enough: the whole program holds 38.0 MB (37.2 to 39.3) then instead of 41.9 (41.3 to 42.5), four rounds in turns |
| what was worked out of each file | 1 to 2 | asked again at every reading; one of a file that changed is replaced |
| a preview that is not written | 7 for a whole preset | for its ten minutes. It went only when somebody asked for the next thing; now it goes within a minute |

### Working on it

- `export PATH=~/.cargo/bin:$PATH` in Git Bash, when it does not know Cargo. What is built goes into `.build/cargo`, one folder for everything: 1.8 GB after a check and a test, some 3 GB with a release build.
- Everything asked of the two servers: `node scripts/check/server-next.ts answers` and `files`, a minute or two each once it is built and has the PC's turn. The server's tests: `node scripts/check/server-next.ts tests`; with the Node server asked too and this one beside, in `server/`, `DESIGN_SYSTEM_BESIDE=<the executable, as a whole path> npm test`, some 95 s. Not `npx vitest run`: its shorter time limits fail a server that is right.
- **The turn.** The checks of all worktrees of a PC run one after the other, so this one may wait for 25 minutes behind a full set. `DESIGN_SYSTEM_TURN_PORT=47190` runs it at once: for looking into a fault only, never for a result, as it disturbs what is measured beside it.
- Comparisons that a further part needs again, in `scripts/check/port/` (each says at its top how it is called). They take ports and settings folders of their own, and go with this file:

  | Tool | For |
  |---|---|
  | `read-made.ts` | projects changed at random, every reading operation asked of both: again whenever a part touches `css.rs`, `values.rs` or `parts.rs`. What it finds in the two lists of code is right as long as only `skipped` differs, and what follows from it ("Reading scripts") |
  | `made-writes.ts` | small projects and a preset changed at random, one copy for each server: each operation that writes into a project is previewed, read and written, then the files of both copies are compared. Again whenever a part touches `write/` or `preset/` |
  | `read-own.ts` | real repositories, copied and then read by both: which scripts each reads, and whether the same comes out. Kinds and counts only. Again whenever a part touches `script.rs`, `flow.rs`, `packed.rs` or `code_files.rs`, or a parser is brought up to date |
  | `memory.ts`, `cost.ts` (Windows) | memory and processor time of both, of one large project |

  Four more that did their work are only on the branch `design-system_rust-server`, in the same folder: `made-files.mjs`, `code-lists.ts` and `both-read.ts` (code put together at random, both lists of code use by use) and `diffs.ts` (made changes of a text, line by line).

- **Measuring.** Take the PC's turn first (listen at 47189 on 127.0.0.1) so that no check runs beside it, and read the project once before, so that the disk is warm.

### Traps

- `DESIGN_SYSTEM_PORT=0` is not "any port" but 47180, a person's own program. Always give a free port and `DESIGN_SYSTEM_DATA`.
- `connect_ai` writes the settings of Claude and Codex of whoever runs the server. Ask it of a trial server only with `DESIGN_SYSTEM_HOME` set to a folder of the trial's own.
- Node 24.15.0 ends by itself now and then on Windows, without a word (0xC0000409, #300; Git Bash shows 127). Run it again and say so.
- `str` has no UTF-16 length: `code_files::length` counts it. A limit in characters is one of units.
- A made string in Rust with a colour in it (`"#fff"`) needs `r##"…"##`.
- The stack: a script nested deep ends the program and not the request. `each_deep` gives its threads 1 GB of reserved stack, and `script.rs` refuses above 10,000 open brackets. A recursive `Drop` is such a depth too.
- macOS has no 127.0.0.2, so a test holds the bound address and does not ask at another.
- clippy: also `--target aarch64-apple-darwin`.

### Part 3, what holds on

- **A write waits for the one before it in the same root**, a preview too: a lock per root, held through the plan. The state (entries, held previews, whole diffs, what can be undone) lies behind a mutex that is held for moments only.
- **Keys of the answers come in the order Node sets them**, not the contract's:

  | Answer | Order |
  |---|---|
  | a file of a change | `path, change, binary?, lines, size, uncommitted?, left_out?, left_out_counts?` |
  | the same told in short | `path, change, binary?, size, uncommitted?, added, removed, diff?` |
  | a preview | `preview, expires_at, branch, files, also, kept?, notes, from_code?` |
  | a preview for an agent | `preview, expires_at, branch, also, from_code?, total, files, folders, kept?, notes, left_out` |
  | an entry of the activity | `id, time, project, operation, subject, source, state, files, from_code?`; for an agent `files`, a number, comes last |

- A length in `summary.rs` and `writes.rs` (8,000 of one diff, 24,000 of all, 2,000 of a note or a line) counts UTF-16 units, and a cut never parts a pair.
- **To compare the files that are written**, a server is asked alone: in `server/`, `DESIGN_SYSTEM_SERVER=<Rust> npm test -- values ai projects from-code`. With `DESIGN_SYSTEM_BESIDE` only the first step of a write is asked of it.
- `serde_json`'s `remove` puts the last entry in the place of the one that goes: `shift_remove` keeps the order.

### Part 4, what holds on

Files: `src/preset/{presets,history,closure,taking,bring_values,merge_values,load_fonts,plans,behind,update}.rs`, `src/operations/presets.rs`; and what they need of `project/` (`git`, `repository`, `record`, `imports`) and of `resources.rs`.

- **The order of the refusals**: the project's layout, then `preset_not_found`, then the plan's own.
- `imports.rs` has a sure way beside the other: what a part needs is followed only where nothing is in doubt. Its facts are kept apart.
- A file the project took out keeps an entry in the record that begins with a key `to`, as Node writes it.
- `kept` is always in the answer of `update_design_system`, also when it is empty, and in no other's.
- `server/tests/{presets,update,summary,projects}.test.ts` cover it, asked in both ways.

## Open

| Question | Until it is decided |
|---|---|
| An agent's first connection since the start: the Node server counts loading what the tools stand on as a call, so `GET /api/v1/quiet` starts again at 0; this one has nothing to load and counts none, as `docs/SPEC.md` has it ("a connection … none") | the comparison does not see it: it asks `quiet` right after a call, when both say 0 |
