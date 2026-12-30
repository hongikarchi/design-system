# design-system product requirements

Why the product exists, who uses it with what problem, what success is, and what it does not do. How it behaves is in `docs/SPEC.md`, never here. A change to any section below is written here before SPEC or code.

## Why

Building a design system for a front end, and then keeping it in order, is one of the hard parts of front design. The values and parts live as code in a project's folders, where they cannot be seen, and changing them means reading and editing that code.

design-system lets anyone see a project's design system at a glance and change it by sight, without reading code, and the change lands in the project's own code. With it, anyone can:

- change the point colour;
- add a part (a component) from a preset;
- adjust the values: type sizes, spacing, margins.

The same control is open to Claude: an agent can do on a project everything a person does in the program.

Beyond that, the program applies a preset to a project, builds a design system back from code that has none, and keeps the project's Figma in step with its code. What this repository has built so far (the UI, drawing and layout systems and the page templates) becomes its first preset.

## Who, with what problem

| Who | Problem |
|---|---|
| The office's team, on Windows PCs and on Mac | A project's colours, type and parts are scattered in its code; they cannot see them, compare them with another project, or change them without reading code. |
| The AI agents (Claude) the team works with | They rebuild values and parts for each project, cannot tell which ones a project already has, and have no single way to change them. |

## Success

One item per promised feature. Other documents name an item by its bold word.

- **First use.** Before linking a folder, a team member can tell who can change what, where it is saved, and how to begin. They can distinguish an example from a project file, and know that an external AI tool is optional and can perform the same project operations.
- **See.** Success when a team member opens a project's repository in the program and sees its colours, type, spacing and parts at a glance within 1 minute, without reading code.
- **Change.** Success when the point colour, a type size, a spacing or a margin changed in the program lands in the project's own code, and the project's own page shows the change, with no hand edit of code. Before saving, the person can tell what is still pending and how to save it.
- **Add a part.** Success when a part from a preset is added to a project in one action, and the project's own check passes.
- **Apply a preset.** Success when a team member can see the office preset before deciding and it is applied to an empty project in one action, and the project's own check passes without a hand edit.
- **Update from a preset.** Success when a project that took an earlier version of a preset gets the newer one in one action: what the project did not change is new, what it changed is as it was and is shown, and the project's own check passes. Projects that took only selected files can see and update that selection with its dependencies. A missing version history is visible. Before saving, the person knows what stays and what might look different. They can undo the update during the same session if the affected files have not changed since.
- **Pick a look.** Success when a person sees every look of the preset on whole screens in their own project's values, picks one and has it saved in one confirmation, after which the project's page wears it; and can take it back for a day. Where the program cannot be sure of the page, it changes nothing and says what to do by hand.
- **Build back.** Success when, for a repository with no design system, at least 9 in 10 of the colours and type sizes used in its code are found and offered as the start of its design system, near-identical ones together and each with a suggested name; and when the values a person chooses are put in and the code changed to use them in one confirmation, after which the project's pages look as they did, but for the places the person chose to merge, which were shown before the write. This includes one-line pages, without manual edits. If an affected HTML page cannot load the new values, stop before writing and explain which page needs attention.
- **Figma.** Success when a value changed in the program shows in the project's code and in its Figma file the same way, with nothing copied by hand.
- **Agents.** Success when an agent in Claude does everything a person does in the program (change a value, add a part, apply a preset) through the program, and every change is shown to the user before it is written.
- **Install.** Success when the program installs and runs on Windows and on macOS.

## Not in scope

- An AI model inside the program: AI work is done by the team's agents.
- A Figma library kept by hand as the source of the design system.
- Making a project's decks and documents: page templates come with a preset, but filling them with a project's pictures and text is not done here.
- Accounts of its own: what a person may change follows the access they already have to the project's repository.
- One fixed way for a change to reach a project's repository: the person, or the agent with them, chooses it for each change.

