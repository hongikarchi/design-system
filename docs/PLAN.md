# design-system plan

The order of the work and how each step is verified. Tasks and their status live only in the issues, never here.

## Before a pull request

`npm run check` passes.

## Milestones

The first version of the program. What it promises is `docs/PRD.md`; what it does is `docs/SPEC.md`; what is open is in the issues (#46). The office projects used to verify milestones 1 and 3 are chosen in issue #58 and are not named here.

Every milestone is verified twice: once by a person on the program's screen, and once by an agent in Claude Code through the MCP tools alone, where each write shows its `dry_run` diff in the conversation before it is written and a write without a preview is refused.

| Milestone | Verified by |
|---|---|
| 1. Open a project, view its design system, change its values | On this repository and on the office project chosen in #58: a team member who has not seen the project links it and names its point colour, its body type size and its parts from the screen within 1 minute, timed; then changes the point colour and a type size, and the project's own page, run from its folder, shows both with no hand edit of code |
| 2. Add parts from a preset, apply a whole preset | On a project just made with code-manager's `init --template web`: one part of the office preset is added in one action, and the project's `npm run check` passes; on a second such project, the whole preset is applied in one action, and `npm run check` passes without a hand edit |
| 3. Build a design system back from code | On the repository chosen in #58: a script outside the program collects every distinct colour literal and `font-size` value in its tracked CSS, SCSS and HTML; `list_code_values` finds at least 9 in 10 of them |
| 4. Match Figma | One value changed in the program; an agent writes `get_figma_variables` into the project's Figma file with its own Figma connection; the variable read back from Figma equals the value in the project's code, and no value was typed by hand |
| 5. Install on Windows and macOS | The packed program is installed on one Windows PC and one Mac of the office that have never run it from source; on each, milestone 1's check is repeated, and Claude Code on that PC lists the program's tools |
