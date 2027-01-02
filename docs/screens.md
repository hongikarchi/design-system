# Composing a screen

`docs/ui.md` holds the values and the parts. This page says how a good product screen is made from them, and how Korean
text is set on it. It is for work screens and overviews (issue #623); pages and decks follow `docs/layout.md`.

The rules hold for every look and can be followed with today's parts. The values in "Values that should change" are only
proposed. The look `neobrutalism` (`docs/ui.md`, "Themes"; the user, 2026-12-28, issue #626) has values of its own; where it
differs from a rule here, the rule says so.

The numbers were measured on 2026-12-28 on screens the user pinned as good (eight apps, Toss Securities, Wanted, Linear) and
on one draft of our own that the user called clumsy. No source fixes how large the largest part of a screen is or when a row
needs a picture: rules 1, 2 and 9 of "Composition" are ours, and may be corrected by use.

## Korean type

| Size | Line height | Letter spacing | For |
|---|---|---|---|
| 12 | 16 | 0 | time, unit, axis: what can be missed |
| 13 | 18 | 0 | second line of a row, label |
| 14 | 20; prose 22 | 0 | the text of a screen |
| 16 | 24 | 0 | section title |
| 18 | 26 | 0 | name of an opened thing |
| 20 | 28 | -0.012em | a second figure |
| 24 | 32 | -0.02em | screen title |
| 40 | 48 | -0.022em | the one figure of an overview |

- Letter spacing is 0 up to 18 and closes from 20 up: -0.01em at 12 to 14 made Hangul muddy in our own comparison
  (compare [Montage], [TDS], [SEED], [KRDS]).
- Three weights: 400 for text, 500 for names, labels and controls, 600 for titles and figures; nothing heavier
  (`neobrutalism`: 450, 530, 605; the user found heavier letters tiring). Size and grey make the order first, weight last.
- Tabular figures only where numbers stand under each other. A single large figure is proportional.
- Lines break between words (`keep-all`, set in `ui.css`).

## Composition

1. **One question, one large thing.** Write the question the screen answers. What answers it is the large thing, first at the
   top left: at least 40% of the window on a work screen, 25% on an overview, and 1.3 times the next block. An overview made
   of cards leads by darkness instead (below).
2. **Its figure stands on it, not in a tile**: the current value above its chart ([Stripe]), up to three further figures
   beside it without boxes. A row of four equal tiles is only for four numbers of equal weight.
3. **Unequal columns.** 2/3 and 1/3: the large thing in the wide one, what must be done today in the narrow one.
4. **Three layers, by ground**: shell `--color-recessed`, sheet `--color-surface`, inner panel `--color-ground-2`
   (`app-frame` with `data-ground="recessed"`). Only what floats has a shadow. Each layer is one plain colour: no pattern,
   gradient or picture as a ground (the user, 2026-12-29).
5. **A line between rows, a ground around a group, a space between sections.** A box with an outline is for a thing that can
   be picked up, opened or moved. No box in a box; no table in a box that holds only the table.
6. **Navigation steps back.** Other places in `--color-ink-3`, only the current one in ink on a ground ([Linear]). Every
   place has its name beside its icon; a column of icons alone is not used.
7. **Three text greys**: `--color-ink` for names and values, `--color-ink-2` for running text, `--color-ink-3` for what
   explains. `--color-ink-4` only for what is disabled.
8. **Colour says something**: a state, "now", or what a person must do. One filled button per screen. A chart of one series
   is grey with the current mark in the point colour. A count badge says how many, not how urgent, so it is black and white
   (the user, 2026-12-29); the danger tone only where what is counted has failed. In one row only the most urgent thing wears
   a colour (not in `neobrutalism`, where a field and a state each have theirs).
9. **Real pictures before icons.** A row about a person, a company, a product or a project carries its face, logo or picture
   (24 in a one-line row, 32 to 40 in a two-line row); without one, the initial in `avatar`. An icon stands for a kind of
   thing or an action, has no coloured plate behind it and wears the colour of the text beside it, never the point colour
   (the user, 2026-12-29); the sign of a state may wear the state's. It stands beside its word; alone only the buttons
   everyone knows (close, back, the three dots). On an overview made of cards, its rule 4 holds instead.
10. **Spacing has four steps by nearness**: 4 inside a pair of texts, 12 between a picture and its text, at most 16 between a
    title and its content, 24 to 32 between sections and columns. The space around a group is larger than any inside it. What
    stands under one another begins on one line: a ghost button or a back arrow has its words on the edge of the text
    (`flush`), not its unseen box.
11. **Dense inside a section, open between them.** A one-line row 40 (compact 32), a two-line row with a picture 52 to 56.
12. **A function has one place on a screen, and one way to it** (the user, 2026-12-28). Before drawing, write a table
    "function: its one place"; two rows with the same function are a fault.
    - One switcher for one thing: not a rail of logos and a dropdown beside the title.
    - A menu does not list what the page already shows; not a bell and an inbox, not "see all" above and below one list.
    - An item stands once: what is lifted to the top leaves its list.
    - A fact has one sign: not a colour, a tag and a face for the same thing.
13. **What stands in for content stands in its place.** Loading, nothing there, no permission and failed take the place and
    the margins of the content, so nothing around them moves when it comes.
14. **Five rows, then the rest.** On a screen that shows several things together a list ends after five rows with a button
    that says how many more there are (외 12건). A list that must be seen whole is not shortened. A list on a page of its own
    goes on by itself (`infinite-scroll`).

### Figures

The question picks the figure. One figure answers one question; two questions are two panels.

| Question | Part |
|---|---|
| How much is it now? | `stat-tile`, no chart |
| How much is it now, and how did it get there? | `stat-tile` with a `mini-chart` as its `chart`, four to six in a `stat-row`: a line for a level, bars for an amount each time, squares for how many of how many (`seat-squares` `size="s"` where some are held) |
| Where do I look first? | rows of panels under them: `panel-grid` with `columns`, each `box` with its finding as the `heading` and what was counted as the `caption` |
| How did a level (a balance, a stock) go over the months, and where is it heading? | `line-chart`, with `forecast` (`low` and `high` for how far it may miss), `target` and `marks` (what was done and when): its scale need not start at zero |
| Does the sum that builds up stay inside what was expected? | `line-chart` with `low` and `high` under the known months too, `rangeWords` for what the two edges mean, and `zero` where the sum may fall below it |
| How much was it each month, and in which months under zero? | `column-chart`, the total above it or `axis`; two or three amounts: `series` |
| How much is it for each of these, which are not months? | `column-chart` with `things`, where they have an order of their own (weekdays, hours, steps of an amount): they keep it, `mark` is the one the title speaks of, and `before` the amount of the last period. Where the order is which is the most, it is a ranking and lies in `rank-bars` |
| How did the whole and the share of each part change, and did a change we made do it? | `stacked-areas`, two to six parts, with `marks` for what was done and when |
| How did several levels that are not parts of one whole go over the same months? | `line-chart` with `series`, up to about six, each with its name and its `category`; where only the way each goes matters, a `line-chart` each on one scale |
| Which are the largest, and are they more than last time? | `rank-bars`, `RankBarsLegend` once in the panel's head |
| When or where is it much, and when little? | `heat-grid`: two things (weekday by hour, subject by route), the amount as the depth of one hue, and a frame round the cell of now; `narrow="fit"` where a phone must show all columns at once |
| How far must two things go until there is a profit? | `heat-grid` with `sides`: price over the columns, sales over the rows, the result in the cell, two hues around zero and a line where the sign turns |
| What comes off what we earn, and how much is left? | `waterfall-chart`: the whole, a hanging step for each thing taken off, and the rest, which it works out itself |
| Which one thing changes the result the most? | `swing-bars`: a row for each thing we could change, the gain and the loss from one middle line, the longest at the top |
| At which step are people lost? | `step-flow`, two to ten steps the same people go through, with `markWeakest` when the title speaks of it |
| Where do things crowd over two amounts? | `dot-map` with `quarters`, each named by what lying there means; `mark` the few that the title speaks of |
| Did it come out as expected? | `dot-map` with `equal`: expected across, actual up, one scale, and the line where both are equal |
| Is it different after the day of a change? | `before-after`: a dot for each single time, the average of each side, `even` for where nothing is won or lost, `zone` for what lies under or over a limit, a `date` on every time where it matters when they were. It shows a difference, never its cause |
| When did it go over the limit? | `limit-dots`: a dot for each time at its day or in its order, the limit as a line, and how many went over it in words; `stretch` for the average before and after a change. Where the averages are the question and not the limit it is `before-after` with a `zone` |
| Which of many things went up and which down between two times? | `slope-chart`, up to ten, with `mark` for the one or two the title speaks of, and `zero` where their size matters too |
| How is a whole divided, and is that as it was meant? | `split-bar`; parts without an order take a `category` each |
| What is the large part? | `share-tiles` for 5 to 12 parts of one whole that differ much; up to four parts are a `split-bar`, and amounts close to one another are compared in `rank-bars` |
| How many of how many seats are taken? | `seat-squares` up to 40 seats, with `goal` where so many must come; above that a `completion-meter`, or a `split-bar` where some are held |
| How many are they, and who? | `count-dots`: two to five groups, a dot for each of them, and a cross for who dropped out; seats of a fixed number are `seat-squares`, amounts that nobody counts `rank-bars` |
| Where do several stand on one scale, and against a goal or the average? | `dot-rows`, three to eight things with a scale that has its own numbers (points, marks out of five, prices); which is the largest: `rank-bars`, two times each: `slope-chart` |
| How do the shares of groups of different size compare? | `share-rings`, two to five groups, each ring as large as its group; one group alone is a `gauge` or a `linear-meter`, more than five a `table` |
| How much of a limit or a goal is used? | `linear-meter`, several of them `meter-list`; one alone: `gauge`; over or under zero: `sides` |
| Which exact amounts? | `table`, or the same chart with `view="table"`; a few places with an amount each: `list` with `amount` |

An amount too small to be shown is `null` with `known: '3명 미만'`, in every figure (`docs/ui.md`, "Figures").

## An overview made of cards

For a screen that shows several fields of work at once (the user, 2026-12-28: graphics rather than text only, sections in a
clear order). Rules 1 and 6 are for the default look; in `neobrutalism`, which the user picked for such a screen, the lead is
the one yellow card, and a field and a state wear their own colour. `bento` draws the lead of rule 1 by itself.

1. **The lead is dark.** One block, first at the top left, is the darkest of the screen and the largest of its row: what the
   person must do now. Detail grows downward: now, then the fields, then dates and lists ([Carbon]).
2. **Four levels of text**: screen title 24, section title 16 with a line icon, outside its cards, card title 15, label 12 or
   13 in grey.
3. **Every card has one anatomy**: the name and the date, one large number, one small graphic, and who is working on what. A
   part that has nothing to say keeps its place empty.
4. **The number is large and dark, its label small and grey.** A label that the format or an icon already explains is left
   out ([Refactoring UI]).
5. **A state is a shape, not a sentence**: which step it is at, steps joined by a line; how many of how many, a ring; how the
   whole is split, a segmented bar; how many single things, squares; day by day, small bars; by when, the date. The shape must
   add what the number does not say; one that only repeats it stays out (ADR-007).
6. **The category is told by its name, the state by grey.** The darkest step is what waits for the person, the palest what has
   not begun. The point colour is only for what is due today or tomorrow, the done colour only for what is done.
7. **Space makes the sections**: 12 to 16 between cards, 24 before a section title, 16 inside a card.
8. **At most three blocks side by side** ([Oracle]); only small cards of the same anatomy may be four or five.
9. **Detail opens at the thing**: on hover, on focus, and on a press where there is no pointer. Nothing a person must act on
   is only there.

## On which device

Decided by the user on 2026-12-31 (issue #678), from pictures, and built: the example screens show it ("Whole screens to
start from"). Sizes under a finger go by the pointer, not by the width (issue #191). A page asks for it; where it does not, a
tablet under 1024 has the tab bar and one pane.

1. **The width of the window decides, never the device.** Under 600: the phone form. From 600 to 1279: the tablet's. From
   1280: the PC's.
2. **One navigation, the same places in the same order**: the tab bar at the foot, then the rail with names, then the side
   column. Never two at once. What the first two have no room for is behind their last place (더보기).
3. **What stands in the screen measures its own place, not the window.** A list and its detail stand side by side from 672
   (300 and 372), the list taking two fifths and at most 480. Below that, one of them.
4. **Nothing is stretched to fill.** Prose is at most 38rem wide, a field 35rem, a lane at least 12.5rem. Room left over goes
   to a second column, or stays empty.
5. **Where it does not fit side by side, it goes under or scrolls**, the lead first. A row that scrolls sideways shows a part
   of the next column.
6. **On a phone there is one bar at the foot.** An opened thing or a form with buttons there takes the place of the tab bar,
   and has a way back at the top.
7. **Turning or resizing changes the place, not the state.** What is open, typed, chosen and scrolled to is kept. When two
   panes become one, the opened thing is shown; with nothing open, the list. A page that puts a thing in the place of its list
   keeps the list in the page (React's `<Activity>`, as `src/pages/Screens.tsx`), or its filter and its scroll are lost.

| Screen | 390 | 820 | 1180 | 1440 |
|---|---|---|---|---|
| Navigation | tab bar | rail | rail | side column |
| List with detail | the list; a thing opens as a page | both, 302 and 454 | both, 446 and 670 | both, 480 and 704 |
| Figures, charts | one column | the lead over the whole width, two columns under it | 2/3 and 1/3 | 2/3 and 1/3 |
| Form | one column; its button at the foot | one column of 35rem, short fields in pairs | the sections' names beside the fields | as 1180 |
| Month | signs in the days, the chosen day under it | names in the days, the chosen day under it | names; the chosen day beside it, 360 | as 1180 |
| Board | one lane, tabs with the counts over it | lanes of 17.5rem, the row scrolls | four lanes or more, the row scrolls | five lanes |
| A thing opened from a chart, month or board | a page | a panel from the right, over the screen | as 820 | the aside, beside the screen |
| A choice, a menu | a bottom sheet | at the control that opened it | as 820 | as 820 |
| A short question | `modal` | `modal` | `modal` | `modal` |

**What does it.** `month-view` `height="fill"` in a column with a height; `kanban-board` `laneWidth="least"` and
`narrow="tabs"`; `panel-grid` for figures, and for a month with its chosen day; `form-sections` for a form; `app-frame`
`rail="tablet"` with `side-nav` and `tab-bar` given beside the rail; `split-view` `form="place"`, and its part `alone`
(`SplitAlone`) for what is said only where one pane is, such as the way back to the list.

The limits 672 and 1280 and the widths of rule 4 are ours, from drawing these screens; the rest was held against Apple's
[HIG], Android's [Window size classes] and [Canonical layouts], and [Primer layout].

[HIG]: https://developer.apple.com/design/human-interface-guidelines/layout
[Window size classes]: https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes
[Canonical layouts]: https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts
[Primer layout]: https://primer.style/product/getting-started/foundations/layout/

## Words

One plain word per state and place, the same on every screen: 확인 필요 (not 내 차례), 진행 중 (만드는 중), 검토 중 (확인 기다림),
할 일 (시작 전), 외부 대기 (외부 기다림), 남은 업무 (열린 업무), 최근 7일 완료 (이번 주 반영), 개요 (현황), 승인 (내 허락).

- A task is named by a noun phrase (카드 결제 오픈), and has one name and one date wherever it stands.
- The title of a screen is the screen's name, the same as in the menu. No invented sentence stands in its place or above it:
  no greeting, no slogan, no advice (the user, 2026-12-29). The first page of a public website is no such screen.
- A button and the screen or window it opens have the same name: 도면 추가 opens 도면 추가. A window that only asks for a yes
  has its question as the title.

## Dates

Every date on a screen has one form (the user, 2026-12-28), so that dates line up: a day `2026.12.30`, with a time
`2026.12.30 06:30`, a month `2026.12`.

- Nothing stands in a date's place: not 오늘, 내일, 12월 30일 or 3일 뒤. Today and late are told by the state colour. A sign may
  stand beside the date; a screen reader hears the word (`.ui-vh`).
- Tabular figures, one column width, right-aligned at the end of the row (80px at 13). A row without a date leaves the place
  empty. A tag before the name has one fixed width.
- On a narrow chart the months lose their 월 but at the ends; an axis date that would be cut even so is left out.
- The parts write other forms unless asked (issue #625): `dates="numbers"` asks `due-date`, `month-view`, `month-picker`,
  `inline-calendar` and `date-range-picker` for this one.

## Check list

Each is passed or failed at 1440×900 with real content. "Cards" is an overview made of cards.

- Squinting, or with the picture blurred by 8px, one block is first, and it answers the screen's question.
- Its area is ≥ 40% of the window on a work screen, ≥ 25% on an overview, and ≥ 1.3 times the second (not on cards).
- Text under 4.5:1, not counting disabled: 0. Text greys: ≤ 3. Text sizes, not counting title and figures: ≤ 4, none under 12.
- Screen title ÷ body ≥ 1.7. Weights ≤ 3, none above 600 (`neobrutalism` 605). Letter spacing under 20px: 0.
- Filled buttons: ≤ 1. Blocks side by side, not counting small cards of one anatomy: ≤ 3.
- Space around a group ÷ largest space inside it: > 1.
- None of these: an outlined box around what cannot be picked up or opened; a row about a person, company, product or project
  without picture or initial; a mark or a hue that nobody can explain, or that means two things; a function with a second
  place; an item that stands twice; a fact told by more than one sign; a date in another form than "Dates"; a ground with a
  pattern, a gradient or a picture; a title that is not the screen's name in the menu; a count badge in a colour that counts
  no failure; an icon in the point colour or on a coloured plate.
- On cards, none of these: a second block as dark as the lead; cards of one row whose parts stand in another order; a state
  told only by a sentence where a shape fits.

## Whole screens to start from

`src/lib/screens` has seven product screens made of parts alone, with made-up content: 개요, 할 일 (one set of tasks as a list, a
board, a schedule, a calendar and a map), 할 일 하나, 새 할 일 (a form), 문의 (a list with what is opened beside it), 건물
(facts, and values that stay masked) and 지표 (key figures over rows of panels). `npm run dev:sample` shows
them at `/screens/overview`, `/screens/tasks?view=board`, `/screens/task`, `/screens/new`, `/screens/questions`,
`/screens/buildings` and `/screens/figures`; `theme=neobrutalism` or `theme=bento` in the address shows another look.

A product copies the folder once and replaces `content.ts`. It leaves `ground` out: the look its page names then decides what
the parts lie on; with `ground` it keeps one in every look (`recessed` or `panels`). From then on the screens are the
product's own, so the folder is not in `design-system.map.json`: bringing it up to date would write over the content.

## Values that should change

Proposed for the default look (issue #623), and not in it until the user has seen the before and after.

| Value | Now | Proposed | Why |
|---|---|---|---|
| Line height | no role; parts write 1 to 1.6 by hand | a role per size, as in "Korean type" | one rhythm across parts |
| Letter spacing | 0 at every size | -0.012em at 20, -0.02em at 24 | large Hangul looks loose |
| Screen title `--type-display` | 20 | 24 | 1.4 times the body is too little to lead |
| `--raw-light-text-2` | `#52525c` | `#3f3f46` | hardly told from `#65656f` |
| Large figure | 24 | a role of 40 for the one figure of an overview | nothing leads today |
| Ground of an app screen | white, side bar `#fafafa` with a line | recessed shell, white sheet, no line | layers by ground |
| Font | Inter with Noto Sans KR | Pretendard (OFL) | Hangul, Latin and figures from one design; it needs no correction at small sizes. The gain is smaller than that of composition |

[Carbon]: https://carbondesignsystem.com/data-visualization/dashboards/
[KRDS]: https://www.krds.go.kr/html/site/style/style_03.html
[Linear]: https://linear.app/now/behind-the-latest-design-refresh
[Montage]: https://montage.wanted.co.kr/docs/foundations/base-material/typography
[Oracle]: https://docs.oracle.com/en/cloud/saas/freeform/freef/dashboard_layout_guidance.html
[Refactoring UI]: https://refactoringui.com/previews/labels-are-a-last-resort/
[SEED]: https://seed-design.io/docs/foundation/typography/overview
[Stripe]: https://docs.stripe.com/stripe-apps/patterns/chart-layout
[TDS]: https://tossmini-docs.toss.im/tds-mobile/foundation/typography/
