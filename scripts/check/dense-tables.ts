// The table and the grouped list where a screen is full of them: each as the React component and as the same markup in
// a plain page, wired by UI.init.
//   table: the head of a column of numbers ends where its numbers do, sorted by it, pointed at or neither, no column
//     changes its width with the order, and a head of two pieces is read in its order (#485)
//     a cell that wraps keeps a long note in the frame, whole, the next columns in sight; a row of one line stays a row
//     high, and a table that wraps nothing scrolls sideways as before (#482)
//     the column heads stay over sixty rows, with nothing through them: under the page's sticky header when the page
//     scrolls, at the frame's top when the frame does, with the names pinned too (on a phone their head wraps), and what
//     Shift+Tab goes back to comes to rest under them, its ring too; in a banner and a single column, whose own values
//     go by the same names, they stay and nothing shows through (#483)
//   grouped list: with a mark, or a button that is an icon (also as what opens a menu), on some rows only, every value
//     ends on one edge and every mark stands on one; a list with neither keeps no room (#484); also where a button
//     stands beside rows that are pressed, and on a phone. With titleLines="two" a long title is cut after its second
//     line, a short one stays one, it keeps some room beside a long meta in a narrow row, and on a phone their rows are
//     56px high at least; a row that is only read has no ground under the pointer; a count beside its title stands right
//     after it, whatever level the title has (#548)
//     on the grey ground the chosen row's title, the opened one's and the heads are heavier, a second line is as strong
//     as the heads, and on a phone the titles are 16px; on the other grounds nothing of that. Compact rows are lower, and
//     under a finger still a finger high; a group with no title has no heading, and its rows stay open (#580)
//     with checks, on the page and on the grey ground: every row's title starts on one line, whatever the row leads
//     with; each row pressed has the press ground, one with a check, chosen or opened too, and pointed at a chosen or an
//     opened one keeps its own; a done check looks another way at rest, pointed at and pressed; what is ringed on a
//     chosen or an opened row is ringed in the colour it stands on (#519)
//   the grey ground: a menu, a popover and a dialog opened from it have the page's own grounds (#518)
//   month view on the grey ground, light and dark, wide and narrow: no box and no line but one between two weeks, which
//     no day touches; the chosen day is the one white thing; a plain day, today, the chosen one and a day of another
//     month each show that they are pointed at, as clearly as a list's row there, and pressed, and their words are read
//     at rest and in both; a name keeps its ground; with two lines a long name is cut after the second and a short one
//     stays one line high, one long word breaks, and a month with no room for names stays as it is (#531)
//   grid view with edge="picture", on a phone and on a PC, in a frame's screen and in a pane, both sizes, with menus and
//     without: the first picture and the names start on the line of the title and the words around, the last picture ends
//     where they do, nothing scrolls sideways, and a tile's ground and its focus ring stand around the picture, uncut;
//     without it the tile stands on that line (#533)
//   table in a box: the box's line is its only edge, its words start under the box's title, and it stands on the box's
//     ground, its pinned cells too; out of a box it has its edge (#486)
//   sticky header: on a page that scrolls as a whole it has its line once the page is scrolled (#542)
//   a pinned name with a --color-surface of its own stands on that, as the 0.15.0 release says; no ground of a part
//     around reaches a table
//   node scripts/check/dense-tables.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import './src/lib/ui/topics/feedback.css';
import './src/lib/ui/topics/login.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Avatar } from './src/components/avatar/Avatar';
import { Badge } from './src/components/badge/Badge';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { GridView, GridViewTile } from './src/components/grid-view/GridView';
import { Icon } from './src/components/icon/Icon';
import { Kebab } from './src/components/kebab/Kebab';
import { Modal } from './src/components/modal/Modal';
import { MonthView } from './src/components/month-view/MonthView';
import { Popover, PopoverAnchor } from './src/components/popover/Popover';
import { SplitView, SplitPane } from './src/components/split-view/SplitView';
import { StickyHeader } from './src/components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
import { wireMonthView } from './src/lib/ui/behaviours/date/month-view';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const dot = <><Badge type="dot" tone="danger" /><span className="ui-vh">새 소식</span></>;
const menu = <DropdownMenu align="end" trigger={<Kebab size="s" label="더 보기" />}><DropdownMenuItem>이름 바꾸기</DropdownMenuItem></DropdownMenu>;
const ends = {
  none: [],
  dots: [{}, { trailing: dot }, {}, { trailing: dot }],
  icons: [{ trailing: dot }, {}, { trailing: <Icon name="lock" /> }, {}],
  buttons: [{}, { action: <Button variant="ghost" size="s" icon="only" glyph="more-vertical" label="더 보기" /> }, {}, { action: <Kebab size="s" label="더 보기" /> }],
  menus: [{}, { action: menu }, {}, { action: menu }],
  both: [{}, { action: <Kebab size="s" label="더 보기" />, trailing: dot }, { trailing: dot }, { action: <Kebab size="s" label="더 보기" /> }],
};
const note = '계단실 폭이 도면마다 달라 맞추었고, 방화문이 열리는 방향과 난간 높이도 함께 고쳤습니다. '.repeat(6);
const sixty = (p) => <Table {...p} headerRow={['프로젝트의 경로와 파일 이름', '담당', '상태', '시간', '마감', '고친 날'].map((h) => <TableHead key={h}>{h}</TableHead>)}>
  {Array.from({ length: 60 }, (_, i) => <TableRow key={i}><TableCell header><a href="#x">{'A-' + (101 + i) + ' 평면도'}</a></TableCell>
    {['김하늘', '검토 중', '120', '12.28', '12.26'].map((v) => <TableCell key={v}>{v}</TableCell>)}</TableRow>)}</Table>;
const leads = {
  none: {}, icon: { icon: <Icon name="lock" /> }, face: { icon: <Avatar size="s">김</Avatar> },
  check: { check: { label: '완료' } }, done: { check: { label: '완료', done: true } }, closed: { check: { label: '완료' }, card: null },
  opened: { check: { label: '완료' }, card: <p>펼친 내용</p> }, faceOpened: { icon: <Avatar size="s">김</Avatar>, card: <p>펼친 내용</p> },
};
const floats = <><DropdownMenu state="open" trigger={<Kebab label="더 보기" />}><DropdownMenuItem>이름 바꾸기</DropdownMenuItem></DropdownMenu>
  <PopoverAnchor><Button>공유</Button><Popover open>링크</Popover></PopoverAnchor><Modal open header="이름">내용</Modal></>;
const work = { '2026-12-02': { names: ['도면을 층별로 나누고 빠진 치수를 적어 협력업체에 다시 보내기 '.repeat(3), '도면', '사진'], late: 1, due: 2 } };
work['2026-12-03'] = { names: ['https://example.com/' + 'a'.repeat(80)] };
work['2026-12-10'] = work['2026-12-14'] = work['2027-01-01'] = work['2026-12-02'];
const month = (p) => <MonthView today="2026-12-10" defaultValue="2026-12-14" days={work} {...p} />;
const pictures = ({ menus, ...p }) => <><h2 className="ui-title">현장 사진</h2>
  <GridView {...p}>{['배치도', '평면도', '단면도', '입면도', '모형 사진', '현장'].map((name) => <GridViewTile key={name} thumbnail={<svg viewBox="0 0 16 10" />} menu={menus ? menu : undefined}>{name}</GridViewTile>)}</GridView>
  <p>{'사진 아래에 이어지는 설명입니다. '.repeat(20)}</p></>;
const scenes = {
  pictures: ({ place, ...p }) => place === 'frame' ? <AppFrame sheet="none">{pictures(p)}</AppFrame>
    : <SplitView heading="제목" start={<SplitPane side="start">{pictures(p)}</SplitPane>} end={<SplitPane side="end">{pictures(p)}</SplitPane>} />,
  month: ({ ground, chosen, ...p }) => <AppFrame ground={ground} sheet="none"><style>{'*, *::before { transition: none !important }'}</style>{month({ ground, defaultValue: chosen, ...p })}</AppFrame>,
  rows: ({ ground, chosen }) => <AppFrame ground={ground} sheet="none"><style>{'*, *::before { transition: none !important }'}</style>
    <GroupedList ground={ground} scroll="page" selected={chosen} groups={[{ id: 'a', title: '오늘', rows: Object.entries(leads).map(([id, lead]) => ({ id, title: '도면', 'data-row': id, ...lead })) }]} /></AppFrame>,
  floats: ({ place }) => place === 'month' ? month({ ground: 'recessed', action: floats }) : place === 'list' ? <GroupedList ground="recessed" row="plain" groups={[{ id: 'a', title: '오늘', rows: [{ id: 'a', title: '도면', action: floats }] }]} />
    : place === 'split view' ? <SplitView ground="recessed" sheet="none" heading="제목" actions={floats} start={<SplitPane side="start">{floats}</SplitPane>} />
    : <AppFrame ground="recessed" sheet="none" side={floats}>{floats}<GroupedList ground="recessed" row="plain" groups={[{ id: 'a', title: '오늘', rows: [{ id: 'a', title: '도면', action: floats }] }]} /></AppFrame>,
  long: ({ scroll, ...p }) => scroll === 'page' ? <AppFrame style={{ height: '100vh' }}><StickyHeader>업무</StickyHeader>{sixty({ scroll, ...p })}</AppFrame>
    : <><style>{'.ui-table-wrap { height: 400px }'}</style>{sixty(p)}</>,
  leaks: () => <div className="ui-single-column-frame"><div className="ui-banner"><style>{'.ui-table-wrap { height: 200px }'}</style>{sixty({ pin: 'first' })}</div></div>,
  notes: ({ wrap }) => <Table headerRow={<><TableHead>도면</TableHead><TableHead plain>의견</TableHead><TableHead>마감</TableHead></>}>
    {[note, 'https://example.com/' + 'a'.repeat(300), '확인했습니다.', ''].map((say, i) => <TableRow key={i}><TableCell header>{'도면 ' + i}</TableCell>
      <TableCell wrap={wrap}>{say}</TableCell><TableCell>12.28</TableCell></TableRow>)}</Table>,
  ends: ({ end, row }) => <GroupedList row={row} groups={[{ id: 'a', title: '오늘', rows: ['1,240', '86', '12,000', '7'].map((value, i) =>
    ({ id: String(i), title: '도면 ' + i, meta: '10:30', value, ...ends[end][i] })) }]} />,
  kinds: ({ headingLevel }) => <AppFrame ground="recessed" sheet="none"><style>{'*, *::before { transition: none !important }'}</style>
    <GroupedList ground="recessed" scroll="page" titleLines="two" count="beside" headingLevel={headingLevel} groups={[{ id: 'a', title: '오늘', rows: [
      { id: 'long', title: note, value: '12', action: menu }, { id: 'short', title: '도면', 'data-row': 'pressed' },
      { id: 'away', title: note, href: '#x', newWindow: true }, { id: 'read', title: note, meta: '10:30', plain: true, 'data-row': 'read' }] }]} /></AppFrame>,
  own: ({ untitled, ...p }) => <GroupedList {...p} selected="b" groups={[{ id: 'a', title: untitled ? undefined : '오늘', expanded: !untitled, rows: [
    { id: 'a', title: '도면', meta: '구조팀이 고침' }, { id: 'b', title: '사진', meta: '설계팀이 고침' }, { id: 'c', title: '표', card: <p>펼친 내용</p> }] }]} />,
  metas: ({ row }) => <GroupedList row={row} titleLines="two" groups={[{ id: 'a', title: '오늘', rows: [
    { id: 'a', title: note, meta: note, value: '1,240,000원', action: menu }, { id: 'b', title: note, meta: note, action: menu },
    { id: 'c', title: note, meta: '10:30', value: '12', action: menu }, { id: 'd', title: '도면', meta: '10:30', value: '12' }] }]} />,
  boxed: ({ ground }) => <>
    <Box heading="도면" ground={ground}><Table pin="first" headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow></Table></Box>
    <Table headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow></Table></>,
  grounds: () => <Box ground="quiet"><Table headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>
    <div className="ui-banner"><Table pin="first" headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow>
      <TableRow><TableCell header style={{ '--color-surface': 'rgb(1, 2, 3)' }}>사진</TableCell></TableRow></Table></div>
  </TableCell></TableRow></Table></Box>,
  header: () => <><StickyHeader>업무</StickyHeader><p style={{ height: 3000 }}>긴 글</p></>,
  numbers: ({ sort }) => <Table headerRow={<><TableHead>항목</TableHead><TableHead num sort={sort}>수량 <small>장</small></TableHead><TableHead num plain>면적</TableHead></>}>
    {[['도면', 12, '1,024'], ['사진', 148, '86']].map(([a, b, c]) => <TableRow key={a}><TableCell>{a}</TableCell><TableCell num>{b}</TableCell>
      <TableCell num>{c}</TableCell></TableRow>)}</Table>,
};
let root;
window.show = (name, plain, p = {}) => {
  root?.unmount(); root = null;
  const host = document.querySelector('#app'), what = scenes[name](p);
  if (!plain) return flushSync(() => (root = createRoot(host)).render(what));
  host.innerHTML = renderToStaticMarkup(what).replaceAll('class="ui-table-wrap"', 'class="ui-table-wrap" data-ui="table-scroll"')
    .replaceAll('class="ui-table"', 'class="ui-table" data-ui="table-sort"')
    .replaceAll('class="ui-sticky-header"', '$& data-ui="sticky-header"');
  UI.init(host);
  for (const e of host.querySelectorAll('.ui-month-view:not(:has(.ui-float))')) wireMonthView(e, { today: '2026-12-10', days: p.days ?? work }); // it draws its inside anew
};
window.at = (e) => e.getBoundingClientRect();
window.words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return at(r); };
`;

const built = await build({
  stdin: { contents: app, resolveDir: ROOT, loader: 'tsx' },
  bundle: true,
  write: false,
  outdir: ROOT,
  jsx: 'automatic',
  external: ['/fonts/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'error',
});
const file = (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 800 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
const finger = await b.newPage({
  viewport: { width: 1440, height: 800 },
  hasTouch: true,
  isMobile: true,
});
for (const page of [pg, finger]) {
  await page.setContent('<!doctype html><div id="app"></div>');
  await page.addStyleTag({ content: file('.css') });
  await page.addScriptTag({ content: file('.js') });
}

for (const plain of [false, true]) {
  const how = plain ? 'plain page' : 'React';
  const show = async (name: string, p = {}) => {
    await pg.evaluate(`show('${name}', ${plain}, ${JSON.stringify(p)})`);
    await settled(pg);
  };

  /* the head of a column of numbers */
  /** How far a head's words end from its first number, the most of the two columns, and the widths of the columns. */
  const heads = () =>
    pg.evaluate(`(() => {
      const [head, row] = document.querySelectorAll('tr'), unit = head.querySelector('small'), first = document.createRange();
      first.selectNode(unit.previousSibling);
      return { inOrder: at(first).right <= at(unit).left, off: Math.max(...[1, 2].map((i) => Math.abs(words(head.cells[i].firstElementChild).right - words(row.cells[i]).right))),
        widths: [...head.cells].map((c) => at(c).width).join() };
    })()`) as Promise<{ inOrder: boolean; off: number; widths: string }>;
  await show('numbers');
  const rest = await heads();
  await ok(rest.off < 1, `table, ${how}: a head of numbers ends where they do (${rest.off})`);
  await ok(rest.inOrder, `table, ${how}: a head of two pieces is read in its order`);
  await pg.locator('th button').last().hover();
  await settled(pg);
  const over = await heads();
  await show('numbers', { sort: 'descending' });
  const sorted = await heads();
  await ok(
    over.off < 1 && sorted.off < 1 && over.widths === rest.widths && sorted.widths === rest.widths,
    `table, ${how}: so it does pointed at and sorted by, and no column changes its width`,
  );

  /* a cell of long words */
  const notes = () =>
    pg.evaluate(`(() => {
      const frame = document.querySelector('.ui-table-wrap'), rows = [...document.querySelectorAll('tbody tr')];
      return { over: frame.scrollWidth - frame.clientWidth, highs: rows.map((r) => Math.round(at(r).height)),
        cut: rows.some((r) => words(r.cells[1]).right > at(r.cells[1]).right), wide: at(rows[0].cells[1]).width };
    })()`) as Promise<{ over: number; highs: number[]; cut: boolean; wide: number }>;
  await show('notes', { wrap: true });
  const wrapped = await notes();
  await ok(
    wrapped.over === 0 && !wrapped.cut && wrapped.highs[0]! > 41 && wrapped.highs[1]! > 41,
    `table, ${how}: a long note wraps inside the frame ${JSON.stringify(wrapped)}`,
  );
  await ok(
    wrapped.highs.slice(2).join() === '40,40',
    `table, ${how}: a row of one line stays a row high (${wrapped.highs})`,
  );
  await pg.setViewportSize({ width: 320, height: 800 });
  await settled(pg);
  const narrow = await notes();
  await ok(
    narrow.wide >= 224 && !narrow.cut,
    `table, ${how}: on a narrow phone the note keeps a width to read it at (${narrow.wide})`,
  );
  await pg.setViewportSize({ width: 1440, height: 800 });
  await show('notes');
  const one = await notes();
  await ok(
    one.over > 0 && one.highs.join() === '40,40,40,40',
    `table, ${how}: not asked for, a note is one line`,
  );

  /* the heads over sixty rows, scrolled to the last one and a little sideways */
  for (const scroll of ['page', 'own'])
    for (const width of [1440, 390])
      for (const pin of ['none', 'first']) {
        await pg.setViewportSize({ width, height: 800 });
        await show('long', { scroll, pin });
        const seen = (await pg.evaluate(`(async () => {
          const frame = document.querySelector('.ui-table-wrap'), heads = [...document.querySelectorAll('thead th')], line = document.querySelector('.ui-sticky-header');
          const box = ${scroll === 'page'} ? document.querySelector('.ui-app-frame__screen') : frame;
          const next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          box.scrollTop = box.scrollHeight; frame.scrollLeft = 40; await next();
          const edge = line ? at(line).bottom : at(frame).top + 1, f = at(frame);
          const over = heads.every((h) => { const r = at(h), x = (Math.max(r.left, f.left) + Math.min(r.right, f.right)) / 2;
            return x < f.left || x > f.right - 17 || r.left > f.right || [r.top + 2, r.bottom - 2].every((y) => document.elementFromPoint(x, y)?.closest('thead')); });
          const off = Math.round(Math.max(...heads.map((h) => Math.abs(at(h).top - edge)))), corner = at(heads[0]).left - f.left - 1;
          const down = box.scrollTop;
          document.querySelectorAll('tbody a')[45].focus();
          return { down, off, over, corner, high: at(heads[0]).height };
        })()`)) as { down: number; off: number; over: boolean; corner: number; high: number };
        let clear = Infinity; // the least that is left between the head and what the focus goes back to
        for (let i = 0; i < 40; i++) {
          await pg.keyboard.press('Shift+Tab');
          clear = Math.min(
            clear,
            (await pg.evaluate(
              `at(document.activeElement).top - at(document.querySelector('thead')).bottom`,
            )) as number,
          );
        }
        await ok(
          seen.down > 1000 &&
            seen.off === 0 &&
            seen.over &&
            clear >= 4 &&
            (pin === 'none' || (Math.abs(seen.corner) < 1 && (width > 390 || seen.high > 50))),
          `table, ${how}: the heads stay, the ${scroll} scrolling at ${width}, pin ${pin} ${JSON.stringify({ ...seen, clear })}`,
        );
      }
  await pg.setViewportSize({ width: 1440, height: 800 });
  await show('leaks');
  const among = (await pg.evaluate(`(async () => {
    const frame = document.querySelector('.ui-table-wrap'), head = document.querySelector('thead'), ground = (e) => getComputedStyle(e).backgroundColor;
    frame.scrollTop = 1000; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { off: Math.round(at(head).top - at(frame).top - 1), through: [frame, head, head.querySelector('th')].map(ground).filter((g) => g !== ground(document.querySelector('.ui-banner'))) };
  })()`)) as { off: number; through: string[] };
  await ok(
    among.off === 0 && !among.through.length,
    `table, ${how}: in a banner in a single column its heads stay and nothing shows through ${JSON.stringify(among)}`,
  );

  /* what only some rows of a grouped list end with */
  /** How far from the list's end each of the parts named ends, one number a different place. */
  const ends = (part: string, side = 'right') =>
    pg.evaluate(
      `(() => { const l = at(document.querySelector('.ui-grouped-list')).right; return [...new Set([...document.querySelectorAll('.ui-grouped-list__${part}')].map((e) => Math.round(l - (${side === 'middle'} ? (at(e).left + at(e).right) / 2 : at(e).right))))]; })()`,
    ) as Promise<number[]>;
  for (const row of ['plain', 'button']) {
    const list = `grouped list, ${how}, ${row} rows`;
    for (const width of [1440, 390]) {
      await pg.setViewportSize({ width, height: 800 });
      for (const end of ['dots', 'icons', 'buttons', 'menus', 'both']) {
        await show('ends', { end, row });
        const values = await ends('value');
        const marks = await ends('trailing', 'middle');
        await ok(
          values.length === 1 && marks.length < 2,
          `${list}, ${width}: ${end} on some rows leave the values on one edge (${values}) and the marks on one (${marks})`,
        );
      }
    }
    await show('ends', { end: 'none', row });
    await ok((await ends('value')).join() === '12', `${list}: nothing kept for none`);
  }

  /* titles of up to two lines, a row that is only read, and the group's title */
  for (const width of [390, 1440]) {
    await pg.setViewportSize({ width, height: 800 });
    await show('kinds', { headingLevel: 2 });
    const tall =
      (await pg.evaluate(`[...document.querySelectorAll('.ui-grouped-list__row')].map((row) => {
      const title = row.querySelector('.ui-grouped-list__title');
      return { lines: Math.round(at(title).height / parseFloat(getComputedStyle(title).lineHeight)), cut: title.scrollHeight > title.clientHeight + 1, high: at(row).height };
    })`)) as { lines: number; cut: boolean; high: number }[];
    await ok(
      tall.map((r) => r.lines + (r.cut ? ' cut' : '')).join() === '2 cut,1,2 cut,2 cut' &&
        (width > 1000 || tall.every((r) => r.high >= 56)),
      `grouped list, ${how}, ${width}: a long title is cut after two lines, and how high its row is ${JSON.stringify(tall)}`,
    );
    const button = (await pg.evaluate(
      `(() => { const { width, height } = at(document.querySelector('.ui-grouped-list__action .ui-kebab')); return Math.min(width, height); })()`,
    )) as number;
    await ok(
      width > 1000 || button >= 44,
      `grouped list, ${how}, ${width}: what opens a menu beside a row is a finger high and wide (${button})`,
    );
  }
  /* the grey ground's own type, lower rows, and a group with no heading */
  await pg.mouse.move(0, 0);
  for (const width of [390, 1440]) {
    await pg.setViewportSize({ width, height: 800 });
    for (const ground of ['quiet', 'page', 'recessed']) {
      await show('own', { ground, lines: 'two' });
      const type =
        (await pg.evaluate(`(() => { const all = (part) => [...document.querySelectorAll('.ui-grouped-list__' + part)].map((e) => getComputedStyle(e));
        return { titles: all('title').map((s) => s.fontWeight).join(), size: all('title')[0].fontSize, head: all('head')[0].fontWeight, same: all('head')[0].color === all('meta')[0].color, meta: all('meta')[0].color }; })()`)) as Record<
          string,
          string | boolean
        >;
      const grey = ground === 'recessed';
      await ok(
        type.titles === (grey ? '500,600,600' : '500,500,500') &&
          type.head === (grey ? '600' : '500') &&
          type.size === (grey && width < 1000 ? '16px' : '14px') &&
          type.meta === (grey ? 'rgb(82, 82, 92)' : 'rgb(101, 101, 111)') &&
          (!grey || type.same),
        `grouped list, ${how}, ${width}, ${ground}: what is chosen, opened and the heads are heavier on the grey alone ${JSON.stringify(type)}`,
      );
    }
  }
  const highs = (page = pg) =>
    page.evaluate(
      `[...document.querySelectorAll('.ui-grouped-list__row')].map((e) => Math.round(at(e).height)).join()`,
    ) as Promise<string>;
  for (const [lines, want] of [
    ['one', '32,32,32'],
    ['two', '46,46,32'],
  ]) {
    await show('own', { density: 'compact', lines });
    await ok(
      (await highs()) === want,
      `grouped list, ${how}: compact rows, ${lines} (${await highs()})`,
    );
    await finger.evaluate(
      `show('own', ${plain}, ${JSON.stringify({ density: 'compact', lines })})`,
    );
    await settled(finger);
    await ok(
      (await highs(finger)).split(',').every((h) => +h >= 44),
      `grouped list, ${how}: under a finger compact rows, ${lines}, are a finger high (${await highs(finger)})`,
    );
  }
  await show('own', { untitled: true });
  const bare = (await pg.evaluate(
    `[document.querySelectorAll('.ui-grouped-list__group > :is(h2, h3, h4), .ui-grouped-list__head').length, document.querySelector('.ui-grouped-list__row').checkVisibility()].join()`,
  )) as string;
  await ok(
    bare === '0,true',
    `grouped list, ${how}: no title, no heading, and the rows are seen (${bare})`,
  );
  for (const width of [320, 390, 1440])
    for (const row of ['button', 'plain']) {
      await pg.setViewportSize({ width, height: 800 });
      await show('metas', { row });
      const rows =
        (await pg.evaluate(`[...document.querySelectorAll('.ui-grouped-list__row')].map((row) => {
        const meta = row.querySelector('.ui-grouped-list__meta');
        return { title: Math.round(at(row.querySelector('.ui-grouped-list__title')).width), cut: meta.scrollWidth > meta.clientWidth, over: row.scrollWidth > row.clientWidth };
      })`)) as { title: number; cut: boolean; over: boolean }[];
      await ok(
        rows.slice(0, 3).every((r) => r.title >= 95) &&
          rows.map((r) => r.cut).join() === 'true,true,false,false' &&
          !rows.some((r) => r.over),
        `grouped list, ${how}, ${width}, ${row}: a title of two lines keeps some room beside a long meta, which is cut, and a time is not ${JSON.stringify(rows)}`,
      );
    }
  await pg.setViewportSize({ width: 1440, height: 800 });
  await show('kinds', { headingLevel: 2 });
  /** The ground a row is seen on: that of what it stands in with its button. */
  const under = async (row: string) => {
    await pg.locator(`[data-row=${row}]`).hover();
    return pg.evaluate<string>(
      `getComputedStyle(document.querySelector('[data-row=${row}]').closest('.ui-grouped-list__item')).backgroundColor`,
    );
  };
  const [read, other] = [await under('read'), await under('pressed')];
  await ok(
    read === 'rgba(0, 0, 0, 0)' && other !== read,
    `grouped list, ${how}: a row that is only read stays as it is under the pointer (${read}, one that is pressed ${other})`,
  );
  const titles = new Set<string>();
  for (const headingLevel of [2, 3, 4]) {
    await show('kinds', { headingLevel });
    titles.add(
      (await pg.evaluate(`(() => {
        const head = document.querySelector('.ui-grouped-list__group > :is(h2, h3, h4)'), count = head.querySelector('.ui-grouped-list__count'), s = getComputedStyle(head);
        const text = document.createTreeWalker(head, NodeFilter.SHOW_TEXT).nextNode(), title = document.createRange();
        title.selectNode(text);
        return [Math.round(at(count).left - at(title).right), Math.round(at(head).height), s.fontSize, s.fontWeight, s.marginBlock].join(' ');
      })()`)) as string,
    );
  }
  await ok(
    titles.size === 1 && parseInt([...titles][0]!) >= 0 && parseInt([...titles][0]!) <= 12,
    `grouped list, ${how}: a count beside its title, which looks the same at every level (${[...titles]})`,
  );

  /* the rows of a list with checks: what they stand on at rest, pointed at and pressed */
  const colour = `const probe = (at, role) => { const i = at.appendChild(document.createElement('i')); i.style.backgroundColor = 'var(--color-' + role + ')';
    const c = getComputedStyle(i).backgroundColor; i.remove(); return c; };`;
  /** The ground of a row: that of the item it stands in, or its own. */
  const stands = (id: string) =>
    pg.evaluate(`(() => { const row = document.querySelector('[data-row=${id}]'), item = row.closest('.ui-grouped-list__item');
      return getComputedStyle(item ?? row).backgroundColor; })()`) as Promise<string>;
  /** What the pointer does to a thing: its look at rest, pointed at and pressed. */
  const pressed = async (css: string, look: () => Promise<string>) => {
    await pg.mouse.move(1, 1);
    const rest = await look();
    await pg.locator(css).hover();
    const over = await look();
    await pg.mouse.down();
    const down = await look();
    await pg.mouse.move(1, 1); // let go elsewhere: nothing is clicked
    await pg.mouse.up();
    return { rest, over, down };
  };
  for (const ground of ['page', 'recessed']) {
    await show('rows', { ground });
    const starts = (await pg.evaluate(
      `[...new Set([...document.querySelectorAll('.ui-grouped-list__title')].map((e) => words(e).left))]`,
    )) as number[];
    await ok(
      starts.length === 1,
      `grouped list, ${how}, ${ground}: every title starts on one line (${starts})`,
    );
    const press = (await pg.evaluate(
      `(() => { ${colour} return probe(document.body, 'press'); })()`,
    )) as string;
    const odd: string[] = [];
    for (const chosen of [false, true])
      for (const id of ['none', 'face', 'check', 'closed', 'opened', 'faceOpened']) {
        await show('rows', { ground, chosen: chosen ? id : '' });
        const { rest, over, down } = await pressed(`[data-row=${id}]`, () => stands(id));
        const keeps = chosen || id.toLowerCase().includes('opened');
        if (down !== press || down === rest || (over === rest) !== keeps)
          odd.push(`${id}${chosen ? ' chosen' : ''}: ${rest}, ${over}, ${down}`);
        const ring = (await pg.evaluate(
          `(() => { ${colour} return probe(document.querySelector('[data-row=${id}]'), 'ground'); })()`,
        )) as string;
        if (keeps && ground === 'recessed' && ring !== rest)
          odd.push(`${id}${chosen ? ' chosen' : ''}: ringed in ${ring} on ${rest}`);
      }
    await ok(
      !odd.length,
      `grouped list, ${how}, ${ground}: each row shows that it is pressed, a chosen and an opened one keep their ground till then ${odd.join('; ')}`,
    );
    await show('rows', { ground });
    const tick = await pressed(
      '[aria-pressed=true]',
      () =>
        pg.evaluate(
          `(() => { const s = getComputedStyle(document.querySelector('[aria-pressed=true]'), '::before'); return s.backgroundColor + ' ' + s.borderTopColor; })()`,
        ) as Promise<string>,
    );
    await ok(
      new Set(Object.values(tick)).size === 3,
      `grouped list, ${how}, ${ground}: a done check answers the pointer ${JSON.stringify(tick)}`,
    );
  }

  /* what floats over the grey ground */
  for (const place of ['frame', 'split view', 'list', 'month']) {
    await show('floats', { place });
    const other = (await pg.evaluate(`(() => { ${colour}
      const roles = ['ground', 'ground-2', 'hover'], page = roles.map((r) => probe(document.body, r)).join();
      const over = [...document.querySelectorAll('.ui-float, .ui-modal')];
      return [over.length, ...new Set(over.filter((e) => roles.map((r) => probe(e, r)).join() !== page).map((e) => e.className))];
    })()`)) as [number, ...string[]];
    await ok(
      other[0] >= 3 && other.length === 1,
      `the grey ground, ${how}, ${place}: what floats has the page's grounds ${JSON.stringify(other)}`,
    );
  }

  /* a month on the grey ground */
  const days = { plain: '12-02', today: '12-10', chosen: '12-14', outside: '01-01' };
  for (const theme of ['light', 'dark'])
    for (const width of [1440, 390]) {
      await pg.setViewportSize({ width, height: 900 });
      await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
      await show('month', { ground: 'recessed', chosen: '2026-12-14' });
      const where = `month view, ${how}, ${theme} ${width}`;
      const drawn = (await pg.evaluate(`(() => { ${colour}
        const days = [...document.querySelectorAll('.ui-month-view__day')], look = (e, part) => getComputedStyle(e, part), clear = 'rgba(0, 0, 0, 0)';
        const line = (e) => { const s = look(e, '::before'), top = at(e).top + parseFloat(s.top); return { top, bottom: top + parseFloat(s.borderTopWidth) }; };
        const boxed = [document.querySelector('.ui-month-view__grid'), ...days].filter((e) => ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(look(e)['border' + s + 'Width'])));
        return { boxed: boxed.length, lined: days.map((e, i) => look(e, '::before').content !== 'none' ? i : -1).filter((i) => i >= 0).join(),
          touched: days.slice(7).filter((e, i) => !(at(days[i]).bottom < line(e).top && line(e).bottom < at(e).top)).length,
          grounds: days.filter((e) => look(e).backgroundColor !== clear).map((e) => e.dataset.date + ' ' + (look(e).backgroundColor === probe(document.body, 'surface'))).join(),
          white: [...document.querySelectorAll('.ui-month-view__head .ui-button')].filter((e) => look(e).backgroundColor !== clear).length };
      })()`)) as Record<string, number | string>;
      await ok(
        !drawn.boxed &&
          drawn.lined === Array.from({ length: 28 }, (_, i) => i + 7).join() &&
          !drawn.touched &&
          drawn.grounds === '2026-12-14 true' &&
          !drawn.white,
        `${where}: lines between the weeks alone, the chosen day the one white thing ${JSON.stringify(drawn)}`,
      );
      const odd: string[] = [];
      for (const [name, date] of Object.entries(days)) {
        const css = `[data-date$='${date}']`;
        /** What the day stands on, the least contrast of its words, and whether the grounds of its names and of
            today's date are told from it. */
        const { rest, over, down } = await pressed(css, () =>
          pg.evaluate(`(() => {
            const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
            const on = (c, under) => { for (const s of ['rgb(' + under + ')', c]) { paint.fillStyle = s; paint.fillRect(0, 0, 1, 1); } return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3); };
            const ground = (e) => e ? on(getComputedStyle(e).backgroundColor, ground(e.parentElement)) : [255, 255, 255];
            const light = (c) => c.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
            const day = document.querySelector("${css}"), marks = [...day.querySelectorAll('.ui-month-view__name'), ...(${name === 'today'} ? [day.querySelector('.ui-month-view__date')] : [])].filter((e) => e.checkVisibility());
            const words = [...day.querySelectorAll('*')].filter((e) => e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3));
            const least = Math.min(...words.map((e) => { const [a, b] = [light(on(getComputedStyle(e).color, ground(e))), light(ground(e))].sort((x, y) => x - y); return (b + 0.05) / (a + 0.05); }));
            return JSON.stringify({ day: ground(day).join(), light: light(ground(day)) + 0.05, least: Math.round(least * 100) / 100, name: marks.every((e) => ground(e).join() !== ground(day).join()) });
          })()`),
        );
        const [a, b2, c] = [rest, over, down].map((s) => JSON.parse(s as string)) as {
          day: string;
          light: number;
          least: number;
          name: boolean;
        }[];
        if (c!.day === a!.day || c!.day === b2!.day || (a!.day === b2!.day) !== (name === 'chosen'))
          odd.push(`${name} stands on ${a!.day}, ${b2!.day}, ${c!.day}`);
        const step = Math.max(a!.light / b2!.light, b2!.light / a!.light);
        if (name !== 'chosen' && step < 1.06)
          odd.push(`${name} pointed at is hardly seen: ${step.toFixed(3)}`); // a list's row there: 1.07
        for (const [when, s] of Object.entries({ rest: a!, over: b2!, down: c! }))
          if (s.least < 4.5 || !s.name) odd.push(`${name}, ${when}: ${JSON.stringify(s)}`);
      }
      await ok(
        !odd.length,
        `${where}: each day shows that it is pressed, and is read then ${odd.join('; ')}`,
      );
      /** The lines of a long and a short name, whether the long one is cut, the lines of one long word and whether it
          stays in its cell; where there are no names, how high the day is. */
      const names = async (p: object) => {
        await show('month', p);
        return (await pg.evaluate(`(() => { const day = document.querySelector("[data-date$='12-02']"), [long, short] = day.querySelectorAll('.ui-month-view__name'), word = document.querySelector("[data-date$='12-03'] .ui-month-view__name");
          const lines = (e) => Math.round(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight));
          return long.checkVisibility() ? [lines(long), lines(short), long.scrollHeight > long.clientHeight + 9 || long.scrollWidth > long.clientWidth, lines(word), getComputedStyle(word).whiteSpace === 'nowrap' || word.scrollWidth <= word.clientWidth].join() : 'no names, ' + at(day).height; })()`)) as string;
      };
      for (const ground of ['page', 'recessed']) {
        const [one, two] = [await names({ ground }), await names({ ground, nameLines: 'two' })];
        await ok(
          width > 390 ? one === '1,1,true,1,true' && two === '2,1,true,2,true' : one === two,
          `${where}, ${ground}: a name runs to a second line where asked for (${one}; ${two})`,
        );
      }
    }
  /* a day of the month before or after, in numbers: a Sunday and a day off are as faint as any other (#625) */
  for (const theme of ['', 'dark', 'neobrutalism'])
    for (const ground of ['page', 'recessed']) {
      await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
      const inks = async (dates: string) => {
        await show('month', { ground, dates, days: { '2026-11-30': { rest: '쉬는 날' } } });
        return (await pg.evaluate(`(() => {
          const ink = (day, part = 'date') => getComputedStyle(document.querySelector('[data-date="' + day + '"] .ui-month-view__' + part)).color;
          return { friday: ink('2027-01-01'), saturday: ink('2027-01-02'), sunday: ink('2026-11-29'), off: ink('2026-11-30'), word: ink('2026-11-30', 'rest'), inside: ink('2026-12-06') };
        })()`)) as Record<'friday' | 'saturday' | 'sunday' | 'off' | 'word' | 'inside', string>;
      };
      const [n, w] = [await inks('numbers'), await inks('words')];
      await ok(
        new Set([n.friday, n.saturday, n.sunday, n.off, n.word]).size === 1 &&
          n.inside !== n.friday &&
          w.off === n.inside &&
          w.sunday === w.friday,
        `month view, ${how}, ${theme || 'light'}, ${ground}: in numbers a Sunday and a day off of another month are faint ${JSON.stringify([n, w])}`,
      );
    }
  await pg.evaluate(`delete document.documentElement.dataset.theme`);
  await pg.setViewportSize({ width: 1440, height: 800 });

  /* pictures on the line of the words around them */
  for (const width of [1440, 390]) {
    await pg.setViewportSize({ width, height: 800 });
    const odd: string[] = [];
    for (const edge of ['tile', 'picture'])
      for (const place of ['frame', 'pane'])
        for (const size of ['m', 's'])
          for (const menus of [false, true]) {
            await show('pictures', { place, size, menus, ...(edge === 'picture' && { edge }) });
            await pg.keyboard.press('Tab'); // from here on the focus shows its ring
            const off =
              (await pg.evaluate(`[...document.querySelectorAll('.ui-grid-view')].filter((e) => e.checkVisibility()).flatMap((grid) => {
              const tiles = [...grid.querySelectorAll('.ui-grid-view__tile')], title = at(grid.previousElementSibling), text = at(grid.nextElementSibling);
              const row = tiles.filter((t) => at(t).top === at(tiles[0]).top), part = (t, name) => t.querySelector('.ui-grid-view__' + name);
              let box = grid.parentElement; while (!['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(box).overflowX)) box = box.parentElement;
              const [first, last] = [row[0], row.at(-1)].map((t) => ${edge === 'picture'} ? part(t, 'pic') : t), far = (a, b) => Math.abs(a - b) > 0.1;
              const wrong = [];
              if (far(at(first).left, title.left) || far(at(last).right, text.right)) wrong.push('starts ' + (at(first).left - title.left) + ', ends ' + (at(last).right - text.right));
              if (${edge === 'picture'} && far(words(part(row[0], 'name')).left, words(grid.previousElementSibling).left)) wrong.push('the name off the line');
              if (box.scrollWidth > box.clientWidth) wrong.push('scrolls sideways by ' + (box.scrollWidth - box.clientWidth));
              for (const t of ${edge === 'picture'} ? [row[0], row.at(-1)] : []) {
                t.focus();
                const s = getComputedStyle(t), out = parseFloat(s.outlineOffset), ring = parseFloat(s.outlineWidth), tile = at(t), pic = at(part(t, 'pic')), b = at(box);
                if (!t.matches(':focus-visible') || !(ring > 0) || out + ring > 0) wrong.push('the ring goes ' + (out + ring) + ' out of the tile');
                if (tile.left - out > pic.left || tile.right + out < pic.right) wrong.push('the ring lies on the picture');
                if (tile.left < b.left || tile.right > b.left + box.clientWidth) wrong.push('the tile is cut');
              }
              return wrong.map((w) => '${edge} ${place} ${size}${menus ? ' menus' : ''}: ' + w);
            })`)) as string[];
            odd.push(...off);
          }
    await ok(
      !odd.length,
      `grid view, ${how}, ${width}: the picture on the line of the words, its marks around it and uncut ${odd.join('; ')}`,
    );
  }
  await pg.setViewportSize({ width: 1440, height: 800 });

  /* a name's own ground, in a table in a banner in a table in a quiet box */
  await show('grounds');
  const own = (await pg.evaluate(`(() => {
    const ground = (e) => getComputedStyle(e).backgroundColor, [outer, inner] = document.querySelectorAll('.ui-table-wrap');
    const probe = document.body.appendChild(document.createElement('i')); probe.style.background = 'var(--color-surface)';
    const surface = ground(probe); probe.remove();
    return { name: ground(inner.querySelector('th[style]')), quiet: ground(outer) !== surface,
      others: [inner, ...inner.querySelectorAll('thead, thead th, td')].map(ground).filter((g) => g !== surface) };
  })()`)) as { name: string; quiet: boolean; others: string[] };
  await ok(
    own.name === 'rgb(1, 2, 3)' && own.quiet && !own.others.length,
    `table, ${how}: a pinned name stands on the --color-surface set on it, the rest on the surface ${JSON.stringify(own)}`,
  );

  /* the sticky header on a page that scrolls as a whole */
  await show('header');
  const lines = [];
  for (const to of [0, 40, 0]) {
    await pg.evaluate(`scrollTo(0, ${to})`);
    await settled(pg);
    lines.push(await pg.getAttribute('.ui-sticky-header', 'data-scrolled'));
  }
  await ok(
    String(lines) === 'false,true,false',
    `sticky header, ${how}: it has its line while the page is scrolled (${lines})`,
  );

  /* a table in a box */
  for (const ground of ['surface', 'quiet']) {
    await show('boxed', { ground });
    const box = (await pg.evaluate(`(() => {
      const [inside, outside] = document.querySelectorAll('.ui-table-wrap'), look = (e, part) => getComputedStyle(e, part);
      const cell = inside.querySelector('td');
      return { edges: [inside, outside].map((e) => parseFloat(look(e).borderTopWidth)).join(),
        off: words(cell).left - words(document.querySelector('.ui-box__title')).left,
        grounds: new Set([look(document.querySelector('.ui-box')), look(inside), look(cell)].map((s) => s.backgroundColor)).size };
    })()`)) as { edges: string; off: number; grounds: number };
    await ok(
      box.edges === '0,1' && Math.abs(box.off) < 1 && box.grounds === 1,
      `table in a ${ground} box, ${how}: one edge, on the title's line and the box's ground ${JSON.stringify(box)}`,
    );
  }
}

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
