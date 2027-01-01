# ADR-013 One window in Rust, on the updaters people have

Status: accepted, 2026-12-31 (issue #778). It amends ADR-010: "Two programs, one thing" for the languages of the window, and nothing of its names, places, keys and feeds.

## Context

- The window is written twice, in C# and in Swift, and each change is made twice.
- Released copies update themselves, by Velopack on Windows and by Sparkle on macOS. What they fetch next is all we can still tell them: a next version they cannot take leaves a person on an old program for good, and one that does not start leaves them without any.
- Another office program has such a window in Rust with Tauri 2 and Tauri's own updater.

## Decision

- **Both updaters stay.** The window in Rust is the next version of the same package: the same pack id, file names and feed for Velopack (its Rust library), the same bundle id, key and appcast for Sparkle (its framework in the app as before, called from Rust through the Objective-C runtime). Nobody is taken over, and no key is made.
- **tao, wry and tray-icon, without Tauri.** They are what Tauri stands on: the window, the system's browser view, the tray. The page comes from our own server and asks the window for a handful of things by one message each, so Tauri's bridge, asset bundle, permissions and bundler would have nothing to do.
- **`desktop/` is the crate.** What differs per system is the updater, one copy at a time, the start with the computer, and the folder dialog; the rest is one code.
- **What the released window hands to the next one stays as it is**, since the old program starts the new one: the arguments (`--background`, `--if-pressed`, `--quit`, the page), the file `pressed`, the names of the mutex and the events, the name in the Run key, the keys of `desktop.json`, and the browser view's folder. `desktop/src/` says it where it is read.
- **The first version in Rust is given out in two steps.** It is published as a GitHub prerelease first, which released copies do not see (`scripts/check/prerelease.ts` asks the released program's own code). A released 0.30.0, unchanged, is then pointed at it on one PC and one Mac, and only when both have updated is it made the latest release. It is pointed there by `DESIGN_SYSTEM_UPDATES` on Windows and by the user default `SUFeedURL` on macOS, both of which 0.30.0 heeds. This is the only trial with the real key.
- **Order.** The window is built to the full in `desktop/` while releases go on with the old ones; `release.yml` then packs it, with the two checks below in it; the two steps above follow; `desktop/windows/` and `desktop/mac/` are removed after that.
- **The old windows are gone** (2027-01-01), after 0.31.1: the released 0.30.2, unchanged and at its own address, was seen to update itself to it on Windows and on macOS, with the real key. What is still of use lies in `desktop/assets/`. To look at an old window, take a released version, as `from-released-windows.ts` and `from-released-mac.ts` do.

## What was tried

`scripts/check/from-released-windows.ts` and `from-released-mac.ts` take the released 0.30.0, let it update itself to a package with the smallest such window, and that one to a second. `release.yml` runs both on GitHub's machines, before each release.

|                                                                          | Windows                                                                                                                               | macOS                                          |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| The released program finds the window in Rust, fetches it and becomes it | yes: by itself in the tray, by 지금 업데이트, and after 종료                                                                          | yes: after it was closed                       |
| That one becomes the next version                                        | yes                                                                                                                                   | yes                                            |
| Linked projects, settings, what the page keeps in the browser view       | stay                                                                                                                                  | stay                                           |
| Start with the computer                                                  | the same entry                                                                                                                        | the same entry                                 |
| Shortcut, entry in the list of programs                                  | lead where they led, one entry                                                                                                        | the same app in its place                      |
| Files left of the old window                                             | none                                                                                                                                  | none                                           |
| A window that is open                                                    | is left alone                                                                                                                         | is left alone                                  |
| A connected agent                                                        | is answered until the update and at the same address after it                                                                         | the same                                       |
| A new version that does not start                                        | stays in place, nothing opens, and nothing goes back by itself; the installer of a mended version puts it right, with everything kept | the same; the app copied over it puts it right |

What this does not show: on macOS the released app was given a test key and a test feed and signed anew, so that the real key signs what the real app takes is not proved, and neither is Gatekeeper's word on a downloaded copy. On both, the window is the smallest one, not the one that will be given out. The two steps of the first version (above) close both gaps.

## Considered

- **Tauri's updater, with a take-over.** It only takes updates signed with a key of its own form, which cannot be switched off, so a new key would come beside the one we must keep. On Windows it runs an NSIS installer, which (tried) puts the program into another folder with an entry of its own in the list of programs: the old installation, its shortcut and its start with Windows would have to be removed by code of ours, once, on every PC, with the person's only program at stake. It has no small updates (Velopack's was 3 MB where the whole is 41 MB). The old feeds would have to stay for whoever opens the program late. It gives nothing for that which the two updaters lack: it does not go back from a version that does not start either.
- **Tauri with Velopack and Sparkle.** Possible, and nearly twice the crates or more (282 against 161 on Windows, 292 against 112 on macOS) for parts we would leave unused. The size decides nothing: a minimal Tauri window with its updater is 5.1 MB on Windows, ours 5.5 MB.
- **Sharing code with the other office program's window.** Its repository is private and this one is public, its page is a remote one with a sign-in, and its updater is another. What is common is a few dozen lines around the same crates; the pattern is copied, the code is not.
- **Going back by itself from a version that does not start.** Neither updater does it. It would be a second program that watches the first. The checks before a release and the prerelease step are the guard instead.

## Consequences

- One code for the window; per system there stay the updater (about 110 lines on Windows, 60 on macOS), one copy at a time, the start with the computer and the folder dialog.
- Packing goes on with `vpk` and with Sparkle's framework, which the macOS build must now fetch itself, by a fixed checksum, since Swift's package manager no longer brings it.
- The executable on Windows grows from 0.15 MB, and some 2 MB of libraries beside it that go, to 5.5 MB.
- The page's bridge (`src/lib/program/shell.ts`) keeps its two forms, each the system's own, which the window hears; on macOS that tells which frame spoke, and wry's `window.ipc.postMessage` does not.
- tao keeps a tiny transparent window besides the program's, which Windows gives as the process's main one. The checks that ask for that one (`packed-program.ts`, `windows-update.ts`) have to look for the title instead, as `from-released-windows.ts` does.
- Whatever the released window hands to its successor can only be dropped once nobody runs a version from before.
