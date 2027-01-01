// The look `bento` on the example screens, at 1440, 1180, 820 and 390 (issue #750):
//   where a page asks for nothing the window is drawn as where it asks for panels
//   every word reaches 4.5:1 and every sign, bar and field's edge 3:1 on what it stands on; nothing runs over its side
//   one dark tile where a screen has a lead or a lane that waits for the person, none on the others; what is chosen is grey
//   in the dark tile what is pointed at, pressed, chosen, late or a state still reads, and the ring of the focus is seen
//
// node scripts/check/bento.ts        (about 15 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { DueDate } from './src/components/due-date/DueDate';
import { List, ListItem } from './src/components/list/List';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { StatusTag } from './src/components/status-tag/StatusTag';
import { Tag } from './src/components/tag/Tag';
import { Buildings } from './src/lib/screens/Buildings';
import { Figures } from './src/lib/screens/Figures';
import { NewTask } from './src/lib/screens/NewTask';
import { Overview } from './src/lib/screens/Overview';
import { Questions } from './src/lib/screens/Questions';
import { TaskPage } from './src/lib/screens/TaskPage';
import { Tasks } from './src/lib/screens/Tasks';
const tasks = (view) => <Tasks ground="panels" view={view} onView={() => {}} />;
const screens = {
  overview: () => <Overview ground="panels" />,
  board: () => tasks('board'), list: () => tasks('list'), calendar: () => tasks('calendar'),
  schedule: () => tasks('schedule'), map: () => tasks('map'),
  questions: () => <Questions ground="panels" />, buildings: () => <Buildings ground="panels" onAsk={async () => null} />,
  figures: () => <Figures ground="panels" />,
  task: () => <TaskPage ground="panels" onBack={() => {}} />, form: () => <NewTask ground="panels" />,
  lead: () => <PanelGrid>
    <Box heading="먼저 볼 일" action={<Button variant="ghost">모두 보기</Button>}>
      <List>
        <ListItem meta="정원" trailing={<DueDate dates="numbers" date="2026-12-01" today="2026-12-29" />}>늦은 일</ListItem>
        <ListItem selected meta="정원" trailing={<DueDate dates="numbers" date="2026-12-01" today="2026-12-29" />}>고른 일</ListItem>
      </List>
      {['doing', 'review', 'ask', 'blocked', 'closed'].map((s) => <StatusTag key={s} status={s} />)}
      <Tag category="2">이름</Tag><Tag>이름</Tag><Button variant="primary">하기</Button><Button>미루기</Button>
    </Box>
    <Box heading="다음">없음</Box>
  </PanelGrid>,
};
let root;
document.documentElement.dataset.theme = 'bento';
window.show = (name) => { root?.unmount(); flushSync(() => (root = createRoot(document.querySelector('#app'))).render(screens[name]())); };
/* as a page that asks for nothing */
window.unask = () => { for (const e of document.querySelectorAll('.ui-app-frame, .ui-split-view, .ui-side-nav')) for (const a of ['data-ground', 'data-look']) e.removeAttribute(a); };

const cv = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
const light = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const under = (e) => { const up = []; for (let p = e; p; p = p.parentElement) up.push(p); return up.reverse().reduce((g, p) => over(rgba(getComputedStyle(p).backgroundColor), g), [255, 255, 255, 1]); };
const ratio = (c, g) => { const [x, y] = [light(over(rgba(c), g)), light(g)].sort((a, b) => b - a); return (x + 0.05) / (y + 0.05); };
const seen = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('.ui-vh, :disabled, [aria-disabled=true], .ui-app-frame__skip');
/* what is under its least: [least, colour, the element whose ground it stands on, what it is] */
window.faint = () => {
  const all = [];
  const walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) if (n.data.trim() && seen(n.parentElement)) all.push([4.5, getComputedStyle(n.parentElement).color, n.parentElement, n.data.trim().slice(0, 12)]);
  for (const e of document.querySelectorAll('.ui-icon')) if (seen(e)) all.push([3, getComputedStyle(e).color, e.parentElement, 'sign']);
  for (const e of document.querySelectorAll('input, textarea, .ui-input, .ui-select > button')) if (seen(e) && parseFloat(getComputedStyle(e).borderTopWidth) && rgba(getComputedStyle(e).borderTopColor)[3]) all.push([3, getComputedStyle(e).borderTopColor, e.parentElement, 'edge']);
  for (const e of document.querySelectorAll('.ui-task-card__bar[data-done], .ui-schedule-bars__bar')) { const s = getComputedStyle(e, '::before'); if (seen(e) && parseFloat(s.width)) all.push([3, s.backgroundColor, e, 'bar']); }
  for (const e of document.querySelectorAll('.ui-linear-meter__fill, .ui-column-chart__part')) if (seen(e) && rgba(getComputedStyle(e).backgroundColor)[3]) all.push([3, getComputedStyle(e).backgroundColor, e.parentElement, 'bar']);
  window.counted = [all.filter((x) => x[0] === 4.5).length, all.filter((x) => x[3] === 'bar').length];
  return [...new Set(all.map(([least, c, e, what]) => [least, ratio(c, under(e)), what, e.className]).filter(([least, r]) => r < least).map(([, r, what, c]) => r.toFixed(2) + ' ' + what + ' ' + c))];
};
window.wide = () => [...document.querySelectorAll('html, .ui-app-frame__screen, .ui-split-view__body')].filter((e) => seen(e) && e.scrollWidth > e.clientWidth).map((e) => e.className || 'page');
window.dark = () => [...document.querySelectorAll('.ui-box, .ui-kanban-board__head, .ui-list__row, .ui-grouped-list__row, .ui-side-nav__item, .ui-kanban-board__lane, .ui-split-view__pane')].filter((e) => seen(e) && light(under(e)) < 0.05 && rgba(getComputedStyle(e).backgroundColor)[3] && !e.parentElement.closest('.ui-panel-grid__panels > .ui-box')).length;
/* what is chosen, in a list or the menu: its own ground, seen and not dark */
window.chosen = () => [...document.querySelectorAll(':is(.ui-list__row, .ui-grouped-list__row, .ui-side-nav__item, .ui-tab-bar__item)[aria-current]')].filter(seen).map((e) => Math.round(light(under(e)) * 100) / 100);
window.ring = () => { const e = document.activeElement, s = getComputedStyle(e); return [s.outlineStyle, ratio(s.outlineColor, under(e.parentElement))]; };
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const DARK: Record<string, number> = { overview: 1, board: 1 };
const SCREENS =
  'overview board list calendar schedule map questions buildings figures task form'.split(' ');

async function at(width: number, height: number) {
  const touch = width < 1000;
  const pg = await b.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  pg.on('pageerror', (e) => errs.push(`${width}: ${e.message}`));
  await pg.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await pg.goto('http://page.test/');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  return pg;
}

async function screens(width: number, height: number) {
  const pg = await at(width, height);
  for (const name of SCREENS) {
    await pg.evaluate(`show('${name}')`);
    await pg.evaluate('document.fonts.ready');
    await settled(pg);
    const where = `${name}, ${width}`;
    const faint = (await pg.evaluate('faint()')) as string[];
    const [words, bars] = (await pg.evaluate('counted')) as [number, number];
    const barsWanted = ['overview', 'schedule', 'board'].includes(name) ? 1 : 0;
    await ok(
      !faint.length && words > 5 && bars >= barsWanted,
      `${where}: ${words} words and ${bars} bars read ${JSON.stringify(faint)}`,
    );
    const wide = (await pg.evaluate('wide()')) as string[];
    await ok(!wide.length, `${where}: nothing runs over its side ${wide}`);
    // on a phone the lanes stand under tabs, without their heads
    const wanted = name === 'board' && width < 600 ? 0 : (DARK[name] ?? 0);
    const dark = await pg.evaluate('dark()');
    await ok(dark === wanted, `${where}: dark tiles ${dark} of ${wanted}`);
    const chosen = (await pg.evaluate('chosen()')) as number[];
    await ok(
      chosen.every((l) => l > 0.7 && l < 0.95),
      `${where}: what is chosen is grey ${chosen}`,
    );
    const asked = await pg.screenshot({ animations: 'disabled' });
    await pg.evaluate('unask()');
    await settled(pg);
    const unasked = await pg.screenshot({ animations: 'disabled' });
    await ok(asked.equals(unasked), `${where}: nothing asked for is drawn as the panels`);
  }
  await pg.close();
}

/** What a hand and the keys do in the dark tile. */
async function lead() {
  const pg = await at(1440, 900);
  await pg.evaluate(`show('lead')`);
  await settled(pg);
  const faint = async (what: string) => {
    await settled(pg);
    const found = (await pg.evaluate('faint()')) as string[];
    await ok(!found.length, `the dark tile, ${what}: all in it reads ${JSON.stringify(found)}`);
  };
  await ok((await pg.evaluate('dark()')) === 1, 'the dark tile is the first box alone');
  await faint('at rest');
  const things = pg.locator('.ui-panel-grid__panels > .ui-box:first-child button');
  const n = await things.count();
  for (let i = 0; i < n; i++) {
    await things.nth(i).hover();
    await faint(`${i} pointed at`);
    await pg.mouse.down();
    await faint(`${i} pressed`);
    await pg.mouse.up();
  }
  await pg.mouse.move(0, 899);
  // drawn anew, the keys begin at its first button and not where the mouse was
  await pg.evaluate(`show('lead')`);
  for (let i = 0; i < n; i++) {
    await pg.keyboard.press('Tab');
    await settled(pg);
    const [line, r] = (await pg.evaluate('ring()')) as [string, number];
    await ok(line !== 'none' && r >= 3, `the dark tile, ${i} by the keys: its ring ${r}`);
  }
  await ok(n > 4, `${n} things to press in the dark tile`);
  await pg.close();
}

try {
  await Promise.all([screens(1440, 900), screens(1180, 820), screens(820, 1180)]);
  await Promise.all([screens(390, 844), lead()]);
  await ok(!errs.length, `no error in the page ${errs.join(' ')}`);
} finally {
  await b.close();
}
process.exit(end() ? 0 : 1);
