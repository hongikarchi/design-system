# design-system product requirements

Why the product exists, who uses it with what problem, what success is, and what it does not do. How it behaves is in `docs/SPEC.md`, never here. A change to any section below is written here before SPEC or code.

Status: draft, not yet approved by the user (issue #46).

## Why

Every project of the office builds its screens and documents with its own colours, type and parts, set again each time. The look drifts between projects and between the code and Figma of one project, and nobody can see a project's design system in one place.

design-system becomes a desktop program that keeps the design system of each project in one place: it opens a project's repository, shows its values and parts, applies a preset to it, builds a design system back from code that has none, and keeps the project's Figma in step with its code. What this repository has built so far (the UI, drawing and layout systems and the page templates) becomes its first preset.

## Who, with what problem

| Who | Problem |
|---|---|
| The office's team, on Windows PCs and on Mac | A project's colours, type and parts are scattered in its code; they cannot see them, compare them with another project, or change them without reading code. |
| The AI agents the team works with in Paseo | They rebuild values and parts for each project and cannot tell which ones a project already has. |

The program connects to AI agents the way an MCP server does: an agent in Paseo calls the program's tools to read and change a project's design system. Work that needs AI (reading code, drawing in Figma) is done by that agent, not inside the program.

## Success

Draft numbers, to be confirmed by the user.

- A team member opens a project's repository in the program and sees its colours, type, spacing and parts on one screen within 1 minute, without reading code.
- The office preset is applied to an empty web project in one action, and the project's own check passes without a hand edit.
- For a repository with no design system, the values and parts found in its code are listed for the user to accept or reject; at least 9 in 10 of the colours and type sizes used in its CSS are found.
- A value changed in the program shows in the project's code and in its Figma file the same way, with nothing copied by hand.
- An AI agent in Paseo reads and changes a project's design system only through the program's tools, and every change is shown to the user before it is written.
- The program installs and runs on Windows and on macOS.

## Not in scope

- An AI model inside the program: AI work is done by agents in Paseo.
- A Figma library file kept as the source: Figma is generated from the design system when needed.
- Making a project's decks and documents: the program keeps and shows the page templates as part of a preset; filling them with a project's pictures and text is done in that project with an agent (user, 2026-12-14).
- Hosting, or accounts of its own: the team's access follows the repositories' access on GitHub.
- How a change reaches a project's repository (a branch and pull request, or a direct edit) is not fixed by the program; the user and the agent choose it for each change.

