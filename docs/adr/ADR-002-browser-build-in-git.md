# ADR-002 The browser build of src/lib is kept in git

Status: accepted, 2026-12-11 (the user, issue #22).

## Context

- The systems' code moves into `src/lib` as TypeScript modules (`docs/restructure-plan.md`).
- A browser does not run `.ts`, and does not load ES modules from a page opened by double-click (`file://`).
- Decks are opened that way: the example, a project's deck, and a deck packed into one file. So are the catalogue and the template viewer until step 6 of the plan.
- The code-manager rules keep built output out of git (`dist/`).

## Decision

- `npm run build:lib` (`vite-lib.config.ts`) writes `public/lib/design-system.js`. It is one classic script, unminified, that puts `Layout` and `UI` on `window`.
- That file is tracked in git, so that a deck, and a project that takes the system, open it with no build step.
- `npm run check:lib` (`scripts/check-lib.mjs`, part of `npm run check`) builds into a temporary folder and fails when the tracked file differs. A change to `src/lib` is therefore committed together with its build.

## Consequences

- Every change to `src/lib` runs `npm run build:lib` before its commit; the check says so when it was forgotten.
- A diff of a change to `src/lib` shows the change twice: once in the source and once in the build.
- React pages import the modules from `src/lib` and do not use this file.
