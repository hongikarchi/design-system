# Working notes

studio-kit is where the office keeps what it reuses when it makes pages, decks and diagrams: a design system reference, design components, and the trials that prove them. It starts from one real piece of work, a page that shows how a competition project was produced, and keeps what that work teaches as assets.

This repository is private. It was started on 2026-12-10 with nothing carried over about look or components: those are settled here, with the user, and written here.

## What is worked on here

Each line is its own track with its own issues and branches.

| Track | What it is |
|---|---|
| Design system reference | The terms and rules people use for screens: UI terms, UX, layout and grid rules, and visual concepts such as hyperrealism or glassmorphism. Written so a person can name what they want and an agent can follow it. |
| Components | Reusable pieces with a settled look, starting with the commit-graph ("git graph") visualization of a project's work. |
| Examples | Real pages built from the components. The first is the production-process page of a competition project. Its content comes from that project's own repository and session; this repository does not invent it. |
| Trials | Trying the office's common procedures on real pages: Figma to HTML, HTML to Figma, a front page in TypeScript. What works is handed on as a common skill. |

## Rules

- The user's current request comes first.
- Concept and references come before building. Show the user a screen only with its real pictures in place.
- A project's content (its name, client, pictures, facts) lives only under `examples/<project>/`. Components and the reference name no project.
- Pictures and other heavy files stay out of git (`.gitignore`); `examples/<project>/assets/` is filled on each PC from the project's own folder.
- A procedure that proves itself here becomes a common skill on the side that keeps the office's shared skills. That side is public, so nothing from `examples/` goes there.
- Commit and push only when asked. No secrets in the repository, issues or commit messages.

## Language

Follow the user's global rules: talk to the user in Korean; documents people read are in plain Korean; documents agents read (this file, specifications, decisions, code comments, commit messages) are in English.

## Workspaces (Paseo)

- Branch prefix: `studio-kit`. Flow: **direct**. Task branches are `studio-kit_<task>` (lowercase letters, digits, hyphens); they start from `main` and their pull requests target `main`. Other names follow the naming table of the `paseo-workflow` skill.
- Work is tracked in GitHub issues, one issue per task, written in plain Korean.
- The coordinator tab works in the main checkout on `main`. It talks with the user, writes issues, hands out tasks and merges. It changes no code there and never stashes, resets or switches branches there.
- Each task gets a Paseo workspace on a new worktree branched off `origin/main`, with its own agent; its pull request targets `main`. An agent already in a worktree works in place and opens its pull request from it.
- Archiving a workspace backs up what git does not keep (`paseo.json` teardown) into the folder each PC sets with `git config paseo-workflow.backupDir`, usually `%USERPROFILE%\Desktop\studio-kit-backup`.
