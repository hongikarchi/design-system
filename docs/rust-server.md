# The server in Rust

How the program's server moves from Node to Rust (ADR-011, issue #549): what has to stay as it is, where each fact about it is written, how the two servers are held against each other, in which order the parts come, and what is needed before the one takes the other's place. What the server does is `docs/SPEC.md`; this file says nothing of that twice. It goes when the move is done: what still holds then moves to ADR-011 and `scripts/check/README.md`.

## The rule

The Rust server gives the same answers, writes the same files byte for byte and refuses in the same words as the Node server of `main`. It may differ in these things and in nothing else:

| May differ                                                                                                                                                                    | Why                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| the ids of previews and writes, and the times, which have to be the right ones: a preview is held for ten minutes, an entry of the activity has the time it came to its state | they are new at every call     |
| the `x-design-system-checkout` header                                                                                                                                         | it says where the server lies  |
| headers of the connection (`date`, `connection`, `keep-alive`, `content-length` or `transfer-encoding`)                                                                       | they say nothing of the answer |
| the order of two entries of `list_activity` written in the same millisecond                                                                                                   | it is chance in Node too       |
| what goes to the log                                                                                                                                                          | nobody reads it as an answer   |

- An answer of Node that is wrong is mended in Node first, in a change of its own on `main`, and the Rust server follows. So the comparison never has to know an exception.
- A change of behaviour on `main` while the port goes on is made in Node and, when the part it touches is there already, on the long branch in the same week. The comparison finds what was forgotten.
- Neither `main` nor a release ever holds a server that is half in Rust.

## Where the exact answers are written

They are not copied here: a copy would be wrong after the next change on `main`. Each fact has one place, and the comparison asks for every answer afresh.

| Fact                                                              | Where                                                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Operations, what each is for, which of them write                 | `docs/SPEC.md`, "API and MCP tools"; the order in which the tools are listed: `server/src/operations/index.ts`                                                                 |
| Shapes of inputs, answers, errors, events; the port and the paths | `contracts/operations.ts`                                                                                                                                                      |
| Error codes and what to call next                                 | `docs/SPEC.md`, "Errors and limits"; the list of `next`: `server/src/errors.ts`                                                                                                |
| Error sentences                                                   | the calls of `refuse(`, `invalid(` and `outside(` in `server/src/`, about 85; what each names is in the call                                                                   |
| What is said of a wrong input                                     | zod's sentences: `The input is not right. <path>: <sentence>; <path>: <sentence>.` from the API, `Input validation error: Invalid arguments for tool <name>: …` from the tools |
| Tool descriptions and input schemas                               | `server/src/operations/`, put together in `registry.ts`; as the server sends them: `tools/list`                                                                                |
| Every answer in full, to be read                                  | `node scripts/check/server-answers.ts --record .scratch/answers` writes `api.json` and `tools.json`: some 16 MB, so they are made when wanted and not checked in               |

### The address

`127.0.0.1` only, port 47180 or `DESIGN_SYSTEM_PORT`. All of it is asked in `scripts/check/server-wire.ts`.

| Request                                                                       | Answer                                                                                                                                                                                         |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| any, with a `Host`, `Origin` or `Sec-Fetch-Site` that is not the server's own | 403 `invalid_input`                                                                                                                                                                            |
| `POST /api/v1/<operation>`                                                    | 200, or the status of the error's code (`STATUS` in `server/src/http.ts`; 409 when it is not in that table). The body is JSON of at most 1 MB sent as `application/json`; an empty one is `{}` |
| the same with another method; an operation that does not exist                | 405; 404                                                                                                                                                                                       |
| `GET /api/v1/ai_access`                                                       | `{on, port}`, with the checkout header                                                                                                                                                         |
| `GET /api/v1/events`                                                          | an event stream: `retry: 1000`, then one `data:` line for each event, and `:` every 25 seconds                                                                                                 |
| `GET /api/v1/pages/<project>/<write>/<before or now>/<file>`                  | the project's file, with its type; an error is 404 when its code has no status                                                                                                                 |
| `/mcp`                                                                        | "The MCP protocol"; a body of at most 4 MiB (413), at most 100 messages in one                                                                                                                 |
| any other                                                                     | the page (`server/src/page.ts`), or 404 when the server has none                                                                                                                               |

- Every JSON answer has `content-type: application/json; charset=utf-8`, `cache-control: no-store` and `x-content-type-options: nosniff`, its keys in the order the Node server gives them.
- The port is taken by another program: started by the window (`--with-parent`) with a page to show, the server takes any free port, serves the page and says `{on: false, port, why: "port_taken"}`; every operation is then 503 `unreachable`. Otherwise it says so on its error output and ends with 1.
- `--with-parent`: the server ends when its input closes, after finishing a write that has begun.
- Its first line of output is `design-system: <address> (agents: <address>/mcp)`. The window reads the address from it.

### The MCP protocol

The Node server answers through the official SDK, in both forms of the protocol: the older one, opened with `initialize` (versions `2024-11-05` to `2025-11-25`), as an event stream, and the newer one (`2026-07-28`), in which every request says of itself what it is, as plain JSON. It keeps no sessions. Rust's SDK (rmcp 3.17.0) was asked the same and differs in nearly every answer: another order of keys, another type of answer, other codes and sentences. The Rust server therefore has a front of its own, small because there are only tools: `initialize`, `ping`, `tools/list`, `tools/call`, `server/discover`, `subscriptions/listen`, the notices, and the refusals. ADR-011 says when rmcp is looked at again.

Where it is not the same, on purpose, and only for what no client sends:

- Several requests in one body are answered one after the other, not as each gets ready. It shows when two of them have the same id, which JSON-RPC forbids: the first is answered, with the Node server the quickest.
- A tool that is called with a wrong `task`, or a client that says wrong things of its `tasks`, is let through: this server has no tasks.
- JSON nested more than 500 deep is no JSON, and one half of a pair of `\u` escapes becomes U+FFFD.

### Files

| File                                                                                                      | Read                                                          | Written                                                                 | Its form                                                                  |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `projects.json` in the settings folder                                                                    | at every call                                                 | yes, through a file beside it                                           | `server/src/project/project-list.ts`                                      |
| `design-system.map.json`                                                                                  | yes                                                           | yes                                                                     | code-manager's; `project/layout.ts`                                       |
| `design-system.json`                                                                                      | yes                                                           | yes                                                                     | code-manager's; `project/record.ts`. Entries sorted as English sorts them |
| the value files (`src/tokens/tokens.css`, or those the map names) and their mirror `src/tokens/tokens.ts` | yes                                                           | only the lines a change touches; line ends and the byte order mark stay | `project/css.ts`, `edit-css.ts`, `mirror.ts`                              |
| the project's code                                                                                        | what git lists, up to 1 MB of text and 32 MB as it lies there | only the places a write names                                           | `server/src/code/`                                                        |
| `.mcp.json`, `.codex/config.toml`                                                                         | yes                                                           | yes, the program's own entry only                                       | `operations/ai.ts`                                                        |
| `structure.json`, `package.json`, `tsconfig*.json`, `jsconfig.json`, `docs/DESIGN.md`                     | yes                                                           | no                                                                      | `project/layout.ts`, `link.ts`, `imports.ts`                              |
| git's own: `HEAD`, `commondir`, `packed-refs`, `refs/heads`, `index`, `info/exclude`                      | yes, to see a change without starting git                     | never                                                                   | `project/git.ts`, `watch.ts`                                              |
| the preset: its files, its map, its earlier versions                                                      | yes                                                           | never                                                                   | `preset/presets.ts`, `history.ts`; how it is packed: ADR-010              |

Git is started as a program, never linked: the same commands with the same options as `project/git.ts` gives them, without a window, without the caller's `GIT_*` variables.

## How the two are compared

Both ways ask a server at its address, so they do not care what it is written in. A server is named by its executable or by a `main.ts`.

| Way                                            | Command                                                                             | What it holds                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every operation, both ways in                  | `node scripts/check/server-answers.ts --server <Rust> --against server/src/main.ts` | every answer, every refusal, every file written, the answers of the address and of both forms of the MCP protocol with their status and headers, the events of a write and of a change made outside, the files of a page comparison, a second start at a taken port; and each server's answers against the types of `contracts/operations.ts`, by the compiler. `--project` adds a real project |
| The same while a part is missing               | `node scripts/check/server-answers.ts --beside <Rust>`                              | the Node server is asked everything; the other one, on the same folders, whatever writes nothing there                                                                                                                                                                                                                                                                                          |
| The server's own tests, asked of the other one | in `server/`: `DESIGN_SYSTEM_SERVER=<Rust> npm test`                                | what the right answer is, for every test that goes through the operations                                                                                                                                                                                                                                                                                                                       |
| The same tests, the other one beside           | in `server/`: `DESIGN_SYSTEM_BESIDE=<Rust> npm test`                                | on every folder a test makes, that the other server says the same                                                                                                                                                                                                                                                                                                                               |

- **`not_there`.** A server that is not finished answers what it does not have yet with status 501 and `{"code":"not_there",…}`, a tool with that text as its error. It may say so of an operation, or of one kind of input. The comparison counts it and prints the count for each operation; it is no fault. Before the swap the count is 0 and the code goes.
- **A preset and a page.** A server that lies alone is given both by `DESIGN_SYSTEM_PRESET` and `DESIGN_SYSTEM_PAGE`; a packed one finds them beside itself (on macOS in the app's layout).
- **What no address reaches** is tested in Rust: git missing, a file that goes between reading and writing or is saved while a preview is worked out, a write that fails half way and cannot be put back, a path that would leave the project, a preview whose ten minutes are over, an answer of 500. `older_version`, `page_excluded` and `preset_unreadable` are asked for only by the tests in `server/tests/`. The tables of forms (how a colour, a length, a selector or a script is read) are tested there too, taken over from the tests in `server/tests/` that call the code itself.
- **On macOS** the coordinator runs the same at each part's end.

## The parts

Each part is done when `--beside` and `DESIGN_SYSTEM_BESIDE` find no difference in what it covers, on Windows and on macOS, and its own Rust tests pass.

| Part                  | From `server/src/`                                                                                                                   | Lines                                    | Answers after it                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1a. Skeleton          | `main`, `resources`, `checkout`, `http`, `page`, `mcp`, `errors`, `operations/registry`, the check of inputs, `project/project-list` | 700                                      | the address, both forms of the MCP protocol, every wrong input, `list_projects`, `delete_project`                                                                                                          |
| 1b. Reading a project | `project/` without `edit-css` and `value-form`, `figma/`, `watch`                                                                    | 2,500                                    | `create_project`, `get_project` (`not_there` for a project with a preset), `list_values`, `list_parts`, `get_figma_variables`, `get_ai_connection`, the events of a change made outside                    |
| 2. Code               | `code/` without `edit-code`                                                                                                          | 1,700                                    | `list_code_values`, `list_code_parts`                                                                                                                                                                      |
| 3. Writing            | `write/`, `project/edit-css`, `value-form`, `code/edit-code`, the writes in `operations/`                                            | 1,600, and the diff (some 700 of jsdiff) | `create_value`, `update_value`, `delete_value`, `delete_part`, `update_project_map`, `create_values_from_code`, `undo_write`, `connect_ai`, `get_preview`, `list_activity`, the files of a page comparison |
| 4. Preset             | `preset/`                                                                                                                            | 1,800                                    | `list_presets`, `get_preset`, `create_part`, `create_design_system`, `update_design_system`, and `get_project` in full                                                                                     |
| 5. The rest           | what is outside `server/` ("The swap")                                                                                               |                                          | the packed program                                                                                                                                                                                         |

- **After 1a the server is measured at rest.** Above 10 MB the work stops and the coordinator is told.
- Halfway, for the report to the user, is the end of part 2.
- Part 2 stands on 1b only, and part 3 on 1b and, for `create_values_from_code`, on part 2. The two touch no file of each other but the list of operations, so two can work on them at once. Part 4 stands on part 3.

## Where the code lies

- **On the long branch `design-system_rust-server`: `server-next/`**, beside the Node server, which stays the one to compare with and takes what comes from `main`. At the swap `server/` goes and `server-next/` takes its name.
- Its entry in `structure.json`: `"language": "rust"`, with `"check": ["cargo fmt --check", "cargo clippy --all-targets -- -D warnings", "cargo test"]`. Rust is the code-manager skill's language for core logic that lives long, so the entry needs no `why`.
- Cargo's usual layout: `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, `src/`. The folders of `src/` are those of the Node server, so that a change there is found here under the same name; and one more, `js/`: what JavaScript does and an answer shows ("What JavaScript does").
- One crate and one executable. `unsafe` only where the system asks for it.

### Shapes

`contracts/operations.ts` stays the one definition; the screens go on importing it. The code-manager skill lets a part in another language check its own shapes against the contract in a test its checks run: that is `server-forms.ts`, which gives every answer a server gave in the comparison, and every tool's input, to the TypeScript compiler as the type the contract says. A key too many, a missing one or another kind of value is an error there. Nothing is generated.

The tools' names, descriptions and inputs become data on the long branch: `contracts/tools.json`, taken from the Node server's `tools/list`. The Rust server holds it, sends it, and checks an input by it. It uses only what these inputs need (an object with no further keys, text, yes or no, a whole number, a choice, a list, a map of texts), so the check is written by hand, in zod's words. It comes to `main` with the swap: before, it would be a second place.

### Crates

Measured on 2026-12-26 with Rust 1.98.1, on Windows. All of them allow use in a program that is given out; their notices go into `THIRD-PARTY-NOTICES.txt`.

| Crate                                                       | Version          | Licence           | For                                                                                                                                          |
| ----------------------------------------------------------- | ---------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| axum                                                        | 0.8.9            | MIT               | the address                                                                                                                                  |
| tokio                                                       | 1.55.0           | MIT               | what axum runs on; one thread for the address, others for reading files                                                                      |
| futures-core                                                | 0.3.31           | MIT or Apache-2.0 | the one trait through which axum sends an answer that is not over at once; axum brings it anyway                                             |
| serde, serde_json (`preserve_order`)                        | 1.0.230, 1.0.157 | MIT or Apache-2.0 | JSON with its keys in order                                                                                                                  |
| sha2                                                        | 0.11.3           | MIT or Apache-2.0 | the record of a preset's files                                                                                                               |
| oxc_parser, oxc_ast, oxc_ast_visit, oxc_allocator, oxc_span | 0.164.0          | MIT               | reading scripts, instead of Babel. The same place for each of 987,815 pieces of code in 2,314 files                                          |
| icu_collator                                                | 2.4.1            | Unicode-3.0       | sorting as `localeCompare(…, 'en')` does; the standard library has none                                                                      |
| regex                                                       | 1.13.2           | MIT or Apache-2.0 | the 260 or so patterns of the Node server; nine files use one that looks ahead or behind, which this crate cannot: those are written by hand |

- With what they need themselves it is about 130 crates and an executable of 4 MB with next to nothing of our own in it.
- A further crate needs its reason in this table, in the change that brings it.
- The C runtime is inside the executable (`server-next/.cargo/config.toml`): a person's PC may not have its DLL.
- Not taken: `rmcp` ("The MCP protocol"); `similar`, whose diffs were the same text as Node's for 438 of 489 changes at best, so jsdiff's own way is ported; `notify`, since the server looks once a second as it does now; `git2`, since what a person's own git says is the answer.

### What JavaScript does

What a faithful port gets wrong first. Each of these shows in an answer.

| In Node                                                                                                                | In Rust                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| lengths, cuts and places count UTF-16 units                                                                            | count and cut so; a cut may fall inside a pair                                                                         |
| `sort()` compares UTF-16 units; every sort is stable                                                                   | not `str`'s order, which differs above U+FFFF                                                                          |
| `localeCompare(…, 'en')`, once with `numeric`                                                                          | icu_collator with the same options                                                                                     |
| `trim` and `\s` take U+FEFF and not U+0085; `\w`, `\d`, `\b` are ASCII; `i` folds without Unicode; `.` stops at U+2028 | say it in the pattern; the crate's own are Unicode's                                                                   |
| `JSON.stringify`: whole numbers as keys come first, `1.0` is `1`, `1e21` has its exponent; `Number('')` is 0           | a writer and a reader of numbers of our own                                                                            |
| `Math.cbrt`, `hypot`, `sin`, `cos`, `atan2`, `**` in the colours                                                       | the last bits may differ; what is rounded for the answer does not. If the comparison finds one, V8's own way is ported |
| bytes that are no UTF-8 become U+FFFD; UTF-16 files with a byte order mark are read                                    | the same replacement, one for each bad piece as WHATWG says                                                            |
| `fs.realpathSync.native`                                                                                               | `canonicalize` puts `\\?\` before a Windows path: take it off, and `\\?\UNC\` too                                      |
| an error of the file system is named `EPERM`, `EBUSY`, `ENOENT`… in a sentence                                         | name the system's numbers so                                                                                           |
| `decodeURIComponent` throws on a wrong `%`                                                                             | so does the page's answer (400)                                                                                        |
| Babel goes on after an error, tries `script` and `module`, and reads decorators                                        | oxc's options; which files count as unreadable is compared                                                             |

## A developer's PC

- **Rust**, through rustup; `rust-toolchain.toml` names the version, and rustup fetches it by itself. On Windows also the C++ build tools of Visual Studio (the linker and the Windows SDK), on macOS Xcode's command line tools, which the window's build needs already.
- The first build takes half a minute for trying things out and one minute as it is given out, a build after a change a few seconds (six threads, crates fetched already). The build folder grows to 1.5 GB in each worktree; it lies in `.build/`, which git ignores and removing the worktree removes.
- **Who only works on the screens needs no Rust**: `npm run dev:sample` shows them without a server, and `DESIGN_SYSTEM_SERVER` names a finished one to `npm run dev`, such as the installed program's. Without either, `npm run dev` builds the server first and says in one sentence what is missing when it cannot.

## Building and packing

- `scripts/program/build-server.ts` runs `cargo build --release` and copies the executable into `release/program/`, in the place of the packing of Node (esbuild, the single executable, postject, taking off Node's signature). Its page and its preset stay as they are. The names do not change, so `desktop/`, the installers and the updates do not either.
- **A Rust executable names the folders it was built in**, 412 times in the first trial: the account's name is in them. `--remap-path-prefix` for Cargo's folder and the repository takes them out (checked: none left); `packed-files.ts` goes on looking.
- macOS: for Apple's processors, as now; signed for the machine itself (`codesign --sign -`), as now.
- `THIRD-PARTY-NOTICES.txt`: the crates and their licences as `cargo metadata` lists them, in the place of Node and `server/`'s packages. The licence is read from the crate's own folder; one without a licence file stops the build, as today.
- `release.yml` keeps Node for the scripts, adds the toolchain and a cache of Cargo's folder.

## The swap

One pull request, when `--against` finds nothing on both systems, `not_there` is asked for nowhere, and the user has seen the figures:

1. Measured side by side, packed the same way, in one run and in turns, on both systems, against the last Node server: memory at rest, with the catalogue open, after finding values in code, after an update, and at its highest; the time to start and to the first answers; processor time; the size of the program. It is swapped only when it is better and nothing is lost.
2. `server/` goes, `server-next/` takes its name; `contracts/tools.json` comes; `structure.json`, `AGENTS.md`, ADR-009's and ADR-010's points as ADR-011 says.
3. What uses the Node server's code from outside is changed:

   | File                                               | Now                                                 | Then                                                                        |
   | -------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------- |
   | `scripts/program-server.ts`                        | starts `main.ts`, imports the checkout's mark       | builds and starts the executable, works the mark out from its path          |
   | `scripts/check/server-answers.ts`, `server-ask.ts` | the list of operations, the shorter form for agents | `contracts/tools.json`; what the two ways in share is told from the answers |
   | `scripts/check/from-code-look.ts`                  | runs the operations in its own process              | asks a server                                                               |
   | `scripts/count-code-values.ts`                     | reads values and the layout itself                  | asks `list_code_values`                                                     |
   | `package.json`                                     | installs, starts and checks `server/` with npm      | the same names, with Cargo                                                  |

4. The tests of `server/tests/` that go through the operations stay as the server's acceptance tests: they move to `tests/server/` and are asked of the built executable. The packages only they need move to the root's `package.json`. Those that call Node's code go; Rust's own have taken their place.

**The way back** is the last version with the Node server: the settings, the projects' files and the preset have the same form in both, so an older version installed over a newer one goes on where it was. The commit before the swap keeps the tag `server-node`. For the first two releases after the swap a serious fault is answered by giving out that version again under a new number, not by a mend in haste.

## Open

| Question                                                                                                                                                                                                                      | Until it is decided                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Scripts with Flow's types: Babel reads them, oxc does not. None of the 2,314 files of the projects tried has them. Proposed: Node stops reading them too, in a change of its own on `main`, and names such a file as not read | the comparison asks for one (`src/flow.js` in `server-odd.ts`), so it stays a difference |
