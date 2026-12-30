# Where a product runs: a proposal (issue #751)

Status: draft, 2026-12-31. Nothing here is built. The user chooses from the pictures `node .scratch/environments/draw.ts`
draws. The layouts by width are issue #678 and are not repeated here.

## What went wrong so far

Read: this repository's issues and fixes, and those of four products that use it, up to 2026-12-31. One issue counts once; a
fix without an issue counts once; the same fault met in a product and here counts once. Sorted by hand, so a count may be off
by one or two.

| Cause | Faults | Where to look here |
|---|---|---|
| A finger: too small, the wrong thing pressed, a look that stays, signs moved by the larger area, a date that can only be typed | 18 | #166 #191 #229 #400 #422 #441 #488 #520 #573 #669 #700 #711 #715 #718 #721 #726 #729 |
| What is seen of the window: the keyboard, the browser's bars, clock and camera, a phone on its side | 15 | #432 #445 #447 #452 #453 #545 #675 #699 #709 #730 #736 #739 |
| The width: a tablet upright, turning, a narrowed window; also what was typed is lost | 8 | #678 #724 |
| The engine: Safari's focus, heights and fonts | 7 | #413 (five faults in one issue) #446 #490 #493 |
| A page in an app's own web view: passkeys, links to a new window, links that should open the app, saved files, swiping back | 5 | none: products only |
| Settings of the computer: high contrast, reduced motion | 5 | #462 #500 #510 #511 |
| Zoom into small fields | 2 | #205 #216 |
| Other: Hangul in a monospaced font on Windows, pull to refresh | 2 | #632 |

62 in all. None is about Samsung's browser, a messenger's browser or Firefox. That is no proof that they are well: no record
of a trial there was found.

## What the system does about it today

| Cause | Part | Rule | Check |
|---|---|---|---|
| Finger | yes | `docs/ui.md`, "Under a finger" | `touch-*.ts` |
| What is seen of the window | yes | `docs/ui.md`, "While a phone's keyboard is up" | `overlays-keyboard.ts`, with a keyboard played in a computer's browser |
| Width | two forms, apart at 1024 | proposed in #678 | some parts at 390, 820, 1180, 1600; what was typed: none |
| Engine | single fixes | comments in the code | none |
| Web view | none | none | none |
| High contrast, reduced motion | yes | `docs/ui.md` | `forced-*.ts`, `overlays-keyboard.ts` |
| Zoom | yes | `docs/ui.md`, type sizes | `touch-fields.ts` |

Every browser check opens Edge or Chrome (`edge.ts`). None opens WebKit or Firefox, on a PC or in CI. CI runs the same set on
Windows for branches `design-system_batch-*` and when started by hand.

Tried here on 2026-12-31 (`engines.ts`): one made-up screen with an open form at four widths, in Edge 159 and in Playwright's
WebKit 27.2 on Windows. Both held: nothing ran over the side, the save button was in sight, fields under a finger were 16px.
The four screens took 4.2 s and 3.7 s. Firefox was not tried: the build this Playwright asks for is not on this PC.

## What can come up

Read on 2026-12-31. "data" is MDN's compatibility data 8.1.14 (https://github.com/mdn/browser-compat-data).

| What | iPhone, iPad, Mac | Android, Windows | What follows |
|---|---|---|---|
| Keyboard | shrinks only what is seen; `interactive-widget` from Safari 27.3 (https://webkit.org/blog/18661/webkit-features-for-safari-27-3/) | the same since Chrome 108, `interactive-widget` there (https://developer.chrome.com/blog/viewport-resize-behavior) | keep `above-keyboard.ts`; older iPhones need it |
| Bars | `dvh` from 15.4 (https://webkit.org/blog/12445/new-webkit-features-in-safari-15-4/); a fault of fixed parts in home screen apps is open (https://bugs.webkit.org/show_bug.cgi?id=301172) | Chrome 135 draws under the gesture bar, and the inset changes while scrolling (https://developer.chrome.com/docs/css-ui/edge-to-edge) | look at a bar at the foot on a real Android |
| Focus | a pressed button gets none, on purpose (https://bugs.webkit.org/show_bug.cgi?id=22261) | gets it | check in WebKit |
| iPad with a mouse | WebKit's source still says coarse and no hover | a Windows touch PC is reported either way (https://bugzilla.mozilla.org/show_bug.cgi?id=1949734) | nothing may be reached by hover only |
| Back | swiping is off in an app's web view until the app turns it on (https://developer.apple.com/documentation/webkit/wkwebview/allowsbackforwardnavigationgestures) | back closes a `<dialog>` and a popover (CloseWatcher: Chrome 126, Samsung 28, data) | test back with an open sheet |
| Passkeys in an app | only for the addresses tied to the app (https://developer.apple.com/documentation/authenticationservices/supporting-passkeys) | the app must turn them on (https://developer.android.com/identity/sign-in/credential-manager-webview) | decide it when the app is planned |
| Google sign-in in an app | the same policy | refused in an embedded browser (https://developers.google.com/identity/protocols/oauth2/policies) | the app opens the sign-in window |
| Notifications | on an iPhone only from the home screen, 16.4 on, after a press (https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) | through a service worker on Android; none in a web view (data) | say so before promising them |
| Stored data | what a script stored goes after 7 days of use without a visit; home screen apps are exempt and have a store of their own (https://webkit.org/tracking-prevention/) | the least used goes when the disk is full (https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) | drafts that matter go to the server |
| Files in an Android app | - | choosing files, camera and new windows do nothing until the app answers (https://developer.android.com/reference/android/webkit/WebChromeClient) | a list for the app's builder |
| Sharing a file | Safari 14 on (data), right after a press (https://webkit.org/blog/13862/the-user-activation-api/) | Chrome and Edge; not Firefox (data) | ask `canShare()`, else download |
| Date and time | no week on a Mac; no list of times there (https://bugs.webkit.org/show_bug.cgi?id=261744) | no month or week in Firefox on a PC (data) | use the system's parts |
| Scroll bars | - | Chrome's take width on Windows (https://chromium.googlesource.com/chromium/src/+/main/ui/native_theme/features/native_theme_features.cc), and `100vw` does not count it (https://web.dev/blog/viewport-units) | check with bars shown |
| Scaling 150 % | - | a 1920 screen is 1280 wide, 1536 at 125 % (reckoned from https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio) | 1280 is one of the widths |
| Samsung's browser | - | version 31 stands on engine 148, Chrome is at 159 (data) | new CSS needs a way back |

Not confirmed: an official word of Apple's on the zoom under 16px (WebKit's source does it); what Samsung's dark mode does to a
page today; KakaoTalk's and Naver's in-app browsers, for which no official document on their limits was found (users report
that the height changes and that the keyboard is not counted); whether Safari lets a page stop pull to refresh; downloads in
home screen apps and web views on an iPhone; the width of Firefox's scroll bars. Playwright's WebKit is not Safari and is often
ahead of it; on a Mac it is closest (https://playwright.dev/docs/browsers). Samsung's browser and messengers' cannot be opened
by it.

## The proposal, smallest first

1. **The checks in WebKit and Firefox.** `edge.ts` gets a second way to start, and the checks of what differed run in the other
   two engines too: `overlays-keyboard.ts`, `overlays-touch.ts`, `touch-*.ts`, `open-lists.ts`, `panels.ts`. Before a merge
   only for the files they cover, as now. Size: small to middle.
2. **One page of rules by environment**, `docs/environments.md`: the table above as rules, each with who takes care, and the
   short list for a real device. Size: small.
3. **Where it runs, chosen at the start.** The program asks, writes the answer into a file of the project, and `get_project`
   gives an agent the rules of page 2 that hold for the answer. Needs 2. Size: middle; the server is changed in both languages.
4. **A command that opens a product's own screens** at the widths of its answer in the three engines: over the side, a covered
   button, small fields, small press areas, what was typed kept after turning. Also in a product's CI. Size: middle to large.
5. **A screen at a device's size in the program**, with the keyboard and the edges drawn. Size: middle. Later: a drawing finds
   less than 4 does, but shows a person what is meant.

Left out: showing the real Safari in the program (Windows has none); a paid service of real devices (cost, and private screens
would leave the office); switching the page by the name of the browser (names are frozen or untrue; ask for the ability);
Samsung's and messengers' browsers in the checks (cannot be opened).

## Only a real device shows

1. An iPhone: write in an open sheet and press save with the keyboard up.
2. An Android phone: the same, then back with the sheet open.
3. The product's app: sign in, open a link, save a file.
4. An iPad: turn it while something is typed.
5. Only if links are sent there: open one in KakaoTalk, sign in and attach a picture.
