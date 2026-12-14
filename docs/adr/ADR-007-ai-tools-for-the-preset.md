# ADR-007 AI design tools may raise the finish of the preset, on the office-derived base

Status: accepted, 2026-12-14 (the user, issue #238).

## Context

- On 2026-12-10 the user decided that the look and the components are taken from the office's own finished work, not invented here (`AGENTS.md`). The preset built that way (`src/tokens/`, `src/lib/`) is this program's first preset (`docs/PRD.md`).
- Issue #238 read three posts on AI design skills and traced each tool to its source: most of them deal a look of their own (themes, palettes, style lists); a few check or polish a screen that already exists (Impeccable, Unslop, the checks in Hallmark).
- The user, 2026-12-14 (#238): "AI 도구를 활용해서 우리 preset을 좀 더 완성도 있게 일단 만들고, 이후에 작업을 할 때 괜찮은 ai 스킬이나 그런게 있으면 그거를 활용해서 디벨롭하는 것도 좋지 않을까? 우리는 일단 preset을 만들고, 그거를 바탕으로 좀 더 디벨롭을 하면서 결국 각 프로젝트에서는 front design을 할테니까" (use AI tools to bring the preset to a higher finish first, and later develop it with good AI skills as they appear; the preset is the base each project's front design builds on).

## Decision

- **The base stays.** The office's finished work remains the source of the preset's values and parts. It is not replaced by a tool's theme, palette or style list.
- **AI tools may raise its finish.** An AI design skill or tool may be used to critique, check and polish the preset's values and parts, and later to develop it further, when a better tool appears.
- **The user sees and picks.** Each change a tool proposes is shown before and after, side by side on the same part, and only what the user accepts is kept. A trial starts small: one or two parts.
- **A tool is tried before it is adopted.** It runs as a temporary tool (`npx`, or installed under `.scratch/`), not as a dependency of this repository or a global install, until the user adopts it. Its licence and what it sends over the network are noted first.
- **Public repository.** Nothing under `examples/` and nothing of a project is sent to an outside service. Text taken from a tool is rewritten in our own words, or its licence's credit is kept.

## Consequences

- `AGENTS.md` and `docs/DESIGN.md` state the base and point here; "never invented" now means that the base is not invented, not that no tool may touch it.
- A value changed by such a polish may differ from the office's source; the change's pull request says which value moved and why, as any change to `src/tokens/` does.
- Which tools are tried, and how they compared with the `ui-review` skill, is recorded on issue #238.
