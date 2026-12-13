# design-system product requirements

Why the product exists, who uses it with what problem, what success is, and what it does not do. How it behaves is in `docs/SPEC.md`, never here. A change to any section below is written here before SPEC or code.

Status: approved by the user on 2026-12-14 (issue #46).

## Why

Building a design system for a front end, and then keeping it in order, is one of the hard parts of front design. The values and parts live as code in a project's folders, where they cannot be seen, and changing them means reading and editing that code.

design-system is a desktop program that shows a project's design system as a visual dashboard over its code. The dashboard is linked to the folder of the project's repository where the design system lives; what is changed on the dashboard is written back to those files. With it, anyone can, by sight and without reading code:

- change the point colour;
- add a part (a component) from a preset;
- adjust the values: type sizes, spacing, margins.

The same control is open to Claude: the program offers its tools through an MCP server, with a skill that tells an agent how to use them, so an agent in Paseo can do on a project what a person does on the dashboard.

Beyond that, the program applies a preset to a project, builds a design system back from code that has none, and keeps the project's Figma in step with its code. What this repository has built so far (the UI, drawing and layout systems and the page templates) becomes its first preset.

## Who, with what problem

| Who | Problem |
|---|---|
| The office's team, on Windows PCs and on Mac | A project's colours, type and parts are scattered in its code; they cannot see them, compare them with another project, or change them without reading code. |
| The AI agents the team works with in Claude (in Paseo) | They rebuild values and parts for each project, cannot tell which ones a project already has, and have no single way to change them. |

Work that needs AI (reading code, drawing in Figma) is done by the agent, not inside the program.

## Success

Numbers approved by the user on 2026-12-14; the second and third items added on 2026-12-14 after the purpose was sharpened.

- A team member opens a project's repository in the program and sees its colours, type, spacing and parts on one screen within 1 minute, without reading code.
- The point colour, a type size, a spacing or a margin changed on the dashboard is written into the linked files of the project, and the project's own page shows the change, with no hand edit of code.
- A part from a preset is added to a project from the dashboard in one action, and the project's own check passes.
- The office preset is applied to an empty web project in one action, and the project's own check passes without a hand edit.
- For a repository with no design system, the values and parts found in its code are listed for the user to accept or reject; at least 9 in 10 of the colours and type sizes used in its CSS are found.
- A value changed in the program shows in the project's code and in its Figma file the same way, with nothing copied by hand.
- An agent in Claude does everything the dashboard does (change a value, add a part, apply a preset) through the program's MCP tools and skill; it changes a project's design system only through them, and every change is shown to the user before it is written.
- The program installs and runs on Windows and on macOS.

## Not in scope

- An AI model inside the program: AI work is done by agents in Paseo.
- A Figma library file kept as the source: Figma is generated from the design system when needed.
- Making a project's decks and documents: the program keeps and shows the page templates as part of a preset; filling them with a project's pictures and text is done in that project with an agent (user, 2026-12-14).
- Hosting, or accounts of its own: the team's access follows the repositories' access on GitHub.
- How a change reaches a project's repository (a branch and pull request, or a direct edit) is not fixed by the program; the user and the agent choose it for each change.

