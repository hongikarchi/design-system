# ADR-009 The server is a part of its own, `server/`

Status: accepted, 2026-12-14; in Rust since ADR-011, which says what that changed here. It applies the code-manager skill's rules (`references/structure.md`, "Several parts"; `references/languages.md`) to the process ADR-003 and ADR-004 decided on.

## Context

- The program needs a process that reads and writes project folders and serves the API and the MCP tools (ADR-003, ADR-004). Until now the repository was one part, the web template at the root, whose tree has no place for code that runs outside the browser.
- Three tasks build on it at once (#64, #65, #66), and the screens call it (#60).

## Decision

- **`server/` is a second part**, in Rust (ADR-011), with its own `Cargo.toml`, lockfile and tests. What is asked of the built server from outside is in `tests/server/`. The screens stay the part at the root; moving them into a folder of their own is the user's decision and not needed for this.
- **`contracts/operations.ts` holds every shape that crosses**: the operations with their inputs and answers, the errors, the events, the port. It is the only definition. The screens import it; the server has types of its own, which a check holds to it (ADR-011). It imports no package.
- **Cargo builds it**; a finished server can be named to `npm run dev` instead. Packing is ADR-010's.
- **One registry makes an operation both ways in.** An operation is named in `contracts/tools.json`, with its input, and in `server/src/operations/registry.rs`; the API route and the MCP tool follow from that. Input is checked by `contracts/tools.json`, which is also what the tools are listed from.
- **One function writes into a project**: `Writes::run` (`server/src/write/writes.rs`). An operation that writes only works out its change; the preview, the checks on the path and on changed files, and the writing are never its own.
- **MCP by code of our own**, without sessions (ADR-011).
- **Compared pages are served from an address of their own**, since they are a linked project's and run their own scripts (`docs/rust-server.md`, "The address of compared pages").
- **In development one command starts both.** `npm run dev` and `open-catalog.cmd` start Vite, and a Vite plugin (`scripts/program-server.ts`) starts the server with it and ends it with it. Vite passes `/api/v1` on to it. It sets the server's own `Origin` only on a call from the page it serves itself; any other page's call keeps its `Origin`, which the server refuses.
  - The server answers which checkout it is. A second start of the same checkout shares it; with another checkout's server, or another program, at the port, the screen is told that the server is off, and never reaches the other one.
  - `npm run dev:sample` (Vite's mode `sample`) shows the screens on sample content without a server; the browser checks build in that mode.

## Considered

- The server inside `src/lib/`: the template keeps `src/` for what runs in the browser.
- Starting the server by a command of its own only (as at first): the user opens the program by one double-click and works with a real folder.
- npm workspaces: one lockfile for both, against the rule that a part builds and is tested alone.

## Consequences

- `npm run check` at the root does not run the server's checks: `docs/rust-server.md`, "Checking a change".
- A second copy of the server (another worktree, a trial) needs a port and a settings folder of its own: `DESIGN_SYSTEM_PORT`, `DESIGN_SYSTEM_DATA`.
- A shape is changed in `contracts/operations.ts`, with SPEC when the behaviour changes; both parts' type checks then show who has to follow.
