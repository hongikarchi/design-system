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
//     ends on one edge and every mark stands on one; a list with neither keeps no room (#484)
//   table in a box: the box's line is its only edge, its words start under the box's title, and it stands on the box's
//     ground, its pinned cells too; out of a box it has its edge (#486)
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
import { Badge } from './src/components/badge/Badge';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { DropdownMenu, DropdownMenuItem } from './src/components/dropdown-menu/DropdownMenu';
import { GroupedList } from './src/components/grouped-list/GroupedList';
import { Icon } from './src/components/icon/Icon';
import { Kebab } from './src/components/kebab/Kebab';
import { StickyHeader } from './src/components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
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
const scenes = {
  long: ({ scroll, ...p }) => scroll === 'page' ? <AppFrame style={{ height: '100vh' }}><StickyHeader>업무</StickyHeader>{sixty({ scroll, ...p })}</AppFrame>
    : <><style>{'.ui-table-wrap { height: 400px }'}</style>{sixty(p)}</>,
  leaks: () => <div className="ui-single-column-frame"><div className="ui-banner"><style>{'.ui-table-wrap { height: 200px }'}</style>{sixty({ pin: 'first' })}</div></div>,
  notes: ({ wrap }) => <Table headerRow={<><TableHead>도면</TableHead><TableHead plain>의견</TableHead><TableHead>마감</TableHead></>}>
    {[note, 'https://example.com/' + 'a'.repeat(300), '확인했습니다.', ''].map((say, i) => <TableRow key={i}><TableCell header>{'도면 ' + i}</TableCell>
      <TableCell wrap={wrap}>{say}</TableCell><TableCell>12.28</TableCell></TableRow>)}</Table>,
  ends: ({ end }) => <GroupedList row="plain" groups={[{ id: 'a', title: '오늘', rows: ['1,240', '86', '12,000', '7'].map((value, i) =>
    ({ id: String(i), title: '도면 ' + i, meta: '10:30', value, ...ends[end][i] })) }]} />,
  boxed: ({ ground }) => <>
    <Box heading="도면" ground={ground}><Table pin="first" headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow></Table></Box>
    <Table headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow></Table></>,
  grounds: () => <div className="ui-banner"><Box ground="quiet"><Table headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>
    <Table pin="first" headerRow={<TableHead>항목</TableHead>}><TableRow><TableCell>도면</TableCell></TableRow>
      <TableRow><TableCell header style={{ '--color-surface': 'rgb(1, 2, 3)' }}>사진</TableCell></TableRow></Table>
  </TableCell></TableRow></Table></Box></div>,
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
    .replaceAll('class="ui-table"', 'class="ui-table" data-ui="table-sort"');
  UI.init(host);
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
await pg.setContent('<!doctype html><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });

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
  for (const end of ['dots', 'icons', 'buttons', 'menus', 'both']) {
    await show('ends', { end });
    const values = await ends('value');
    const marks = await ends('trailing', 'middle');
    await ok(
      values.length === 1 && marks.length < 2,
      `grouped list, ${how}: ${end} on some rows leave the values on one edge (${values}) and the marks on one (${marks})`,
    );
  }
  await show('ends', { end: 'none' });
  await ok((await ends('value')).join() === '12', `grouped list, ${how}: nothing kept for none`);

  /* a name's own ground, in a table in a table in a quiet box in a banner */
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
