# Making a release

Who decides it and when: `AGENTS.md`, "Rules". How the program is packed and given out: `docs/adr/ADR-010-the-packed-program.md`.

1. On a branch from `main`: the new `version` in `package.json` (`npm version <version> --no-git-tag-version`), and the text of the release, `docs/releases/<version>.md`. The text is Korean, for someone who is not a developer: what is new, what to watch for, what has not been checked. How to install and open the program the first time is in every one, since people arrive at the latest. Pull request, merge.
2. Run the workflow by hand on `main` first when the packing, the windows or the update changed: `gh workflow run release.yml --ref main`. It gives out nothing.
3. `git tag -a v<version> origin/main -m "Design System <version>"` (or, when `main` has moved on since the checks, the merged commit they ran on), then `git push origin v<version>`. The workflow (about six minutes) builds both systems, opens them, updates a Mac copy and looks through the packed files (`scripts/check/packed-files.ts`); only when all of it passed does it give out the release. What it finds in the packed files is taken out, never excused.
4. Check what people get: download the files from the release without signing in, look through the unpacked zip with `packed-files.ts`, install it with `DESIGN_SYSTEM_DATA` and `DESIGN_SYSTEM_PORT` of the trial's own, see in Velopack's log that it read the update list, run `scripts/check/installed-preset.ts` on the server in the installation, once as installed and once after the version before it updated itself to this one, and remove it. A build folder passing says nothing of an installed copy.

A release that was given out is not replaced, since installed copies may have it already: a mistake is put right by the next patch version. Run by hand or not, no step prints or needs to see the key (ADR-010).
