# ADR-012 A look is written into the project's page

Status: accepted, 2026-12-31. The user's decision (issue #750). What is written, and when not, is `docs/SPEC.md`, "The look of a project".

## Context

- The program wrote into the places a project's layout names, and into its own code only to replace literals (#321). A look, though, is worn only when the page's `<html>` tag names it, so a look that was picked and saved would have changed nothing.
- Pages differ. Some are sent as they lie on the disk; others are filled in by a template or a server, and there the tag on the disk may not be the one a browser gets.

## Decision

- The program writes the name itself, on the one tag of the one page at the root, that attribute only. The allowed places grow by this file for this operation and no other.
- Where the tag cannot be read with certainty it writes nothing and says what to do by hand. A look half put on is worse than none.
- The tag is found by a small reader of its own, not by an HTML parser: a parser would write the page anew, and every other byte has to stay.
- It can be taken back for 24 hours, by what the two other large writes use.

## Considered

- A stylesheet that carries the look without a name on the tag: every rule of a look, and the dark one beside it, hangs on `data-theme`; a second form of each would have to be kept alike.
- Every HTML page of the project: more places to be wrong in, and most projects have one.
- Telling the person only: right where a template fills the page in, and one step too many everywhere else.
