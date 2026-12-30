// Draws the row of events of the schedule bars in every look, at four widths of its place, on one sheet (issue #750). Not
// to be merged.   node .scratch/bento/marks.ts <name>    writes .shots/bento/marks-<name>.png
import path from 'node:path';
import { ROOT, launch } from '../../scripts/check/edge.ts';
import { bundled } from '../../scripts/check/bundled.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { ScheduleBars } from './src/components/schedule-bars/ScheduleBars';
const events = [['2026-12-15', '건축주 회의'], ['2026-12-29', '중간 검토'], ['2027-01-06', '건축주 회의'], ['2027-01-14', '현장 방문']].map(([date, label]) => ({ date, label }));
const long = [['2026-12-04', '건축주와 함께 보는 중간 회의'], ['2026-12-18', '모형 반입과 설치'], ['2026-12-21', '심의'], ['2027-01-16', '현장을 함께 돌아보는 날']].map(([date, label]) => ({ date, label }));
const rows = [{ id: 'a', title: '서가 옮기기', start: '2026-12-10', end: '2027-01-05' }];
const root = createRoot(document.querySelector('#app'));
window.show = (look) => { document.documentElement.dataset.theme = look; flushSync(() => root.render(
  <div style={{ display: 'flex', gap: 16, padding: 12, alignItems: 'start', background: 'var(--color-surface)', color: 'var(--color-ink)' }}>
    {[180, 310, 480, 900].map((w) => <div key={w} style={{ width: w, flex: 'none' }}>{[events, long].map((e, i) =>
      <ScheduleBars key={i} from="2026-12-01" to="2027-01-24" today="2026-12-30" heading={look + ' ' + w} rows={rows} events={e} />)}</div>)}</div>)); };
`);
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1960, height: 350 } });
await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const shots: string[] = [];
for (const look of ['default', 'dark', 'neobrutalism', 'bento']) {
  await pg.evaluate(`show('${look}')`);
  await pg.waitForTimeout(400);
  shots.push((await pg.screenshot()).toString('base64'));
}
await pg.setContent(`<body style="margin:0">${shots.map((s) => `<img style="display:block" src="data:image/png;base64,${s}">`).join('')}`);
await pg.screenshot({ path: path.join(ROOT, '.shots', 'bento', `marks-${process.argv[2]}.png`), fullPage: true });
await b.close();
