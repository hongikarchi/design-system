// The look with edges, `neobrutalism`, draws the window as panels where a page asks for nothing (issue #750): the rules at
// the end of its file, which scripts/sync-tokens.ts writes. Every computed value of every element, its ::before and
// ::after too:
//   nothing asked for is the same as ground="panels" and look="framed", wherever the look's file is loaded, at 390, 820,
//   1180 and 1600, and with the mouse on and pressed on what the menu and the bar of the panes hold
//   in the default look and dark, those rules change nothing
//   in `neobrutalism`, they change nothing where a page asks for a ground or a look, on one of the three parts alone too
//
// node scripts/check/panels-unasked.ts        (about 40 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Box } from './src/components/box/Box';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { MonthView } from './src/components/month-view/MonthView';
import { SideNav, SideNavGroup, SideNavItem } from './src/components/side-nav/SideNav';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { TabBar } from './src/components/tab-bar/TabBar';
import { TopTabs } from './src/components/top-tabs/TopTabs';
import './src/lib/ui/topics';

const places = [['home', '홈'], ['folder', '도면'], ['bell', '알림']].map(([icon, label]) => ({ id: icon, icon, label }));
const long = <p style={{ height: 1200 }}>도면</p>;
const nav = (look, p) => <SideNav look={look} mark="정" name="정원" note="고치는 일" search="검색" searchKeys="K"
  foot={<SideNavGroup aria-label="설정"><SideNavItem href="#s">설정</SideNavItem></SideNavGroup>} {...p}>
  <SideNavGroup label="곳"><SideNavItem href="#a" current count={3}>도면</SideNavItem><SideNavItem href="#b" meta="P-02">일정</SideNavItem></SideNavGroup></SideNav>;
const board = <KanbanBoard look="framed" lanes={['할 일', '끝'].map((title) => ({ id: title, title, cards: [{ id: title, title: '창 치수' }] }))} />;
const split = (ground, p) => <SplitView form="auto" ground={ground} heading="도면" resizable="true"
  tabs={<TopTabs tabs={['평면', '단면'].map((label) => ({ id: label, label }))} />} {...p}
  start={<SplitPane side="start" aria-label="목록" head="목록">{long}</SplitPane>}
  end={<SplitPane side="end" aria-label="내용" foot="발">{board}<MonthView defaultValue="2026-12-14" today="2026-12-10" /></SplitPane>} />;
const boxes = <><Box heading="할 일">창 치수</Box>{board}{long}</>;
const frame = (g, look, inside, p) => <AppFrame form="auto" ground={g} side={nav(look)} topBar={<b>도면</b>} tabBar={<TabBar items={places} />} {...p}>{inside}</AppFrame>;
const scenes = {
  boxes: (g, look) => frame(g, look, boxes),
  rail: (g, look) => frame(g, look, boxes, { rail: 'true', railContent: <TabBar side="left" labels="true" items={places} />, aside: 'right', asideContent: '자세히', topBarIn: 'phone' }),
  phone: (g, look, s) => frame(g, look, split(s, { form: 'phone' }), { form: 'phone' }),
  split: (g, look, s) => frame(g, look, split(s), { topBar: undefined }),
  full: (g, look, s) => frame(g, look, split(s, { panes: 'one' }), { fullBleed: 'true' }),
  alone: (g, look, s) => <div style={{ height: '100vh' }}>{split(s)}</div>,
  menu: (g, look) => nav(look, { onSwitch: () => {} }),
};
let root;
window.scenes = Object.keys(scenes);
window.show = (name, frame, look, split) => { root?.unmount(); flushSync(() => (root = createRoot(document.querySelector('#app'))).render(scenes[name](frame, look, split))); };
/* what is drawn: the values of each element and of its two pseudo-elements; of a sign, the svg alone. A
   custom property shows in what uses it */
const names = [...getComputedStyle(document.documentElement)].filter((k) => !k.startsWith('--'));
window.drawn = () => [document.documentElement, ...document.querySelectorAll('#app *:not(svg *)')].flatMap((e) => ['', '::before', '::after'].map((pseudo) => {
  const s = getComputedStyle(e, pseudo); if (pseudo && s.content === 'none') return [e.className + pseudo];
  return [e.className + pseudo, ...names.map((k) => s.getPropertyValue(k))]; }));
window.differ = (a, b) => { if (a.length !== b.length) return ['other elements'];
  return a.flatMap((line, i) => { const other = Array.from({ length: Math.max(line.length, b[i].length) }, (_, k) => k).filter((k) => line[k] !== b[i][k]);
    return other.length ? [line[0] + ' ' + other.slice(0, 3).map((k) => names[k - 1] + ': ' + line[k] + ' / ' + b[i][k]).join('; ')] : []; }); };
/* the rules at the end of the look's file: where they stand, away, or after all others */
window.rules = (block) => {
  const mine = new CSSStyleSheet(); mine.replaceSync(block);
  const flat = (list) => [...list].flatMap((r) => (r instanceof CSSMediaRule ? flat(r.cssRules) : [r]));
  const names = new Set(flat(mine.cssRules).map((r) => r.selectorText)), wanted = flat(mine.cssRules).length;
  const found = flat([...document.styleSheets].flatMap((s) => [...s.cssRules])).filter((r) => names.has(r.selectorText));
  const was = found.map((r) => r.selectorText);
  window.place = (where) => { found.forEach((r, i) => (r.selectorText = where === 'there' ? was[i] : '.none')); document.adoptedStyleSheets = where === 'last' ? [mine] : []; };
  return [found.length, wanted];
};
`;

const file = await bundled(app);
const block = fs
  .readFileSync(path.join(ROOT, 'src/tokens/ui/themes/neobrutalism.css'), 'utf8')
  .split('/* ===== the window as panels')[1]!
  .replace(/^[^]*?\*\//, '');

const { ok, end } = checks();
const b = await launch(undefined, ['--js-flags=--expose-gc']);
const pg = await b.newPage();
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><meta charset="utf-8"><div id="app"></div>');
await pg.addStyleTag({
  content:
    file('.css') +
    '*, *::before, *::after { transition: none !important; animation: none !important }',
});
await pg.addScriptTag({ content: file('.js') });
const [found, wanted] = (await pg.evaluate(`rules(${JSON.stringify(block)})`)) as number[];
await ok(found === wanted && wanted! > 20, `the rules are in the page: ${found} of ${wanted}`);

const scenes = (await pg.evaluate('scenes')) as string[];
type Asked = [frame?: string, look?: string, split?: string];
const show = (scene: string, asked: Asked) =>
  pg.evaluate(`show(${[scene, ...asked].map((v) => JSON.stringify(v) ?? 'undefined').join()})`);
const theme = (name: string) =>
  pg.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(name)}`);
/** The first places where two drawings differ. */
const differ = async (first: () => Promise<unknown>, second: () => Promise<unknown>) => {
  await first();
  // the values are many, and the page does not see by itself how much they hold
  await pg.evaluate('window.first = null; gc(); window.first = drawn()');
  await second();
  return ((await pg.evaluate('differ(first, drawn())')) as string[]).slice(0, 4);
};
const put = (where: string) => pg.evaluate(`place('${where}')`);

const PANELS: Asked = ['panels', 'framed', 'panels'];
const SET: Asked[] = [
  PANELS,
  ['page', 'plain', 'page'],
  ['recessed', 'plain', 'recessed'],
  ['panels'],
  ['page'],
  ['recessed'],
  [undefined, 'framed'],
  [undefined, 'plain'],
  [undefined, undefined, 'panels'],
  [undefined, undefined, 'page'],
];
for (const width of [390, 820, 1180, 1600]) {
  await pg.setViewportSize({ width, height: 900 });
  for (const scene of scenes) {
    await theme('neobrutalism');
    for (const where of ['there', 'last']) {
      const other = await differ(
        async () => (await put('away'), await show(scene, PANELS)),
        async () => (await put(where), await show(scene, [])),
      );
      await ok(
        !other.length,
        `${scene}, ${width}, rules ${where}: nothing asked for is drawn as the panels ${JSON.stringify(other)}`,
      );
    }
    // the rules know one width, 64rem: one on each side of it
    if (![390, 1180].includes(width)) continue;
    const changed: string[] = [];
    const same = async (name: string, asked: Asked) => {
      await show(scene, asked);
      const other = await differ(
        () => put('away'),
        () => put('there'),
      );
      if (other.length) changed.push(`${name} ${asked.map((a) => a ?? '-')}: ${other}`);
    };
    for (const asked of SET) {
      // alone, a part is asked by its own property; the others are not in the scene
      if (scene === 'alone' && !asked[2]) continue;
      if (scene === 'menu' && !asked[1]) continue;
      if (['boxes', 'rail'].includes(scene) && asked[2] && !asked[0]) continue;
      await same('neobrutalism', asked);
    }
    for (const name of ['', 'dark']) {
      await theme(name);
      for (const asked of [[], PANELS] as Asked[]) await same(name || 'light', asked);
    }
    await ok(
      !changed.length,
      `${scene}, ${width}: the rules change nothing in light, dark, and where a page asks ${JSON.stringify(changed)}`,
    );
  }
}

/* under the mouse */
await theme('neobrutalism');
await pg.setViewportSize({ width: 1600, height: 900 });
for (const scene of ['split', 'menu']) {
  await show(scene, []);
  const things = pg.locator('#app :is(.ui-side-nav, .ui-split-view__bar) :is(a, button):visible');
  const other: string[] = [];
  for (let i = 0; i < (await things.count()); i++)
    for (const press of [false, true]) {
      const at = (where: string, asked: Asked) => async () => {
        await pg.mouse.move(0, 899);
        await put(where);
        await show(scene, asked);
        const box = (await things.nth(i).boundingBox())!;
        await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        if (press) await pg.mouse.down();
      };
      const up = () => (press ? pg.mouse.up() : Promise.resolve());
      const found = await differ(
        at('away', PANELS),
        async () => (await up(), await at('there', [])()),
      );
      await up();
      if (found.length) other.push(`${i}${press ? ' pressed' : ''}: ${found}`);
    }
  await ok(
    !other.length,
    `${scene}, ${await things.count()} things under the mouse: as the panels ${JSON.stringify(other)}`,
  );
}
await ok(!errs.length, `no error in the page ${errs.join(' ')}`);
await b.close();
process.exit(end() ? 0 : 1);
