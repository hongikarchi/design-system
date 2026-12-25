# ADR-007 The UI look is the shadcn/ui direction, built as our own parts, composed and polished with AI tools

Status: accepted, 2026-12-14 (the user, issue #238); amended the same day (the user, issue #251): the base of the UI system changed, the way of working stays; amended 2026-12-26 (the user): Claude picks a look, not the user.

## Context

- On 2026-12-10 the user decided that the look and the components are taken from the office's own finished work, not invented here (`AGENTS.md`). The preset built that way (`src/tokens/`, `src/lib/`) is this program's first preset (`docs/PRD.md`).
- Issue #238 read three posts on AI design skills and traced each tool to its source. The user, 2026-12-14 (#238): use AI tools to bring the preset to a higher finish first, and later develop it with good AI skills as they appear; the preset is the base each project's front design builds on.
- Issue #251 then used four such tools for real on one product page and a sheet of twelve parts, each tool twice (from the start; developing the existing version), and had the nine versions judged blind by two models of different makers. The look taken from the office's application came last with both, by a wide margin; its weak points were type, hierarchy, density and composition, not colour. The versions that developed the existing one with a tool (2nd to 5th) beat the ones the same style tools made from the start (6th, 8th). First came a version built with shadcn/ui's public code.
- The user chose that version's look as the direction, without the coloured band that showed the share of each status over the list ("저거 너무 구린데"), then had a second model refine the composition of the page built from our parts, and said yes to the result with four corrections (a smaller title, facts in two columns, a quiet delete button, a 3:1 edge for fields and boxes).

## Decision

- **The base of the UI system is the direction of shadcn/ui** (https://github.com/shadcn-ui/ui, MIT): the values of its zinc theme and the sizes, weights and anatomy of its components, restated as this system's own values and parts. Its notice is kept in `src/lib/ui/LICENSES/shadcn-ui.txt`. No file of it is copied and none of its packages is a dependency. The fonts, the role names, the three levels of value and the sizes under a finger stay this system's own (`docs/ui.md`, "Where the look comes from").
- **The layout and drawing systems keep their base**: the office's own documents and deck. A change of the UI system's values must not move a document page or a drawing.
- **Built first, then composed and polished.** A part or a page is built from this system's values and parts first. AI tools then compose and polish it: a reference library is read for a part's anatomy and states, a model or a skill proposes changes of composition, a checker measures accessibility. A page's look is not generated from nothing by a style tool.
- **Claude picks a look** (since 2026-12-26; before, the user picked each one). The user left it to Claude's judgement ("나는 너의 디자인 안목을 믿는다"). Each change is still drawn before and after, side by side on the same screen, and looked at; Claude picks, writes in the issue what was picked and why, and takes out what was not. A new dependency and anything paid still go to the user before they are used.
- **No number is drawn twice.** No band, bar or ornament that only repeats a count shown beside it: a count lives in its filter, its tab or its tile.
- **A tool is tried before it is adopted.** It runs as a temporary tool (`npx`, or installed under `.scratch/`), not as a dependency of this repository or a global install. Its licence and what it sends over the network are noted first. A site's terms of use are read before it is read by script; what they forbid is not done, whatever its `llms.txt` says.
- **Public repository.** Nothing under `examples/` and nothing of a project is sent to an outside service. Text or values taken from a tool or a library are rewritten in our own words and roles, or its licence's notice is kept. Nothing measured or copied from a catalogue site of other people's components goes into the system.

## Consequences

- `AGENTS.md`, `docs/DESIGN.md` and `docs/ui.md` state the base and point here.
- The values of the UI system no longer equal the office application's; a project that brought the preset before takes the new values with the preset's next version (the program's 프리셋 새 버전 받기), and its screens grow: body 13 to 14, controls 30 to 36, rows to 40.
- Which tools were tried and what each found is on issues #238 and #251. The parts are redrawn in groups; until a part is redrawn it wears the new values on its old anatomy.
