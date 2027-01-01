# ADR-010 How the program is packed

Status: accepted, 2026-12-14. The server's executable is the one Cargo builds since ADR-011; at first it was Node's single executable application. It carries out ADR-003 (a desktop program, built as AccountSwitch is) and ADR-006 (files on GitHub Releases, no paid signing). The name, the first release and the updates on macOS are the user's decisions of the same day (issue #68). `ADR-013-one-window-in-rust.md` amends it: one window in Rust in place of the two.

## Context

- A person in the office has no Node and no checkout. The server needs both the built screens and the preset: the preset's files, and what earlier versions held, since `update_design_system` tells a project's own changes by them.
- ADR-006 left open what the program is called, what its files are called and what the window is.

## Decision

- **Name: "Design System".** It is the window's title, the shortcut and the entry in the list of programs. The files are `DesignSystem.exe` and `Design System.app`. The name of the MCP server stays `design-system` (ADR-004).
- **Two programs, one thing.** The server is one executable, which Cargo builds (ADR-011). A small window program around it shows the server's page in the system's own browser view, starts the server and ends it. It is one code in Rust for both systems (`desktop/`, ADR-013), with WebView2 on Windows, which comes with Windows 10 and 11, and WKWebView on macOS. Until 0.30.2 it was one in C# and one in Swift, AccountSwitch's languages, chosen with ADR-003.
- **The program lives in the tray, or the menu bar** (the user, 2026-12-15, issue #316; first decided otherwise). Closing the window keeps it and its server, so that agents reach it while no window shows; 종료 in its menu (끝내기 on macOS) ends it. The menu and the update follow AccountSwitch's on Windows (issue #331). Starting with the computer is a switch in 설정, off at first as in AccountSwitch, which this follows. An agent that finds the program not running asks the person to open it (SPEC, "Installing and running").
- **One copy per settings folder**; a second start brings the first one's window forward.
- **The server ends with the window, however that ends.** It stops when its input closes, which the system also does for a killed window, and first finishes a write that has begun.
- **The preset is packed as a git repository** of its own (`scripts/program/pack-preset.ts`): the files its map names, checked out, and for every earlier version the map and the value files of that time, which is all an update asks of it. Each version is found by the commit it had here. The commits themselves are not packed: they name people and their mail addresses, and what else was worked on. It is about 5 MB.
- **The page asks the window for one thing only**, the system's folder dialog (`src/lib/program/shell.ts`). Any address other than the program's own opens in the person's browser.
- **Where things lie.** The installation is `%LOCALAPPDATA%\DesignSystem.App` or the app bundle; the person's settings are `%LOCALAPPDATA%\design-system` or `~/Library/Application Support/design-system`, the same as when the program runs from the repository. Installing, updating and removing leave the settings alone.
- **Updates** are Velopack's on Windows and Sparkle's on macOS: the program looks at this repository's latest release, fetches it, and puts it in place after it was closed.
- **The key of the updates** is this program's own, on macOS first and since ADR-013 for the list on Windows too. The program holds the public half (`desktop/assets/sparkle-public-key.txt`); the private half is the repository secret `SPARKLE_PRIVATE_KEY`, and its lasting copy is in the user's 키 tab (`secret-store` skill) as `DESIGN_SYSTEM_SPARKLE_KEY`. Without it no installed Mac can be updated again.
- **A release is a version tag on `main`** (`release.yml`): the jobs that build and check only read; one job sees the key, signs the update lists of both systems with it and may write nothing; the last one, the only one that may write, has no key and gives out everything at once, so that the latest release never lacks the update list of one system. Started by hand the workflow gives out nothing. The text of a release is `docs/releases/<version>.md`.
- **What is given out is looked through as it is packed** (`scripts/check/packed-files.ts`), and carries the licences of what it contains (`THIRD-PARTY-NOTICES.txt`).

## Considered

- The preset's earlier values as a table made when the program is built: smaller, but a second way to read the same thing, and it could disagree with the history.
- The preset with this repository's whole history, as first built: it gave out the addresses of those who committed here.
- Git inside the program: some 100 MB for what everyone who has a cloned repository has already. Without git the program says that it is missing (`git_missing`).
- Electron: one window program for both systems, at about 100 MB and a browser of its own to keep up to date.

## Consequences

- The program needs git on the PC, and on Windows the WebView2 runtime, which Windows 11 has and Windows 10 gets with Edge.
- A build needs the whole history of this repository; a shallow checkout is refused.
- `scripts/check/packed-program.ts` opens the built Windows program and drives it through its window. It is not part of `check:all`: it needs a build of some minutes. The same holds of `windows-update.ts` and `mac-update.ts`, which try the update.
