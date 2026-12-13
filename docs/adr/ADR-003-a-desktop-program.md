# ADR-003 design-system becomes a desktop program over project repositories

Status: accepted, 2026-12-14 (the user, issue #46).

## Context

- Until now this repository was the office's design system as code: values, the UI, drawing and layout systems, page templates, and a catalogue page to look at them.
- The user decided on 2026-12-14 that it becomes a program that manages the design system of each project (`docs/PRD.md` says why and for whom). The PRD names no technology (code-manager, `documents.md`), so the choices behind it are recorded here.

## Decision

- **A desktop program** for the office's team, on Windows and on macOS, built the way AccountSwitch is: a process on this PC that serves a React screen and its API on `127.0.0.1` only, packed as an app. Nothing of it runs on a server elsewhere. The packing is chosen when the first version is built.
- **It works on repository folders on this PC.** A project is a folder of a repository the person has cloned; the program reads and writes the design system's files there (`docs/SPEC.md`, "Projects"). It needs no hosted service and has no accounts of its own: what a person may change follows their own access to that repository, and any work on a hosted service (GitHub, Figma) is done with the person's or the agent's own sign-in.
- **How a change reaches a project's repository** (a branch and a pull request, or a direct edit) is not fixed by the program; the person and the agent choose it for each change.
- **What this repository has built so far is the first preset**: the values, the three systems and the page templates. Presets are inside the program and installed with it (the user, issue #46). The program keeps the templates as part of a preset; filling them with a project's content is done in that project.
- **AI work is done by agents outside the program** (Claude in Paseo), through its AI access (ADR-004). The program holds no AI model.
- **Figma is generated from the design system when needed**; no Figma library is kept as a source (as before, `AGENTS.md`).

## Consequences

- This repository holds both the program and its first preset; a change to a preset's values or parts is a change to this repository.
- `AGENTS.md`, `README.md` and `docs/DESIGN.md` describe the program, not a reference repository (issue #59).
- The catalogue page (`src/pages/`) is the starting point of the program's screen.
- The program writes into repositories that are not its own, so every write is shown before it is written (ADR-004).
