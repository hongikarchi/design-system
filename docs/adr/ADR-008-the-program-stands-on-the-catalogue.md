# ADR-008 The program stands on the catalogue

Status: accepted, 2026-12-14 (the user, issue #60).

## Context

- The program's screens were built first as a window of their own under `/app`, from the Figma mockups: a side column of screens, and the parts, values and presets as lists and tables.
- The user found them bewildering beside the catalogue (`/`), which shows every part by its live look in a grid of cards, with a tree at the left and the chosen part's properties and values at the right, 2026-12-14: "기존에 만들어놨던게 괜찮은데 ... 지금은 뭔가 아예 list 형식으로 바뀌어서 좀 당황스럽네" (what was already made is good; now it has turned into lists altogether, which is confusing).
- A plan with mock-ups on the catalogue's frame was shown, and the user accepted it with its recommendations.

## Decision

- **One page.** The catalogue's page is the program. With no project chosen it is the catalogue as it was; a project chosen at the top of the left column makes the same page show that project.
- **The catalogue's frame is kept:** the rail, the tree, the cards, the right column. The program adds to it and does not rearrange it.
- **The preset is not a screen of its own.** The cards show the preset; what the project has is marked, what only the preset has steps back and offers 이 프로젝트에 추가.
- **Changed values are collected and written in one go.** They gather under 변경, one preview shows them all, and 쓰기 writes them as one change. `update_value` therefore takes several changes in one call; it still writes all of them or none.
- **What reads best as a table stays a table:** 코드에서 찾기, 대응 파일, Figma 변수 and 활동 keep their content and move into the frame.

## Considered

- The parts as cards inside `/app`: started and stopped. It would have kept two frames for one design system.
- A second page that looks like the catalogue: the two would have drifted apart.
- A preview for every single value: a person tries several values before one is right, and each try would have opened a dialog.

## Consequences

- The move was made in two batches, both 2026-12-14. `/app` is gone; an address under it opens the catalogue. The sitemap and the wireframes are drawn from the new frame. The Figma frames show the old window until they are captured again.
- The catalogue draws with the registry's markup (`src/lib/catalog/catalog.ts`); what it shows of a project is `src/lib/catalog/project-view.ts`, what is true of the project `src/lib/program/session.ts`, which reads it through one door (`src/lib/program/api.ts`; sample content until #64). The screens and dialogs are React components (`src/pages/`).
- The catalogue gets a phone form, which it lacked: below `--screen-pc-from` the two columns lie over the cards, one at a time.
- The two columns' widths are the person's (the user, 2026-12-14, after the office's desktop tool): their edge is the split view's divider (`UI.divider`), not a handle of the page's own.
- `scripts/check/app-drive.ts` keeps guarding the catalogue with no project open; `scripts/check/program-drive.ts` guards the program on it.
