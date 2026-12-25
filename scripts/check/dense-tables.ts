// The table and the grouped list where a screen is full of them: each as the React component and as the same markup in
// a plain page, wired by UI.init.
//   table: the head of a column of numbers ends where its numbers do, sorted by it, pointed at or neither, and no column
//     changes its width with the order (#485)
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
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const scenes = {
  numbers: ({ sort }) => <Table headerRow={<><TableHead>항목</TableHead><TableHead num sort={sort}>수량</TableHead><TableHead num plain>면적</TableHead></>}>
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
      const [head, row] = document.querySelectorAll('tr');
      return { off: Math.max(...[1, 2].map((i) => Math.abs(words(head.cells[i].firstElementChild).right - words(row.cells[i]).right))),
        widths: [...head.cells].map((c) => at(c).width).join() };
    })()`) as Promise<{ off: number; widths: string }>;
  await show('numbers');
  const rest = await heads();
  await ok(rest.off < 1, `table, ${how}: a head of numbers ends where they do (${rest.off})`);
  await pg.locator('th button').last().hover();
  await settled(pg);
  const over = await heads();
  await show('numbers', { sort: 'descending' });
  const sorted = await heads();
  await ok(
    over.off < 1 && sorted.off < 1 && over.widths === rest.widths && sorted.widths === rest.widths,
    `table, ${how}: so it does pointed at and sorted by, and no column changes its width`,
  );
}

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
