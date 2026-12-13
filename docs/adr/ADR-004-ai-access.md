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
| Skill | `design-system`, shipped with the other skills through AccountSwitch's `setup-content`. It makes Claude show each `dry_run` diff in the conversation before the write |
| `dry_run` | required, not optional. Every operation that writes into a project's folder takes `dry_run`, which returns the change as a diff and a `preview` id without writing it, and writes only when called again with that id on unchanged files (`docs/SPEC.md`, "Writing"). Operations that change only the program's own list of projects do not. The rule leaves `dry_run` optional; this program writes into other repositories, and the PRD promises that each change is shown before it is written |

## Consequences

- The program's own screen calls the same API, so anything a person does on it an agent can do through a tool, and the other way round.
- Each write takes two calls. The preview does not wait for a yes: whether Claude stops before the second call stays the person's own permission mode, as the rule requires; the program only makes sure a diff exists, and refuses a write whose files changed after it.
- Port 47180 is this program's; another office program must not take it.
- Until the skill exists, the tool descriptions are all Claude has, and nothing but the agent's own care shows a diff in the conversation.
