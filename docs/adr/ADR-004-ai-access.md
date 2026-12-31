# ADR-004 AI access follows the office rule

Status: accepted, 2026-12-14. The user decided that agents reach the program through an MCP-like connection (issue #46) and set the office rule (AccountSwitch issue #175); the choices below apply that rule and depart from it nowhere. Amended 2026-12-24 (issue #372): the connection is registered per project.

## Context

- The office has one rule for how a program lets Claude control it: the code-manager skill's `references/ai-access.md` (in the AccountSwitch repository, `setup-content/claude/skills/code-manager/`). This ADR follows it and records only this project's own choices.
- design-system is a desktop program that is already running when Claude needs it (ADR-003), and it writes files in other repositories.

## Decision

| Choice | This project |
|---|---|
| Ways in | API, MCP and a skill. No CLI for now: nobody needs the program from a terminal |
| Transport | Streamable HTTP on `127.0.0.1`, port 47180, `Origin` checked; no sign-in |
| Server name | `design-system`, registered for Claude Code and Codex in each project that uses it, in the project's own two files (`docs/SPEC.md`, "설정"), not in user scope: the AccountSwitch repository's `docs/adr/ADR-033-mcp-servers-per-project.md`, applied to this program in its issue #237 |
| Tools | one per API operation, listed in `docs/SPEC.md`, "API and MCP tools" |
| Skill | `design-system`, shipped with the other skills through AccountSwitch's `setup-content` |
| `dry_run` | required before every write into a project's folder; how is `docs/SPEC.md`, "Writing". The rule allows a `dry_run` where a program needs it; this program writes into repositories that are not its own, and the PRD promises that each change is shown before it is written |

## Consequences

- The program's own screen calls the same API, so anything a person does on it an agent can do through a tool, and the other way round.
- Each write takes two calls. The program never waits for a yes on an agent's write: whether Claude stops before the second call stays the person's own permission mode, as the rule requires. What shows the change is the diff, in the conversation and on the program's screen.
- Port 47180 is this program's, and 47181 the compared pages' when it is free (`docs/rust-server.md`, "The address of compared pages"); another office program must not take 47180.
- The tool descriptions alone do not make Claude show a diff in the conversation; the skill does, so the program is not ready for agents without it.
