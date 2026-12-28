// The kanban board and the radio button in a menu (issue #635), as React components and as the registry's own markup:
//   a card that stays (`fixed`, data-fixed) is not picked up, nor are its words when they are selected, is not moved by the
//     keys or its menu, and no key is told
//   a lane that takes no card (`refuses`, data-refuses) is no place to drop one, is passed over by the keys and is in no
//     menu; its own card leaves it
//   the foot of a lane stands under its cards, and a card dropped on it moves there
//   header=sticky: the heads stay at the top of what scrolls, in both looks, on a page and in an app frame, wide and on a
//     phone, over the cards and under the screen's own header; without it nothing is written and the head goes with its lane
//   files dropped on a lane are left to the page, and a dragged card is still the board's
//   arrows=move: the arrows of a radio go round its group and choose nothing, Space chooses; without it they choose
// The heads are looked at at 1200 and 390; what takes the focus is not behind them, and at rest nothing stands
// elsewhere.
//
// node scripts/check/lanes-radios.ts        (about 20 s)
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { Radio } from './src/components/radio/Radio';
import { StickyHeader } from './src/components/sticky-header/StickyHeader';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

window.heard = [];
const toLast = (name) => ({ moveTo, lanes }) => <button type="button" data-to={name} data-lanes={lanes.map((l) => l.title)} onClick={() => moveTo('l2')} onDoubleClick={() => moveTo('l1')}>옮기기</button>;
const lanes = (many, refuses) => ['할 일', '하는 중', '끝'].map((title, l) => ({ id: 'l' + l, title, status: ['todo', 'doing', 'closed'][l], refuses: refuses === l,
  foot: l < 2 ? <button type="button" className="ui-button" data-variant="secondary" data-size="s">더 보기 (12)</button> : undefined,
  cards: Array.from({ length: many || (l ? 1 : 2) }, (_, c) => ({ id: l + '-' + c, title: '카드 ' + l + '-' + c, fixed: l === 0 && c === 0, action: many ? undefined : toLast(l + '-' + c) })) }));
/* the registry's board, its first card fixed, a foot in the first two lanes, and as many cards as asked for */
const plainBoard = (many, p, refuses) => {
  const box = document.createElement('div');
  box.innerHTML = UI.items.get('kanban-board').render({ ...UI.defaults(UI.items.get('kanban-board')), ...p });
  const fixed = box.querySelector('.ui-kanban-board__card'), open = fixed.firstElementChild;
  fixed.dataset.fixed = ''; fixed.removeAttribute('draggable'); open.removeAttribute('aria-describedby'); open.removeAttribute('aria-keyshortcuts');
  box.querySelectorAll('.ui-kanban-board__lane').forEach((lane, l) => {
    if (l === refuses) lane.dataset.refuses = '';
    const cards = lane.querySelector('.ui-kanban-board__cards');
    if (many) cards.innerHTML = Array.from({ length: many }, (_, c) => '<div class="ui-kanban-board__card" draggable="true"><button type="button" class="ui-kanban-board__open">카드 ' + l + '-' + c + '</button></div>').join('');
    if (l < 2) cards.insertAdjacentHTML('afterend', '<div class="ui-kanban-board__foot"><button type="button" class="ui-button" data-variant="secondary" data-size="s">더 보기 (12)</button></div>');
  });
  return box.innerHTML;
};
const radios = (p) => <div role="radiogroup" aria-label="방향">{['가로', '세로', '막힘', '정사각'].map((t, i) =>
  <Radio key={t} name="way" value={t} defaultChecked={!i} disabled={i === 2} onChange={() => heard.push(t)} {...p}>{t}</Radio>)}</div>;
const plainRadios = (p) => '<div role="radiogroup" aria-label="방향">' + ['가로', '세로', '막힘', '정사각'].map((t, i) =>
  UI.items.get('radio').render({ checked: String(!i), state: i === 2 ? 'disabled' : 'default', ...p }).replace(/name="[^"]*"/, 'name="way" value="' + t + '"')).join('') + '</div>';
let root;
/* the scene in its place: a page, or the screen of an app frame with a header of its own */
window.show = (name, plain, p = {}, { many = 0, place = 'page', refuses } = {}) => {
  root?.unmount();
  const host = document.querySelector('#app');
  heard.length = 0;
  const html = plain && (name === 'board' ? plainBoard(many, p, refuses) : plainRadios(p));
  const what = plain ? <div dangerouslySetInnerHTML={{ __html: html }} style={{ display: 'flex', flexDirection: 'column', flex: p.height === 'fill' ? '1 0 auto' : undefined }} /> : name === 'board'
    ? <KanbanBoard defaultLanes={lanes(many, refuses)} {...p} /> : radios(p);
  flushSync(() => (root = createRoot(host)).render(place === 'page' ? what
    : <AppFrame form="auto" side="메뉴" style={{ height: '100vh' }}><StickyHeader>업무</StickyHeader>{what}</AppFrame>));
  if (plain) UI.init(host);
  host.onchange = plain ? (e) => heard.push(e.target.value) : null;
  scrollTo(0, 0);
};
window.at = (e) => e.getBoundingClientRect();
window.card = (t) => [...document.querySelectorAll('.ui-kanban-board__card')].find((c) => c.querySelector('.ui-kanban-board__open').textContent === t);
window.where = (t) => [...document.querySelectorAll('.ui-kanban-board__lane')].findIndex((l) => l.contains(card(t)));
`;

const file = await bundled(app);

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1200, height: 700 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const ask = <T>(code: string) => pg.evaluate(code) as Promise<T>;

for (const plain of [false, true]) {
  const how = plain ? 'plain' : 'React';
  const show = async (name: string, p = {}, more = {}) => {
    await ask(`show('${name}', ${plain}, ${JSON.stringify(p)}, ${JSON.stringify(more)})`);
    await settled(pg);
  };
  const cards = plain ? ['배치 수정', '모형 사진'] : ['카드 0-0', '카드 0-1'];
  const goes = cards[1]!;

  /* a card that stays */
  await show('board');
  const said =
    await ask<string>(`(() => { const [a, b] = ${JSON.stringify(cards)}.map((t) => card(t)), open = (c) => c.querySelector('.ui-kanban-board__open');
    return [a.draggable, open(a).hasAttribute('aria-describedby'), open(a).hasAttribute('aria-keyshortcuts'), getComputedStyle(a).cursor,
      b.draggable, open(b).hasAttribute('aria-describedby'), open(b).hasAttribute('aria-keyshortcuts'), getComputedStyle(b).cursor].join(); })()`);
  await ok(
    said === 'false,false,false,pointer,true,true,true,grab',
    `${how}: a card that stays is not picked up and tells no key, the other as before (${said})`,
  );
  for (const t of cards) {
    await ask(`card('${t}').querySelector('.ui-kanban-board__open').focus()`);
    await pg.keyboard.press('Shift+ArrowRight');
    await settled(pg);
  }
  const keyed = await ask<string>(`${JSON.stringify(cards)}.map(where).join()`);
  await ok(keyed === '0,1', `${how}: the keys move the other card alone (${keyed})`);
  await show('board');
  for (const t of cards) {
    if (plain) {
      await pg.locator('.ui-kanban-board__card', { hasText: t }).locator('.ui-kebab').click();
      await pg.locator(':popover-open [data-lane="2"]').click();
    } else await ask(`card('${t}').querySelector('[data-to]').click()`);
    await settled(pg);
  }
  const menu = await ask<string>(`${JSON.stringify(cards)}.map(where).join()`);
  await ok(menu === '0,2', `${how}: a menu moves the other card alone (${menu})`);

  await show('board');
  await ask(`(() => { window.drags = []; getSelection().selectAllChildren(document.body);
    if (!window.hears) document.addEventListener('dragstart', (e) => drags.push(e.defaultPrevented)); window.hears = true; })()`);
  await pg
    .locator('.ui-kanban-board__card', { hasText: cards[0]! })
    .dragTo(pg.locator('.ui-kanban-board__lane').nth(1), { sourcePosition: { x: 30, y: 12 } });
  await settled(pg);
  const words = await ask<string>(`[drags.join(), where('${cards[0]}')].join(' in ')`);
  await ok(
    words === 'true in 0',
    `${how}: the selected words of a card that stays are not dragged (${words})`,
  );
  await ask('getSelection().removeAllRanges()');

  /* a lane that takes no card: the middle one */
  await show('board', {}, { refuses: 1 });
  const lane = pg.locator('.ui-kanban-board__lane');
  const from = (await pg.locator('.ui-kanban-board__card', { hasText: goes }).boundingBox())!;
  const onto = (await lane.nth(1).boundingBox())!;
  await pg.mouse.move(from.x + 8, from.y + 8);
  await pg.mouse.down();
  await pg.mouse.move(onto.x + 30, onto.y + 40, { steps: 6 });
  const lit = await pg.locator('[data-over]').count();
  await pg.mouse.up();
  await settled(pg);
  const kept = await ask<number>(`where('${goes}')`);
  await ok(
    lit === 0 && kept === 0,
    `${how}: a lane that takes no card does not look like a place to drop one, and takes none (${lit}, in ${kept})`,
  );
  const offered = await ask<string>(
    plain
      ? `[...card('${goes}').querySelectorAll('[data-lane]:not([hidden])')].map((x) => x.textContent).join()`
      : `card('${goes}').querySelector('[data-to]').dataset.lanes`,
  );
  await ok(
    offered === '할 일,끝',
    `${how}: it is not among the lanes of a card's menu (${offered})`,
  );
  if (!plain) {
    await ask(
      `card('${goes}').querySelector('[data-to]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`,
    );
    await settled(pg);
    await ok((await ask(`where('${goes}')`)) === 0, `${how}: moveTo it does nothing`);
  }
  await ask(`card('${goes}').querySelector('.ui-kanban-board__open').focus()`);
  await pg.keyboard.press('Shift+ArrowRight');
  await settled(pg);
  const over = await ask<number>(`where('${goes}')`);
  await pg.keyboard.press('Shift+ArrowLeft');
  await settled(pg);
  const back = await ask<number>(`where('${goes}')`);
  await ok(over === 2 && back === 0, `${how}: the keys pass over it, both ways (${over}, ${back})`);
  const its = plain ? '단면 상세' : '카드 1-0';
  await pg.locator('.ui-kanban-board__card', { hasText: its }).dragTo(lane.nth(2), {
    sourcePosition: { x: 8, y: 8 },
  });
  await settled(pg);
  await ok((await ask(`where('${its}')`)) === 2, `${how}: its own card leaves it`);

  /* the foot, and what is dropped */
  for (const look of ['plain', 'framed']) {
    await show('board', { look });
    const foot =
      await ask<string>(`(() => { const f = document.querySelector('.ui-kanban-board__foot'); if (!f) return 'none'; const l = f.closest('section'), c = f.previousElementSibling, g = at(f).top - at(c).bottom;
      return [g >= 4 && g <= 16, Math.abs(at(f.firstElementChild).width - at(c).width) < 1, at(f).bottom <= at(l).bottom].join(); })()`);
    await ok(
      foot === 'true,true,true',
      `${how}, ${look}: the foot stands under the cards (${foot})`,
    );
  }
  const foot = await ask<{ x: number; y: number }>(
    `(() => { const l = document.querySelectorAll('.ui-kanban-board__lane')[1], f = at(l.lastElementChild), a = at(l); return { x: f.left - a.left + f.width / 2, y: f.top - a.top + f.height / 2 }; })()`,
  );
  await pg
    .locator('.ui-kanban-board__card', { hasText: goes })
    .dragTo(pg.locator('.ui-kanban-board__lane').nth(1), {
      sourcePosition: { x: 8, y: 8 },
      targetPosition: foot,
    });
  await settled(pg);
  await ok(
    (await ask(`where('${goes}')`)) === 1,
    `${how}: a card dropped on a foot goes to its lane`,
  );
  const files = await ask<string>(`(() => {
    const lane = document.querySelectorAll('.ui-kanban-board__lane')[2], got = [], host = document.querySelector('#app'), of = new DataTransfer();
    of.items.add(new File(['a'], 'a.pdf'));
    const hear = (e) => got.push(e.type + ' ' + e.defaultPrevented + ' ' + e.dataTransfer.files.length);
    for (const type of ['dragover', 'drop']) { host.addEventListener(type, hear);
      lane.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: of })); host.removeEventListener(type, hear); }
    return got.join() + (lane.hasAttribute('data-over') ? ' over' : '');
  })()`);
  await ok(
    files === 'dragover false 1,drop false 1',
    `${how}: files dropped on a lane are left to the page (${files})`,
  );

  /* the heads that stay */
  for (const width of [1200, 390])
    for (const place of ['page', 'frame'])
      for (const look of ['plain', 'framed'])
        for (const height of ['content', 'fill']) {
          await pg.setViewportSize({ width, height: 700 });
          const what = `${how}, ${width}, ${place}, ${look}, ${height}`;
          const rest = `[...document.querySelectorAll('.ui-kanban-board__head, .ui-kanban-board__open')].slice(0, 6).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const a = at(r); return [a.left, a.top].map(Math.round); }).join()`;
          await show('board', { look, height }, { many: 40, place });
          const before = await ask<string>(rest);
          const bare = await ask<boolean>(
            `!document.querySelector('.ui-kanban-board').hasAttribute('data-header')`,
          );
          await show('board', { look, height, header: 'sticky' }, { many: 40, place });
          await ok(
            bare && before === (await ask(rest)),
            `${what}: at rest the heads and cards stand where they did`,
          );
          /* scrolled as a person does, with the wheel over the first lane's cards */
          await pg.mouse.move(width / 2, 300);
          await pg.mouse.wheel(0, 900);
          await settled(pg);
          await pg.waitForTimeout(150);
          const seen = await ask<Record<string, number | boolean | string>>(`(() => {
            const head = document.querySelector('.ui-kanban-board__head'), h = at(head), bar = document.querySelector('.ui-sticky-header'), top = ${place === 'page'} ? 0 : at(bar).bottom;
            const x = h.left + 40, under = document.elementFromPoint(x, h.bottom - 2), first = at(document.querySelector('.ui-kanban-board__card'));
            const g = getComputedStyle(head).backgroundColor;
            return { from: Math.round(h.top - top), cards: Math.round(first.top - h.top) < -200, over: head.contains(under), ground: g !== 'rgba(0, 0, 0, 0)' };
          })()`);
          const from = seen.from as number;
          await ok(
            seen.cards === true &&
              seen.over === true &&
              seen.ground === true &&
              (width === 390 ? from >= -1 && from < 200 : Math.abs(from) <= 1),
            `${what}: the head stays over the cards ${JSON.stringify(seen)}`,
          );
          /* the focus going back stops under the head */
          await ask(
            `(() => { const all = document.querySelectorAll('.ui-kanban-board__lane:first-child .ui-kanban-board__open'); all[30].focus(); all[12].focus(); })()`,
          );
          await settled(pg);
          const clear = await ask<number>(
            `at(document.activeElement).top - at(document.querySelector('.ui-kanban-board__head')).bottom`,
          );
          await ok(clear >= 0, `${what}: what takes the focus is under the head (${clear})`);
          const wide = await ask<number>(
            `document.documentElement.scrollWidth - document.documentElement.clientWidth`,
          );
          await ok(wide === 0, `${what}: the page is no wider (${wide})`);
          if (place === 'frame' && width === 1200) {
            /* the end of a lane pushes its head up: under the screen's header, not over it */
            await ask(`document.querySelector('.ui-app-frame__screen').scrollTo(0, 1e6)`);
            const over = await ask<boolean>(
              `(() => { const bar = document.querySelector('.ui-sticky-header'), r = at(bar), hit = document.elementFromPoint(r.left + 40, r.top + r.height / 2); return bar.contains(hit); })()`,
            );
            await ok(over, `${what}: the screen's own header stays over the heads`);
          }
        }
  /* a short one */
  for (const height of ['content', 'fill']) {
    await show('board', { height }, { place: 'frame' });
    const plainOne = await ask<number>(
      `Math.round(at(document.querySelector('.ui-kanban-board')).height)`,
    );
    await show('board', { height, header: 'sticky' }, { place: 'frame' });
    const one = await ask<number>(
      `Math.round(at(document.querySelector('.ui-kanban-board')).height)`,
    );
    await ok(
      one === plainOne,
      `${how}, 390, ${height}: a short board is as high as it was (${plainOne}, ${one})`,
    );
  }
  await pg.setViewportSize({ width: 1200, height: 700 });

  /* the arrows of a radio */
  const state = `[document.activeElement.value, document.querySelector('input:checked').value, heard.join('+')].join()`;
  await show('radios');
  await pg.locator('input[value="가로"]').focus();
  await pg.keyboard.press('ArrowDown');
  const own = await ask<string>(state);
  await ok(own === '세로,세로,세로', `${how}: without arrows=move an arrow chooses (${own})`);
  await show('radios', { arrows: 'move' });
  await pg.locator('input[value="가로"]').focus();
  const steps: string[] = [];
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft']) {
    await pg.keyboard.press(key);
    steps.push(await ask<string>(state));
  }
  await ok(
    steps.join(' ') === '세로,가로, 정사각,가로, 가로,가로, 정사각,가로, 세로,가로,',
    `${how}: with it they go round and choose nothing (${steps.join(' ')})`,
  );
  await pg.keyboard.press('Space');
  const chosen = await ask<string>(state);
  await ok(chosen === '세로,세로,세로', `${how}: and Space chooses (${chosen})`);
}

await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
