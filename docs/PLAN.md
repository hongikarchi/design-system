# design-system plan

The order of the work and how each step is verified. Tasks and their status are not kept here when the project tracks work in issues.

## Before a pull request

`npm run check` passes.

## Milestones

The first version of the program. What it promises is `docs/PRD.md`; what is open is in the issues (#46).

| Milestone | Verified by |
|---|---|
| 1. Open a project, view its design system, change its values on the dashboard | On this repository and on one other project of the office: the user opens it, changes the point colour and a type size, and sees them in the project's own page |
| 2. Add parts from a preset, apply a whole preset | On an empty web project: one part added, then the whole preset applied; the project's own check passes |
| 3. Build a design system back from code | On one repository with no design system: what is found is compared with the colours and type sizes of its CSS |
| 4. Match Figma | One value changed in the program shows in the project's code and in its Figma file |
