# The program's server

How the server in `server/` is built, where each fact about it is written, and what goes wrong first when it is changed. What it does is `docs/SPEC.md`; that it is a part of its own is ADR-009, that it is in Rust ADR-011, how it is packed ADR-010.

## A developer's PC

- **Rust**, through rustup; `server/rust-toolchain.toml` names the version, and rustup fetches it by itself. On Windows also the C++ build tools of Visual Studio (the linker and the Windows SDK), on macOS Xcode's command line tools, which the window's build needs already.
- The first build takes half a minute for trying things out and one minute as it is given out, a build after a change a few seconds. It lies in `.build/cargo`, which git ignores and removing the worktree removes: 1.5 GB in each worktree, some 3 GB with both kinds of build.
- **Who only works on the screens needs no Rust**: `npm run dev:sample` shows them without a server, and `DESIGN_SYSTEM_SERVER` names a finished one to `npm run dev`, such as the installed program's. Without either, `npm run dev` builds the server first and says in one sentence what is missing when it cannot.
- In Git Bash, when it does not know Cargo: `export PATH=~/.cargo/bin:$PATH`.

## Checking a change

| What | Command | What it holds |
|---|---|---|
| Cargo's own | `node scripts/check/server.ts cargo` | format, clippy, and the tests in `server/src/`: what no address reaches (git missing, a write that fails half way, a path that would leave the project, a preview that is too old) and the tables of forms (how a colour, a selector or a script is read) |
| The acceptance tests | `npm run test:server`, or `node scripts/check/server.ts tests`, which builds first | what the right answer is: `tests/server/`, asked of the built executable, or of the one `DESIGN_SYSTEM_SERVER` names. Not `npx vitest run` alone: it starts more at once than the time limits allow |
| Every answer | `node scripts/check/server.ts answers` | every operation, both ways in, against the types of the contract and against what the server said before; what it asks and how what is written down is renewed: the head of `scripts/check/server-answers.ts` |

- A change of what the server says changes `scripts/check/server-recorded.json` too, in the same commit; its difference is read like code.
- `release.yml` runs the first two on macOS as well.
- For a build on macOS that no Mac is at hand for: `cargo clippy --target aarch64-apple-darwin --all-targets -- -D warnings`.
- To measure time or memory, take the PC's turn first (`scripts/check/README.md`, "One run at a time"), and read the project once before, so that the disk is warm.

## Where each fact is

| Fact | Where |
|---|---|
| Operations, what each is for, which of them write | `docs/SPEC.md`, "API and MCP tools" |
| The tools' names, order, descriptions and inputs | `contracts/tools.json`. The server is built with it, sends it for `tools/list` and checks every input by it |
| Shapes of inputs, answers, errors, events; the port and the paths | `contracts/operations.ts`. The server has types of its own; `scripts/check/server-forms.ts` gives its answers to the TypeScript compiler as those of the contract |
| Error codes | `docs/SPEC.md`, "Errors and limits"; what helps after each: `server/src/errors.rs`; its status: `status` in `server/src/http.rs` |
| Error sentences | the calls of `refuse(`, `invalid(` and `outside(` in `server/src/` |
| What is said of a wrong input | `server/src/js/zod.rs`: the sentences are zod's, which the server had in Node |
| What an agent is given of a change | `server/src/write/summary.rs` |

A new operation is an entry of `contracts/tools.json`, its shapes in `contracts/operations.ts` and an arm in `server/src/operations/registry.rs`. The input checks know only what the inputs use so far: an object with no further keys, text, yes or no, a whole number, a choice, a list, a map of texts.

## The address

`127.0.0.1` only, port 47180 or `DESIGN_SYSTEM_PORT`. All of it is asked in `scripts/check/server-wire.ts`.

| Request | Answer |
|---|---|
| any, with a `Host`, `Origin` or `Sec-Fetch-Site` that is not the server's own | 403 `invalid_input` |
| `POST /api/v1/<operation>` | 200, or the status of the error's code. The body is JSON of at most 1 MB sent as `application/json`; an empty one is `{}` |
| the same with another method; an operation that does not exist | 405; 404 |
| `GET /api/v1/ai_access` | `{on, port}`, with the header `x-design-system-checkout`: which checkout's server it is |
| `GET /api/v1/quiet` | what the window asks before it updates the program (`docs/SPEC.md`, "API and MCP tools") |
| `GET /api/v1/events` | an event stream: `retry: 1000`, then one `data:` line for each event, and `:` every 25 seconds |
| `GET /api/v1/page_address` | `{port, key}`: where the compared pages are (the next section) |
| `/mcp` | the MCP protocol; a body of at most 4 MiB, at most 100 messages in one |
| any other | the page (`server/src/page.rs`), or 404 when the server has none |

- **The port is taken** by another program: started by the window (`--with-parent`) with a page to show, the server takes any free port, serves the page and says `{on: false, port, why: "port_taken"}`; every operation is then 503 `unreachable`. Otherwise it says so on its error output and ends with 1.
- **`--with-parent`**: the server ends when its input closes. It takes no new connection then, waits for the calls that have begun and for their answers to leave (at most 10 seconds), finishes a write that has begun however long that takes, and closes what is still open. The window waits for its end for up to 2 minutes and then ends it by force, so nothing else may hold it up.
- **Its first line of output** is `design-system: <address> (agents: <address>/mcp, pages: <address>)`. The window reads the address from it.
- **The MCP protocol** is spoken in both of its forms, without sessions: the older one, opened with `initialize` (`2024-11-05` to `2025-11-25`), answers as an event stream; in the newer one (`2026-07-28`) every request says of itself what it is, and the answer is plain JSON. Several requests in one body are answered one after the other. Why it is our own code, and when an SDK is looked at again: ADR-011.

## The address of compared pages

화면 비교 opens pages of a linked project, which run their own scripts. They are served from an address of their own (`server/src/pages.rs`), so that a browser keeps them apart from the program's page. It is asked in `tests/server/http.test.ts`, and in a browser by `scripts/check/compared-pages.ts`.

| Request | Answer |
|---|---|
| any, with a `Host` or `Origin` that is not this address's own, or from another site. The program's page, at another port of the same name, may open a page in a frame and nothing else | 403 `invalid_input` |
| `GET` or `HEAD` `/<key>/<project>/<write>/<before or now>/<file>` | the project's file, with its type; the file's real place must lie in the project (`real_file` in `server/src/write/target.rs`) |
| the same with another method | 405 |
| any other: no operation, no `/mcp` and no page of the program is here | 404 |

- **The port** is 47181 beside 47180 when it is free, so that a page that stays open while the server is started again can still show them; otherwise any free one. **The key** is another one at each start.
- **Who may show them:** every answer has `frame-ancestors` with the program's own addresses, and the program's page has `frame-src` with this one. No answer has a CORS header.
- **The program's page cannot read them.** `contracts/measure.js` is written into each page after its doctype and answers the program's page by `postMessage`; `src/lib/program/compare.ts` takes the answer as data of a known shape. Both kinds of frame in `src/pages/Compare.tsx` have a `sandbox` with `allow-same-origin`, which is right only while the two addresses differ.
- **In development** Vite serves the program's page, and `scripts/program-server.ts` names its port in `DESIGN_SYSTEM_SCREENS_PORT`. A second Vite that shares the server has another port, so its 화면 비교 cannot show them.

## Files

| File | Read | Written | In `server/src/` |
|---|---|---|---|
| `projects.json` in the settings folder | at every call | yes, through a file beside it | `project/project_list.rs` |
| `design-system.map.json`, `design-system.json` | yes | yes | `project/layout.rs`, `project/record.rs` |
| the value files and their mirror `src/tokens/tokens.ts` | yes | only the lines a change touches; line ends and the byte order mark stay | `project/css.rs`, `edit_css.rs`, `mirror.rs` |
| the project's code | what git lists, up to 1 MB of text and 32 MB as it lies there | only the places a write names | `code/` |
| `.mcp.json`, `.codex/config.toml` | yes | yes, the program's own entry only | `operations/ai.rs` |
| git's own files | yes, to see a change without starting git | never | `project/git.rs`, `watch.rs` |
| the preset: its files, its map, its earlier versions | yes | never | `preset/` |

- Git is started as a program, never linked, without a window and without the caller's `GIT_*` variables. A question to git is answered by git alone: filters, hooks and a file monitor are left out, and nothing is fetched.
- **A write waits for the one before it in the same root**, a preview too: a lock per root, held through the plan. The entries, held previews and what can be undone lie behind a mutex that is held for moments only.
- The new contents are laid down beside their files, several at once, and take their places one after the other only when all of them stand there: all of the files or none.
- On Windows every second look of the watcher takes the folders' word for the time and size of a file, which costs a third less; what a listing is behind with shows at the next look.
- A server that lies alone is given its preset and its page by `DESIGN_SYSTEM_PRESET` and `DESIGN_SYSTEM_PAGE`; a packed one finds them beside itself (`resources.rs`).

## Crates

All of them allow use in a program that is given out; their notices go into `THIRD-PARTY-NOTICES.txt`. The versions are in `server/Cargo.toml`. A further crate needs its reason in this table, in the change that brings it.

| Crate | For |
|---|---|
| axum | the address |
| tokio | what axum runs on; one thread for the address, others for reading files |
| futures-core | the one trait through which axum sends an answer that is not over at once; axum brings it anyway |
| serde (`derive`, `rc`), serde_json (`preserve_order`) | JSON with its keys in order; `rc` for an entry of the activity, which the list, its events and its preview share |
| sha2 | the record of a preset's files |
| oxc_parser, oxc_ast, oxc_ast_visit, oxc_allocator, oxc_span | reading scripts |
| hermes-parser | reading scripts with types that only Flow has, when oxc has given up. Young and little used, so it is asked of nothing else; swc, the established one, makes the executable four times as much larger |
| icu_collator | sorting as `localeCompare(…, 'en')` does; the standard library has none |
| regex | the patterns; one that looks ahead or behind, which it cannot, is written by hand |

Not taken: `rmcp` (ADR-011); `similar`, since a change is shown as jsdiff shows it, which it does not do for one in ten; `notify`, since the server looks once a second; `git2`, since what a person's own git says is the answer.

The C runtime is inside the executable (`server/.cargo/config.toml`): a person's PC may not have its DLL.

## What JavaScript does

The server was in Node before, and the screens and the projects still go by JavaScript's rules. Each of these shows in an answer or in a file.

| In JavaScript | In Rust |
|---|---|
| lengths, cuts and places count UTF-16 units | count and cut so (`js/text.rs`). Every limit in characters is one of units, and a cut never parts a pair |
| `sort()` compares UTF-16 units; every sort is stable | not `str`'s order, which differs above U+FFFF |
| `localeCompare(…, 'en')`, once with `numeric` | icu_collator with the same options |
| `trim` and `\s` take U+FEFF and not U+0085; `\w`, `\d`, `\b` are ASCII; `i` folds without Unicode; `.` stops at U+2028 | patterns go through `js/pattern.rs`, which says so to the crate |
| `JSON.stringify`: whole numbers as keys come first, `1.0` is `1`, `1e21` has its exponent; `Number('')` is 0 | `js/json.rs`, `js/number.rs` |
| bytes that are no UTF-8 become U+FFFD; UTF-16 files with a byte order mark are read | the same replacement, one for each bad piece as WHATWG says |
| `fs.realpathSync.native` | `canonicalize` puts `\\?\` before a Windows path: take it off, and `\\?\UNC\` too (`js/path.rs`) |
| an error of the file system is named `EPERM`, `EBUSY`, `ENOENT`… in a sentence | name the system's numbers so |

The keys of an answer have a fixed order, which `server-recorded.json` holds. `serde_json`'s `remove` puts the last entry in the place of the one that goes: `shift_remove` keeps the order.

## Reading scripts

A script is read by oxc, then as `.tsx`, then by hermes with Flow's types (`code/script.rs`, `code/script/flow.rs`). A file nobody reads is named in `skipped`, so nothing is lost in silence. Not read are:

- a script with a mistake that oxc does not go on after, such as a missing `;` between two words or a `const` without a value
- one with types only Flow has and, beside them, `await` or `return` outside a function, or an export under a name in quotes (#606)
- one with more than 10,000 brackets open at once: the parser would run out of the stack, which ends the program and not the request. For the same reason `each_deep` gives its threads 1 GB of reserved stack; a recursive `Drop` is such a depth too

## Building and packing

`scripts/program/rust-server.ts` says how Cargo is asked, the same for the packed program, `npm run dev` and the checks, so that it builds once. `scripts/program/build-server.ts` puts the executable beside the page and the preset.

- **A Rust executable names the folders it was built in**, the account's name with them. `--remap-path-prefix` takes them out, and `packed-files.ts` looks.
- `THIRD-PARTY-NOTICES.txt` has the crates and their licences as `cargo metadata` lists them. The licence is read from the crate's own folder; one without a licence file stops the build.
- On GitHub the executable is kept from run to run (`kept-server.yml`), by a key over all that is built into it. A new file outside `server/` that `include_str!` names belongs in the key; `tests/check-plan.test.ts` says so.

## Traps

- `DESIGN_SYSTEM_PORT=0` is not "any port" but 47180, a person's own program. Always give a free port and `DESIGN_SYSTEM_DATA`.
- `connect_ai` writes the settings of Claude and Codex of whoever runs the server. Ask it of a trial server only with `DESIGN_SYSTEM_HOME` set to a folder of the trial's own.
- Node 24.15.0 ends by itself now and then on Windows, without a word (0xC0000409, #300; Git Bash shows 127). Run the check again and say so.
- A made string in Rust with a colour in it (`"#fff"`) needs `r##"…"##`.
- macOS has no 127.0.0.2, so a test there holds the bound address and does not ask at another.
