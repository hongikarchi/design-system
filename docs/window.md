# What the window program does

Every behaviour of the program's window on Windows and on macOS: what it does, where that is made, and what checks it. A change of the window is done when each row still holds or the user has let it go. How the program behaves as a whole and why is in `docs/SPEC.md`, "Installing and running"; why it is one window in Rust, in `docs/adr/ADR-013-one-window-in-rust.md`.

The two windows from before (`desktop/windows/`, `desktop/mac/`) are packed no more. Their code goes once people have this one.

How to read it:

- Where nothing else is said, both systems do the same. **Windows:** and **Mac:** say what only one does, or does another way.
- **Made in** names a file of `desktop/src/`, and what to look for in it. `windows` and `mac` are the files of that name in the folder beside it.
- **Checked by:** `P` `packed-program.ts` (Windows), `A` `packed-mac.ts` (Mac), `W` `windows-update.ts`, `M` `mac-update.ts`, `F` `from-released-windows.ts` and `from-released-mac.ts` (all in `scripts/check/`), `T` a test beside the code (`cargo test`), `–` nothing.
- **By hand:** what nothing but a person sees. `once` on any PC or Mac; `device` needs a real one: several screens, a real sign-in, a Mac that is not virtual. Empty: a check sees it, or a script could.
- **#n** is the fault a line mends that looks needless. Such a line is the first to be lost.

## Start and second start

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| A start opens the window at once with `Design System을 여는 중입니다…`, starts the server and shows its page | `program.rs` `new`, `page.rs` `open` | P, A, F | |
| The words stay until the page says `drawn`, or 3 s after it has loaded. The ground is #fafaf8, so nothing flashes white. A page that has not loaded after 30 s is said not to open | `page.rs` `loaded`, `is_undrawn`, `uncover`; `words.rs` | P, A | once: the flash |
| One copy per settings folder. A second start ends at once and the running window comes to the front, out of the tray or from minimised. **Mac:** the system starts no second copy; one started from a terminal ends the same way | `main.rs` `goes_on`, `one_copy.rs`; `program.rs` `to_the_front` | P, A, W | |
| It comes in front with the keyboard. **Windows:** the second start hands on its right to it (#578) | `one_copy/windows.rs` `tell`, `program.rs` `to_the_front`; `page.rs` `takes_keys` | P (the keys) | once |
| A copy with a settings folder of its own is another program, beside the person's | `one_copy/`, `startup/windows.rs` `name` | P, A, W | |
| Opened while it ends or is changed over, it opens as soon as that is done: the press is kept in the file `pressed` | `press.rs`; `program.rs` `show`, `has_left`, `end` | W | once on the Mac |
| With `--background` or `--if-pressed` it waits up to 15 s for a copy that is ending | `main.rs` `goes_on` | W | |
| A start never puts a waiting version in place while a copy runs: that would kill its server in a write (#538). **Mac:** Sparkle waits for the end | `updates/windows.rs` `start`, `puts_in_place` | W | |
| It works without Node; `NODE_OPTIONS` and `NODE_PATH` do not reach the server | `server.rs` `start` | P | |
| **Mac:** git is found where the person's terminal finds it: `PATH` comes from the login shell, 5 s at most, with the usual folders behind. The window is there meanwhile | `server.rs` `ask_path` | A | device: git from Homebrew, opened from Finder |

## Window

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| First size 1480 × 940 in the page's own pixels, at most the working area less 40, in the middle; least 420 × 480 | `place.rs`, `place/`; `program.rs` `new` | P (wide enough) | device at 150 % and more |
| Place, size and maximised are kept at closing and at the end, and come back. **Windows:** in `window.json`. **Mac:** the system keeps the frame, as `DesignSystem` | `place/` | P, A; T reads the older file | |
| A place on a screen that is gone is not used: at least 200 × 100 pixels must be on a working area. **Mac:** the system moves it | `place/windows.rs` `is_seen` | – | device: unplug a screen |
| Sharp on screens of different scales, also moved between them | tao | – | device |
| Minimised from maximised, it comes back maximised | `place/windows.rs` `follow`; **Mac:** the system | – | once |
| Title bar. **Windows:** light always, also with Windows in dark. **Mac:** follows the system. The page has no dark look of its own by the system | `program.rs` `new` | – | once |
| Zoom with Ctrl (⌘) and + or −; kept when the browser is ended or dies; Ctrl+0 (⌘0) is 100 % again, also after a restart of the browser. **Mac:** the menu 보기 | `page.rs` `zoom`; `page/windows.rs` `hook`; `tray/mac.rs` `bar` | P, A | once: Ctrl+0 |
| **Mac:** ⌘C, ⌘V, ⌘X, ⌘A, ⌘Z, ⌘W, ⌘M, ⌘H and ⌘Q work: the menus 편집, 윈도우 and the program's own make them | `tray/mac.rs` `bar` | A (⌘W) | once |
| No status bar with addresses at the foot; developer tools only with `DESIGN_SYSTEM_DEVTOOLS=1` | `page.rs` `make` | – | |

## The page's links, dialogs and files

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| Only the program's own page shows in the window. Any other address and every new window opens in the person's browser; only `http` and `https` | `page.rs` `goes`, `make`; `outside.rs` | A, T | |
| The pages of 화면 비교 show in frames only, from the address the server names for them; what such a page goes to by itself opens nothing outside | `page.rs` `frame_may_show`; `server.rs` `pages` | P, A, T | |
| Messages are taken from the program's own page only: its own origin, the window's main frame, and no page of a project | `page.rs` `may_ask`; `page/` | A, T | |
| The page's address is the server's with one `/` (a doubled one loads no page), and an address opened outside is no failure to load | `page.rs` `load`; `page/windows.rs` `hook` | P, A | |
| 폴더 고르기 opens the system's folder dialog over the window, titled `연결할 프로젝트 폴더`, button `이 폴더 고르기`; the whole path comes back, Korean names too; cancelled gives nothing | `folder.rs` | P, A | |
| The dialog opens after the page's message was handled (else the browser is held up), one at a time, and does not move the program's current folder | `folder.rs`; `program.rs` `page_said` | P, A (it opens) | |
| A file the page gives (the theme's export) is saved to 다운로드. **Windows:** with the browser's own notice. **Mac:** the folder in the Dock jumps | WebView2; `page/mac.rs` `make`, `show_saved` | – | once |
| A field for a file opens the system's dialog | WebView2; wry | – | once |
| 설정 opens AccountSwitch, or its releases page when it is not installed | `outside.rs` `open_account_switch` | – | once |

## Closing, tray and menu bar

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| The cross hides the window; the program, its server and the AI connection run on. **Mac:** the Dock icon goes too | `program.rs` `close`, `put_away`, `dock` | P, A | |
| The page is told that it is hidden, and again that it is seen: without a line for it, it would be drawn on in the tray | `page.rs` `hide`, `open` | P, A | |
| The first time, a notice says that it runs on and how to end it; never again. **Windows:** beside the tray icon, and again the next time when Windows did not take it. **Mac:** over the window, which closes once it is read | `program.rs` `close` | P, A, T | |
| Icon in the tray, on the Mac in the menu bar. **Windows:** a left click opens the window, a right one the menu; the name is its tip. **Mac:** any click opens the menu | `tray.rs`, `tray/` | P, A (menu) | once |
| **Windows:** the icon fits the scale (16, 20, 24, 32), also after it changed. **Mac:** a drawing of the system, light and dark | `tray/windows.rs` `fit`; `tray/mac.rs` | – | device |
| Menu: **Design System 열기**, 설정, **Windows 시작 시 실행** (**Mac 시작 시 실행**, ticked when on), the update, the AI connection, 종료 (끝내기) | `tray.rs` `new` | P, A | |
| 설정 opens the window on that screen, also when the page is not there yet | `page.rs` `open_settings` | A | |
| The AI line: `AI 연결 준비 중`, `AI 연결 켜짐 · <port>`, `AI 연결 꺼짐: 다른 프로그램이 <port> 포트를 씁니다`, `AI 연결 꺼짐`. The server is asked as the menu opens, also in a program that has had no page yet | `tray.rs` `ai_line`; `program.rs` `ask_ai` | P, A, T | |
| The update line, by state: ready `재시작하여 업데이트 (<v>)`; `업데이트 확인 중…` and `업데이트 내려받는 중 (<v>)…`, dimmed; `업데이트 확인 (지금 <v>)`; `업데이트 확인 실패 · 다시 시도`; `업데이트 없음 (설치본 아님)`, dimmed; `업데이트 확인`. **Mac:** `업데이트 확인… (<v>)`, which Sparkle answers in a window of its own, and the first once a version is here | `tray.rs` `update_line` | P, T | |
| 종료 ends all: calls and writes that have begun are finished, up to 120 s, then the server is killed; nothing stays running | `program.rs` `leave`; `server.rs` `stop` | P, A, W | |
| Killed, the program takes its server with it: the server's input closes | `server.rs` | P, A | |

## Start with the computer

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| Off until turned on, in 설정 or the menu; both show the same | `program.rs` `set_autostart` | P | once on the Mac |
| **Windows:** the person's Run key: `DesignSystem`, with `--background`; another name for another settings folder, so that a trial leaves the person's alone (#324). **Mac:** a login item | `startup/` | P, F | |
| **Windows:** it names the launcher beside the program's folder, which an update leaves in place, and is written again at each start. **Mac:** the system follows the app | `startup.rs` `renew`; `paths.rs` `launcher` | P, F | |
| Started so, no window shows; the server and the AI connection are there at once | `program.rs` `came_back`; `startup/mac.rs` `by_the_system` | P, A, W | device on the Mac: sign in |
| It cannot be changed: the switch goes back and a notice says why | `program.rs` `set_autostart` | – | once |
| Removing the program removes the entry. **Mac:** the system does | `updates/windows.rs` `start`; `startup/windows.rs` `remove` | – | once |

## When something ends by itself

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| The server ends: `프로그램의 서버가 멈춰 다시 켜고 있습니다…`, and it is started again, 3 times until the program is restarted; then `프로그램의 서버가 자꾸 멈춥니다 (코드 n). 프로그램을 닫고 다시 여세요.` | `program.rs` `server_said` | P, A (once) | |
| The page stays with what was typed when the server is back at the same address (#619) | `page.rs` `server_ready` | P, A | |
| The server does not start: the window says why, with its last words or its code | `program.rs` `not_started`; `server.rs` `start` | – | |
| The browser or what draws the page dies: it is started again at the same address (#621). In the tray the next opening does it | `page.rs` `has_died` | P, A | |
| A fourth death, each within 60 s of the one before: it stops and says what to do; closing and opening tries again | `page.rs` `died` | P, A | |
| `화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.  [닫기]`, only when something was lost: known from the first word of the next page | `page.rs` `holds`; `words.rs` | P, A | |
| **Windows:** a browser that hangs as it ends is killed after 3 s, so that the window does not hang with it. **Mac:** no such process | `page/windows.rs` `end` | P | |
| The port is taken: the page opens at a free port and says that the AI connection is off and why | the server | P | |
| **Windows:** no WebView2 on the PC: the window says so and what to install | `page/windows.rs` `is_there` | – | once: a virtual machine without it |

## Memory while nobody looks

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| **Windows:** in the tray and minimised the page gives memory back; its scripts and its event stream run on (#576). **Mac:** WebKit does it by itself and has no call for it | `page/windows.rs` `rest` | P | |
| **Windows:** it does so once more after 270 s, set to Normal first: the browser tidies up after 1 to 4 minutes and takes memory for it, and Low on Low does nothing (#610) | `page.rs` `rest_again_after`; `program.rs` `is_seen` | P | |
| 30 minutes after the window was closed into the tray, the browser ends and with it most of the memory (#612). Looked at once a minute | `program/unused.rs` `may_let_go` | P, A, W | |
| Only when all holds: closed into the tray and not just minimised, the page is there and has said that nothing is unsaved, no window or update is on its way, the page answers within 3 s | `page.rs` `may_go`, `answers` | P, A, W | |
| Opened again it reads the page anew, at the same address and zoom | `page.rs` `open`, `mark_place` | P, A | |
| Unsaved: the page says `changed` (kept in the browser), `unsaved` (ends with the page) or `saved`; never said counts as unsaved. `changed` is kept in `desktop.json`, for a program in the tray without a page | `program.rs` `page_said`; the page: `src/lib/program/unsaved.ts` | P, A, W | |

## Updates

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| Looks 60 s after the start and every 6 hours, and fetches by itself; also when 업데이트 확인 is pressed. **Mac:** Sparkle, every 6 hours | `program.rs` `tick`; `updates/` | W, M, F | |
| **Windows:** only what is signed is fetched: an entry of the list without a good signature, a checksum or a plain file name is not there for the program. **Mac:** Sparkle's signature | `updates/signed.rs`; the signing: `scripts/program/windows-feed.ts` | W, T | |
| 설정 shows the version, the state, the last look and when it updated itself; it is told of each change. **Mac:** the state is `ask`, or that a version waits, and there is no last look | `program.rs` `post_state` | P | |
| Ready: 재시작하여 업데이트 ends, puts it in place and opens it. **Windows:** a notice says once that it is ready | `program.rs` `say_update`, `update` | F | once: the notice |
| A waiting version is put in place at any end of the program, and then no window opens. **Windows:** by a start with `--if-pressed`. **Mac:** without a start | `program.rs` `has_left` | W, M, F | |
| It keeps looking while one waits, and a newer one takes its place; a download that breaks off leaves the waiting one usable. **Mac:** Sparkle | `updates/windows.rs` `look` | W | |
| **It updates by itself** while unused, and comes back in the tray with no window and no notice; opened, it has the page it had (#576). **Mac:** Sparkle hands no arguments on, so the page is kept in `desktop.json` for the start within the next 3 minutes | `program/unused.rs` | W, M | |
| Only when all holds: a version waits that was not tried yet; the window is hidden and its menu closed; nothing unsaved and no loss untold; no call for 600 s and no write that can be undone (`GET /api/v1/quiet`, asked last) | `program/unused.rs` `may_update`, `while_unused` | W, M (window) | |
| Opened between the end of the server and its own, it stays and its server comes back; if anything goes wrong too, tried once a minute until it runs | `program/unused.rs` `go`; `program.rs` `stays` | W | |
| If another program took the port meanwhile, an open page moves to the new address | `page.rs` `server_ready` | W | |
| A version is tried once; one that fails leaves the old one running | `program/unused.rs` `ends_for_update` | W | |
| **Windows:** a copy out of the zip without `.portable` would write into Windows' list of apps (#602): the packing keeps the file | the zip | W | |

## Signing out and shutting down

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| The program does not hold it up: only a person's close is turned into hiding, any other reason ends it in order, with the server's writes finished as far as the system waits | `main.rs` `run`; `program.rs` `end` | – | device |
| The window's place is kept then too | `program.rs` `end` | – | device |

## Command line, environment and files

| Behaviour | Made in | Checked by | By hand |
|---|---|---|---|
| `--quit` ends the running copy, and starts none | `main.rs` `goes_on` | P, A, W | |
| `--background`, `--if-pressed` and `/<page>` are the program's own, for its start with Windows and after an update | `main.rs` | P, A, W | |
| `DESIGN_SYSTEM_DATA` (settings folder), `DESIGN_SYSTEM_PORT` (the server reads it) | `paths.rs` `data` | P, A, W, M | |
| For trials: `DESIGN_SYSTEM_UPDATES`, `_QUIET`, `_BETWEEN`, `_ENGINE_OFF`, `_REST_AGAIN`, `_DEVTOOLS`. Another key for the updates is a matter of the build, never of the start | `program.rs` `seconds`; `updates/` | P, A, W, M | |
| Settings folder: `%LOCALAPPDATA%\design-system`; on the Mac `~/Library/Application Support/design-system`. Installing, updating and removing leave it | `paths.rs` | P, W, F | |
| `desktop.json` is written whole or not at all; a damaged one counts as the defaults, a damaged `window.json` as none. Those of an older version are read by a newer one, and what a version does not know stays | `settings.rs`; `place/windows.rs` | W (whole), F, T | |
| **Windows:** the browser's folder is `webview` in the settings folder, not in the installation, which an update replaces. **Mac:** the system's. The changed values not saved yet lie in it | `page.rs` `new` | W, F | |
| What the server says went wrong goes into `logs/server-YYYY-MM-DD.log`, with the time | `server.rs` `log` | T (the time) | |

The arguments, `pressed`, `desktop.json`, `window.json`, the folder `webview`, the Run entry and the login item are handed from one version to the next, also from the windows before this one: changed, a person loses changed values, the place of the window or the start with the computer.
