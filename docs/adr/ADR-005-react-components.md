# ADR-005 React components named after the catalogue

Status: accepted, 2026-12-14 (issue #52; the rule for other projects was sent to them the same day in #52's comment, and is kept here).

## Context

- The UI, drawing and layout parts are a registry: each item's `render(p)` in `src/lib/<system>/` returns its markup as a string (`class="ui-<id>"` and `data-*` attributes), wired by `UI.init` (`src/lib/ui/ui.ts`). The catalogue (`src/lib/catalog/catalog.json`) is that registry as data: per item its `id`, its `html.attributes`, its `defaults` and its `parts`.
- The program's own screens are React (ADR-003), and so are the office's web projects (code-manager's web template). Neither can use a markup string as a component.
- project-manager and finance-dashboard build their screens tonight from this design system and were told to write thin React components of their own, named and propped by the rule below, to be swapped for this repository's when they ship.

## Decision

- **Where.** One folder per catalogue item: `src/components/<id>/<Name>.tsx`, with its test `<Name>.test.tsx` beside it. `<Name>` is the id in PascalCase (`text-field` is `TextField`, `layout-card` is `LayoutCard`). Component ids are unique across the three systems (checked over `catalog.json`, 2026-12-14), so the id alone names the folder.
- **Props.**
  - One prop per key of the item's `defaults`, under the same name. A key with a hyphen is written in camelCase (`has-action` is `hasAction`, `has-target` is `hasTarget`): a JSX prop with a hyphen is not type-checked.
  - Its type is the union of the strings in the item's `html.attributes` (`variant?: 'primary' | 'secondary' | 'ghost' | 'danger'`), `'true'` and `'false'` included as strings; its default is the `defaults` value. The component writes each prop as the `data-*` attribute of the same key on its root, exactly as `render(p)` does.
  - `children` is the item's main content (a button's label). Each other entry of the item's `parts` that the caller fills is a prop named after the part in camelCase (a button's `icon`, a text field's `label` and `helperText`); parts the component draws itself (a scrim, a chevron) are not props.
  - `className` and the root element's own props (`onClick`, `disabled`, `aria-*`) pass through.
  - `state` keeps the catalogue's shown states for pictures (a mockup's hover). On a live screen hover, press and focus come from CSS; `state="disabled"` also sets the element's own `disabled`.
- **Look.** A component has no CSS of its own: it imports the system's (`src/lib/ui/ui.css` and its topic's `src/lib/ui/topics/<topic>.css`), so one stylesheet serves the registry and React. The page loads the fonts and `src/tokens/tokens.css` once.
- **Behaviour.** Opening, closing and moving focus are React state in the component, not `UI.init`.
- **One markup.** Each component's test renders it with its defaults and with each single-prop variant, and compares the class and the `data-*` attributes with the registry's `render(p)` of the same props.
- **What ships.** A component of a catalogue item is a part of the first preset. The program's own pieces (its frame, its change dialog, a row of the values screen) are not: they live under `src/pages/`, never in `src/components/`, and never in the map.
- **How other projects take them.** `design-system.map.json` gets a `components` entry per component folder (`"src/components/button": "button"`), added when the component is built. code-manager's `design-system add` already has the `components` kind; the program's `create_part` brings one part with what it needs (`docs/SPEC.md`, "Presets"). A project's own stand-in of the same name is swapped by removing its folder and bringing the part.
- **Which first.** The UI-system components the program's screens use (`docs/DESIGN.md`, "Screens"), at the screens stage (issue #60). The others, drawing and layout ones included, follow the same rule when a React screen needs them.

## Consequences

- A change to an item's markup is made in its registry entry and its React component together; the test fails when they differ.
- Other projects' stand-ins written by the rule are swapped one by one with no change at the places that use them.
- code-manager's `design-system` command, as installed on 2026-12-14, cannot finish that swap by itself:
  1. `design-system update` reads the map recorded in the project's `design-system.json` when it was added, not the source's current map, so a `components` entry added here later never reaches a project that already ran `add`.
  2. A source file whose place the project already fills with its own different file is listed as "in the way" and left; there is no way to say "replace my stand-in with the source's".
  Until the skill covers both, the swap is: remove the stand-in's folder, then bring the part with the program's `create_part`, or run `add` in a project that has not run it yet.
