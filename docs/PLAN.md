# design-system plan

What is open of the program's first version, and how it is verified. Tasks and their status live only in the issues; the checks before a pull request are in `AGENTS.md`, "Rules".

## Milestones

All five are built and released. What is left is seeing them done by people, and is tracked in #64 and #68. The office projects used, and the answer key of milestone 1, are in #58; they are not named here. In an agent's pass every write goes through the MCP tools alone, with its diff shown in the conversation and on the program's screen before it is written.

**1. Open a project, view its design system, change its values** (#64)
- A team member who has not seen the project starts a timer when its folder is chosen, and within 1 minute names from the screen the values and parts of the answer key.
- The point colour, a type size, a spacing and a margin are changed on the screen. The project's own page shows all four (the computed style of an element that uses each equals the new value), and `git diff` shows no file changed outside the value files and `tokens.ts`.

**3. Build a design system back from code** (#64)
- `scripts/count-code-values.ts` counts what `list_code_values` finds: at least 9 in 10 of the colours and type sizes, in the named places and everywhere.
- Three of the found literals are kept in one sitting, and `list_values` shows each with the literal it was found as.

**4. Match Figma** (#64; the direction waits on #57)
- One value is changed in the program. An agent writes `get_figma_variables` into the project's Figma file with its own Figma connection and reads the variable back: a colour equals the code's value when Figma's channels are scaled to 0–255 and rounded, a number equals it exactly, and an alias names the same value as the code's `var()`. No value was typed by hand.

**5. Install on Windows and macOS** (#68)
- The program, downloaded from this repository's Releases, is installed on one Windows PC and one Mac of the office that have never run it from source. On each, milestone 1's check is repeated with a team member new to that project, and both Claude Code and Codex list the program's tools.

Milestone 2 (add a part, apply a preset, bring its newer version) is closed: #65, #258. Whether new presets can be made is the user's question in #56.
