// The example screens at the widths of a phone, a tablet and a PC, in both looks (issue #678; docs/screens.md, "On which
// device"), with the frame and the split view as the registry's markup in a plain page beside them:
//   app-frame rail="tablet": one navigation at every width, the tab bar under 600, the rail to 1279, the side column from 1280
//   split-view form="place": one pane under 672 of its own place, two from it, whatever the window
//   what is typed, filtered, chosen and scrolled to is there after a detail and after the tablet is turned
//   what stands in the other pane is seen where there is one: the facts of a task, the detail of a building
//   the board: five lanes beside the side column at 1440, four whole ones beside the rail at 1180, no card cut
//   the tabs of a split view's bar are a finger high; the chosen day stands beside the month at 1180
//
// node scripts/check/device-screens.ts        (about 20 s)
import fs from 'node:fs';
import path from 'node:path';
import { bundled } from './bundled.ts';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { CommentBox } from './src/components/comment-box/CommentBox';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { TextField } from './src/components/text-field/TextField';
import { TopTabs } from './src/components/top-tabs/TopTabs';
import Screens from './src/pages/Screens';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

/* a list with a filter, and what is opened from it */
function Filtered() {
  const [words, setWords] = useState(''), [show, setShow] = useState('start');
  const rows = Array.from({ length: 80 }, (_, i) => (i % 2 ? '짝' : '홀') + ' ' + i).filter((r) => r.includes(words));
  return <div style={{ height: '100vh' }}><SplitView form="place" show={show} heading="할 일" tabs={<TopTabs panel="none" listLabel="보기" tabs={[{ id: 'a', label: '목록' }, { id: 'b', label: '보드' }]} />}
    start={<SplitPane side="start" aria-label="목록" head={<TextField aria-label="거르기" value={words} onChange={(e) => setWords(e.target.value)} />}>
      {rows.map((r) => <button key={r} className="row" style={{ height: 40 }} onClick={() => setShow('end')}>{r}</button>)}</SplitPane>}
    end={<SplitPane side="end" aria-label="연 것" foot={<CommentBox />}><button id="back" onClick={() => setShow('start')}>뒤로</button><div style={{ height: 2000 }} /></SplitPane>} /></div>;
}
const at = document.querySelector('#app');
if (location.pathname === '/filtered') flushSync(() => createRoot(at).render(<Filtered />));
else if (location.pathname === '/plain') {
  const draw = (id, p) => { const it = UI.items.get(id); return it.render({ ...UI.defaults(it), ...p }).replaceAll(' data-static', ''); };
  at.innerHTML = '<div id="frame">' + draw('app-frame', { form: 'auto', rail: 'tablet' }) + '</div><div id="split">' + draw('split-view', { form: 'place' }) + '</div>';
  UI.init(at);
} else flushSync(() => createRoot(at).render(<Screens />));
window.seen = (css) => [...document.querySelectorAll(css)].filter((e) => e.checkVisibility());
window.box = (css) => seen(css)[0]?.getBoundingClientRect();
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const PC = { width: 1440, height: 900 };

async function open(address: string, window: typeof PC, touch: boolean) {
  const pg = await b.newPage({ viewport: window, hasTouch: touch, isMobile: touch });
  pg.on('pageerror', (e) => errs.push(`${address}: ${e.message}`));
  await pg.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await pg.goto(`http://page.test${address}`);
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  await pg.evaluate('document.fonts.ready');
  await settled(pg);
  return {
    pg,
    ask: <T>(code: string) => pg.evaluate(code) as Promise<T>,
    size: async (width: number, height = 900) => {
      await pg.setViewportSize({ width, height });
      await settled(pg);
    },
  };
}
const NAV = `['tab-bar', 'rail', 'side'].filter((n) => seen('.ui-app-frame__' + n).some((e) => e.offsetHeight)).join()`;
const PANES = `seen('.ui-split-view__pane').map((p) => p.dataset.side).join()`;
const LIST = `document.querySelector('[data-side=start] > .ui-split-view__body')`;
const WRITE = '[data-side=end] :is(textarea, input)';
const wanted = (width: number) => (width < 600 ? 'tab-bar' : width < 1280 ? 'rail' : 'side');
const WIDTHS = [390, 599, 600, 820, 1023, 1024, 1180, 1279, 1280, 1440];

/** At every width: the one navigation, and one pane or two. */
async function widths(theme: string) {
  const { pg, ask, size } = await open(`/screens/questions?theme=${theme}`, PC, false);
  for (const width of WIDTHS) {
    await size(width);
    const nav = await ask<string>(NAV);
    const place = await ask<number>(
      `(() => { const s = document.querySelector('.ui-split-view'), c = getComputedStyle(s); return s.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); })()`,
    );
    const panes = await ask<string>(PANES);
    await ok(
      nav === wanted(width) && panes === (place < 672 ? 'start' : 'start,end'),
      `${theme}, ${width}: ${nav}; in ${place}: ${panes}`,
    );
  }
  await size(820);
  // a wide count stays in its place before it keeps off the icon
  for (const text of ['3', '12', '99+']) {
    const [over, out] = await ask<number[]>(
      `(() => { const c = seen('.ui-app-frame__rail .ui-tab-bar__badge')[0]; c.textContent = '${text}'; const r = c.getBoundingClientRect(), i = c.parentElement.querySelector('.ui-icon').getBoundingClientRect(); return [i.right - r.left, r.right - c.parentElement.getBoundingClientRect().right]; })()`,
    );
    await ok(
      out! <= 0.1 && (text === '99+' || over! <= (text === '3' ? 2.1 : 4)),
      `${theme}, the count ${text} in the rail: ${over} over its icon, ${out} past its place`,
    );
  }
  await pg.close();
}

/** Two panes, then one, then two again. */
async function turned(theme: string) {
  const { pg, ask, size } = await open(
    `/screens/questions?theme=${theme}`,
    { width: 1180, height: 420 },
    true,
  );
  await pg.locator('[data-side=start] .ui-grouped-list__row').nth(1).click();
  const field = pg.locator(WRITE).first();
  await field.fill('쓰던 답');
  await ask(`${LIST}.scrollTop = 60`);
  const before = await ask<number>(`${LIST}.scrollTop`);
  await size(640, 420);
  await ok(
    (await ask<string>(PANES)) === 'end',
    `${theme}, turned to one pane: what is open is seen`,
  );
  const ways = `[seen('.ui-split-view__leading button').length, seen('.ui-detail-panel__head button').length].join()`;
  const alone = await ask<string>(ways);
  await size(1180, 420);
  const both = await ask<string>(ways);
  await ok(
    alone === '1,0' && both === '0,1',
    `${theme}, one way back: the arrow in one pane (${alone}), the cross in two (${both})`,
  );
  await ok(
    before > 0 &&
      (await ask<number>(`${LIST}.scrollTop`)) === before &&
      (await field.inputValue()) === '쓰던 답',
    `${theme}, turned and back: the scroll (${before}) and what was typed are there`,
  );
  await pg.close();
}

async function boardAndMonth(theme: string) {
  const { pg, ask, size } = await open(`/screens/tasks?view=board&theme=${theme}`, PC, false);
  for (const [width, least] of [
    [1440, 5],
    [1180, 4],
  ] as const) {
    await size(width);
    const n = await ask<number>(
      `(() => { const r = box('.ui-kanban-board__lanes'); return seen('.ui-kanban-board__lane').filter((l) => l.getBoundingClientRect().right <= r.right + 1).length; })()`,
    );
    const cut = await ask<string>(
      `seen('.ui-kanban-board__card').flatMap((c) => { const o = c.getBoundingClientRect(); return [...c.querySelectorAll('.ui-task-card *')].filter((e) => { const r = e.getBoundingClientRect(); return !e.closest('.ui-vh, svg') && r.width && (r.right > o.right + 0.5 || r.left < o.left - 0.5 || r.bottom > o.bottom + 0.5); }).map((e) => e.className); }).join()`,
    );
    await ok(n >= least && !cut, `${theme}, the board at ${width}: ${n} whole lanes (${cut})`);
  }
  await size(1180, 820);
  await pg.getByRole('tab', { name: '달력' }).click();
  await settled(pg);
  await ok(
    await ask<boolean>(
      `box('.ui-panel-grid__panels > :nth-child(2)').left >= box('.ui-month-view').right`,
    ),
    `${theme}, the calendar at 1180: the chosen day is beside the month`,
  );
  await pg.close();
}

/** A phone: a task opened from the list, and back. */
async function phoneTask(theme: string) {
  const { pg, ask } = await open(
    `/screens/tasks?view=list&theme=${theme}`,
    { width: 390, height: 500 },
    true,
  );
  const body = `seen('.ui-split-view__body')[0]`;
  await ask(`${body}.scrollTop = 90`);
  const before = await ask<number>(`${body}.scrollTop`);
  // pressed by a script: a real press would first scroll the card into view
  await ask(`seen('.ui-table button')[5].click()`);
  await settled(pg);
  const facts = await ask<number>(`seen('.ui-split-view__body .ui-key-value-list').length`);
  const lists = await ask<number>(`seen('.ui-split-view__body .ui-list').length`);
  await ok(
    (await ask<string>(NAV)) === '' && facts === 1 && lists === 2,
    `${theme}, a task on a phone: its facts (${facts}), files and what follows (${lists}) once, no tab bar`,
  );
  await pg.getByRole('button', { name: '할 일로 돌아가기' }).click();
  await settled(pg);
  await ok(
    before > 0 &&
      (await ask<number>(`${body}.scrollTop`)) === before &&
      (await ask<number>(`seen('.ui-table').length`)) === 1,
    `${theme}, back from the task: the list and its scroll (${before}) are there`,
  );
  await pg.close();
}

async function building(theme: string) {
  const { pg, ask, size } = await open(
    `/screens/buildings?theme=${theme}`,
    { width: 390, height: 844 },
    true,
  );
  await pg.locator('[data-side=start] .ui-list button').nth(1).click();
  await settled(pg);
  const back = pg.locator('[aria-label="건물 목록으로 돌아가기"]');
  await ok(
    (await ask<string>(PANES)) === 'end' && (await back.isVisible()),
    `${theme}, a building on a phone: its detail, with a way back`,
  );
  await size(1180, 820);
  await ok(
    (await ask<string>(PANES)) === 'start,end' && !(await back.isVisible()),
    `${theme}, the same in two panes: no way back to what is beside it`,
  );
  await pg.close();
}

/** The registry's markup, without React. */
async function plainPage() {
  const { pg, ask, size } = await open('/plain', PC, false);
  for (const width of WIDTHS) {
    await size(width);
    const nav = await ask<string>(NAV);
    await ok(nav === wanted(width), `plain page, ${width}: ${nav}`);
  }
  // its hairlines stand inside the width
  await ask(`document.querySelector('#split > *').style.border = '0'`);
  for (const width of [671, 672]) {
    await ask(`document.querySelector('#split').style.width = '${width}px'`);
    const panes = await ask<string>(PANES);
    await ok(
      panes === (width < 672 ? 'start' : 'start,end'),
      `plain page, a split view in ${width}: ${panes}`,
    );
  }
  await pg.close();
}

async function filtered() {
  const { pg, ask, size } = await open('/filtered', { width: 1000, height: 500 }, true);
  const filter = pg.locator('[data-side=start] input');
  await filter.fill('짝');
  await size(500, 500);
  const tabs = await ask<number>(
    `Math.min(...seen('.ui-split-view__tabs [role=tab]').map((t) => t.offsetHeight))`,
  );
  await ok(tabs >= 44, `the bar's tabs on a line of their own are ${tabs} high under a finger`);
  await ask(`${LIST}.scrollTop = 700`);
  await ask(`document.querySelectorAll('.row')[20].click()`);
  await settled(pg);
  const field = pg.locator(WRITE).first();
  await field.fill('쓰던 말');
  await pg.locator('#back').click();
  await settled(pg);
  const kept = async () =>
    [
      await filter.inputValue(),
      await ask<number>(`document.querySelectorAll('.row').length`),
      await ask<number>(`${LIST}.scrollTop`),
      await field.inputValue(),
    ].join();
  const want = '짝,40,700,쓰던 말';
  const back = await kept();
  await ok(back === want, `back in the list: ${back}`);
  await size(1000, 500);
  const wide = await kept();
  await ok(wide === want, `and turned: ${wide}`);
  await pg.close();
}

try {
  // two pages at a time
  for (const part of [widths, turned, boardAndMonth, phoneTask, building])
    await Promise.all([part('default'), part('neobrutalism')]);
  await Promise.all([plainPage(), filtered()]);
  await ok(!errs.length, `no script errors (${errs})`);
} finally {
  await b.close();
}
process.exit(end() ? 0 : 1);
