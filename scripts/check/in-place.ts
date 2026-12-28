// The parts where they stand on a screen (issue #697): in a pane that is a sheet or a panel, in a lane, in a narrow
// place. As React components, in the default look and in `neobrutalism`:
//   split-view scale="large": the title is 1.7 times the body or more; without it as large as before
//   table frame="none": no edge of its own, and its words start on the line of the text above; without it, its edge
//   neobrutalism, in a panel: a framed lane and the month have no edge of their own; on the ground they keep it
//   masked-value in neobrutalism: no box, a line between two rows
//   column-chart: every weight on it is one of the look's four
//   task-card: the steps done stay on one line, and nothing reaches out of the card
//   schedule-bars: the date a bar ends on covers no bar, at widths of 260 to 1400
//   list under the title of a section: its rows start on the title's line
//   the sign of an accent tag and the dot of something new are ink in neobrutalism
//
// node scripts/check/in-place.ts        (about 10 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Avatar } from './src/components/avatar/Avatar';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { DetailPanelSection } from './src/components/detail-panel/DetailPanel';
import { DueDate } from './src/components/due-date/DueDate';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { List, ListItem } from './src/components/list/List';
import { MaskedValue, MaskedValueGroup } from './src/components/masked-value/MaskedValue';
import { MonthView } from './src/components/month-view/MonthView';
import { ScheduleBars } from './src/components/schedule-bars/ScheduleBars';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
import { Tag } from './src/components/tag/Tag';
import { TaskCard } from './src/components/task-card/TaskCard';
import { TopTabs } from './src/components/top-tabs/TopTabs';

const card = (due) => <TaskCard category={1} tag={<Tag category={1}>설계</Tag>} done={3} total={4}
  due={<DueDate date={due} today="2026-12-10" dates="numbers" />}>1층 창호 도면</TaskCard>;
const board = <KanbanBoard look="framed" aria-label="보드" defaultLanes={[{ id: 'a', label: '진행', status: 'doing', cards: [{ id: '1', title: card('2026-12-11') }] }]} />;
const month = <MonthView today="2026-12-10" value="2026-12-10" />;
const bars = [['2026-11-20', '2027-01-08'], ['2026-12-01', '2026-12-08'], ['2026-12-05', '2026-12-28'], ['2026-12-28', '2027-01-20'], ['2026-12-02', '2027-01-21']];
const scenes = {
  pane: ({ ground, children, ...p }) => <div style={{ height: 700 }}><SplitView form="pc" panes="one" bar="page" heading="할 일" headingLevel={1} ground={ground} {...p}
    start={<SplitPane side="start" aria-label="칸">{children}</SplitPane>} /></div>,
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
let root;
window.show = (name, p = {}) => { root?.unmount(); flushSync(() => (root = createRoot(document.querySelector('#app'))).render(scenes[name](p))); };
window.at = (e) => e.getBoundingClientRect();
/** Where the first letter of an element's text stands. */
window.letter = (e) => { const r = document.createRange(), t = document.createTreeWalker(e, 4).nextNode(); r.setStart(t, 0); r.setEnd(t, 1); return at(r).left; };
window.edge = (s) => { const c = getComputedStyle(document.querySelector(s)); return [parseFloat(c.borderLeftWidth), parseFloat(c.borderRightWidth), parseFloat(c.borderBottomWidth)].join(); };
`;

const file = await bundled(app);
const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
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

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
