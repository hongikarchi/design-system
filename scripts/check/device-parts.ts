// The parts that change with the width of the place they stand in, for the screens of a phone, a tablet and a PC (issue
// #678), as React components and as the registry's markup in a plain page, in the default look and in `neobrutalism`:
//   task-card: nothing of it stands outside its card on a board, in a lane of 120px or of 320
//   kanban-board laneWidth="least": no lane is narrower than 15.5rem; the lanes share what is left where they all fit, and
//   where they do not the row scrolls in the board, never the page
//   kanban-board narrow="tabs": on a phone one lane under tabs, a pressed tab shows its lane, and a moved card takes the
//   view to its lane and keeps the focus; a wider board has no tabs
//   panel-grid: one column, the first over two, two thirds and one third; height="fill" reaches the foot
//   form-sections: the answers stay at the foot on a phone and hide no field that has the focus; pairs, then names beside
//   month-view: the name of a day off does not lie on its figure
//
// node scripts/check/device-parts.ts        (about 15 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Button } from './src/components/button/Button';
import { DueDate } from './src/components/due-date/DueDate';
import { FormRow, FormSection, FormSections } from './src/components/form-sections/FormSections';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { MonthView } from './src/components/month-view/MonthView';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { Tag } from './src/components/tag/Tag';
import { TaskCard } from './src/components/task-card/TaskCard';
import { TextField } from './src/components/text-field/TextField';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const card = (id) => ({ id, 'aria-label': id, title: <TaskCard category={2} tag={<Tag category={2}>동쪽 정원과 온실을 함께 고치는 일</Tag>} number="#1042" comments={12}
  next="창 치수를 다시 재고 도면에 옮기기" done={12} total={24} due={<DueDate date="2026-12-30" today="2026-12-31" dates="numbers" />}>창호와 난간의 치수 확인</TaskCard> });
const lanes = (n) => Array.from({ length: n }, (_, l) => ({ id: 'l' + l, title: '칸 ' + l, cards: [card('카드 ' + l)] }));
const scenes = {
  board: ({ n = 5, ...p }) => <KanbanBoard defaultLanes={lanes(n)} {...p} />,
  grid: ({ n = 3, ...p }) => <PanelGrid {...p}>{Array.from({ length: n }, (_, i) => <section key={i} className="ui-box">판 {i}</section>)}</PanelGrid>,
  form: () => <FormSections actions={<><Button>취소</Button><Button variant="primary">만들기</Button></>}>
    {['기본', '일정', '사람'].map((h) => <FormSection key={h} heading={h}><TextField label="이름" /><FormRow><TextField label="시작" /><TextField label="마감" /></FormRow></FormSection>)}</FormSections>,
  month: () => <MonthView defaultValue="2026-12-14" today="2026-12-10" dates="numbers" days={{ '2026-12-25': { rest: '성탄절' }, '2027-01-01': { rest: '새해 첫날' } }} />,
};
const item = { board: 'kanban-board', grid: 'panel-grid', form: 'form-sections' };
let root;
/* the scene in a place as wide as asked for, which scrolls as a screen does */
window.show = (name, plain, width, p = {}) => {
  root?.unmount();
  const it = plain && UI.items.get(item[name]);
  const html = it && it.render({ ...UI.defaults(it), ...p });
  const style = { '--screen-pad': '16px', display: 'flex', flexDirection: 'column', boxSizing: 'content-box', width, height: 560, padding: 16, overflowY: 'auto', overflowX: 'hidden' };
  flushSync(() => (root = createRoot(document.querySelector('#app'))).render(
    it ? <div key="p" id="place" style={style} dangerouslySetInnerHTML={{ __html: html }} /> : <div key="r" id="place" style={style}>{scenes[name](p)}</div>));
  if (it) UI.init(document.querySelector('#place'));
};
window.all = (css) => [...document.querySelectorAll(css)].filter((e) => e.checkVisibility());
window.at = (e) => e.getBoundingClientRect();
window.place = () => document.querySelector('#place');
/* what of a card stands outside it: its elements and its words, but for what is only read out or cut off on purpose */
window.outside = () => all('.ui-kanban-board__card').flatMap((c) => { const box = at(c), out = [];
  for (const e of c.querySelectorAll('.ui-task-card *')) { if (e.closest('.ui-vh, svg')) continue;
    const cut = e.closest('.ui-task-card__title, .ui-task-card__words'), words = cut ? [] : [...e.childNodes].filter((n) => n.nodeType === 3);
    const rects = words.flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; });
    if ([at(e), ...rects].some((r) => r.width && (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5))) out.push(e.className || e.tagName); }
  return out; });
`;

const file = await bundled(app);
const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1300, height: 700 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><html lang="ko"><meta charset="utf-8"><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const ask = <T>(code: string) => pg.evaluate(`(() => { ${code} })()`) as Promise<T>;

for (const look of ['default', 'neobrutalism']) {
  await ask(`document.documentElement.dataset.theme = '${look}'`);
  const show = async (name: string, plain: boolean, width: number, p = {}) => {
    await ask(`show('${name}', ${plain}, ${width}, ${JSON.stringify(p)})`);
    await settled(pg);
  };

  for (const framed of ['plain', 'framed']) {
    const out: string[] = [];
    for (const lane of [120, 160, 200, 248, 320]) {
      await show('board', false, 640, { n: 1, look: framed });
      await ask(
        `document.querySelector('.ui-kanban-board__lane').style.cssText = 'flex: none; width: ${lane}px'`,
      );
      out.push(...(await ask<string[]>(`return outside().map((o) => '${lane}: ' + o)`)));
    }
    await ok(!out.length, `${look}, ${framed}: all of a card is inside it (${out.join(', ')})`);
  }

  for (const width of [560, 640, 720, 760, 900, 1100]) {
    await show('month', false, width);
    const on = await ask<
      string[]
    >(`return all('.ui-month-view__rest').filter((r) => { const a = at(r), d = at(r.parentElement.querySelector('.ui-month-view__date'));
      const day = at(r.parentElement); return (a.left < d.right && a.top < d.bottom && a.bottom > d.top) || a.right > day.right || a.left < day.left; }).map((r) => r.textContent)`);
    await ok(
      !on.length,
      `${look}, a month of ${width}: a day off is beside or under its figure (${on})`,
    );
  }

  for (const plain of [false, true]) {
    const how = `${look}, ${plain ? 'plain page' : 'React'}`;

    for (const width of [520, 788, 1200]) {
      await show('board', plain, width, { laneWidth: 'least', 'lane-width': 'least' });
      const said = await ask<{
        least: number;
        over: boolean;
        page: boolean;
        n: number;
        end: number;
      }>(`
        const row = document.querySelector('.ui-kanban-board__lanes'), w = all('.ui-kanban-board__lane').map((l) => at(l).width);
        row.scrollLeft = 9999;
        return { n: w.length, least: Math.min(...w), over: row.scrollWidth > row.clientWidth + 1, page: place().scrollWidth > place().clientWidth,
          end: at(all('.ui-kanban-board__lane').at(-1)).right - at(row).right }`);
      const fits = said.n * 248 + (said.n - 1) * 16 <= width;
      await ok(
        said.least >= 247.5 && said.over === !fits && !said.page && Math.abs(said.end) < 8,
        `${how}, a board of ${width}: lanes that can be read, and the row alone scrolls (${JSON.stringify(said)})`,
      );
    }

    await show('board', plain, 358, { narrow: 'tabs' });
    const seen = () =>
      ask<string>(
        `return all('.ui-kanban-board__lane').map((l) => l.getAttribute('aria-label')).join()`,
      );
    const names = await ask<string[]>(
      `return [...document.querySelectorAll('.ui-kanban-board__lane')].map((l) => l.getAttribute('aria-label'))`,
    );
    await ok(
      async () => (await seen()) === names[0],
      `${how}, on a phone: the first lane alone (${await seen()})`,
    );
    await pg.locator('.ui-kanban-board [role=tab]').nth(1).click();
    await ok(
      async () => (await seen()) === names[1],
      `${how}: a tab shows its lane (${await seen()})`,
    );
    await pg.locator('.ui-kanban-board [data-shown] .ui-kanban-board__open').first().focus();
    const moving = await ask<string>(`return document.activeElement.textContent`);
    await pg.keyboard.press('Shift+ArrowRight');
    await ok(
      async () =>
        (await seen()) === names[2] &&
        (await ask<string>(`return document.activeElement.textContent`)) === moving &&
        (
          await ask<string>(
            `return document.querySelector('.ui-kanban-board [aria-selected=true]').textContent`,
          )
        ).startsWith(names[2]!),
      `${how}: a moved card takes the view to its lane and keeps the focus (${await seen()})`,
    );
    await show('board', plain, 788, { narrow: 'tabs' });
    await ok(
      (await ask<number>(`return all('.ui-kanban-board [role=tab]').length`)) === 0 &&
        (await seen()) === names.join(),
      `${how}, wider: no tabs, all lanes`,
    );

    for (const [width, want] of [
      [358, '0,0 0,1 0,2'],
      [700, '0,0 0,1 1,1'],
      [900, '0,0 1,0 0,1'],
    ] as const) {
      await show('grid', plain, width, { height: 'fill' });
      const got = await ask<{ cells: string; foot: number; share: number }>(`
        const p = all('.ui-panel-grid__panels > *').map(at), xs = [...new Set(p.map((r) => Math.round(r.left)))].sort((a, b) => a - b), ys = [...new Set(p.map((r) => Math.round(r.top)))].sort((a, b) => a - b);
        return { cells: p.map((r) => xs.indexOf(Math.round(r.left)) + ',' + ys.indexOf(Math.round(r.top))).join(' '),
          foot: at(place()).bottom - 16 - Math.max(...p.map((r) => r.bottom)), share: p[0].width / ${width} }`);
      await ok(
        got.cells === want &&
          (width === 358 || Math.abs(got.foot) < 1) &&
          (width === 900 ? Math.abs(got.share - 0.66) < 0.02 : got.share > 0.99),
        `${how}, panels in ${width}: ${want} (${JSON.stringify(got)})`,
      );
    }

    for (const width of [358, 600, 900]) {
      await show('form', plain, width);
      const got = await ask<{ pair: boolean; beside: boolean }>(`
        const [a, b] = [...document.querySelector('.ui-form-sections__row').children].map(at), s = document.querySelector('.ui-form-sections__section');
        return { pair: a.top === b.top, beside: at(s.firstElementChild).right <= at(s.lastElementChild).left }`);
      await ok(
        got.pair === width >= 480 && got.beside === width >= 800,
        `${how}, a form in ${width}: pairs ${got.pair}, names beside ${got.beside}`,
      );
    }
  }

  await show('form', false, 358);
  const hidden = await ask<
    number[]
  >(`const foot = document.querySelector('.ui-form-sections__actions');
    return [at(foot).bottom - at(place()).bottom, ...all('.ui-form-sections input').map((i) => { i.focus(); return at(i).bottom - at(foot).top; })]`);
  await ok(
    Math.abs(hidden[0]!) < 1 && hidden.slice(1).every((h) => h <= 0),
    `${look}: on a phone the answers stay at the foot, over no field that has the focus (${hidden.map(Math.round)})`,
  );
}
await ok(!errs.length, `no script errors (${errs})`);
await b.close();
process.exit(end() ? 0 : 1);
