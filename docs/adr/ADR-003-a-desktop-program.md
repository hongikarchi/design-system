# ADR-003 design-system becomes a desktop program over project repositories

Status: accepted, 2026-12-14 (the user, issue #46).

## Context

- Until now this repository was the office's design system as code: values, the UI, drawing and layout systems, page templates, and a catalogue page to look at them.
- The user decided on 2026-12-14 that it becomes a program that manages the design system of each project (`docs/PRD.md` says why and for whom). The PRD names no technology (code-manager, `documents.md`), so the choices behind it are recorded here.

## Decision

- **A desktop program** for the office's team, on Windows and on macOS, built the way AccountSwitch is: a local server and a React screen on this PC, packed as an app. The packing is specified when the first version is built.
- **It works on repository folders on this PC.** A project is a folder of a repository the person has cloned; the program reads and writes the design system's files there (`docs/SPEC.md`, "Projects"). It has no server and no accounts of its own: what a person may change follows their own access to that repository.
- **How a change reaches a project's repository** (a branch and a pull request, or a direct edit) is not fixed by the program; the person and the agent choose it for each change.
- **What this repository has built so far is the first preset**: the values, the three systems and the page templates. The program keeps the templates as part of a preset; filling them with a project's content is done in that project.
- **AI work is done by agents outside the program** (Claude in Paseo), through its AI access (ADR-004). The program holds no AI model.
- **Figma is generated from the design system when needed**; no Figma library is kept as a source (as before, `AGENTS.md`).

## Consequences

- `AGENTS.md`, `README.md` and `docs/DESIGN.md` still describe a reference repository; they are rewritten for the program in their own change.
- The catalogue page (`src/pages/`) is the starting point of the program's screen; the screens are specified after their references are agreed (issue #46).
- The open issues of the reference era are regrouped into preset work and program work (issue #46).
