// The parts where they stand on a screen (issue #697): in a pane that is a sheet or a panel, in a lane, in a narrow
// place. As React components, in the default look and in `neobrutalism`:
//   split-view scale="large": the title is 1.7 times the body or more; without it as large as before
//   table frame="none": no edge of its own, and its words start on the line of the text above; without it, its edge
//   neobrutalism, in a panel: a framed lane and the month have no edge of their own; on the ground they keep it, and the
//     lane also in a pane whose edge is taken off (--pane-edge: 0px)
//   bottom-sheet, modal: the close button stands on the first line of the title, with a mouse and under a finger
//   list, grouped-list, key-value-list, under a finger: a tick or a switch without words ends where its row does, as with a
//     mouse, also after a button
//   dropdown-menu, sort-control, select, color-picker, and the plain sort control and select: opened at the foot of the
//     window the panel is wholly in it, over its button; higher up it hangs under it
//   the same six, and a select in a card and a dialog, at 390 and 320 under a finger, in the left and the right half of a
//     row: what opens is wholly in the window; a select's long rows wrap and are read to their end, a short one stays on
//     one line. With a mouse and room all start at their field, each row on one line. A side the page gave stays (#720)
//   date-range-picker, date-picker, at 320, 360 and 390 under a finger, in either half of a row, and drawn open in the page:
//     the calendar is wholly in the window and in its panel, no day lies on another, each day and step is pressed on its
//     own box, and a day is 42px wide or more; from 360 up 44, with a mouse 32 (#724)
//   date-field in half a row there: its numbers are in its box, and the weekday is seen whole or not at all
//   masked-value in neobrutalism: no box, a line between two rows
//   column-chart: every weight on it is one of the look's four
//   task-card: the steps done stay on one line, and nothing reaches out of the card
//   schedule-bars: the date a bar ends on covers no bar, at widths of 260 to 1400
//   list under the title of a section: its rows start on the title's line
//   the sign of an accent tag and the dot of something new are ink in neobrutalism
//
// node scripts/check/in-place.ts        (about 40 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Avatar } from './src/components/avatar/Avatar';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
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
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { KeyValueList } from './src/components/key-value-list/KeyValueList';
import { List, ListItem } from './src/components/list/List';
import { MaskedValue, MaskedValueGroup } from './src/components/masked-value/MaskedValue';
import { Modal } from './src/components/modal/Modal';
import { MonthView } from './src/components/month-view/MonthView';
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
const marks = [<Switch aria-label="알림" />, <Checkbox aria-label="고르기" />];
const ends = (el) => <><List row="plain"><ListItem action={el}>가</ListItem><ListItem trailing={el}>나</ListItem></List>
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
const scenes = {
  sheet: () => <BottomSheet open closable="true" type="content" title="보기 바꾸기">글</BottomSheet>,
  modal: () => <Modal open header="보기 바꾸기">글</Modal>,
  ends: () => <div style={{ padding: 20 }}>{marks.map((el, i) => <div key={i}>{ends(el)}</div>)}</div>,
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
window.show = (name, p = {}) => { root?.unmount(); flushSync(() => (root = createRoot(document.querySelector('#app'))).render(scenes[name](p))); UI.init(document.querySelector('#app')); };
window.at = (e) => e.getBoundingClientRect();
/** Where the first letter of an element's text stands. */
window.letter = (e) => { const r = document.createRange(), t = document.createTreeWalker(e, 4).nextNode(); r.setStart(t, 0); r.setEnd(t, 1); return at(r).left; };
window.edge = (s) => { const c = getComputedStyle(document.querySelector(s)); return [parseFloat(c.borderLeftWidth), parseFloat(c.borderRightWidth), parseFloat(c.borderBottomWidth)].join(); };
`;

const file = await bundled(app);
const { ok, end } = checks();
const b = await launch();
let pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
const errs: string[] = [];
const load = async () => {
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.setContent('<!doctype html><div id="app"></div>');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
};
await load();
const show = async (name: string, p = {}) => {
  await pg.evaluate(`show('${name}', ${JSON.stringify(p)})`);
  await settled(pg);
};
const read = async <T>(js: string) => (await pg.evaluate(`(() => { ${js} })()`)) as T;

for (const theme of ['', 'neobrutalism']) {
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
}

/* with a mouse and under a finger */
let byMouse: number[] | undefined;
for (const hasTouch of [false, true]) {
  const by = hasTouch ? 'a finger' : 'a mouse';
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch });
  pg = await ctx.newPage();
  await load();

  for (const id of ['sheet', 'modal']) {
    await show(id);
    const off = await read<number>(
      `const mid = (r) => (r.top + r.bottom) / 2, line = document.createRange(); line.selectNodeContents(document.querySelector('.ui-bottom-sheet__title, .ui-modal__head h2'));
       return mid(at(document.querySelector('[aria-label="닫기"]'))) - mid(at(line));`,
    );
    await ok(Math.abs(off) <= 1, `${id}, ${by}: the close button is on the title's line (${off})`);
  }

  await show('ends');
  const short = await read<number[]>(
    `return [...document.querySelectorAll('.ui-switch__track, .ui-checkbox__box')].map((e) => { const row = e.closest('.ui-list__row, .ui-grouped-list__row, .ui-key-value-list__row');
      return at(row).right - parseFloat(getComputedStyle(row).paddingRight) - at(e).right; });`,
  );
  byMouse ??= short;
  await ok(
    short.length === 10 && short.every((n, i) => Math.abs(n - byMouse![i]!) < 0.6),
    `a tick or a switch at a row's end, ${by}: as far from the end as with a mouse (${short})`,
  );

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
}

/* a panel wider than its opener, in either half of a row */
for (const [width, hasTouch] of [
  [390, true],
  [320, true],
  [1200, false],
] as const) {
  const ctx = await b.newContext({ viewport: { width, height: 800 }, hasTouch });
  pg = await ctx.newPage();
  await load();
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
}

/* a calendar on a narrow phone */
for (const [width, hasTouch] of [
  [320, true],
  [360, true],
  [390, true],
  [1200, false],
] as const) {
  const ctx = await b.newContext({ viewport: { width, height: 800 }, hasTouch });
  pg = await ctx.newPage();
  await load();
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
}

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
