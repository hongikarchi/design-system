# Working notes

design-system is the office's design system and the program that manages one in a project: three systems (UI, drawing, layout) on one value frame, the way of making pages from them, and the examples built that way.

| Need | Read |
|---|---|
| What it promises, to whom, and what it does not do | `docs/PRD.md` |
| How it behaves | `docs/SPEC.md` |
| How it looks | `docs/DESIGN.md` |
| How the three systems share values, and each system's rules | `docs/ui.md`, "Systems"; `docs/layout.md`, `docs/drawing.md` |
| How a product screen is composed, and Korean type on it | `docs/screens.md` |
| What is open, and how it is verified | `docs/PLAN.md` |
| Why a decision was made | `docs/adr/` |
| The values the common skills need here | `SKILLS.md` |
| What it is, for people | `README.md` |

This repository is public, with `main` unprotected (the user, 2026-12-11). Nothing of a client's identity is carried in.

Where the look comes from: the layout and drawing systems from the office's own finished work, not invented here (the user, 2026-12-10); the UI system from the direction of shadcn/ui, built as our own values and parts and polished with AI tools (the user, 2026-12-14, #251). How a change of look is picked: `docs/adr/ADR-007-ai-tools-for-the-preset.md`.

## What is worked on here

| Track | Where |
|---|---|
| UI system: the parts of a screen | `src/lib/ui/`; their React components: `src/components/` (ADR-005) |
| Drawing system: marks and rules on drawings | `src/lib/drawing/` |
| Layout system: frames, grid, type roles, parts and page templates | `src/lib/layout/`, `src/lib/templates/` |
| The program's server: the API and the MCP tools (ADR-009; its move to Rust: ADR-011, `docs/rust-server.md`) | `server-next/`, in Rust, which the program runs; `server/`, in Node, which it is held against until it goes: what the server does is changed in both; the shapes shared with the screens: `contracts/operations.ts` |
| The installed program: its windows and how it is packed (ADR-010) | `desktop/windows/`, `desktop/mac/`, `scripts/program/`, `.github/workflows/release.yml`; the steps of a release: `docs/releases/README.md` |
| The one set of fonts | `public/fonts/` |
| Making a page from the systems | `docs/making-a-page.md` |
| Examples: real pages built that way, their content taken from the project's own repository and never invented | `examples/<project>/` |

## Rules

- Concept and references come before building. Show the user a screen only with its real pictures in place.
- Every text on a screen needs a reason; what each screen shows at which level is agreed with references before building (the per-screen table in `docs/making-a-page.md`).
- No band, bar or ornament that only repeats a number shown beside it: a count lives in its filter, its tab or its tile.
- A page is built from templates and components only, with no page-specific layout code; a gap is fixed in the system.
- No Figma library file is kept; Figma is generated on demand from the registry (`docs/ui.md`, "Figma").
- A project's name, client, pictures and facts live only under `examples/<project>/`; components and the reference name no project. Pictures and other heavy files stay out of git: `examples/<project>/assets/` is filled on each PC from the project's own folder.
- **Checks** (the user, 2026-12-25, #421). Before a merge, the checks that cover the changed files run once, on the final content: `npm run check:all -- --changed` picks them (`scripts/check/README.md`, "The checks of a change"). The full set (`npm run check:all`) runs once before a release, on the content that is released; what only a left-out check sees shows there. While working, run only the single checks of the files touched. The sample theme is read once over all topics, with no picture per topic (the user, 2026-12-14, #254).
- **Structure.** The `code-manager` skill's web template; exceptions are in `structure.json`. `src/lib/` holds framework-free TypeScript, so the rule of one `.tsx` per component is for `src/components/` only. The tools in `scripts/` are TypeScript, not Python (the user, 2026-12-11, #22).
- Throwaway probes and notes go into `.scratch/` and are deleted when the task ends.
- A procedure that proves itself here becomes a common skill. That side is public too: nothing from `examples/` goes there.
- **Releases** (the user's standing approval, 2026-12-14, #68). When a batch that a person using the program notices is on `main` and its checks passed, a new version is published without asking each time. The coordinator decides when; one tab does it, by `docs/releases/README.md`. Patch version for fixes, minor for new functions or a new look; the text is Korean, for people who are not developers; the packed files are looked through every time. Choices of behaviour go to the user before they are on `main`; choices of look follow ADR-007.
- Commit and push only when asked; a task handed out with leave to merge, and a release under the rule above, count as asked.
- Commits, tracked files and issues are public text: no secrets, local paths, account names, Figma file keys or personal data. A source is named as "the X repository, `path`". Before a commit, scan what it adds for them (`C:\Users`, `Z:\`).

## Environment

Node 22.18 or newer. `npm install` (it installs `server/` too), then `npm run dev`, which builds the program's server (this needs Rust: `docs/rust-server.md`, "A developer's PC") and starts it together with the screens (ADR-009); `npm run dev:sample` shows the screens on sample content without it. The server writes into the projects linked to it: try it on temporary copies only, with `DESIGN_SYSTEM_DATA` and `DESIGN_SYSTEM_PORT` set to a folder and a port of the trial's own. A double-click on `open-catalog.cmd` runs `npm run dev` and opens the catalogue (`/`); the template viewer is `/templates`. Decks open from disk, with no install.

## Workspaces (Paseo)

- Branch prefix: `design-system`. Flow: **direct**. Task branches are `design-system_<task>` (lowercase letters, digits, hyphens), from `main` and back to `main`.
- Work is tracked in GitHub issues, one issue per task.
- The coordinator tab works in the main checkout on `main`: it talks with the user, writes issues, hands out tasks and merges. It changes no code there and never stashes, resets or switches branches there.
- Each task gets a workspace on a new worktree off `origin/main`, with its own agent. When the user has said so for a run of tasks, its own tab merges it once its checks pass, and the coordinator verifies afterwards.
- Archiving a workspace backs up what git does not keep (`paseo.json`, teardown) into the folder set with `git config paseo-workflow.backupDir`.
