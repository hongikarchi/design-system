# ADR-010 How the program is packed

Status: accepted, 2026-12-14, for building; nothing is published yet. It carries out ADR-003 (a desktop program, built as AccountSwitch is) and ADR-006 (files on GitHub Releases, no paid signing). What publishing still needs is the user's, below.

## Context

- A person in the office has no Node and no checkout. The server needs both the built screens and the preset: the preset's files, and what earlier versions held, since `update_design_system` tells a project's own changes by them.
- ADR-006 left open what the program is called, what its files are called and what the window is.

## Decision

- **Name: "Design System".** It is the window's title, the shortcut and the entry in the list of programs. The files are `DesignSystem.exe` and `Design System.app`. The name of the MCP server stays `design-system` (ADR-004).
- **Two programs, one thing.** The server is one executable with Node inside (Node's single executable application). A small window program around it shows the server's page in the system's own browser view, starts the server and ends it. `desktop/windows/` is C# on .NET Framework 4.8 with WebView2, both of which come with Windows 10 and 11; `desktop/mac/` is Swift with WKWebView. Both languages are AccountSwitch's, chosen with ADR-003.
- **Closing the window ends the program.** No tray or menu bar icon and no start with the PC: an agent that finds the program closed asks the person to open it (SPEC, "Installing and running").
- **One copy per settings folder**; a second start brings the first one's window forward.
- **The server ends with the window, however that ends.** It stops when its input closes, which the system also does for a killed window, and first finishes a write that has begun.
- **The preset is packed as a git repository**: the files its map names, checked out, and every commit up to the one that was built. The code reads it as it reads this repository. The files under `examples/` are left out of it (ADR-006: no project's content). It is about 8 MB.
- **The page asks the window for one thing only**, the system's folder dialog (`src/lib/program/shell.ts`). Any address other than the program's own opens in the person's browser.
- **Where things lie.** The installation is `%LOCALAPPDATA%\DesignSystem.App` or the app bundle; the person's settings are `%LOCALAPPDATA%\design-system` or `~/Library/Application Support/design-system`, the same as when the program runs from the repository. Installing, updating and removing leave the settings alone.
- **Updates on Windows** are Velopack's: the program looks at this repository's latest release, fetches it, and puts it in place after it was closed.
- **The workflow `release.yml` is started by hand** and keeps its files with the run. It has no right to publish.

## What publishing needs from the user

1. The yes to publish, and from then on a version tag per release, as ADR-006 says. The workflow then gets the publishing steps and the right to write releases.
2. For updates on macOS (Sparkle): a key pair made for this program. The private half becomes a repository secret that the user enters; the public half goes into the app. Until then a Mac is updated by downloading the program again.

## Considered

- The preset's earlier values as a table made when the program is built: smaller, but a second way to read the same thing, and it could disagree with the history.
- Git inside the program: some 100 MB for what everyone who has a cloned repository has already. Without git the program says that it is missing (`git_missing`).
- Electron: one window program for both systems, at about 100 MB and a browser of its own to keep up to date.

## Consequences

- The program needs git on the PC, and on Windows the WebView2 runtime, which Windows 11 has and Windows 10 gets with Edge.
- A build needs the whole history of this repository; a shallow checkout is refused.
- `scripts/check/packed-program.ts` opens the built Windows program and drives it through its window. It is not part of `check:all`: it needs a build of some minutes.
