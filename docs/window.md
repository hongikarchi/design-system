# What the window program does

Every behaviour of the program's window on Windows and on macOS, as a list to check a window program against: a new one is done when each row holds or the user has let it go. How the program behaves as a whole and why is in `docs/SPEC.md`, "Installing and running"; this list says where each part is made and how it is checked.

How to read it:

- **Windows** names a file of `desktop/windows/src/` (`Shell` = `ShellForm.cs`), **Mac** one of `desktop/mac/Sources/DesignSystem/` (`App` = `AppDelegate.swift`, `Server` = `ServerProcess.swift`, `Window` = `ShellWindow.swift`), each with its lines.
- **Mac, difference:** `=` the same; `meant` differs because the system does it another way; `gap` differs with nothing that says why.
- **Checked by:** `P` `packed-program.ts`, `W` `windows-update.ts`, `M` `mac-update.ts` (all in `scripts/check/`), `R` the Mac job of `.github/workflows/release.yml`, `–` nothing.
- **To check:** `auto` a script can; `hand` a person looks once, on any PC; `device` it needs a real one: several screens, a real sign-in, a Mac that is not virtual.
- **#n** is the fault a line mends that looks needless. Such a line is the first to be lost.

## Start and second start

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| A start opens the window at once with `Design System을 여는 중입니다…`, starts the server and shows its page | Shell 80–91, 180–229 | App 20–57, Window 17, 89–95 | P, R | auto |
| The words stay until the page says `drawn`, or 3 s after it has loaded; the ground is #fafaf8, so nothing flashes white | Shell 50, 88–91, 312–316, 482–489 | gap: the page shows as soon as it begins to load | P (reopening only) | auto; hand for the flash |
| One copy per settings folder. A second start ends at once and the running window comes to the front, out of the tray or from minimised | Program 16–18, 48–66, Shell 624–632 | meant: macOS starts no second copy (`LSMultipleInstancesProhibited`), App 36–39 | P (tray), W | auto |
| It comes in front with the keyboard: the second start hands on its right to it (#578) | Program 55–57 | Window 82–87 | – | hand |
| A copy with a settings folder of its own is another program, beside the person's | Program 16, Startup 35–37 | gap: one per bundle id, whatever the folder | P, W | auto |
| Opened while it ends or is changed over, it opens as soon as that is done: the press is kept in the file `pressed` | Program 29, 46–47, 82–87, 118–144 | gap: the press is lost while it ends | W | auto |
| With `--background` it waits up to 15 s for a copy that is ending | Program 34–36 | meant: not needed | W | auto |
| A start never puts a waiting version in place while a copy runs: that would kill its server in a write (#538) | Program 41–45 | meant: Sparkle waits for the end | W | auto |
| It works without Node; `NODE_OPTIONS` and `NODE_PATH` do not reach the server | Server 37–39 | Server 97–99 | P (no Node) | auto |
| git is found where the person's terminal finds it: `PATH` comes from the login shell, 5 s at most, with the usual folders behind | meant: Windows gives it | Server 92–124 | – | device: git from Homebrew, opened from Finder |

## Window

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| First size 1480 × 940 in the page's own pixels (times the screen's scale), at most the working area less 40, in the middle; least 420 × 480 | Shell 132, WindowPlace 32–41, 51–54 | = Window 21–35 | P (wide enough) | auto; device at 150 % and more |
| Place, size and maximised are kept (`window.json`) at closing and at the end, and come back | WindowPlace 22–26, 32, 42–43, 59–79; Shell 906, 923 | meant: the system keeps the frame (`DesignSystem`), Window 35 | – | auto |
| A place on a screen that is gone is not used: at least 200 × 100 pixels must be on a working area | WindowPlace 27–32 | meant: the system moves it | – | device: unplug a screen |
| Sharp on screens of different scales, also moved between them (`PerMonitorV2`) | the manifest | meant: the system | – | device |
| Minimised from maximised, it comes back maximised | WindowPlace 44–48, 56–57, Shell 629 | meant: the system | – | auto |
| Title bar: light always, also with Windows in dark. The page has no dark look of its own by the system | nothing sets it | meant: follows the system | – | hand; the choice is the user's |
| Zoom with Ctrl + and −; kept when the browser is ended or dies; Ctrl+0 is 100 % again (after a restart of the browser its own Ctrl+0 went to the kept zoom) | Shell 55, 336–357 | gap: no zoom | P (kept) | auto; hand for Ctrl+0 |
| ⌘C, ⌘V, ⌘X, ⌘A, ⌘Z, ⌘W, ⌘M, ⌘H and ⌘Q work: the menus 편집 and 윈도우 make them | meant: the browser and Windows do | App 135–166 | R (⌘W) | hand |
| No status bar with addresses at the foot; developer tools only with `DESIGN_SYSTEM_DEVTOOLS=1` | Shell 292–293 | gap: no developer tools at all | – | auto |

## The page's links, dialogs and files

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| Only the program's own page shows in the window. Any other address and every new window opens in the person's browser; only `http` and `https` | Shell 295–304, 521–537 | = Window 114–143 | – | auto |
| The page's address is the server's with one `/` (a doubled one loads no page), and an address opened outside is no failure to load | Shell 324–334 | Window 89–102 | R (page seen) | auto |
| 폴더 고르기 opens the system's folder dialog over the window, titled `연결할 프로젝트 폴더`, button `이 폴더 고르기`; the whole path comes back, Korean names too; cancelled gives nothing | Shell 577–594, FolderPicker | = a sheet, Window 145–169 | P | auto; hand on the Mac |
| The dialog opens after the page's message was handled (else the browser is held up), one at a time, and does not move the program's current folder | Shell 545, 579–586, FolderPicker 26–27 | Window 154–155 | P (it opens) | auto |
| Messages are taken from the program's own page only | Shell 545, 591 | Window 148 | – | auto |
| A file the page gives (the theme's export) is saved to 다운로드, with the browser's own notice | WebView2 does it | gap: its `blob:` address is refused, so nothing is saved (read in the code, not tried) | – | auto; hand on the Mac |
| A field for a file opens the system's dialog | WebView2 does it | gap: nothing opens (read in the code, not tried) | – | hand |
| 설정 opens AccountSwitch, or its releases page when it is not installed | Shell 742–754 | = App 115–121 | – | hand |

## Closing, tray and menu bar

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| The cross hides the window; the program, its server and the AI connection run on | Shell 900–911 | = the Dock icon goes too, App 24, 41, Window 59–61 | P, R | auto |
| The page is told that it is hidden, and again that it is seen: without a line for it, it would be drawn on in the tray | Shell 908–911 | the system does it | P | auto |
| The first time, a notice says that it runs on and how to end it; never again | Shell 912–915 | gap: no notice | – | hand |
| Icon in the tray, with the name as its tip; a left click opens the window, a right one the menu | Shell 92, 165–173 | meant: any click opens the menu, App 25–28 | P (menu) | hand |
| The tray icon fits the scale (16, 20, 24, 32), also after it changed | Shell 681–702 | meant: a drawing of the system, light and dark | – | device |
| Menu: **Design System 열기**, 설정, **Windows 시작 시 실행** (ticked), the update, the AI connection, 종료 | Shell 150–163 | gap: no item for the start at login; the rest alike, App 77–97 | P (AI line, 종료) | auto |
| 설정 opens the window on that screen, also when the page is not there yet | Shell 316–319, 634–642 | = Window 70–80 | – | auto |
| The AI line: `AI 연결 준비 중`, `AI 연결 켜짐 · <port>`, `AI 연결 꺼짐: 다른 프로그램이 <port> 포트를 씁니다`, `AI 연결 꺼짐`. The server is asked as the menu opens, also in a program that has had no page yet | Shell 174, 704–723 | gap: with no answer it says that another program has the port, with no number, App 171–181 | P | auto |
| The update line, by state: ready `재시작하여 업데이트 (<v>)`; `업데이트 확인 중…` and `업데이트 내려받는 중 (<v>)…`, dimmed; `업데이트 확인 (지금 <v>)`; `업데이트 확인 실패 · 다시 시도`; `업데이트 없음 (설치본 아님)`, dimmed; `업데이트 확인` | Shell 662–679 | meant: Sparkle has windows of its own; one item `업데이트 확인… (<v>)`, App 86–89 | – | auto |
| 종료 ends all: calls and writes that have begun are finished, up to 120 s, then the server is killed; nothing stays running | Shell 888–943, Server 72–86 | = App 43–46, Server 81–90 | P, W, R | auto |
| Killed, the program takes its server with it: the server's input closes | Server 10–12, 28 | = Server 9–10 | P | auto |

## Start with the computer

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| Off until turned on, in 설정 or the tray; both show the same | Shell 155–157, 725–740 | 설정 only, App 106–114 | P | auto |
| The person's Run key: `DesignSystem`, with `--background`; another name for another settings folder, so that a trial leaves the person's alone (#324) | Startup 35–37, 69–77 | meant: a login item | P | auto |
| It names the launcher beside the program's folder, which an update leaves in place, and is written again at each start | Shell 189, Program 155–162 | meant: the system follows the app | – | auto |
| Started so, no window shows; the server and the AI connection are there at once | Shell 175–176, Program 51, 77 | = App 29–30, 70–74 | P, W | auto; device on the Mac: sign in |
| It cannot be changed: the switch goes back and a notice says why | Shell 728–739 | = an alert, App 109–114 | – | hand |
| Removing the program removes the entry | Program 43, Startup 80–84 | meant: the system does | – | hand |

## When something ends by itself

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| The server ends: `프로그램의 서버가 멈춰 다시 켜고 있습니다…`, and it is started again, 3 times until the program is restarted; then `프로그램의 서버가 자꾸 멈춥니다 (코드 n). 프로그램을 닫고 다시 여세요.` | Shell 491–519 | = App 59–68 | P (once) | auto |
| The page stays with what was typed when the server is back at the same address (#619) | Shell 506–512 | gap: loads `/` again; the project, the screen and what was typed are gone | P | auto |
| The server does not start: the window says why, with its last words or its code | Shell 230–233, 515–518, Server 53–58 | = App 54, Server 64–70 | – | auto |
| The browser or what draws the page dies: it is started again at the same address (#621). In the tray the next opening does it | Shell 273–286, 431–445 | meant: WebKit's page is read again, at its address, Window 104–106 | P | auto |
| A fourth death, each within 60 s of the one before: it stops and says what to do; closing and opening tries again | Shell 63, 211, 437–444 | gap: reads again for ever | P | auto |
| `화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.  [닫기]`, only when something was lost: known from the first word of the next page | Shell 68–79, 434–435, 446–451 | gap: nothing is said | P | auto |
| A browser that hangs as it ends is killed after 3 s, so that the window does not hang with it | Shell 383–394, 454–469 | meant: no such process | P | auto |
| The port is taken: the page opens at a free port and says that the AI connection is off and why (the server's part) | – | = | P | auto |
| No WebView2 on the PC: the window says so and what to install | Shell 268–271 | meant: part of macOS | – | hand: a PC or a virtual machine without it |

## Memory while nobody looks

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| In the tray and minimised the page gives memory back (`MemoryUsageTargetLevel` Low); its scripts and its event stream run on (#576) | Shell 602–612 | gap: left to WebKit | P | auto |
| It does so once more after 270 s, set to Normal first: the browser tidies up after 1 to 4 minutes and takes memory for it, and Low on Low does nothing (#610) | Shell 48, 610, 614–622 | gap | P | auto |
| 30 minutes after the window was closed into the tray, the browser ends and with it most of the memory (#612). Looked at once a minute | Shell 32–36, 359–413 | gap | P, W | auto |
| Only when all holds: closed into the tray and not just minimised, the page is there and has said that nothing is unsaved, no window or update is on its way, the page answers within 3 s | Shell 369–394 | gap | P, W | auto |
| Opened again it reads the page anew, at the same address and zoom | Shell 213–229, 307–310, 624–632 | gap | P | auto |
| Unsaved: the page says `changed` (kept in the browser), `unsaved` (ends with the page) or `saved`; never said counts as unsaved. `changed` is kept in `desktop.json`, for a program in the tray without a page | Shell 567–575, Startup 22–26; the page: `src/lib/program/unsaved.ts` | gap: the page tells Windows only, `src/lib/program/shell.ts` | P, W | auto |

## Updates

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| Looks 60 s after the start and every 6 hours, and fetches by itself; also when 업데이트 확인 is pressed | Shell 45, 143–147, 760–769, Updater 64–102 | meant: Sparkle, every 6 hours, App 10–12 | W, M | auto |
| 설정 shows the version, the state, the last look and when it updated itself; it is told of each change | Shell 644–659, 678 | meant: version and `ask` only, App 125–132 | P | auto |
| Ready: a notice says so once, and 재시작하여 업데이트 ends, puts it in place and opens it | Shell 666–670, 767–768, Updater 137–140 | meant: Sparkle asks | – | auto; hand for the notice |
| A waiting version is put in place at any end of the program, and then no window opens (`--if-pressed`) | Shell 894, 938, Updater 143–149 | = without a start, by Sparkle | W, M | auto |
| It keeps looking while one waits, and a newer one takes its place; a download that breaks off leaves the waiting one usable (Velopack empties its folder) | Updater 77–83, 105–127 | meant: Sparkle | W | auto |
| **It updates by itself** while unused, and comes back in the tray with no window and no notice; opened, it has the page it had (#576) | Shell 784–854 | gap: only at the end of the program | W | auto |
| Only when all holds: a version waits that was not tried yet; the window is hidden and its tray menu closed; nothing unsaved and no loss untold; no call for 600 s and no write that can be undone (`GET /api/v1/quiet`, asked last) | Shell 775–778, 857–872 | gap | W | auto |
| Opened between the end of the server and its own, it stays and its server comes back; if anything goes wrong too, tried once a minute until it runs | Shell 790–818, 821–834 | gap | W | auto |
| If another program took the port meanwhile, an open page moves to the new address | Shell 810–812 | gap | W | auto |
| A version is tried once; one that fails leaves the old one running | Shell 837–854, Startup 27–30 | meant: Sparkle | W | auto |
| A copy out of the zip without `.portable` would write into Windows' list of apps (#602): the packing keeps the file | the zip | meant: no such list | W | auto |

## Signing out and shutting down

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| The program does not hold it up: only a person's close is turned into hiding, any other reason ends it in order, with the server's writes finished as far as the system waits | Shell 903, 935–943 | = App 43–46 | – | device |
| The window's place is kept then too | Shell 923 | = the system | – | device |

## Command line, environment and files

| Behaviour | Windows | Mac | Checked by | To check |
|---|---|---|---|---|
| `--quit` ends the running copy, and starts none | Program 23, 58, 66 | gap: by AppleScript or the menu | P, W | auto |
| `--background`, `--if-pressed` and `/<page>` are the program's own, for its start with Windows and after an update | Program 24–27, 51, 66, 77 | meant | P, W | auto |
| `DESIGN_SYSTEM_DATA` (settings folder), `DESIGN_SYSTEM_PORT` (the server reads it) | Program 168–171 | = Server 128–131 | P, W | auto |
| For trials: `DESIGN_SYSTEM_UPDATES`, `_QUIET`, `_BETWEEN`, `_ENGINE_OFF`, `_REST_AGAIN`, `_DEVTOOLS` | Shell 29–48, 293, Updater 36–40 | gap: none; an own feed is written into `Info.plist` | P, W | auto |
| Settings folder: `%LOCALAPPDATA%\design-system`; on the Mac `~/Library/Application Support/design-system`. Installing, updating and removing leave it | Program 147–148, 164–171 | = Server 128–131 | P, W | auto |
| `desktop.json` is written whole or not at all; a damaged one counts as the defaults, a damaged `window.json` as none. Both of an older version are read by a newer one | Startup 39–66, WindowPlace 81–93 | meant: the system's preferences | W (whole) | auto |
| The browser's folder is `webview` in the settings folder, not in the installation, which an update replaces. The changed values not saved yet lie in it | Shell 265 | meant: the system's | W | auto |
| What the server says went wrong goes into `logs/server-YYYY-MM-DD.log`, with the time | Server 89–107 | gap: without the time, Server 126–143 | – | auto |

A new window that takes the old one's place on a person's PC has to find `desktop.json`, `window.json`, the folder `webview`, the Run entry and the login item as they are, or the person loses changed values, the place of the window or the start with the computer.
