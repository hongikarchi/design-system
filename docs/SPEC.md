# design-system specification

How the project behaves. A behaviour change is written here before the code that implements it.

What the program is, and why it works on repository folders, is ADR-003; its AI access is ADR-004. The screens are not specified yet: they wait for their references (issue #46).

## Projects

- A project is a folder of a repository on this PC that the person links to the program. The program remembers the linked folders on this PC only.
- In a project laid out by the code-manager web template, the design system is `src/tokens/` (the values: `tokens.css`, `tokens.ts`) and `src/components/<name>/` (the parts). `design-system.json` at the project's root records what was brought in from a preset.
- A project laid out otherwise: not specified yet.
- The program writes only inside those places. Every write can first be asked for as a diff (`dry_run`).

## Presets

- A preset is a named set of values and parts a project can take. The first preset is this repository's own: its values (`src/tokens/`), the UI, drawing and layout systems and the page templates (`src/lib/`).

## API and MCP tools

The program's screen and its MCP server use the same API. Each MCP tool wraps one API operation of the same name (ADR-004). `project` is a linked project's id, `preset` a preset's id.

| Tool | What it does | Writes |
|---|---|---|
| `list_projects` | the linked projects: id, name, folder | no |
| `create_project` | links a repository folder as a project (`path`); it reads the design system there | the program's own list only |
| `get_project` | a project's design system at a glance: its values by role, its parts, and the preset it came from | no |
| `delete_project` | unlinks a project; nothing in its folder changes | the program's own list only |
| `list_values` | a project's values, by group (colour, type, spacing, radius, line), with their roles | no |
| `create_value` | adds a value with its role (`name`, `value`, `group`) | `src/tokens/` |
| `update_value` | changes a value (`name`, `value`): the point colour, a type size, a spacing, a margin | `src/tokens/` |
| `delete_value` | removes a value no part uses; refuses when one does, and lists them | `src/tokens/` |
| `list_parts` | a project's parts, with the values each uses | no |
| `create_part` | adds a part from a preset (`preset`, `part`), with the values it needs that the project lacks | `src/components/`, `src/tokens/`, `design-system.json` |
| `delete_part` | removes a part that no page of the project uses; refuses when one does, and lists them | `src/components/`, `design-system.json` |
| `list_presets` | the presets: id, name, how many values and parts | no |
| `get_preset` | a preset's values and parts | no |
| `create_design_system` | gives a project with no design system a whole preset (`preset`) | `src/tokens/`, `src/components/`, `design-system.json` |
| `list_code_values` | the literal colours, type sizes and spacings in a project's code outside `src/tokens/`, each with where it is used and how often. An agent or a person then keeps what belongs in the design system with `create_value` | no |
| `get_figma_variables` | a project's values as Figma variables, for an agent to write into Figma with its own Figma connection | no |

- Every tool that writes takes `dry_run`; with it, the tool returns the change as a diff and writes nothing.
- A tool that reads is marked `readOnlyHint: true`; a tool that writes is marked `destructiveHint: true`.
- A tool given a project that is not linked, or whose folder is gone, returns an error that says so and names `list_projects`.
