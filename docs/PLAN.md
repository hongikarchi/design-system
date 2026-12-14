# design-system plan

The order of the work and how each step is verified. Tasks and their status live only in the issues, never here.

## Before a pull request

The checks in `AGENTS.md`, "Rules".

## Milestones

The first version of the program. What it promises is `docs/PRD.md`; what it does is `docs/SPEC.md`; what is open is in the issues (#46). The office projects used to verify milestones 1 and 3, and the answer key for milestone 1 (which value is the point colour, the body type size, one spacing and one margin, and the list of parts), are written in issue #58 before the check; they are not named here.

Each milestone's check is done twice where it changes something: once by a person on the program's screen, and once by an agent in Claude Code with the `design-system` skill (issue #63), through the MCP tools alone. In the agent's pass, every write shows its diff in the conversation and on the program's screen before it is written, and a write sent without a preview returns `preview_required` (`docs/SPEC.md`, "Writing"). Timing, outside scripts and installing are done by a person only.

| Milestone | PRD Success | SPEC sections | Issue | Verified by |
|---|---|---|---|---|
| 0. Screens, before any feature (code-manager's stages: the front is confirmed before the back end) | every item but **Install**, as each shows on a screen | "Screens" | #53 (Figma), #60 (the front in code) | A reviewer agent checks against SPEC's "Screens" that every operation is reachable from a screen and every screen action that reads or changes something is an operation. Then the user clicks through the Figma mockups along their prototype links and through the front at its preview address, every screen and state of "Screens" with sample data, and confirms the front in #60 |
| 1. Open a project, view its design system, change its values | **See**, **Change**, **Agents** | "Projects" (all its parts), "Watching projects", "Writing", "API and MCP tools", "Errors and limits" | #64; #63 for the agents' side | On this repository, linked through its `design-system.map.json`, and on the office project of #58. A team member who has not seen the project starts a timer when its folder is chosen, and within 1 minute names from the screen the values and parts of the answer key, all matching it. Then the point colour, a type size, a spacing and a margin are changed on the screen; the project's own page, run from its folder, shows all four (the computed style of an element that uses each value equals the new value), and `git diff` shows no file changed outside the value files and `tokens.ts` |
| 2. Add parts from a preset, apply a whole preset | **Add a part**, **Apply a preset** | "Presets" | #65 | On a project just made with code-manager's `init --template web`: one part of the office preset is added in one action, and the project's `npm run check` passes. On a second such project: the whole preset is applied in one action, replacing the placeholders, and `npm run check` passes with no hand edit |
| 3. Build a design system back from code | **Build back** | "Building a design system back from code" | #66 | On the repository of #58: `scripts/count-code-values.ts` collects, from the files `list_code_values` reads, every colour and type size of the kinds SPEC lists, counting forms of one colour or size once. `list_code_values` finds at least 9 in 10 of them. Then three of the found literals are kept with `create_value` in one sitting, and `list_values` shows each with the literal it was found as |
| 4. Match Figma | **Figma** | "Figma" | #67 | One value is changed in the program. An agent writes `get_figma_variables` into the project's Figma file with its own Figma connection, then reads the variable back: a colour equals the code's value when Figma's channels are scaled to 0–255 and rounded, a number equals it exactly, and an alias names the same value as the code's `var()`. No value was typed by hand |
| 5. Install on Windows and macOS | **Install** | "Installing and running" | #68 | The packed program, downloaded from this repository's Releases (ADR-006), is installed on one Windows PC and one Mac of the office that have never run it from source. On each: milestone 1's check is repeated with a team member new to that project, and both Claude Code and Codex on that PC list the program's tools |
