# ADR-006 The program is released on this repository's GitHub Releases, without paid signing

Status: accepted, 2026-12-14 (the user, issue #61). What it left to #68 (the names, the window, what is packed) is ADR-010.

## Context

- ADR-003 makes design-system a desktop program for Windows and macOS and left open how the packed program reaches the team's PCs and how it is signed (issue #61).
- The office already ships one such program, AccountSwitch, the same way ADR-003 asks this one to be built: a process on this PC serving a React screen on `127.0.0.1`, packed as an app. Its release (the AccountSwitch repository, `.github/workflows/release.yml` and the install section of its `README.md`) works for the team today.
- Cloudflare was considered and is not used. It is the server decision of project-manager (project-manager issue #30); this program must read and write repository folders on the person's own PC (ADR-003), which a hosted web page cannot do.

## Decision

Release it the way AccountSwitch does.

- **Packed by GitHub Actions on a version tag.** A tag `v<version>` that matches `package.json` runs a release workflow: a Windows job and a macOS job each run the checks and pack the program; the files go to a GitHub release of that tag. Run by hand, the workflow builds the same files as workflow artifacts without releasing.
- **Published on this repository's GitHub Releases**, which are public like the repository. Windows gets an installer (installed per user, no administrator rights) and a portable zip; macOS gets a `.dmg` and a zip of the app.
- **The installed program updates itself** from the latest release: it checks now and then, downloads the new version and applies it when the program is closed. On Windows also by itself while nobody uses it (2026-12-27, issue #576; `docs/SPEC.md`, "Installing and running").
- **No paid signing.** Windows files are unsigned; the macOS app is signed ad hoc only (no Apple developer certificate, no notarization). It costs nothing.
- **A short guide for the first open** goes with the release (in `README.md`, in plain Korean): what warning each system shows and how to allow it once.

Copied from AccountSwitch: the tag trigger and the version check against `package.json`, the two jobs (there Windows creates the release and macOS adds its files; here a third job gives out both at once, ADR-010), the kinds of files, how the update works (Velopack on Windows, with a small delta from the previous release; Sparkle on macOS, from an update list attached to the release), the ad hoc signing and the first-open guide.

May differ, and is chosen when it is built (#68): the program's name and therefore every file and folder name; the update feed, which must point at this repository's releases and not at AccountSwitch's; the key that signs the macOS update list (a repository secret of its own, never shared with AccountSwitch); the checks the jobs run (this repository's own, `scripts/check/README.md`); and what the macOS job opens once to see that the packed program starts. AccountSwitch builds macOS for Apple silicon only; whether this program also needs Intel Macs is asked when the Mac build is made.

## Consequences

- An unsigned program costs the person one extra step the first time they open it, and nothing after:
  - Windows may show a SmartScreen warning; they press "추가 정보" and then "실행".
  - macOS says the developer cannot be verified; they close it and press "그래도 열기" under System Settings, Privacy & Security (from macOS 15, right-click and Open no longer works). If the app still cannot start its server, `xattr -cr` on the app clears the download mark.
  - Each update is checked against the release's own signature (the macOS update list is signed with the repository's key), so allowing the app once does not mean trusting any file that claims to be an update.
- An office PC whose policy blocks unsigned programs cannot install it; paid signing is revisited only if that happens.
- Anyone can download the program from the public Releases. It holds no project's content (`AGENTS.md`), so nothing private is published with it.
- A release is made by pushing a tag; no server, account or hosting cost is kept for it.
- The release workflow, the packing scripts and the first-open guide are built in milestone 5 (`docs/PLAN.md`, issue #68).
