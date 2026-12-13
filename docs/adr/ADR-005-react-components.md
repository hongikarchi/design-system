# ADR-005 React components named after the catalogue

Status: accepted, 2026-12-14 (issue #52). It refines the rule sent to other projects the same day in #52's comment; what it adds is listed under "Consequences".

## Context

- The UI, drawing and layout parts are a registry: each item's `render(p)` in `src/lib/<system>/` returns its markup as a string (a class such as `ui-button`, and `data-*` attributes), wired by `UI.init` (`src/lib/ui/ui.ts`). The catalogue (`src/lib/catalog/catalog.json`) is that registry as data: per item its `id`, `kind`, `html.class`, `html.attributes`, `defaults` and `parts`.
- The program's own screens are React (ADR-003), and so are the office's web projects (code-manager's web template). Neither can use a markup string as a component.
- project-manager and finance-dashboard build their screens tonight from this design system. #52's comment told them to write thin React components of their own, named after the catalogue's ids with props named after its `defaults`, to be swapped for this repository's when they ship.

## Decision

- **Which items.** One React component per catalogue item of kind `component`. Terms and page templates are not components.
- **Where and what name.** The folder is the item's `html.class` without the `ui-` prefix, which for a UI item is its id (`button`, `text-field`) and for the other systems keeps their prefix (`draw-north-arrow`, `layout-page`, `layout-card`). The file is `src/components/<folder>/<Name>.tsx`, `<Name>` the folder in PascalCase (`TextField`, `DrawNorthArrow`, `LayoutPage`), with its test `<Name>.test.tsx` beside it. Folders are unique (checked over `catalog.json`, 2026-12-14), and no name shadows a JavaScript or DOM global.
- **Props from `defaults`.**
  - One prop per key of the item's `defaults`, under the same name; a key with a hyphen is written in camelCase (`has-action` is `hasAction`), since a JSX prop with a hyphen is not type-checked.
  - Its type is the union of the strings in the item's `html.attributes` for that key (`variant?: 'primary' | 'secondary' | 'ghost' | 'danger'`), `'true'` and `'false'` included as strings; its default is the `defaults` value. The component writes it as the `data-*` attribute of the same key on its root, exactly as `render(p)` does.
  - `state` keeps the catalogue's shown states for pictures (a mockup's hover). On a live screen hover, press and focus come from CSS.
  - A `state` that the component's own values decide (a linear meter past its limit) may be left out: the component then works it out from them, and a given `state` wins (for pictures). Its doc comment says so.
  - A layout part's `frame` and `mode` belong to its page: the registry writes them on `.layout-page`, and every rule that reads them is on the page (`docs/layout.md`, "Frames" and "Light page and dark page"). The part takes neither and follows the page it sits in; they are props of the page's own component, `layout-page`, whose root is the `.layout-stage` it stands in, as `render(p)` draws it. Its other keys are written as the layout system writes them, only when not the default (`layout-facts`'s `data-align="start"`).
- **Props from `parts`.** Which parts are the caller's to fill is recorded in the registry, not guessed: each component item gains `slots` in its registry entry, exported to `catalog.json`: `children`, the one part that is the item's main content (a button's `label`), if any, and `props`, the other parts the caller fills (a text field's `label` and `helper-text`). Every other part (a scrim, a chevron) is drawn by the component. A part in `props` is a prop named after it in camelCase (`helperText`); when that name is also a `defaults` key, the part's prop takes the suffix `Content` (a button's `icon` is the variant, `iconContent` the icon itself). `slots` is added with the first components (issue #60).
- **The element's own props.** `className`, `ref`, event handlers and `aria-*` go to the element a person acts on: the root, except where the root wraps a form element (`checkbox`, `radio` and `switch` put a `<label>` around an `<input>`), where they go to that form element. A `defaults` key that names one of that element's own props:
  - when it means the same thing (`checked`, `disabled`), the prop is the element's own, with its own type (`checked?: boolean`, plus `indeterminate?: boolean` where the catalogue has that value), and the component writes the `data-*` attribute from it;
  - otherwise the catalogue's key keeps the name and the element's own prop is fixed by the component (`button-loading`'s `type` is the variant; its element is always `type="button"`).
  - A shown state `disabled` whose registry markup keeps the element focusable (`aria-disabled`, so a reason beside it is reached and read: `list`'s row) is the prop `disabled?: boolean` written as `aria-disabled="true"`, not the element's own `disabled`; the component then ignores a press.
- **Look.** A component has no CSS of its own: it imports its system's stylesheets (for a UI item `src/lib/ui/ui.css` and its topic's `src/lib/ui/topics/<topic>.css`; for a drawing or layout item the files its system's document names), so one stylesheet serves the registry and React. The page loads the fonts and `src/tokens/tokens.css` once.
- **Behaviour.** Opening, closing and moving focus are React state in the component, not `UI.init`.
- **One markup.** Each component's test renders it with its defaults and with each single-prop variant, and compares the class and the `data-*` attributes with the registry's `render(p)` of the same props.
- **What ships.** A component of a catalogue item is a part of the first preset (`docs/SPEC.md`, "Presets"). The program's own screens are pages under `src/pages/`, composed of these components and the frame (`app-frame`, `docs/DESIGN.md`, "Missing parts") with no layout code of their own (`AGENTS.md`); nothing of them is in `src/components/` or in the map.
- **How other projects take them.** `design-system.map.json` gets a `components` entry per component folder (`"src/components/button": "button"`), added when the component is built. code-manager's `design-system add` already has the `components` kind; the program's `create_part` brings one part with what it needs (`docs/SPEC.md`, "Presets").
- **Which first.** The components the program's screens use (`docs/DESIGN.md`, "The program's screens"), at the screens stage (issue #60). The others follow the same rule when a React screen needs them.

## Consequences

- A change to an item's markup is made in its registry entry and its React component together; the test fails when they differ.
- Against #52's comment, this rule adds: camelCase for hyphenated keys, PascalCase file names, string-union types, `slots` for `children` and part props with the `Content` suffix on a clash, the element's own props and how a clash with them is settled, `state` for pictures only, and no `frame` or `mode` on a layout part. A stand-in written by the comment alone may differ in these; it is brought to this rule before it is swapped. The coordinator passes this list to project-manager and finance-dashboard.
- Until `slots` is in `catalog.json`, a project that writes a stand-in chooses `children` and the part props itself, by the part names of `parts`, and checks them against `slots` when it comes.
- code-manager's `design-system` command, as installed on 2026-12-14 (its `templates/web/design-system.mjs`), cannot finish a swap by itself:
  1. `design-system update` expands the mapping recorded in the project's `design-system.json` when it was added, not the source's current map, so a `components` entry added here later never reaches a project that already ran `add`.
  2. A source file whose place the project already fills with a different file of its own is listed as "in the way" and left; there is no way to say "replace my stand-in with the source's".
  Until the skill covers both, a stand-in is swapped by removing its folder and bringing the part with the program's `create_part`, which records it in `design-system.json` (`docs/SPEC.md`, "`design-system.json`"). `design-system add` works only in a project with no `design-system.json` yet.
