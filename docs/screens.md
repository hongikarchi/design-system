# Composing a screen

`docs/ui.md` holds the values and the parts. This page says how a good product screen is made from them, and how Korean
text is set on it. It is for work screens and overviews at PC width (issue #623); pages and decks follow `docs/layout.md`.

Status: the rules hold for every look and can be followed with today's parts. The values in "Values that should change" are
proposed for the default look, and not in it until the user has seen the before and after. The look `neobrutalism`
(`docs/ui.md`, "Themes"), which the user picked on 2026-12-28 (issue #626), has values of its own; where it differs from a rule
here, the rule says so.

## Where the numbers come from

Measured on 2026-12-28 at a window of 1440: eight app screens the user pinned as good, Toss Securities, Wanted's job list, Linear's
home page with its app picture, and one draft of our own that the user called clumsy ("the draft"). Pictures were read by text
recognition, so their contrast is approximate; the shares of area are read by eye on a 10% grid. No picture is kept here.

| What                                         | The good screens                                                        | The draft                          |
| -------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------- |
| Faint texts (light grey, one method for all) | 1–20% on the pins                                                       | 44%                                |
| Texts under 4.5:1, read from the page itself | Toss Securities 14%                                                     | 43%                                |
| Largest element, share of the window         | work screens 41, 47, 50, 62, 68, 70%; a mixed overview 19%              | three equal tables                 |
| Title to body size                           | 1.5–2.1 on the four pins with a page title                              | –                                  |
| Text sizes, not counting title and figures   | 3–5, most from 11 to 16                                                 | 92% of the texts between 11 and 13 |
| Rows with a face, logo or product picture    | nearly every row on four pins and Toss Securities, initials on one more | none                               |
| Rows                                         | 33–44 for one line, 52–57 for two lines with a picture                  | –                                  |

## Korean type

| Size | Line height  | Letter spacing | For                                  |
| ---- | ------------ | -------------- | ------------------------------------ |
| 12   | 16           | 0              | time, unit, axis: what can be missed |
| 13   | 18           | 0              | second line of a row, label          |
| 14   | 20; prose 22 | 0              | the text of a screen                 |
| 16   | 24           | 0              | section title                        |
| 18   | 26           | 0              | name of an opened thing              |
| 20   | 28           | -0.012em       | a second figure                      |
| 24   | 32           | -0.02em        | screen title                         |
| 40   | 48           | -0.022em       | the one figure of an overview        |

- **Spacing goes to 0 up to 18 and closes from 20 up.** Montage closes from 18 and opens below 17
  ([Montage]); Toss and SEED set none below their titles ([TDS], [SEED]); KRDS opens its largest headings instead
  ([KRDS]). In our own comparison -0.01 and -0.02em at 12 to 14 made Hangul muddy in both fonts.
- **One line height per size.** Labels and titles 1.33–1.5, prose 1.55–1.6. KRDS asks for at least 1.5 for public
  services with 17px text; that is a reading page, not a dense screen.
- **Three weights**: 400 for text, 500 for names, labels and controls, 600 for titles and figures. Nothing is heavier than 600
  (605 in `neobrutalism`, whose steps are 450, 530 and 605: the user found heavier letters tiring). Size and grey make the
  order first, weight last.
- **Tabular figures only where numbers stand under each other.** A single large figure is proportional.
- Break lines between words (`keep-all`, set in `ui.css`).

## Composition

1. **One question, one large thing.** Write the question the screen answers. What answers it is the large thing: on a work
   screen (a schedule, a board, a list) at least 40% of the window, on an overview at least 25% (an overview made of cards
   leads by darkness instead: below). It is at least 1.3 times the
   next block, and stands first, at the top left. Carbon says the same without numbers ([Carbon]).
2. **Its figure stands on it, not in a tile.** The current value is above its chart ([Stripe]). Up to three further figures
   stand beside it without boxes. A row of four equal tiles is only for four numbers of equal weight.
3. **Unequal columns.** 2/3 and 1/3, the large thing in the wide one, what must be done today in the narrow one. A grid of
   equal boxes says nothing leads.
4. **Three layers, by ground**: shell `--color-recessed`, sheet `--color-surface`, inner panel `--color-ground-2`
   (`app-frame` with `data-ground="recessed"`). What floats is the only thing with a shadow. Each layer is one plain
   colour: no pattern, no gradient and no picture as a ground (the user, 2026-12-29). A picture is content, in a frame of
   its own.
5. **A line between rows, a ground around a group, a space between sections.** A box with an outline is for a thing that can
   be picked up, opened or moved. No box in a box; no table in a box that holds only the table ([Polaris]).
6. **Navigation steps back.** Other places in `--color-ink-3`, only the current one in ink on a ground ([Linear]). Every place has its name beside its
   icon; a column of icons alone is not used.
7. **Three text greys**: `--color-ink` for names and values, `--color-ink-2` for running text and quiet text on a pressed
   ground, `--color-ink-3` for what explains. `--color-ink-4` only for what is disabled. Grey is never thinned to make room.
8. **Colour says something**: a state, "now", or what a person must do. One filled button per screen. A chart of one series
   is grey with the current mark in the point colour. The other colour comes from the pictures. A count badge says how
   many, not how urgent, so it is black and white (the user, 2026-12-29): `badge` in its strong or neutral tone; the
   danger tone only where what is counted has failed. In one row only the most urgent thing wears a colour (the default look
   only: in `neobrutalism` a field and a state each have theirs).
9. **Real pictures before icons.** A row about a person, a company, a product or a project carries its face, logo or picture
   (24 in a one-line row, 32 to 40 in a two-line row). Without one: the initial in `avatar`. An icon stands for a kind of
   thing or an action, never for one particular thing, and has no coloured plate behind it. It wears the colour of the
   text beside it, never the point colour (the user, 2026-12-29); the sign of a state may wear the state's colour. The
   logo of a company or a product keeps its own colours. In a row or a list of facts an icon stands beside its word, never in
   its place; alone stand only the buttons everyone knows (close, back, the three dots). On an overview made of cards, its
   rule 4 holds instead.
10. **Spacing has four steps by nearness**: 4 inside a pair of texts, 12 between a picture and its text, at most 16 between a title
    and its content, 24 to 32 between sections and columns. The space around a group is larger than any space inside it.
    What stands under one another begins on one line: a ghost button, a back arrow and a list right on the page have their
    words or icon on the edge of the text (`flush`), not their unseen box.
11. **Density**: dense inside a section, open between them. A one-line row 40 (compact 32), a two-line row with a picture 52
    to 56, a table on its own 40.
12. **A function has one place on a screen, and one way to it** (the user, 2026-12-28). Before drawing, write a table
    "function: its one place"; two rows with the same function are a fault.
    - One switcher for one thing: not a rail of logos and a dropdown beside the title.
    - A menu does not list what the page already shows: not the fields as menu entries and as columns, not a bell and an
      inbox, not "see all" above and below one list.
    - An item stands once: what is lifted to the top leaves its list.
    - A fact has one sign: not a colour, a tag and a face for the same thing. For words, see "Said once" in `docs/ui.md`.
13. **What stands in for content stands in its place.** Loading, nothing there, no permission and failed take the place and the
    margins of the content they stand for, so nothing around them moves when it comes.
14. **Five rows, then the rest.** On a screen that shows several things together a list ends after five rows with a button that
    says how many more there are (외 12건) and opens them. A list that must be seen whole is not shortened.
    A list on a page of its own goes on by itself instead, and says at its end that it loads, that it failed, or that this was all (`infinite-scroll`).

### Figures

The question picks the figure. One figure answers one question; two questions are two panels.

| Question                                                                          | Part                                                                                                                        |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| How much is it now?                                                               | `stat-tile`, no chart                                                                                                       |
| How did a level (a balance, a stock) go over the months, and where is it heading? | `line-chart`, with `forecast` and `target`: its scale need not start at zero                                                |
| How much was it each month, and in which months under zero?                       | `column-chart`, the total above it or `axis`; two or three amounts: `series`                                                |
| Which are the largest, and are they more than last time?                          | `rank-bars`, `RankBarsLegend` once in the panel's head                                                                      |
| How is a whole divided, and is that as it was meant?                              | `split-bar`                                                                                                                 |
| How much of a limit or a goal is used?                                            | `linear-meter`, several of them `meter-list`; one alone: `gauge`                                                            |
| Which exact amounts?                                                              | `table`, or the same chart with `view="table"` where both are asked; a few places with an amount each: `list` with `amount` |

## An overview made of cards

For a screen that shows several fields of work at once (the user, 2026-12-28: graphics rather than text only, sections in a clear
order). The rules above hold here too; where one differs, it is said. The user turned down several styles drawn for such a
screen and picked `neobrutalism`. Rules 1 and 6 are for the default look; in `neobrutalism` the lead is the one yellow card,
and a field and a state wear their own colour. In `bento` rule 1 is what the look draws by itself: the first box of a `panel-grid`.

1. **The lead is dark.** One block, first at the top left, is the darkest of the screen and the largest of its row: what the
   person must do now. Detail grows downward: now, then the fields, then dates and lists ([Carbon]).
2. **Four levels of text**: screen title 24, section title 16 with a line icon, card title 15, label 12 or 13 in grey. A
   section title stands outside its cards.
3. **Every card has one anatomy**: the name and the date, one large number, one small graphic, and
   who is working on what. A part that has nothing to say keeps its place empty.
4. **The number is large and dark, its label small and grey.** A label that the format or an icon already explains is left
   out ([Refactoring UI]).
5. **A state is a shape, not a sentence.** The form follows the question:

   | Question                  | Form                   |
   | ------------------------- | ---------------------- |
   | Which step is it at?      | steps joined by a line |
   | How many of how many?     | ring                   |
   | How is the whole split?   | segmented bar          |
   | How many single things?   | squares, one each      |
   | How did it go day by day? | small bars             |
   | By when?                  | the date ("Dates")     |

   The shape must add what the number does not say (a share, an order, a course). One that only repeats it stays out
   (ADR-007).

6. **The category is told by its name, the state by grey.** Fields do not get a strong colour each. The darkest step is what
   waits for the person, the palest what has not begun. The point colour is only for what is due today or tomorrow, the done
   colour only for what is done.
7. **Space makes the sections**: 12 to 16 between cards, 24 before a section title, 16 inside a card; no line where the space
   is enough.
8. **At most three blocks side by side** in a row ([Oracle]). Only small cards of the same anatomy may be four or five.
9. **Detail opens at the thing**: full name, dates and counts come on hover, on focus, and on a press where there is no
   pointer. Nothing a person must act on is only there.

## On which device

Status: decided by the user on 2026-12-31 (issue #678), from pictures, and built. The example screens show it ("Whole screens to
start from"); `scripts/check/device-parts.ts` holds the parts to it, and `scripts/check/device-screens.ts` the screens. Where a
page does not ask for it, the parts are as before: a tablet under 1024 has the tab bar and one pane. Sizes under a finger are
apart from this and go by the pointer, not by the width (issue #191).

**Rules**

1. **The width of the window decides, never the device.** A tablet's window may be 320 to 1366 wide. Under 600: the phone form.
   From 600 to 1279: the tablet's. From 1280: the PC's.
2. **One navigation, the same places in the same order**: the tab bar at the foot, then the rail with names, then the side
   column. Never two at once. What the first two have no room for is behind their last place (더보기). Turning a tablet of up to
   1279 leaves the navigation where it is.
3. **What stands in the screen measures its own place, not the window.** A list and its detail stand side by side from 672 (300
   and 372), the list taking two fifths and at most 480. Below that, one of them.
4. **Nothing is stretched to fill.** Prose is at most 38rem wide, a field 35rem, a lane at least 12.5rem. Room left over goes to
   a second column, or stays empty.
5. **Where it does not fit side by side, it goes under or scrolls**, in the order of its weight: the lead first. A row that
   scrolls sideways shows a part of the next column.
6. **On a phone there is one bar at the foot.** An opened thing or a form with buttons there takes the place of the tab bar, and
   has a way back at the top.
7. **Turning or resizing changes the place, not the state.** What is open stays open, and what was typed, chosen and scrolled to
   is kept. When two panes become one, the opened thing is shown; with nothing open, the list. The pane that is not shown
   stays in the page, unseen. A page that puts a thing in the place of its list keeps the list there too (React's
   `<Activity>`, as `src/pages/Screens.tsx`), or its filter and its scroll are lost on the way back.

**By screen**

| Screen                                      | 390                                                               | 820                                                 | 1180                                  | 1440                         |
| ------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------- | ---------------------------- |
| Navigation                                  | tab bar                                                           | rail                                                | rail                                  | side column                  |
| List with detail                            | the list; a thing opens as a page                                 | both, 302 and 454                                   | both, 446 and 670                     | both, 480 and 704, as now    |
| Figures, charts                             | one column, as now                                                | the lead over the whole width, two columns under it | 2/3 and 1/3                           | 2/3 and 1/3, as now          |
| Form                                        | one column; its button at the foot                                | one column of 35rem, short fields in pairs          | the sections' names beside the fields | as 1180                      |
| Month                                       | signs in the days, the chosen day under it, as now                | names in the days, the chosen day under it          | names; the chosen day beside it, 360  | as 1180                      |
| Board                                       | one lane, tabs with the counts over it in place of the lane heads | lanes of 17.5rem, the row scrolls                   | four lanes or more, the row scrolls   | five lanes                   |
| A thing opened from a chart, month or board | a page                                                            | a panel from the right, over the screen             | as 820                                | the aside, beside the screen |
| A choice, a menu                            | a bottom sheet                                                    | at the control that opened it                       | as 820                                | as 820                       |
| A short question                            | `modal`                                                           | `modal`                                             | `modal`                               | `modal`                      |

**What was wrong before**

- 390: right in the main. An opened thing has two bars at its foot, and a form has the tab bar under it. A board does not say
  which other lanes there are, and its button falls under the title.
- 820: the phone's form, stretched: rows with 600px between a name and its date, one pane where two fit, bars and fields 780
  wide, lanes of 190.
- 1180: the side column takes 256 of it. The list is wider than what is opened, and the month falls back to signs.
- 1440: right, but for fields 1136 wide and a month that leaves a quarter of its height empty.

**What does it.** `month-view` `height="fill"` in a column with a height; `kanban-board` `laneWidth="least"` and
`narrow="tabs"`; `panel-grid` for figures, and for a month with its chosen day; `form-sections` for a form; `app-frame`
`rail="tablet"` for the navigation, with `side-nav` and `tab-bar` given beside the rail; `split-view` `form="place"` for a list
and its detail, and its part `alone` (`SplitAlone`) for what is said only where one pane is: the way back to the list, and the
facts that stand in the other pane where there are two.

**Where it comes from**

- Apple gives no widths: decide by the size class and not by the device or its orientation ([HIG layout]), split views in a
  regular width only ([HIG split views]), a side bar needs much room and may turn into a tab bar ([HIG sidebars], [HIG tab bars]).
- Android's classes are under 600, 600 to 839, 840 to 1199 and from 1200 ([Window size classes]). It shows a list and its detail
  together only from 840 ([Canonical layouts]); we do from 736 with the rail, because our rows hold in 300.
- GitHub's Primer has one column under 768, up to two from there and three from 1400 ([Primer layout]).
- shadcn/ui turns its side bar into a sheet under 768 ([shadcn hook], [shadcn sidebar]); it can also fold to icons, which rule 6
  of "Composition" does not allow without names.
- Mastodon shows all three columns above 1174, and folds its side bar into a menu at 759 and below ([Mastodon]).

The limits 672 and 1280, and the widths of rule 4, are ours, from drawing these screens.

[HIG layout]: https://developer.apple.com/design/human-interface-guidelines/layout
[HIG split views]: https://developer.apple.com/design/human-interface-guidelines/split-views
[HIG sidebars]: https://developer.apple.com/design/human-interface-guidelines/sidebars
[HIG tab bars]: https://developer.apple.com/design/human-interface-guidelines/tab-bars
[Window size classes]: https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes
[Canonical layouts]: https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts
[Primer layout]: https://primer.style/product/getting-started/foundations/layout/
[shadcn hook]: https://github.com/shadcn-ui/ui/blob/main/apps/v4/hooks/use-mobile.ts
[shadcn sidebar]: https://ui.shadcn.com/docs/components/radix/sidebar
[Mastodon]: https://github.com/mastodon/mastodon/blob/main/app/javascript/mastodon/features/ui/hooks/useBreakpoint.tsx

## Words

One plain word per state and place, the same on every screen.

| Not          | But           |
| ------------ | ------------- |
| 내 차례      | 확인 필요     |
| 만드는 중    | 진행 중       |
| 확인 기다림  | 검토 중       |
| 시작 전      | 할 일         |
| 외부 기다림  | 외부 대기     |
| 열린 업무    | 남은 업무     |
| 이번 주 반영 | 최근 7일 완료 |
| 현황         | 개요          |
| 내 허락      | 승인          |

A task is named by a noun phrase (카드 결제 오픈), and has one name and one date wherever it stands.

The title of a screen is the screen's name, the same as in the menu (개요, 할 일). No invented sentence stands in its place or
above it: no greeting, no slogan, no advice (the user, 2026-12-29). The first page of a public website is no such screen:
its headline is the owner's own sentence.

A button and the screen or window it opens have the same name: 도면 추가 opens 도면 추가. A window that only asks for a yes has
its question as the title.

## Dates

Every date on a screen has one form (the user, 2026-12-28), so that dates line up in lists, tables, schedules and on chart axes.

| What              | Form               |
| ----------------- | ------------------ |
| A day             | `2026.12.30`       |
| A day with a time | `2026.12.30 06:30` |
| A month           | `2026.12`          |

- Four digits for the year, two for month and day, no spaces between them. Nothing stands in a date's place: not 오늘, 내일,
  12월 30일 or 3일 뒤.
- Today and late are told by the state colour. A sign may stand beside the date, another wording may not; a screen reader
  hears the word (`.ui-vh`).
- Tabular figures, one column width, right-aligned at the end of the row. Measured with Pretendard, a day needs 66px at 12,
  and its column 80px at 13 with the head.
- A row without a date leaves the place empty. A tag before the name has one fixed width, so tag, name and date each line up.
- On a narrow chart the names of the months lose their 월 but at the ends; an axis date that would be cut even so is left
  out.
- One place writes the form and the parts use it. Today's parts still write other forms: `src/lib/ui/due.ts` and `days.ts`
  (issue #625); `dates="numbers"` asks `due-date`, `month-view`, `month-picker`, `inline-calendar` and
  `date-range-picker` for this form.

## Check list

Each line is passed or failed at 1440×900 with real content.

| #   | Test                                                                                 | Pass                                                       |
| --- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| 1   | Squint, or blur the picture by 8px: is one block first?                              | one, and it answers the screen's question                  |
| 2   | Area of the largest block (not on an overview made of cards)                         | ≥ 40% of the window on a work screen, ≥ 25% on an overview |
| 3   | Largest block ÷ second (not on an overview made of cards)                            | ≥ 1.3                                                      |
| 4   | Text under 4.5:1, not counting disabled                                              | 0                                                          |
| 5   | Text greys, not counting disabled and state colours                                  | ≤ 3                                                        |
| 6   | Text sizes, not counting the title and figures                                       | ≤ 4, none under 12                                         |
| 7   | Screen title ÷ body                                                                  | ≥ 1.7                                                      |
| 8   | Weights, none above 600 (`neobrutalism`: 605)                                        | ≤ 3                                                        |
| 9   | Letter spacing under 20px                                                            | 0                                                          |
| 10  | Outlined boxes around something that cannot be picked up or opened                   | 0                                                          |
| 11  | Filled buttons                                                                       | ≤ 1                                                        |
| 12  | Rows about a person, company, product or project without picture or initial          | 0                                                          |
| 13  | Coloured marks for which nobody can say what they mean                               | 0                                                          |
| 14  | Space around a group ÷ largest space inside it                                       | > 1                                                        |
| 15  | Functions with a second place or a second way on the screen, by the table of rule 12 | 0                                                          |
| 16  | Items that stand twice, and facts told by more than one sign                         | 0                                                          |
| 17  | Overview made of cards: blocks as dark as the lead                                   | 0                                                          |
| 18  | Overview made of cards: cards of one row whose parts stand in another order          | 0                                                          |
| 19  | States told only by a sentence where a form of the table fits                        | 0                                                          |
| 20  | Hues that mean two things                                                            | 0                                                          |
| 21  | Blocks side by side, not counting small cards of one anatomy                         | ≤ 3                                                        |
| 22  | Dates in another form than "Dates", or not on one right edge in their column         | 0                                                          |
| 23  | Grounds with a pattern, a gradient or a picture                                      | 0                                                          |
| 24  | Screen titles that are not the screen's name in the menu; invented sentences as one  | 0                                                          |
| 25  | Count badges in a colour, not counting a count of what has failed                    | 0                                                          |
| 26  | Icons in the point colour or on a coloured plate, not counting logos                 | 0                                                          |

## Whole screens to start from

`src/lib/screens` has six product screens made of parts alone, with made-up content: 개요, 할 일 (one set of tasks seen as a
list, a board, a schedule, a calendar and a map), 할 일 하나, 새 할 일 (a form), 문의 (a list with what is opened beside it) and
건물 (facts, and values that stay masked). They follow "On which device" at every width; a task opens as a page of its own at
each of them. `npm run dev:sample` shows them at `/screens/overview`, `/screens/tasks?view=board`, `/screens/task`, `/screens/new`,
`/screens/questions` and `/screens/buildings`; `theme=neobrutalism` or `theme=bento` in the
address shows another look.

A product copies the folder once and replaces `content.ts`. It leaves `ground` out: the look its page names then decides what
the parts lie on, also after it changes. With `ground` it keeps one in every look (`recessed`, one grey ground, or `panels`).
From then on the screens are the product's own. So the folder is not in `design-system.map.json`: what is there is brought up
to date again, and that would write over the product's content.

## Values that should change

| Value                         | Now                                                    | Proposed                                       | Why                                                     |
| ----------------------------- | ------------------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------- |
| Line height                   | no role; parts write 1 to 1.6 by hand, over ten values | a role per size, as in the table above         | one rhythm across parts                                 |
| Letter spacing                | 0 at every size                                        | 0 to 18, -0.012em at 20, -0.02em at 24         | large Hangul looks loose                                |
| Screen title `--type-display` | 20                                                     | 24                                             | 1.4 times the body is too little to lead                |
| `--raw-light-text-2`          | `#52525c`                                              | `#3f3f46`                                      | hardly told from `#65656f`; three greys should be three |
| Large figure                  | 24                                                     | a role of 40 for the one figure of an overview | nothing leads today                                     |
| Ground of an app screen       | white, side bar `#fafafa` with a line                  | recessed shell, white sheet, no line           | layers by ground                                        |
| Font                          | Inter with Noto Sans KR                                | Pretendard (OFL)                               | below                                                   |

**Font.** Pretendard is the better one for Korean screens, and the change is the user's to make. Hangul is set 6% tighter
(0.864 against 0.920em) and the same line is 5% shorter, so it needs no correction at small sizes. Hangul, Latin and
figures come from one design, where today Inter's figures stand beside Noto's Hangul. Montage uses it, SEED on Windows, KRDS its
public service version. The gain is smaller than that of composition: with the present font the "after" screen is already the
better one.

## What the sources leave out

No source found fixes how many figures an overview may have, how large its largest part is, or when a row needs a
picture. Rules 1, 2 and 9 and tests 2, 3 and 12 are therefore ours, from the measurements above, and may be corrected by
use. The good screens do not all keep 4.5:1; test 4 is the promise of `docs/ui.md`, not a finding.

[Carbon]: https://carbondesignsystem.com/data-visualization/dashboards/
[KRDS]: https://www.krds.go.kr/html/site/style/style_03.html
[Linear]: https://linear.app/now/behind-the-latest-design-refresh
[Montage]: https://montage.wanted.co.kr/docs/foundations/base-material/typography
[Oracle]: https://docs.oracle.com/en/cloud/saas/freeform/freef/dashboard_layout_guidance.html
[Polaris]: https://github.com/Shopify/polaris
[Refactoring UI]: https://refactoringui.com/previews/labels-are-a-last-resort/
[SEED]: https://seed-design.io/docs/foundation/typography/overview
[Stripe]: https://docs.stripe.com/stripe-apps/patterns/chart-layout
[TDS]: https://tossmini-docs.toss.im/tds-mobile/foundation/typography/
