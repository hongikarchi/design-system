// The parts where they stand on a screen (issue #697): in a pane that is a sheet or a panel, in a lane, in a narrow
// place. As React components, in the default look and in `neobrutalism`:
//   split-view scale="large": the title is 1.7 times the body or more; without it as large as before
//   table frame="none": no edge of its own, and its words start on the line of the text above; without it, its edge
//   neobrutalism, in a panel: a framed lane and the month have no edge of their own; on the ground they keep it, and the
//     lane also in a pane whose edge is taken off (--pane-edge: 0px)
//   bottom-sheet, modal: the close button stands on the first line of the title, with a mouse and under a finger, on a
//     phone on its side with the keyboard up too, where it is as small as with a mouse (#730)
//     it stays there, whole and with the ring of its focus, while a long one is scrolled to its end, 500 and 300 high (#728)
//   list, grouped-list, key-value-list, table, under a finger: a tick, a radio and a switch without words, before a title
//     and at a row's end, also after a button, stand where they do with a mouse, and so does the title; each is pressed 22px
//     to every side, but where the screen or something else that is pressed begins, and takes nothing of that; none makes
//     its list scroll sideways (#726, #729)
//   date-field, under a finger, at 1, 2 and 3 pixels a px: the ground of the focused number is drawn up to the edge of the
//     well and not over it, whatever the look's edge, and each number is pressed 44px high (#727)
//   dropdown-menu, sort-control, select, color-picker, and the plain sort control and select: opened at the foot of the
//     window the panel is wholly in it, over its button; higher up it hangs under it
//   the same six, and a select in a card and a dialog, at 390 and 320 under a finger, in the left and the right half of a
//     row: what opens is wholly in the window; a select's long rows wrap and are read to their end, a short one stays on
//     one line. With a mouse and room all start at their field, each row on one line. A side the page gave stays (#720)
//   date-range-picker, date-picker, at 320, 360 and 390 under a finger, in either half of a row, and drawn open in the page:
//     the calendar is wholly in the window and in its panel, no day lies on another, each day and step is pressed on its
//     own box, and a day is 42px wide or more; from 360 up 44, with a mouse 32 (#724)
//   responsive-modal, in the four looks: the rows of a select in it are as high as anywhere, 44px under a finger and 32 with a
//     mouse; going back with Shift+Tab no field stops under its title; its title is a heading, as the bottom sheet's; two
//     calendars stand side by side in size l, with as much beside them on the right as on the left, and nothing is over the
//     first row of the select but the list's own padding (#774); on a phone on its side it shows no fewer rows of a list than the sheet (#769)
//     place="bottom": from 640 on it stands on the foot of the window, as wide as without it, and the page behind is not
//     dimmed; a press there closes it. Without it the window is in the middle over its scrim; at 390 both are one (#775)
//   a calendar in it and in a small modal, and that of a date field: a day is 44px wide under a finger, also on a phone
//     held upright, where the sheet stays as wide as the window; with a mouse the small window is as it was (#770)
//   date-field in half a row there: its numbers are in its box, and the weekday is seen whole or not at all
//   masked-value in neobrutalism: no box, a line between two rows
//   column-chart: every weight on it is one of the look's four
//   task-card: the steps done stay on one line, and nothing reaches out of the card
//   schedule-bars: the date a bar ends on covers no bar, at widths of 260 to 1400
//   list under the title of a section: its rows start on the title's line
//   the sign of an accent tag and the dot of something new are ink in neobrutalism
//
// node scripts/check/in-place.ts        (about 20 s)
import type { BrowserContextOptions } from 'playwright';
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled, unhurried } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Avatar } from './src/components/avatar/Avatar';
import { BottomSheet, BottomSheetOption } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { Card } from './src/components/card/Card';
import { Checkbox } from './src/components/checkbox/Checkbox';
import { ColorPicker } from './src/components/color-picker/ColorPicker';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { DateField } from './src/components/date-field/DateField';
import { DateRangePicker } from './src/components/date-range-picker/DateRangePicker';
import { DetailPanelSection } from './src/components/detail-panel/DetailPanel';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { DueDate } from './src/components/due-date/DueDate';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { InlineCalendar } from './src/components/inline-calendar/InlineCalendar';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { KeyValueList } from './src/components/key-value-list/KeyValueList';
import { List, ListItem } from './src/components/list/List';
import { MaskedValue, MaskedValueGroup } from './src/components/masked-value/MaskedValue';
import { Modal } from './src/components/modal/Modal';
import { Radio } from './src/components/radio/Radio';
import { MonthView } from './src/components/month-view/MonthView';
import { ResponsiveModal } from './src/components/responsive-modal/ResponsiveModal';
import { ScheduleBars } from './src/components/schedule-bars/ScheduleBars';
import { Select } from './src/components/select/Select';
import { SortControl } from './src/components/sort-control/SortControl';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { Switch } from './src/components/switch/Switch';
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
import { Tag } from './src/components/tag/Tag';
import { TaskCard } from './src/components/task-card/TaskCard';
import { TopTabs } from './src/components/top-tabs/TopTabs';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const card = (due) => <TaskCard category={1} tag={<Tag category={1}>설계</Tag>} done={3} total={4}
  due={<DueDate date={due} today="2026-12-10" dates="numbers" />}>1층 창호 도면</TaskCard>;
const board = <KanbanBoard look="framed" aria-label="보드" defaultLanes={[{ id: 'a', label: '진행', status: 'doing', cards: [{ id: '1', title: card('2026-12-11') }] }]} />;
const month = <MonthView today="2026-12-10" value="2026-12-10" />;
const bars = [['2026-11-20', '2027-01-08'], ['2026-12-01', '2026-12-08'], ['2026-12-05', '2026-12-28'], ['2026-12-28', '2027-01-20'], ['2026-12-02', '2027-01-21']];
const marks = { tick: <Checkbox aria-label="고르기" />, radio: <Radio aria-label="고르기" />, switch: <Switch aria-label="알림" /> };
const words = '줄의 끝까지 이어져 잘리는 아주 긴 이름의 실시설계 변경 협의 도면';
const before = (el) => <>{['regular', 'compact'].map((d) => <List key={d} row="plain" density={d}>
    <ListItem leadingContent={el}>{words}</ListItem><ListItem leadingContent={el}><a href="#">{words}</a></ListItem>
    <ListItem leadingContent={el}><a className="ui-link" data-type="standalone" href="#">{words}</a></ListItem>
    <ListItem leadingContent={<>{el}<Avatar name="가" /></>}>{words}</ListItem></List>)}
  {['fixed', 'longest'].map((w) => <List key={w} row="field" nameWidth={w}><ListItem leadingContent={el} field={<input className="ui-input" aria-label="이름" />}>이름</ListItem></List>)}
  <KeyValueList items={[{ label: '가', value: el }, { label: '나', value: el }]} />
  <Table headerRow={<><TableHead plain>{el}</TableHead><TableHead plain>이름</TableHead><TableHead plain>끝</TableHead></>}>
    {['가', '나'].map((x) => <TableRow key={x}><TableCell>{el}</TableCell><TableCell header><a href="#">{x}</a></TableCell><TableCell>{el}</TableCell></TableRow>)}</Table></>;
const ends = (el) => <><List row="plain"><ListItem action={el}>가</ListItem><ListItem trailing={el}><a href="#">{words}</a></ListItem></List>
  <List row="plain" density="compact"><ListItem action={<><Button size="s">고치기</Button>{el}</>}>다</ListItem></List>
  <GroupedList row="plain" scroll="page" header="plain" groups={[{ id: 'g', title: '묶음', rows: [{ id: 'a', title: '라', action: el }] }]} />
  <KeyValueList align="end" items={[{ label: '마', value: el }]} /></>;
const four = ['하나', '둘', '셋', '넷'];
const plain = (id) => { const item = UI.items.get(id); return <div dangerouslySetInnerHTML={{ __html: item.render({ ...UI.defaults(item), expanded: 'false' }) }} />; };
const openers = {
  'dropdown-menu': <DropdownMenu trigger="자료">{four.map((x) => <DropdownMenuItem key={x}>{x}</DropdownMenuItem>)}</DropdownMenu>,
  'sort-control': <SortControl options={four} />, select: <Select aria-label="층" options={four} />, 'color-picker': <ColorPicker />,
  'plain sort-control': plain('sort-control'), 'plain select': plain('select'),
};
const one = <InlineCalendar defaultMonth="2026-12" />;
const rows = Array.from({ length: 24 }, (_, i) => <BottomSheetOption key={i}>{i + 1}월</BottomSheetOption>);
const windows = {
  select: { children: <Select aria-label="층" options={['1층', '2층', '3층', '4층', '5층', '6층']} /> },
  fields: { footer: <><Button>취소</Button><Button>저장</Button></>, children: Array.from({ length: 14 }, (_, i) => <label key={i}>칸<input className="ui-input" /></label>) },
  one: { size: 's', children: one }, two: { size: 'l', children: <div style={{ display: 'flex', gap: 'var(--space-5)' }}>{one}{one}</div> },
  rows: { children: <div>{rows}</div> },
};
const scenes = {
  window: ({ id, ...p }) => <ResponsiveModal open title="보기 바꾸기" onClose={() => { left = true; }} {...windows[id]} {...p} />,
  rowsInSheet: () => <BottomSheet open title="보기 바꾸기">{rows}</BottomSheet>,
  oneInModal: () => <Modal open size="s" header="날짜">{one}</Modal>,
  field: () => <DateField calendar="true" label="제출일" defaultValue="2026-12-14" />,
  sheet: () => <BottomSheet open closable="true" type="content" title="보기 바꾸기">글</BottomSheet>,
  modal: () => <Modal open header="보기 바꾸기">글</Modal>,
  row: ({ sign, at, room }) => <div id="holds" style={{ width: 358, padding: room, overflow: 'auto' }}>{(at === 'end' ? ends : before)(marks[sign])}</div>,
  long: ({ id }) => { const text = <div style={{ height: 1500 }}>글</div>;
    return id === 'sheet' ? <BottomSheet open closable="true" type="content" title="보기 바꾸기">{text}</BottomSheet> : <Modal open header="보기 바꾸기" size={id === 'modal l' ? 'l' : 'm'}>{text}</Modal>; },
  opener: ({ id, bottom }) => <div id="at" style={{ position: 'fixed', left: 40, bottom, width: 200 }}>{openers[id]}</div>,
  bareEdge: () => scenes.pane({ ground: 'panels', style: { '--pane-edge': '0px' }, children: board }),
  pane: ({ ground, style, children, ...p }) => <div style={{ height: 700 }}><SplitView form="pc" panes="one" bar="page" heading="할 일" headingLevel={1} ground={ground} {...p}
    start={<SplitPane side="start" aria-label="칸" style={style}>{children}</SplitPane>} /></div>,
  title: (p) => scenes.pane({ ground: 'recessed', children: <p>본문</p>, ...p }),
  table: ({ frame }) => scenes.pane({ ground: 'recessed', children: <><p><span id="line">글</span></p>
    <Table frame={frame} headerRow={<TableHead plain>이름</TableHead>}><TableRow><TableCell header>도면</TableCell></TableRow></Table></> }),
  inPanel: () => scenes.pane({ ground: 'panels', children: <>{board}{month}</> }),
  onGround: () => <>{board}{month}</>,
  masked: () => <div style={{ padding: 20 }}><MaskedValue name="창고" /><MaskedValue name="금고" />
    <MaskedValueGroup><MaskedValue name="출입문" /><MaskedValue name="서랍" /></MaskedValueGroup></div>,
  chart: () => <ColumnChart axis label="시간" unit="시간" points={Array.from({ length: 12 }, (_, i) => ({ month: '2026-' + String(i + 1).padStart(2, '0'), value: 400 + i * 9 }))} />,
  card: ({ width }) => <div id="card" style={{ width }}>{card('2026-12-11')}</div>,
  schedule: () => <ScheduleBars today="2026-12-10" from="2026-12-01" to="2027-01-21" rows={bars.map(([start, end], i) => ({ id: String(i), title: '도면 ' + i, start, end, done: 0.5 }))} />,
  section: (p) => <div style={{ padding: 20 }}><DetailPanelSection heading="파일">
    <List {...p}><ListItem trailing={null}>평면도</ListItem></List></DetailPanelSection></div>,
  signs: () => <><Tag tone="accent">새것</Tag><TopTabs panel="none" listLabel="보기" tabs={[{ id: 'a', label: '목록', dot: true }]} /></>,
};
const LONG = '구조 검토 회신을 기다리는 실시설계 변경 협의 회의록과 붙임 도면 묶음 ';
const names = ['1층', '실시설계 변경 협의록 1', LONG + 1, LONG + 2, 'a'.repeat(70) + '.pdf', '2층', '3층', '4층'];
const items = ['이름을 바꾸어 다른 묶음으로 옮기기', '지우기'];
const long = {
  select: <Select aria-label="자료" options={names} defaultValue={LONG + 2} />,
  'dropdown-menu': <DropdownMenu trigger="자료">{items.map((x) => <DropdownMenuItem key={x}>{x}</DropdownMenuItem>)}</DropdownMenu>,
  'menu at its end': <DropdownMenu align="end" trigger="자료">{items.map((x) => <DropdownMenuItem key={x}>{x}</DropdownMenuItem>)}</DropdownMenu>,
  'sort-control': <SortControl options={items} />, 'color-picker': <ColorPicker />, 'plain sort-control': plain('sort-control'), 'plain select': plain('select'),
};
const half = (id, right) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>{right && <i />}<div id="at">{long[id]}</div></div>;
scenes.half = ({ id, right, inside }) => inside === 'dialog' ? <Modal open header="자료">{half(id, right)}</Modal>
  : <div style={{ padding: 16 }}>{inside === 'card' ? <Card>{half(id, right)}</Card> : half(id, right)}</div>;
const range = { from: '2026-12-14', to: '2026-12-18' };
const dates = {
  'date-range-picker': <DateRangePicker label="기간" defaultValue={range} today="2026-12-10" />,
  'date-range-picker in figures': <DateRangePicker dates="numbers" label="기간" defaultValue={range} today="2026-12-10" />,
  'plain date-range-picker': plain('date-range-picker'), 'plain date-picker': plain('date-picker'),
  'date-field': <DateField label="날짜" defaultValue="2026-12-14" />,
  'drawn open': <div dangerouslySetInnerHTML={{ __html: UI.items.get('date-range-picker').render({ expanded: 'true' }) }} />,
};
scenes.dates = ({ id, right }) => <div style={{ padding: 16, display: 'grid', gridTemplateColumns: id === 'drawn open' ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: 12 }}>{right && <i />}<div id="at">{dates[id]}</div></div>;
let root;
window.left = false;
window.show = (name, p = {}) => { left = false; root?.unmount(); flushSync(() => (root = createRoot(document.querySelector('#app'))).render(scenes[name](p))); UI.init(document.querySelector('#app')); };
window.at = (e) => e.getBoundingClientRect();
/** Where the first letter of an element's text stands. */
window.letter = (e) => { const r = document.createRange(), t = document.createTreeWalker(e, 4).nextNode(); r.setStart(t, 0); r.setEnd(t, 1); return at(r).left; };
window.edge = (s) => { const c = getComputedStyle(document.querySelector(s)); return [parseFloat(c.borderLeftWidth), parseFloat(c.borderRightWidth), parseFloat(c.borderBottomWidth)].join(); };
`;

const file = await bundled(app);
const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
/** A page of its own, so that what does not depend on another part is measured at the same time. */
const open = async (options: BrowserContextOptions) => {
  const ctx = await b.newContext(options);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.setContent('<!doctype html><div id="app"></div>');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  const show = async (name: string, p = {}) => {
    await pg.evaluate(`show('${name}', ${JSON.stringify(p)})`);
    await settled(pg);
  };
  const read = async <T>(js: string) => (await pg.evaluate(`(() => { ${js} })()`)) as T;
  return { ctx, pg, show, read };
};

const looks = async (theme: string) => {
  const { ctx, pg, show, read } = await open({ viewport: { width: 1200, height: 800 } });
  const edged = theme === 'neobrutalism';
  const look = theme || 'light';
  await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);

  const title = `const s = (e) => parseFloat(getComputedStyle(document.querySelector(e)).fontSize); return [s('h1'), s('h1') / s('p'), getComputedStyle(document.querySelector('h1')).fontWeight - getComputedStyle(document.documentElement).getPropertyValue('--weight-display')];`;
  await show('title');
  const [plain] = await read<number[]>(title);
  await show('title', { scale: 'large' });
  const [, times, lighter] = await read<number[]>(title);
  await ok(
    plain === 16 && times! >= 1.7 && lighter === 0,
    `split view, ${look}: a large title is ${times!.toFixed(2)} times the body, in the weight of a screen's title, and it is ${plain}px without`,
  );

  await show('table', { frame: 'none' });
  const bare = await read<[string, number]>(
    `return [edge('.ui-table-wrap'), letter(document.querySelector('.ui-table__label')) - letter(document.querySelector('#line'))];`,
  );
  await show('table');
  const boxed = await read<string>(`return edge('.ui-table-wrap');`);
  await ok(
    bare[0] === '0,0,0' && Math.abs(bare[1]) < 1.5 && !boxed.includes('0,'),
    `table, ${look}: with no frame it has no edge and starts on the line of the text (${bare}); its own edge ${boxed}`,
  );

  const inside = ['.ui-kanban-board__lane', '.ui-month-view__grid'];
  const edges = `return ${JSON.stringify(inside)}.map(edge);`;
  await show('inPanel');
  const panel = await read<string[]>(edges);
  await show('onGround');
  const ground = await read<string[]>(edges);
  await ok(
    ground.every((e) => !/\b0\b(?!\.)/.test(e)) &&
      (!edged || panel.every((e) => e === '0,0,0')) &&
      (edged || String(panel) === String(ground)),
    `lanes and month, ${look}: the edge in a panel ${panel.join(' | ')}, on the ground ${ground.join(' | ')}`,
  );

  await show('bareEdge');
  const kept = await read<string[]>(
    `return [edge('.ui-split-view__pane'), edge('.ui-kanban-board__lane')];`,
  );
  await ok(
    kept[0] === '0,0,0' && kept[1] === ground[0],
    `lanes, ${look}: in a pane without an edge (${kept[0]}) they keep their own (${kept[1]})`,
  );

  await show('masked');
  const rows = await read<{ box: boolean; line: boolean }[]>(
    `return [...document.querySelectorAll('.ui-masked-value, .ui-masked-value-group')].map((e) => { const s = getComputedStyle(e);
      return { box: s.boxShadow !== 'none' && !s.boxShadow.startsWith('rgba(0, 0, 0, 0)'), line: parseFloat(s.borderTopWidth) > 0 }; });`,
  );
  await ok(
    rows.every((r) => !r.box) &&
      String(rows.map((r) => r.line)) === String([false, edged, false, false, edged]),
    `masked value, ${look}: no box, ${edged ? 'a line between two rows' : 'and no line'} ${JSON.stringify(rows)}`,
  );

  await show('chart');
  const weights = await read<[string[], string[]]>(
    `const root = getComputedStyle(document.documentElement), four = ['body', 'control', 'title', 'display'].map((w) => root.getPropertyValue('--weight-' + w).trim());
     const seen = new Set(); for (const e of document.querySelectorAll('.ui-column-chart *')) if ([...e.childNodes].some((n) => n.nodeType === 3)) seen.add(getComputedStyle(e).fontWeight); return [[...seen], four];`,
  );
  await ok(
    weights[0].every((w) => weights[1].includes(w)),
    `column chart, ${look}: its weights ${weights[0]} are the look's (${weights[1]})`,
  );

  const broken: string[] = [];
  for (let width = 150; width <= 280; width += 10) {
    await show('card', { width });
    const [lines, over] = await read<number[]>(
      `const e = document.querySelector('.ui-task-card__steps'), r = document.createRange(); r.selectNodeContents(e.lastChild);
       const foot = document.querySelector('.ui-task-card__foot'); return [new Set([...r.getClientRects()].map((c) => c.top)).size, Math.max(...[...foot.children].map((c) => at(c).right)) - at(foot).right];`,
    );
    if (lines !== 1 || over! > 0.5) broken.push(`${width}: ${lines} lines, ${over} over`);
  }
  const full = await read<number>(`return at(document.querySelector('.ui-task-card__bar')).width;`);
  await ok(
    !broken.length && full === 54,
    `task card, ${look}: the steps on one line at 150 to 280, the bar whole at 280 (${full}) ${broken}`,
  );

  await show('schedule');
  const covered = await read<string[]>(
    `const host = document.querySelector('#app'), bad = [];
     for (let w = 260; w <= 1400; w += 20) { host.style.width = w + 'px';
       for (const row of document.querySelectorAll('.ui-schedule-bars__row')) { const [bar, date] = ['bar', 'end'].map((k) => at(row.querySelector('.ui-schedule-bars__' + k))), r = at(row);
         const across = Math.min(bar.right, date.right) - Math.max(bar.left, date.left), down = Math.min(bar.bottom, date.bottom) - Math.max(bar.top, date.top);
         if ((across > 0.5 && down > 0.5) || date.top < r.top - 0.5 || date.bottom > r.bottom + 0.5) bad.push(w + ' ' + row.querySelector('time').dateTime); } }
     host.style.width = ''; return bad;`,
  );
  await ok(
    !covered.length,
    `schedule bars, ${look}: no date on a bar or out of its row at 260 to 1400 ${covered.slice(0, 6)}`,
  );

  for (const p of [{}, { density: 'compact' }]) {
    await show('section', p);
    const off = await read<number>(
      `return letter(document.querySelector('.ui-list__title')) - letter(document.querySelector('.ui-detail-panel__section-head :is(h2, h3, h4)'));`,
    );
    await ok(
      Math.abs(off) < 1.5,
      `list, ${look}${'density' in p ? ', compact' : ''}: a row starts on the line of its section's title (${off})`,
    );
  }

  await show('signs');
  const signs = await read<string[]>(
    `return [getComputedStyle(document.querySelector('.ui-tag .ui-icon')).color, getComputedStyle(document.querySelector('.ui-top-tabs__dot')).backgroundColor];`,
  );
  await ok(
    signs.every((c) => (c === 'rgb(17, 17, 17)') === edged),
    `accent tag and the dot of something new, ${look}: ${signs.join(' | ')}`,
  );
  await ctx.close();
};

/* with a mouse and under a finger */
const byMouse = new Map<string, number[]>();
const byPointer = async (hasTouch: boolean) => {
  const by = hasTouch ? 'a finger' : 'a mouse';
  const { ctx, pg, show, read } = await open({ viewport: { width: 1024, height: 768 }, hasTouch });

  for (const [id, keyboard] of [
    ['sheet', false],
    ['modal', false],
    ['sheet', true],
    ['modal', true],
  ] as const) {
    await pg.setViewportSize(keyboard ? { width: 740, height: 360 } : { width: 1024, height: 768 });
    await show(id);
    const off = await read<number>(
      `document.querySelector('.ui-layer').toggleAttribute('data-keyboard', ${keyboard});
       const mid = (r) => (r.top + r.bottom) / 2, line = document.createRange(); line.selectNodeContents(document.querySelector('.ui-bottom-sheet__title, .ui-modal__head h2'));
       return mid(at(document.querySelector('[aria-label="닫기"]'))) - mid(at(line));`,
    );
    await ok(
      Math.abs(off) <= 1,
      `${id}, ${by}${keyboard ? ', on its side with the keyboard up' : ''}: the close button is on the title's line (${off})`,
    );
  }

  for (const height of [500, 300]) {
    await pg.setViewportSize({ width: 390, height });
    for (const id of ['sheet', 'modal', 'modal l']) {
      await show('long', { id });
      await pg.locator('[aria-label="닫기"]').focus();
      for (const down of [0, 40, 5000]) {
        await pg.evaluate(
          `document.querySelectorAll('.ui-layer, .ui-modal__body').forEach((e) => (e.scrollTop = ${down}))`,
        );
        await settled(pg);
        const [cut, off, lost] = await read<number[]>(
          `const layer = document.querySelector('.ui-layer'), l = at(layer), top = l.top + layer.clientTop, b = document.querySelector('[aria-label="닫기"]'), r = at(b), ring = 3;
           const line = document.createRange(); line.selectNodeContents(document.querySelector('.ui-bottom-sheet__title, .ui-modal__head h2'));
           const t = line.getBoundingClientRect(), x = (r.left + r.right) / 2; let lost = 0;
           for (let y = r.top + 0.5; y < r.bottom; y++) if (!b.contains(document.elementFromPoint(x, y))) lost++;
           return [Math.max(top - (r.top - ring), r.right + ring - (l.left + layer.clientLeft + layer.clientWidth), 0), (r.top + r.bottom - t.top - t.bottom) / 2, lost];`,
        );
        await ok(
          cut! < 0.1 && Math.abs(off!) <= 1 && lost === 0,
          `${id}, ${by}, 390x${height}, scrolled ${down}: ${cut}px of the close button and its ring cut, ${lost} not pressed, ${off} off the title's line`,
        );
      }
    }
  }
  await pg.setViewportSize({ width: 1024, height: 768 });

  for (const at of ['before', 'end'])
    for (const sign of ['tick', 'radio', 'switch'])
      for (const room of [0, 20]) {
        await show('row', { sign, at, room });
        const p = await read<{ places: number[]; over: number; short: string[] }>(
          `const holds = document.querySelector('#holds'), h = at(holds), places = [], short = [], pressed = 'a, button, input, select, label';
           const wrap = holds.querySelector('.ui-table-wrap');
           for (const e of holds.querySelectorAll('.ui-checkbox__box, .ui-radio__dot, .ui-switch__track')) {
             const label = e.closest('label'), r = at(e), row = e.closest('.ui-list__row, .ui-grouped-list__row, .ui-key-value-list__row, tr'), title = row.querySelector('.ui-list__title, .ui-grouped-list__title, th a');
             places.push(r.left - h.left);
             if (title && ${at === 'before'}) places.push(at(title).left - h.left);
             if (!${hasTouch}) continue;
             e.scrollIntoView({ block: 'center' });
             const q = at(e), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, clip = at(e.closest('.ui-table-wrap') ?? holds);
             for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { let n = 0;
               while (n < 21 && label.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n++;
               const px = x + dx * (n + 1), there = document.elementFromPoint(px, y + dy * (n + 1));
               if (n < 21 && px > clip.left + 1.5 && px < clip.right - 1.5 && !there?.closest(pressed)) short.push(row.textContent.slice(0, 3) + [dx, dy] + ' ' + n); }
             for (const o of row.querySelectorAll('a, button, input')) { if (label.contains(o) || o.closest('label')) continue;
               const box = at(o), cut = at(o.closest('.ui-list__title') ?? o), right = Math.min(box.right, cut.right);
               for (const px of [box.left + 1.5, right - 1.5]) if (label.contains(document.elementFromPoint(px, (box.top + box.bottom) / 2))) short.push('takes from ' + o.localName); }
           }
           return { places, short, over: Math.max(holds.scrollWidth - holds.clientWidth, wrap ? wrap.scrollWidth - wrap.clientWidth : 0) };`,
        );
        const key = `${at} ${sign} ${room}`;
        const mouse = byMouse.get(key) ?? p.places;
        byMouse.set(key, mouse);
        const moved = Math.max(...p.places.map((n, i) => Math.abs(n - mouse[i]!)));
        await ok(
          p.places.length >= 5 && moved < 0.6 && p.over === 0 && !p.short.length,
          `a ${sign}, ${at === 'end' ? "at a row's end" : 'before a title'}, ${room}px around the list, ${by}: ${moved}px from where it is with a mouse, scrolls ${p.over}px sideways ${[...new Set(p.short)]}`,
        );
      }

  for (const id of [
    'dropdown-menu',
    'sort-control',
    'select',
    'color-picker',
    'plain sort-control',
    'plain select',
  ]) {
    const placed: string[] = [];
    for (const bottom of [40, 500]) {
      await show('opener', { id, bottom });
      await pg.locator('#at [aria-haspopup]').first().click();
      await settled(pg);
      placed.push(
        await read<string>(
          `const p = at([...document.querySelectorAll('#at .ui-float')].find((e) => e.checkVisibility())), o = at(document.querySelector('#at [aria-haspopup]'));
           return (p.top >= 0 && p.bottom <= innerHeight ? 'in the window, ' : 'cut, ') + (p.bottom <= o.top ? 'over' : p.top >= o.bottom ? 'under' : 'on it');`,
        ),
      );
    }
    await ok(
      String(placed) === 'in the window, over,in the window, under',
      `${id}, ${by}: opened at the foot of the window and higher up: ${placed.join(' | ')}`,
    );
  }
  await ctx.close();
};

/* a panel wider than its opener, in either half of a row */
const halves = async (width: number, hasTouch: boolean) => {
  const { ctx, pg, show, read } = await open({ viewport: { width, height: 800 }, hasTouch });
  for (const [id, inside] of [
    ['select', 'page'],
    ['select', 'card'],
    ['select', 'dialog'],
    ['dropdown-menu', 'page'],
    ['menu at its end', 'page'],
    ['sort-control', 'page'],
    ['color-picker', 'page'],
    ['plain sort-control', 'page'],
    ['plain select', 'page'],
  ] as const)
    for (const right of [false, true]) {
      await show('half', { id, right, inside });
      await pg.locator('#at [aria-haspopup]').first().click();
      await settled(pg);
      const p = await read<Record<string, number | string>>(
        `const panel = [...document.querySelectorAll('#at .ui-float')].find((e) => e.checkVisibility()), p = at(panel), box = at(document.querySelector('#at .ui-select__box') ?? panel.offsetParent);
         const rows = [...panel.querySelectorAll('.ui-opt')], lines = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size; };
         const cut = rows.filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect(), pad = e.getAttribute('aria-selected') === 'true' ? 18 : 0; return e.scrollWidth > e.clientWidth || w.right > at(e).right - 8 - pad + 1 || at(e).right > p.right; }).length;
         return { left: p.left, right: innerWidth - p.right, start: p.left - box.left, end: p.right - box.right, cut, lines: Math.max(1, ...rows.map(lines)), first: rows.length ? lines(rows[0]) : 1, scrolls: panel.scrollWidth - panel.clientWidth };`,
      );
      const fixed = id === 'menu at its end'; // the page's own side
      const seen =
        Math.min(+p.left!, +p.right!) >= 7.5 && p.cut === 0 && p.first === 1 && +p.scrolls! <= 0;
      const kept = Math.abs(+p[fixed ? 'end' : 'start']!) < 1;
      const beside = kept || Math.abs(+p.end!) < 1 || !id.includes('select');
      await ok(
        (fixed ? kept : seen && beside) && (width < 768 || (kept && p.lines === 1)),
        `${id} in a ${inside}, ${width}, ${right ? 'right' : 'left'} half: ${JSON.stringify(p)}`,
      );
    }
  await ctx.close();
};

/* a calendar on a narrow phone */
const calendars = async (width: number, hasTouch: boolean) => {
  const { ctx, pg, show, read } = await open({ viewport: { width, height: 800 }, hasTouch });
  for (const theme of ['', 'neobrutalism']) {
    await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    const look = theme || 'light';
    for (const id of [
      'date-range-picker',
      'date-range-picker in figures',
      'plain date-range-picker',
      'plain date-picker',
      'drawn open',
    ])
      for (const right of id === 'drawn open' ? [false] : [false, true]) {
        await show('dates', { id, right });
        if (id !== 'drawn open') await pg.locator('#at [aria-haspopup]').click();
        await settled(pg);
        const p = await read<Record<'left' | 'right' | 'out' | 'day' | 'over' | 'lost', number>>(
          `const panel = [...document.querySelectorAll('#at .ui-float')].find((e) => e.checkVisibility()), p = at(panel), all = [...panel.querySelectorAll('*')].map(at);
           const days = [...panel.querySelectorAll('.ui-inline-calendar__day')], boxes = days.map(at);
           const mine = (e) => { const r = at(e); return [r.left + 1, (r.left + r.right) / 2, r.right - 1].every((x) => e.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2))); };
           return { left: p.left, right: innerWidth - p.right, out: Math.max(p.left - Math.min(...all.map((r) => r.left)), Math.max(...all.map((r) => r.right)) - p.right, panel.scrollWidth - panel.clientWidth),
             day: Math.min(...boxes.map((r) => r.width)), over: Math.max(...boxes.map((r, i) => (i % 7 ? boxes[i - 1].right - r.left : 0))),
             lost: [...days, ...panel.querySelectorAll('.ui-inline-calendar__step')].filter((e) => !mine(e)).length };`,
        );
        const day = !hasTouch ? 32 : width >= 360 ? 44 : id === 'drawn open' ? 40 : 42;
        await ok(
          Math.min(p.left, p.right) >= 7.5 &&
            p.out <= 0 &&
            p.over < 0.1 &&
            p.lost === 0 &&
            (day >= 44 || !hasTouch
              ? Math.abs(p.day - (id === 'drawn open' && width === 360 ? 43 : day)) < 1
              : p.day >= day),
          `${id}, ${look}, ${width}, ${right ? 'right' : 'left'} half: ${JSON.stringify(p)}`,
        );
      }
    for (const right of [false, true]) {
      await show('dates', { id: 'date-field', right });
      const [out, weekday, cut] = await read<[number, string, number]>(
        `const box = at(document.querySelector('#at .ui-date-field__box')), wd = document.querySelector('#at .ui-date-field__wd'), w = at(wd), r = document.createRange(); r.selectNodeContents(wd);
         const t = r.getBoundingClientRect(), whole = t.right <= w.right + 0.5 && t.bottom <= w.bottom + 0.5;
         return [Math.max(...[...document.querySelectorAll('#at input')].map((e) => at(e).right), w.right) - box.right, whole ? 'whole' : t.top >= w.bottom - 0.5 ? 'not seen' : 'cut', Math.max(...[...document.querySelectorAll('#at input')].map((e) => e.scrollWidth - e.clientWidth))];`,
      );
      await ok(
        out <= 0 && cut <= 0 && weekday === (width === 320 ? 'not seen' : 'whole'),
        `date-field, ${look}, ${width}, ${right ? 'right' : 'left'} half: ${out} out of its box, ${cut} of a number cut, the weekday ${weekday}`,
      );
    }
  }
  await ctx.close();
};

/* the ground of a chosen number and the edge of its well, which the browser draws as thin as the screen has it */
const wells = async (deviceScaleFactor: number) => {
  const { ctx, pg, show, read } = await open({
    viewport: { width: 390, height: 800 },
    hasTouch: true,
    deviceScaleFactor,
  });
  for (const [look, edge] of [
    ['', ''],
    ['neobrutalism', ''],
    ['', '2.6px'],
  ] as const) {
    await pg.evaluate(
      `document.documentElement.dataset.theme = '${look}'; document.documentElement.style.setProperty('--line-edge', '${edge}')`,
    );
    await show('dates', { id: 'date-field' });
    const [high, lost] = await read<number[]>(
      `const all = [...document.querySelectorAll('#at input')];
       return [Math.min(...all.map((e) => at(e).height)),
         all.filter((e) => { const r = at(e); return [r.top + 0.5, r.bottom - 0.5].some((y) => document.elementFromPoint((r.left + r.right) / 2, y) !== e); }).length];`,
    );
    // what is drawn: down the middle of the focused number, and down the space between two numbers beside it
    const covered: number[] = [];
    const box = pg.locator('#at .ui-date-field__box');
    for (const input of await box.locator('input').all()) {
      await input.focus();
      await settled(pg);
      const png = (await box.screenshot()).toString('base64');
      covered.push(
        await pg.evaluate<number>(`(async () => {
          const img = new Image();
          img.src = 'data:image/png;base64,${png}';
          await img.decode();
          const { width, height } = img;
          const g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
          g.drawImage(img, 0, 0);
          const well = document.querySelector('#at .ui-date-field__box'), left = well.getBoundingClientRect().left;
          const down = (e) => {
            const r = e.getBoundingClientRect(), x = Math.floor(((r.left + r.right) / 2 - left) * devicePixelRatio);
            const d = g.getImageData(x, 0, 1, height).data;
            return Array.from({ length: height }, (_, y) => d.slice(4 * y, 4 * y + 4).join());
          };
          const on = down(document.activeElement), beside = down(well.querySelector('i'));
          const deep = 6 * devicePixelRatio; // inside the well, over the numbers
          if (on[deep] === beside[deep]) return NaN; // no ground is drawn: nothing was judged
          const edge = (from, step) => {
            let n = 0, other = 0;
            for (let y = from; beside[y] !== beside[deep]; y += step, n++) if (on[y] !== beside[y]) other++;
            return n ? other : NaN;
          };
          return edge(0, 1) + edge(height - 1, -1);
        })()`),
      );
    }
    await ok(
      covered.length === 3 && covered.every((n) => n === 0) && high! > 43.9 && lost === 0,
      `date-field, ${look || 'light'}${edge && `, edge ${edge}`}, ${deviceScaleFactor} pixels a px: the ground of the focused year, month and day covers ${covered.join(', ')} pixels of the well's edge, ${high}px high to press`,
    );
  }
  await ctx.close();
};

/* a window that is a sheet on a phone, and the calendars in one */
const windows = async (width: number, height: number, hasTouch: boolean) => {
  const { ctx, pg, show, read } = await open({
    viewport: { width, height },
    hasTouch,
    reducedMotion: 'reduce',
  });
  const box = `const box = at(document.querySelector('[role="dialog"]'));`;
  for (const theme of ['', 'dark', 'neobrutalism', 'bento']) {
    await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    const look = `${theme || 'light'}, ${width} x ${height}, ${hasTouch ? 'a finger' : 'a mouse'}`;

    await show('window', { id: 'select' });
    await pg.locator('.ui-select__button').click();
    await settled(pg);
    const high = await read<number[]>(
      `return [...document.querySelectorAll('.ui-select .ui-opt')].map((e) => at(e).height);`,
    );
    await ok(
      high.length === 6 && high.every((h) => Math.abs(h - (hasTouch ? 44 : 32)) < 0.5),
      `responsive-modal, ${look}: the rows of a select in it are ${high}px high`,
    );
    const over = await read<number>(
      `const row = document.querySelector('.ui-select .ui-opt'), list = row.closest('.ui-float'), c = getComputedStyle(list);
       return at(row).top - at(list).top - parseFloat(c.borderTopWidth) - parseFloat(c.paddingTop);`,
    );
    await ok(
      Math.abs(over) < 0.5,
      `responsive-modal, ${look}: ${over}px over the first row of a select, but for the list's padding`,
    );
    const heading = pg.getByRole('heading', { name: '보기 바꾸기', level: 2 });
    await ok(() => heading.isVisible(), `responsive-modal, ${look}: its title is a heading`);

    await show('window', { id: 'fields' });
    await pg.locator('[role="dialog"] input').last().focus();
    const under: number[] = [];
    // the keys go one by one: in the two looks whose edges differ
    for (let i = 0; i < (theme === 'dark' || theme === 'bento' ? 0 : 13); i++) {
      await pg.keyboard.press('Shift+Tab');
      await settled(pg);
      under.push(
        await read<number>(
          `const head = document.querySelector('.ui-bottom-sheet__head'), hangs = parseFloat(getComputedStyle(head, '::after').height) || 0; return at(head).bottom + hangs - at(document.activeElement).top;`,
        ),
      );
    }
    if (under.length)
      await ok(
        Math.max(...under) < 1,
        `responsive-modal, ${look}: going back no field stops under the title (${Math.max(...under).toFixed(1)}px)`,
      );

    const wide = width >= 640;
    for (const id of ['one', 'oneInModal', 'field', ...(wide ? ['two'] : [])]) {
      await show(id === 'one' || id === 'two' ? 'window' : id, { id });
      if (id === 'field') {
        await pg.locator('.ui-date-field__open').click();
        await settled(pg);
      }
      const p = await read<Record<'day' | 'wide' | 'out', number>>(
        `${box} const days = [...document.querySelectorAll('.ui-inline-calendar__day')].map(at);
         return { day: Math.min(...days.map((r) => r.width)), wide: box.width, out: Math.max(...days.map((r) => r.right)) - box.right };`,
      );
      const sheet = !wide && id !== 'oneInModal';
      const small = id === 'two' ? 0 : hasTouch ? 0 : 320;
      await ok(
        p.day >= (hasTouch ? (wide || sheet ? 43.9 : 38) : 31.9) &&
          p.out < 0 &&
          (!sheet || p.wide === width) &&
          (!small || sheet || Math.abs(p.wide - small) < 0.5),
        `a calendar (${id}), ${look}: ${JSON.stringify(p)}`,
      );
    }

    if (wide) {
      await show('window', { id: 'two' });
      const beside = await read<number[]>(
        `${box} const both = [...document.querySelectorAll('.ui-inline-calendar')].map(at); return [both[0].left - box.left, box.right - both[1].right];`,
      );
      await ok(
        Math.abs(beside[0]! - beside[1]!) < 2, // an edge of 1.75px is drawn as 1
        `responsive-modal, ${look}: beside two calendars ${beside}px on the left and the right`,
      );
    }

    type Stands = Record<'top' | 'under' | 'wide', number> & { scrim: string };
    const stands = `${box} return { top: box.top, under: innerHeight - box.bottom, wide: box.width, scrim: getComputedStyle(document.querySelector('.ui-bottom-sheet__scrim')).backgroundColor };`;
    await show('window', { id: 'select' });
    const middle = await read<Stands>(stands);
    await show('window', { id: 'select', place: 'bottom' });
    const foot = await read<Stands>(stands);
    const clear = 'rgba(0, 0, 0, 0)';
    await ok(
      wide
        ? Math.abs(middle.top - middle.under) < 1 &&
            middle.scrim !== clear &&
            Math.abs(foot.under) < 0.5 &&
            foot.wide === middle.wide &&
            foot.scrim === clear
        : JSON.stringify(foot) === JSON.stringify(middle),
      `responsive-modal, ${look}: ${JSON.stringify(middle)}, with place="bottom" ${JSON.stringify(foot)}`,
    );
    await unhurried(pg);
    await pg.mouse.click(5, 5);
    await ok(
      () => read<boolean>('return left;'),
      `responsive-modal, ${look}: at the foot a press on the page behind closes it`,
    );

    if (hasTouch && height < 480) {
      const seen = `${box} return [...document.querySelectorAll('.ui-opt')].filter((e) => at(e).bottom <= box.bottom).length;`;
      await show('rowsInSheet');
      const sheet = await read<number>(seen);
      await show('window', { id: 'rows' });
      const here = await read<number>(seen);
      const ring = await read<number>(
        `${box} return at(document.querySelector('.ui-bottom-sheet__head .ui-button')).top - box.top;`,
      );
      await ok(
        here >= sheet && ring >= 3,
        `responsive-modal, ${look}: ${here} rows of a list, ${sheet} in the sheet; ${ring}px over its button`,
      );
    }
  }
  await ctx.close();
};

/** One after another in a line, the lines side by side. */
const lines: (() => Promise<void>)[][] = [
  [() => byPointer(false), () => byPointer(true)], // the finger's places are held against the mouse's
  [() => looks(''), () => wells(1), () => wells(2), () => wells(3)],
  [() => looks('neobrutalism'), () => halves(390, true)],
  [() => calendars(320, true), () => calendars(360, true)],
  [() => calendars(390, true), () => calendars(1200, false)],
  [() => halves(320, true), () => halves(1200, false)],
  [() => windows(820, 1180, true)],
  [() => windows(390, 844, true)],
  [() => windows(844, 390, true)],
  [() => windows(1440, 900, false)],
];
await Promise.all(
  lines.map(async (line) => {
    for (const part of line) await part();
  }),
);

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
