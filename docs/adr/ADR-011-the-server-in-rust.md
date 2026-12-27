# ADR-011 The server in Rust

Status: that the whole server moves, and in which order, is the user's decision of 2026-12-26 (issue #549). How it is done is written here before the port. It is in effect since step 1 of the swap (`docs/rust-server.md`, "The swap"): the program runs the Rust server. `server/` in Node stays beside it until step 2.

## Context

- The server runs all day beside a person's other programs. In Node it takes 35 MB at rest after it was made lighter (52 MB before), of which an empty Node is 19, and 294 to 381 MB at its highest. A skeleton in Rust with the address, the MCP protocol and the page rested at 1 MB and started in 0.04 seconds.
- A server half in one language and half in the other takes more memory than either, and is two things to keep right. A part that starts for one request and ends was measured and gains only while values are looked for.
- The code-manager skill has Rust for core logic that lives long. What Node was chosen for in ADR-009, a thin server for a screen, the server has not been for some time: it reads code, works out values and writes files.

## Decision

- **The whole server is written anew in Rust, as one executable, and takes the Node server's place in one step.** No release ever holds a half of it. It is made part by part in `server-next/`, which nothing uses until then: on `main` since 2026-12-27, as finished pieces are merged as they are done, not on a branch of its own until the swap as planned first.
- **Same answers.** It gives the same answers, writes the same files byte for byte and refuses in the same words. What may differ is a closed list (`docs/rust-server.md`, "The rule"), and a check holds the two against each other (`scripts/check/server-answers.ts`). A wrong answer is mended in Node first.
- **It is swapped only when it is better and nothing is lost**, on Windows and on macOS, by figures the user has seen. The way back is the last version with the Node server; both keep the settings, the projects' files and the preset in the same form.
- **`contracts/operations.ts` stays the one definition of the shapes.** The Rust server has types of its own, and the check gives its answers to the TypeScript compiler as the types of the contract. Nothing is generated. The tools' names, descriptions and inputs become data beside it, `contracts/tools.json`.
- **The MCP protocol is spoken by code of our own**, not by an SDK.
- **The crates** are those of the table in `docs/rust-server.md`; a further one needs its reason there.

### What it replaces, from the swap on

| Where | Until then | From then on |
|---|---|---|
| ADR-009, the server's language | TypeScript | Rust |
| ADR-009, "Node runs the TypeScript directly" | no build | Cargo builds it; a finished server can be named to `npm run dev` instead |
| ADR-009, "Input is checked with one zod schema" | zod, which also gives the tool's input schema | `contracts/tools.json`, which the server sends and checks by |
| ADR-009, "MCP through the official SDK" | `@modelcontextprotocol/server` | our own, below |
| ADR-010, "The server is one executable with Node inside" | Node's single executable application | the executable Cargo builds; its name and place stay |

The rest of both holds: a part of its own in `server/`, one registry that makes an operation both ways in, one function that writes into a project, one command that starts both in development, the packing of the preset and the page, the updates.

## Considered

- **Leaving it in Node**, made lighter: done first, and the figure to beat. The highest use stays in the hundreds of megabytes, since what Node frees it gives back late.
- **Only finding values in code, in Rust**: nothing at rest, and slower from the second time on, since nothing is kept.
- **rmcp, the protocol's own SDK for Rust** (3.17.0): it differs from the Node server in nearly every answer, down to the type of the body, and brings what a server with tools only never uses. It is looked at again when the protocol gets a version that Claude or Codex needs and ours does not speak, or when the server is to offer more than tools.
- **Go or C#**: smaller than Node at rest, larger than Rust; a third reason would be needed to go off the skill's table.
- **swc for reading scripts**: it reads Flow's types, which oxc does not. oxc gave the same place as Babel for each of 987,815 pieces of code in 2,314 files, and is the smaller. The few scripts with types that only Flow has are read by hermes-parser after it; swc would have done that too, for four times the size.
- **Types made from the contract by a generator**: one more tool, for some forty shapes that the compiler already holds.

## Consequences

- Who works on the server needs Rust, and on Windows the C++ build tools; who works on the screens does not.
- The build folder takes some 1.5 GB in each worktree that builds the server.
- What JavaScript does by itself (sorting, cutting, writing numbers) is code of ours where an answer shows it.
- When the protocol moves on, its new version is written here by hand.
- The licences of the crates go into `THIRD-PARTY-NOTICES.txt` in the place of Node's and the packages'.
