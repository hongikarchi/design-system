# Working notes

design-system is the office's design system: three systems that share one value frame, the way of making pages from them, the examples built that way, and trials of the office's common procedures. How the three systems share values, and what each keeps on purpose, is stated once in `docs/ui.md`, "Systems".

| Need | Read |
|---|---|
| What it promises, to whom, and what it does not do | `docs/PRD.md` |
| How it behaves | `docs/SPEC.md` |
| How it looks | `docs/DESIGN.md` |
| How a product screen is composed, and Korean type on it (proposed) | `docs/screens.md` |
| Order, milestones, how to verify | `docs/PLAN.md`; the move to the code-manager web template: `docs/restructure-plan.md` |
| Why a decision was made | `docs/adr/` |
| Which common skills the project uses, and their values | `SKILLS.md` |
| What it is, for people | `README.md` |

This repository is public: the user made it public on 2026-12-11 to share it, and chose to keep it so with `main` unprotected. On 2026-12-10 the user decided that the look and the components are taken from the office's own finished work, not invented here; for the layout and drawing systems that still holds (the office's proposal documents and its deck). For the UI system the user decided on 2026-12-14, after a blind comparison in which that look came last, that the base is the direction of shadcn/ui (MIT; its notice is `src/lib/ui/LICENSES/shadcn-ui.txt`), built as this system's own values and parts, composed and polished with AI tools (issue #251); how a change of look is picked, and by whom, is `docs/adr/ADR-007-ai-tools-for-the-preset.md`. Nothing of a client's identity is carried in.

## What is worked on here

Each line is its own track with its own issues and branches.

| Track | Where |
|---|---|
| UI system: the parts of a screen | `src/lib/ui/` |
| Drawing system: marks and rules on drawings | `src/lib/drawing/` |
| Layout system: frames, grid, type roles and parts of a page or deck, and the page templates built on it | `src/lib/layout/`, `src/lib/templates/` |
| The program's server: the API and the MCP tools (ADR-009; its move to Rust: ADR-011, `docs/rust-server.md`) | `server-next/`, in Rust, which the program runs; `server/`, in Node, which it is held against until it goes: what the server does is changed in both; the shapes shared with the screens: `contracts/operations.ts` |
| The program as it is installed: its window on Windows and macOS, and how it is packed (ADR-010) | `desktop/windows/`, `desktop/mac/`, `scripts/program/`, `.github/workflows/release.yml`; the steps of a release and its texts: `docs/releases/` |
| The one set of fonts | `public/fonts/` |
| The way of making a page from the systems | `docs/making-a-page.md` |
| Examples: real pages built that way. Their content comes from the project's own repository and session; this repository does not invent it | `examples/<project>/` |
| Trials of the office's common procedures on real pages (the Figma round trip). What works is handed on as a common skill | |

## Rules

- The user's current request comes first.
- Concept and references come before building. Show the user a screen only with its real pictures in place.
- Every text on a screen needs a reason; what each screen shows at which level is agreed with references before building (the per-screen table in `docs/making-a-page.md`).
- No band, bar or ornament that only repeats a number shown beside it (the share of each status drawn over a list of counts): a count lives in its filter, its tab or its tile.
- A page is built from templates and components only, with no page-specific layout code; a gap is fixed in the system.
- No Figma library file is kept; Figma is generated on demand from the registry (`src/lib/catalog/catalog.json`, `public/figma/`).
- A project's content (its name, client, pictures, facts) lives only under `examples/<project>/`. Components and the reference name no project.
- Pictures and other heavy files stay out of git (`.gitignore`); `examples/<project>/assets/` is filled on each PC from the project's own folder.
- **Checks** (the user's decision, 2026-12-25, issue #421). The full check set (`npm run check:all`) runs once before a release, on the content that is released. Before a merge, the checks that cover the changed files run once, on the final content: `npm run check:all -- --changed` picks them (`scripts/check/README.md`, "The checks of a change"), and picks the full set itself when a shared file changed or one it does not know. The checks it leaves out are no longer run before a merge, so a fault that only one of them sees, or that two merged changes make only together, shows at the release. While working, run only the single checks that cover the files touched. The sample theme is read once over all topics, with no picture per topic (the user's decision, 2026-12-14, issue #254).
- **Structure.** Folders, file names and where tests live follow the `code-manager` skill (`references/structure.md`), web template; this project's exceptions are in `structure.json`. The move into that tree runs step by step (`docs/restructure-plan.md`). `npm run check` (types, tests, format, structure) is part of every run of the checks above.
- Throwaway probes and notes go into `.scratch/` and are deleted when the task ends.
- A procedure that proves itself here becomes a common skill on the side that keeps the office's shared skills. That side is public, so nothing from `examples/` goes there.
- **Releases** (the user's standing approval, 2026-12-14, issue #68). When a useful batch is on `main` and its checks passed, a new version is published without asking each time. The coordinator decides when; one tab does it, by the steps of `docs/releases/README.md`.
  - A batch is released when it changes something a person using the program notices.
  - Patch version for fixes, minor version for new functions or a new look.
  - The release text is Korean, for people who are not developers; the packed files are looked through every time.
  - Choices of behaviour still go to the user first, before they are on `main`; choices of look follow ADR-007.
- Commit and push only when asked; for a task handed out with leave to merge, and for a release under the rule above, that leave is the asking. No secrets in the repository, issues or commit messages.
- Commits, tracked files and issues are public text: no local paths, account names, file keys or personal data in them. A source is named as "the X repository, `path`". Before a commit, scan what it adds for local paths (`C:\Users`, `Z:\`), account names and Figma file keys.

## Environment

Node 22.18 or newer (the tools in `scripts/` are TypeScript that Node runs directly). `npm install` (it installs `server/` too), then `npm run dev`, which builds the program's server (this needs Rust: `docs/rust-server.md`, "A developer's PC") and starts it together with the screens (ADR-009); `npm run dev:sample` shows the screens on sample content without it. The server writes into the projects linked to it: try it on temporary copies only, with `DESIGN_SYSTEM_DATA` and `DESIGN_SYSTEM_PORT` set to a folder and a port of the trial's own. The commands are the `scripts` of `package.json`. The catalogue (`/`) and the template viewer (`/templates`) are React pages served by Vite; `open-catalog.cmd` at the root starts `npm run dev`'s server and opens the catalogue by double-click (decision 3 of `docs/restructure-plan.md`). Decks still open from disk, with no install.

## Language

Follow the user's global rules: talk to the user in Korean; documents people read are in plain Korean; documents agents read (this file, specifications, decisions, code comments, commit messages) are in English.

## Workspaces (Paseo)

- Branch prefix: `design-system`. Flow: **direct**. Task branches are `design-system_<task>` (lowercase letters, digits, hyphens); they start from `main` and their pull requests target `main`. Other names follow the naming table of the `paseo-workflow` skill. Branches made before 2026-12-11 keep the old `studio-kit_` prefix.
- Work is tracked in GitHub issues, one issue per task, written in plain Korean.
- The coordinator tab works in the main checkout on `main`. It talks with the user, writes issues, hands out tasks and merges. It changes no code there and never stashes, resets or switches branches there.
- Each task gets a Paseo workspace on a new worktree branched off `origin/main`, with its own agent; its pull request targets `main`. An agent already in a worktree works in place and opens its pull request from it.
- When the user has said so for a run of tasks, a task is merged by its own tab once its checks pass, and the coordinator verifies afterwards; otherwise commit and push only when asked.
- Archiving a workspace backs up what git does not keep (`paseo.json` teardown) into the folder each PC sets with `git config paseo-workflow.backupDir`, usually `%USERPROFILE%\Desktop\design-system-backup`.
