# ADR-009 The server is a part of its own, `server/`

Status: accepted, 2026-12-14. It applies the code-manager skill's rules (`references/structure.md`, "Several parts"; `references/languages.md`) to the process ADR-003 and ADR-004 decided on.

## Context

- The program needs a process that reads and writes project folders and serves the API and the MCP tools (ADR-003, ADR-004). Until now the repository was one part, the web template at the root, whose tree has no place for code that runs outside the browser.
- Three tasks build on it at once (#64, #65, #66), and the screens call it (#60).

## Decision

- **`server/` is a second part**, in TypeScript (the thin server of a screen), with its own `package.json`, lockfile, tests (`server/tests/`) and `check`. The screens stay the part at the root; moving them into a folder of their own is the user's decision and not needed for this.
- **`contracts/operations.ts` holds every shape that crosses**: the operations with their inputs and answers, the errors, the events, the port. It is the only definition. The server owns it and answers in it; the screens import it. It imports no package, so that both parts load it as it is.
- **Node runs the TypeScript directly**, without a build. Packing is ADR-006's.
- **One registry makes an operation both ways in.** An operation is defined with `defineOperation` (reads) or `defineWrite` (writes) and named in `server/src/operations/index.ts`; the API route and the MCP tool follow from that. Input is checked with one zod schema, which is also the tool's input schema.
- **One function writes into a project**: `Writes.run` (`server/src/write/writes.ts`). A `defineWrite` operation only works out its change; the preview, the checks on the path and on changed files, and the writing are never its own.
- **MCP through the official SDK** (`@modelcontextprotocol/server`), without sessions, so that it follows the protocol's versions.
- **In development** `npm run dev` starts the screens alone, as before, and `npm run dev:server` the server. Vite passes `/api/v1` on to it. Vite sets the server's own `Origin` only on a call from the page it serves itself; any other page's call keeps its `Origin`, which the server refuses.

## Considered

- The server inside `src/lib/`: the template keeps `src/` for what runs in the browser.
- Starting the server from `npm run dev`: every worktree's Vite would ask for the one fixed port, and a screen could reach another worktree's server without saying so.
- npm workspaces: one lockfile for both, against the rule that a part builds and is tested alone.

## Consequences

- `npm install` at the root installs `server/` too (`postinstall`), and `npm run check` at the root runs the server's checks.
- A second copy of the server (another worktree, a trial) needs a port and a settings folder of its own: `DESIGN_SYSTEM_PORT`, `DESIGN_SYSTEM_DATA`.
- A shape is changed in `contracts/operations.ts`, with SPEC when the behaviour changes; both parts' type checks then show who has to follow.
