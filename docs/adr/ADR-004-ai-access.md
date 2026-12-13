# ADR-004 AI access follows the office rule

Status: accepted, 2026-12-14 (the user, issue #46; the rule itself: AccountSwitch issue #175).

## Context

- The office has one rule for how a program lets Claude control it: the code-manager skill's `references/ai-access.md` (in the AccountSwitch repository, `setup-content/claude/skills/code-manager/`). This ADR follows it and records only this project's own choices.
- design-system is a desktop program that is already running when Claude needs it (ADR-003), and it writes files in other repositories.

## Decision

| Choice | This project |
|---|---|
| Ways in | API, MCP and a skill. No CLI for now: nobody needs the program from a terminal |
| Transport | Streamable HTTP on `127.0.0.1`, port 47180, `Origin` checked; no sign-in. When the program is not running, the tools cannot be reached and the skill tells Claude to ask the person to open it |
| Server name | `design-system`, registered for Claude Code and Codex in user scope |
| Tools | one per API operation, listed in `docs/SPEC.md`, "API and MCP tools" |
| Skill | `design-system`, shipped with the other skills through AccountSwitch's `setup-content`; written in its own change in that repository |
| `dry_run` | every operation that writes into a project's files takes `dry_run`, which returns the change as a diff without writing it. The rule leaves it optional; this program writes into other repositories, and the PRD promises that each change is shown before it is written |

## Consequences

- The program's own screen calls the same API, so anything a person does on it an agent can do through a tool, and the other way round.
- Port 47180 is this program's; another office program must not take it.
- The skill must exist before an agent can use the program well; until then the tool descriptions are all Claude has.
