// Drive the catalogue page itself and the samples of the three model topics.
// Presses through the catalogue: tree and views, search, the right panel, values, every interactive sample, the
// large template view; that layout pages are fitted together (#493), and wait for a font (#490); that no sample
// out of sight moves (#509); that cards are left out of the frame only while one moves (#528); that reduced motion
// changes neither the columns nor the colours read (#510); that a card far out of sight has no sample until it
// comes near (#541); that a screen reader is given each group of a tree inside its own row (#217).
//   node scripts/check/app-drive.ts [--size 1920x1080] [--theme dark]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SHOTS, launch } from './edge.ts';
import { page as served } from './served.ts';
import { checks, drawn, settled } from './wait.ts';

const { values: a } = parseArgs({
  options: {
    size: { type: 'string', default: '1920x1080' },
    theme: { type: 'string', default: '' },
  },
});
const [w, h] = a.size.split('x').map((x) => parseInt(x, 10)) as [number, number];
const { ok, end } = checks();

/** A browser-side function kept as text, made a real function so Playwright calls it with the element(s). */
function fn(text: string): (...args: unknown[]) => unknown {
  return new Function('...args', `return (${text})(...args);`) as (...args: unknown[]) => unknown;
}

const b = await launch();
const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
const page = await ctx.newPage();
const logs: string[] = [];
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('ERR_FILE_NOT_FOUND'))
    logs.push(`${m.type()}: ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`pageerror: ${String(e.message ?? e)}`));
// How often the layout pages have the whole document laid out again (#493): a box is read after a page's scale was
// written. Counted from before the page's own script runs.
await page.addInitScript(`(() => {
  let wrote = false; window.fittings = 0;
  const set = CSSStyleDeclaration.prototype.setProperty, box = Element.prototype.getBoundingClientRect;
  CSSStyleDeclaration.prototype.setProperty = function (name, ...to) { if (name === '--_k') wrote = true; return set.call(this, name, ...to); };
  Element.prototype.getBoundingClientRect = function () { if (wrote) { wrote = false; window.fittings++; } return box.call(this); };
})()`);
await page.goto(await served('catalog', a.theme ? `?theme=${a.theme}` : ''));
await drawn(page, false);
await page.evaluate("localStorage.removeItem('ui-system.overrides')");
await page.reload();
await drawn(page);
const fittings = await page.evaluate<number>('window.fittings');
const cell = (i: string) => page.locator(`.cell[data-id="${i}"]`);
const stage = (i: string) => page.locator(`.cell[data-id="${i}"] .cell__stage`);
const vis = (sel: string) => page.locator(sel).first().isVisible();

// ---- the page ----
await ok(
  async () => (await page.locator('.cell[data-id]:visible').count()) > 30,
  'all cells are drawn',
);
await ok(
  fittings > 0 && fittings <= 20,
  `the layout pages are fitted all together, not one by one (${fittings} times for all of them)`,
);
// ---- at rest only what is in sight moves (#509): one endless movement, wherever it is, keeps the whole page at work ----
interface Moving {
  /** The cards with an endless movement, and those of them where it runs. */
  all: string[];
  runs: string[];
  /** Those that run and are out of sight. */
  unseen: string[];
}
const moving = () =>
  page.evaluate<Moving>(`(() => {
    const said = { all: [], runs: [], unseen: [] };
    const seen = document.querySelector('#canvas').getBoundingClientRect();
    for (const a of document.getAnimations()) {
      const c = a.effect?.getTiming().iterations === Infinity && a.effect.target.closest('#sheet .cell');
      if (!c) continue;
      const r = c.getBoundingClientRect();
      said.all.push(c.dataset.id);
      if (a.playState !== 'running') continue;
      said.runs.push(c.dataset.id);
      if (r.bottom < seen.top || r.top > seen.bottom) said.unseen.push(c.dataset.id);
    }
    return said;
  })()`);
/** The spinner's card and no card out of sight: it is there, and moves or stands still as asked. */
const spins = async (runs: boolean) => {
  const now = await moving();
  return now.all.includes('spinner') && now.runs.includes('spinner') === runs && !now.unseen.length;
};
await ok(() => spins(false), 'at rest no sample out of sight moves');
await stage('spinner').evaluate((el) => el.scrollIntoView({ block: 'center' }));
await ok(() => spins(true), 'a sample scrolled into sight moves, and those out of sight do not');
await page.fill('#q', '버튼');
await ok(async () => !(await cell('spinner').isVisible()), 'a search takes the spinner away');
await page.fill('#q', '');
await page.locator('#canvas').evaluate((el) => el.scrollTo(0, 0));
await ok(() => spins(false), 'shown again out of sight, it stands still');

// ---- while a sample moves in sight the cards out of sight are left out of the frame (#528), and at rest none is; no
// card changes its place for it, nor does the scroll ----
const small = await ctx.newPage();
await small.setViewportSize({ width: 1100, height: 900 }); // one column of cards
await small.goto(page.url());
await drawn(small);
const cards = () =>
  small.evaluate<{ out: number; places: string; at: number }>(`(() => {
    const all = [...document.querySelectorAll('#sheet .cell')];
    return {
      out: all.filter((c) => !c.firstElementChild.checkVisibility({ contentVisibilityAuto: true })).length,
      places: all.map((c) => [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight].join()).join(' '),
      at: document.querySelector('#canvas').scrollTop,
    };
  })()`);
const scroll = (to: string) =>
  small.evaluate<number>(`(() => {
    const canvas = document.querySelector('#canvas');
    ${to};
    return canvas.scrollTop;
  })()`);
await small.waitForTimeout(1000); // it is looked at 300 ms after the last change
const still = await cards();
await ok(still.out === 0, `at rest no card is left out of the frame (${still.out})`);
const at = await scroll(`document.getElementById('spinner').scrollIntoView({ block: 'center' })`);
await ok(
  async () => (await cards()).out > 300,
  'while a sample moves in sight the cards out of sight are left out of the frame',
);
const moves = await cards();
await scroll('canvas.scrollTo(0, 0)');
await ok(async () => (await cards()).out === 0, 'none is any more when it is scrolled away');
await ok(
  still.places === moves.places && still.places === (await cards()).places && moves.at === at,
  'no card changes its place or size at either switch, and the scroll stays',
);
await small.close();

// ---- a card far out of sight has no sample until it comes near (#541); `drawn` fills them all, so it is not used here
const lazy = await ctx.newPage();
await lazy.goto(page.url());
await lazy.waitForSelector('.cell');
interface Bare {
  /** The cards without a sample, and those of them in sight. */
  all: string[];
  seen: string[];
  places: string[];
}
const bare = () =>
  lazy.evaluate<Bare>(`(() => {
    const view = document.querySelector('#canvas').getBoundingClientRect();
    const cards = [...document.querySelectorAll('#sheet .cell[data-id]')];
    const all = cards.filter((c) => !c.querySelector('.cell__stage').firstChild);
    const seen = all.filter((c) => {
      const r = c.getBoundingClientRect();
      return r.height && r.bottom > view.top && r.top < view.bottom;
    });
    return {
      all: all.map((c) => c.dataset.id),
      seen: seen.map((c) => c.dataset.id),
      places: cards.map((c) => [c.dataset.id, c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight].join()),
    };
  })()`);
await ok(async () => {
  const now = await bare();
  return now.all.length > 200 && !now.seen.length;
}, 'cards far out of sight have no sample yet, and none in sight is without');
const first = await bare();
const far = first.all.at(-1)!;
await lazy.evaluate(`UI.goto('${far}')`);
await ok(async () => {
  const now = await bare();
  return !now.all.includes(far) && !now.seen.length;
}, `a part gone to from elsewhere has its sample (${far})`);
await lazy.fill('#q', '표');
await ok(async () => {
  const now = await bare();
  return now.all.length > 0 && !now.seen.length;
}, 'so have the cards a search brings together');
await lazy.fill('#q', '');
await lazy.emulateMedia({ media: 'print' });
const unseen = await lazy.evaluate<string[]>(`(() => {
  dispatchEvent(new Event('beforeprint'));
  const sheet = document.getElementById('sheet');
  const begun = sheet
    .getAnimations({ subtree: true })
    .filter((a) => a.effect.getTiming().iterations !== Infinity && a.playState !== 'finished')
    .map((a) => a.effect.target);
  const later = [...sheet.querySelectorAll('.ui-scroll-reveal__item')].filter((x) => getComputedStyle(x).opacity !== '1');
  return [...new Set([...begun, ...later].map((x) => x.closest('.cell').dataset.id))];
})()`);
await lazy.emulateMedia({ media: null });
await ok(async () => !(await bare()).all.length, 'for print every card has its sample');
await ok(
  !unseen.length,
  `and each stands on paper as its movement ends${unseen.length ? `: not ${unseen.join(', ')}` : ''}`,
);
await ok(
  async () => (await bare()).places.join() === first.places.join(),
  'no card changes its place or size when the samples come',
);
// no drawing's card is narrower than a column of cards, also where the page has one column for a wide one (#535)
for (const width of [390, 1100]) {
  await lazy.setViewportSize({ width, height: 900 });
  await lazy.reload();
  await drawn(lazy);
  const [column, ...narrow] = await lazy.evaluate<string[]>(`(() => {
    const wide = (c) => c.getBoundingClientRect().width;
    const column = Math.min(...[...document.querySelectorAll('#sheet .cell[data-system="ui"]')].map(wide));
    return [column, ...[...document.querySelectorAll('#sheet .cell[data-system="drawing"]')]
      .filter((c) => wide(c) < column - 1).map((c) => c.dataset.id + ' ' + Math.round(wide(c)))].map(String);
  })()`);
  await ok(
    Number(column) > 200 && !narrow.length,
    `at ${width} no drawing's card is narrower than a column, ${column}px (${narrow.join(', ') || 'none'})`,
  );
}
await lazy.close();

// ---- reduced motion (#510): ui.css gives every element a transition of 1 ms, and what the page measures right after a
// change must not be what was there before it ----
const measured = (p: typeof page) =>
  p.evaluate<string>(`JSON.stringify({
    columns: ['side', 'insp'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().width)),
    colours: [...document.querySelectorAll('#values .trow[data-type="color"] .trow__v')].map((x) => x.value),
  })`);
const calm = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
await calm.goto(page.url());
await drawn(calm, false);
const [usual, reduced] = [await measured(page), await measured(calm)];
await ok(
  usual === reduced && new Set(JSON.parse(usual).colours).size > 10,
  `with reduced motion the columns are as wide and the colours read the same${usual === reduced ? '' : `: ${reduced.slice(0, 120)} for ${usual.slice(0, 120)}`}`,
);
// counted, not timed: on a dark page these held every value read after them, 20 seconds in all
const started = await calm.evaluate<number>(`(() => {
  document.querySelector('#themes [role=menuitemradio][aria-checked=false]').click();
  return document.getAnimations().filter((a) => a instanceof CSSTransition).length;
})()`);
await ok(
  (await calm.evaluate('document.documentElement.dataset.theme')) !== (a.theme || 'default') &&
    started < 100,
  `with reduced motion another theme starts no transition on every element (${started})`,
);
await calm.close();
// the tree starts fully closed: only the top rows (전체, the systems, 색·글자·간격) show
await ok(
  async () =>
    (await page.locator('[data-sys-toggle="ui"]').isVisible()) &&
    (await page.locator('[data-sys-toggle="ui"]').getAttribute('aria-expanded')) === 'false',
  'the tree starts closed: the UI system is a closed row',
);
await ok(
  async () =>
    !(await page.locator('[data-system="ui"] [data-group-toggle="parts"]').isVisible()) &&
    !(await page.locator('.tree__row[data-topic="basics"]').isVisible()),
  'no group or topic shows at first',
);
await ok(
  async () => await page.locator('.tree__row[data-topic="values"]').isVisible(),
  'the values row is a top row',
);
/* what a screen reader is given: each group shown inside the branch it belongs to, a level deeper */
const cdp = await page.context().newCDPSession(page);
const groupsOf = async (css: string) => {
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: css });
  const { nodes } = await cdp.send('Accessibility.queryAXTree', { nodeId, role: 'group' });
  const all = new Map(
    (await cdp.send('Accessibility.getFullAXTree')).nodes.map((n) => [n.nodeId, n]),
  );
  const inside = nodes.filter((n) => {
    let up = all.get(all.get(n.nodeId)?.parentId ?? '');
    while (up?.ignored) up = all.get(up.parentId ?? '');
    return up?.role?.value === 'treeitem';
  });
  return [nodes.filter((n) => !n.ignored).length, inside.length];
};
const eachInside = async (css: string) => {
  const [groups, inside] = await groupsOf(css);
  await ok(
    groups! > 0 && inside === groups,
    `${css}: a screen reader finds each group inside its own row (${inside} of ${groups})`,
  );
};
// the catalogue's tree: levels a system 1, a group 2, a topic 3, an element 4; the shared keys of a tree
await ok(
  async () =>
    (await page.locator('[data-sys-toggle="ui"]').getAttribute('aria-level')) === '1' &&
    (await page.locator('[data-group-toggle="parts"]').first().getAttribute('aria-level')) ===
      '2' &&
    (await page.locator('.tree__row[data-topic="form"]').getAttribute('aria-level')) === '3' &&
    (await page.locator('.tree__row[data-leaf="switch"]').getAttribute('aria-level')) === '4',
  'the catalogue tree: each row says its level',
);
const treeAt = async () =>
  String(
    await page.evaluate(
      "(() => { const a = document.activeElement; return a?.closest('#tree') ? (a.dataset.topic || a.dataset.sysToggle || a.dataset.groupToggle || a.dataset.leaf || '?') : ''; })()",
    ),
  );
await page.locator('.tree__row[data-topic="all"]').focus();
const treeSteps: [string, string, string?][] = [
  ['ArrowDown', 'ui'],
  ['ArrowRight', 'ui', 'open'],
  ['ArrowRight', 'parts'],
  ['ArrowLeft', 'ui'],
  ['ArrowLeft', 'ui', 'closed'],
  ['End', 'values'],
  ['Home', 'all'],
  // a Korean initial: as macOS sends it (ㅅ), and as Windows does from the key it sits on (E for ㄷ)
  ['ㅅ', 'values'],
  ['e', 'drawing'],
];
const treeBad: string[] = [];
for (const [key, want, ui] of treeSteps) {
  // a Korean letter is not a key of the test keyboard: send its keydown as macOS's Korean input does
  if (/^[ㄱ-ㅎ]$/.test(key))
    await page.evaluate(
      `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true, cancelable: true }))`,
    );
  else await page.keyboard.press(key);
  await settled(page);
  const got = await treeAt();
  const exp = await page.locator('[data-sys-toggle="ui"]').getAttribute('aria-expanded');
  if (got !== want || (ui && exp !== String(ui === 'open'))) treeBad.push(`${key}: ${got}/${exp}`);
}
await ok(
  treeBad.length === 0,
  'the catalogue tree: arrows, home, end and a first letter move, open and close ' +
    treeBad.join(' '),
);
await page.locator('.tree__row[data-topic="all"]').focus();
await page.click('[data-sys-toggle="ui"]');
await settled(page);
await ok(
  async () =>
    (await page.locator('[data-system="ui"] [data-group-toggle="parts"]').isVisible()) &&
    !(await page.locator('.tree__row[data-topic="basics"]').isVisible()),
  'opening a system shows its groups, still closed',
);
await page.click('[data-system="ui"] [data-group-toggle="parts"]');
await settled(page);
await ok(
  async () =>
    (await page.locator('.tree__row[data-topic="form"]').isVisible()) &&
    !(await page.locator('.tree__row[data-leaf="switch"]').isVisible()),
  'opening a group shows its topics, still closed',
);
await page.click('.tree__row[data-topic="form"]');
await settled(page);
await ok(
  async () =>
    (await page.locator('.cell[data-id]:visible').count()) ===
    Number(await page.locator('.tree__row[data-topic="form"] > i > [aria-hidden]').textContent()),
  'a topic in the tree shows only its cells',
);
await ok(
  async () =>
    /treeitem "[^"]+ \d+개"/.test(
      await page.locator('.tree__row[data-topic="form"]').ariaSnapshot(),
    ),
  'a tree row reads its count with its words',
);
await ok(
  async () =>
    (await page.locator('.tree__row[data-topic="form"]').getAttribute('aria-current')) !== null,
  'the topic is marked current',
);
// the current topic stays open: left goes up to its group; right goes into its elements
await page.locator('.tree__row[data-topic="form"]').focus();
await page.keyboard.press('ArrowLeft');
const upTo = await treeAt();
const stillOpen = await page.locator('.tree__row[data-topic="form"]').getAttribute('aria-expanded');
await page.locator('.tree__row[data-topic="form"]').focus();
await page.keyboard.press('ArrowRight');
await ok(
  async () =>
    upTo === 'parts' &&
    stillOpen === 'true' &&
    (await page.evaluate("document.activeElement?.getAttribute('aria-level')")) === '4' &&
    (await page.locator('#tree .tree__row[tabindex="0"]').count()) === 1,
  `the catalogue tree: left on the current topic goes up, right goes into its elements (${upTo}, ${stillOpen})`,
);
await ok(
  async () =>
    (await page.locator('.tree__row[data-topic="form"]').getAttribute('aria-posinset')) !== null &&
    (await page.locator('[data-sys-toggle="ui"]').getAttribute('aria-posinset')) === '2' &&
    (await page.locator('.tree__row[data-topic="all"]').getAttribute('aria-posinset')) === '1',
  'the catalogue tree: each row says its place among its siblings',
);
await eachInside('#tree');
await page.click('.tree__row[data-leaf="switch"]');
await settled(page);
await ok(
  async () => ((await cell('switch').getAttribute('class')) ?? '').includes('is-sel'),
  'a leaf selects its cell',
);
await ok(
  async () => (await page.innerText('#props .insp__id h2')).includes('스위치'),
  'the detail shows the element',
);
await page.click('.tree__row[data-topic="all"]');
await settled(page);
await page.fill('#q', '밑에서 올라오는');
await settled(page);
const shownIds = (await page
  .locator('.cell[data-id]:visible')
  .evaluateAll(fn('els => els.map(e => e.dataset.id)'))) as string[];
await ok(
  shownIds.includes('bottom-sheet') && shownIds.length < 12,
  `search by appearance finds the bottom sheet (${shownIds.length} shown)`,
);
await page.fill('#q', '');
await settled(page);
await page.keyboard.press('Escape');
// a link to an element opens only the path to it
await page.goto(await served('catalog', '?visit=link#open=bottom-sheet'));
await drawn(page, false);
await ok(
  async () => await page.locator('.tree__row[data-leaf="bottom-sheet"]').isVisible(),
  'a link opens the path to its element',
);
await ok(
  async () =>
    !(await page.locator('.tree__row[data-topic="basics"]').isVisible()) ||
    (await page.locator('.tree__node[data-node="basics"] .tree__kids').isHidden()),
  'and no other topic opens',
);
await ok(
  async () =>
    !(await page.locator('[data-system="ui"] [data-group-toggle="terms"]').isVisible()) ||
    (await page
      .locator('[data-system="ui"] [data-group-toggle="terms"]')
      .getAttribute('aria-expanded')) === 'false',
  'nor another group',
);
await page.goto(await served('catalog', a.theme ? `?theme=${a.theme}` : '?visit=new'));
await drawn(page);
await ok(
  async () => !(await page.locator('[data-system="ui"] [data-group-toggle="parts"]').isVisible()),
  'a new visit starts closed again (nothing is remembered)',
);
await page.click('[data-sys-toggle="ui"]');
await page.click('[data-system="ui"] [data-group-toggle="parts"]');
await settled(page);
await page.click('.cell[data-id="button"] .cell__pick');
await settled(page);
await ok(
  async () => (await page.innerText('#props .insp__id h2')).includes('버튼'),
  'pressing a cell fills the detail',
);
await page.selectOption('#insp select[data-prop="variant"]', 'danger');
await settled(page);
await ok(
  async () => (await page.locator('#pv .ui-button[data-variant="danger"]').count()) === 1,
  'and the preview',
);
await page.click('#insp [data-prop="size"] [data-value="s"]');
await settled(page);
await ok(
  async () => (await page.locator('#pv .ui-button[data-size="s"]').count()) === 1,
  'a segmented property works',
);
await ok(
  async () => (await page.locator('#allv, .cell__plus, [data-more]').count()) === 0,
  'no all-variants panel: variants are seen by changing properties',
);
await page.click('#views [data-value="list"]');
await settled(page);
await ok(
  async () => (await vis('#dict .dict__t')) && !(await vis('#sheet')),
  'the list view replaces the cells',
);
await page.click('#dict tr[data-row="toast"]');
await settled(page);
await ok(
  async () => (await page.innerText('#props .insp__id h2')).includes('토스트'),
  'a row of the list selects',
);
await page.click('#views [data-value="cells"]');
await settled(page);
await page.click('#sideBtn');
await ok(async () => !(await vis('#side')), 'the left panel hides');
await page.click('#sideBtn');
await page.click('#inspBtn');
await ok(async () => !(await vis('#insp')), 'the right panel hides');
await page.click('#inspBtn');
const other = a.theme === 'dark' ? 'default' : 'dark';
await page.click('#themeBtn');
await page.click(`#themes [data-value="${other}"]`);
await settled(page);
await ok(
  async () => (await page.evaluate('document.documentElement.dataset.theme')) === other,
  'the theme menu switches the theme',
);
const g1 = await page.evaluate('getComputedStyle(document.body).backgroundColor');
await page.click('#themeBtn');
await page.click(`#themes [data-value="${a.theme || 'default'}"]`);
await settled(page);
await ok(
  async () => g1 !== (await page.evaluate('getComputedStyle(document.body).backgroundColor')),
  'and the ground really changes',
);

// ---- the tree folds; the element's own sliders ----
await page.click('[data-system="ui"] [data-group-toggle="parts"] svg', { force: true });
await settled(page);
await ok(
  async () => !(await page.locator('.tree__row[data-topic="basics"]').isVisible()),
  'a group of the tree folds',
);
await page.click('[data-system="ui"] [data-group-toggle="parts"] svg', { force: true });
await settled(page);
await ok(
  async () => await page.locator('.tree__row[data-topic="basics"]').isVisible(),
  'and opens again',
);

// ---- every level of the tree is a view: a system, a group, a topic ----
const shown = (sel = '') => page.locator(`.cell[data-id]:not([hidden])${sel}`).count();
const nUi: number = await page.evaluate(
  "[...UI.items.values()].filter(i => (i.system || 'ui') === 'ui').length",
);
const nDr: number = await page.evaluate(
  "[...UI.items.values()].filter(i => i.system === 'drawing').length",
);
await page.click('[data-sys-toggle="ui"] > span');
await settled(page);
await ok(
  async () => (await shown()) === nUi && (await shown('[data-system="ui"]')) === nUi,
  `pressing UI 시스템 shows all its ${nUi} elements`,
);
await ok(
  async () => (await page.innerText('#crumb')).includes('UI 시스템'),
  'and the breadcrumb names the system',
);
await ok(
  async () =>
    (await page.evaluate("getComputedStyle(document.querySelector('.frame__label')).position")) ===
    'sticky',
  'topic headings stay at the top while scrolling',
);
await page.evaluate("UI.goto('button')");
await settled(page);
await page.click('[data-sys-toggle="drawing"] > span');
await settled(page);
await ok(
  async () => (await shown()) === nDr && (await shown('[data-system="drawing"]')) === nDr,
  `pressing 도면 시스템 shows all its ${nDr} marks`,
);
const level = async () =>
  (await page.locator('#props .insp__level').count())
    ? await page.innerText('#props .insp__level')
    : '';
await ok(
  async () =>
    (await page.locator('#props .insp__id').count()) === 0 &&
    (await level()).includes('도면 시스템') &&
    (await level()).includes(String(nDr)) &&
    (await page.locator('#sheet .is-sel').count()) === 0,
  'the panel drops an element from outside the view and names the system with its count',
);
await page.screenshot({
  path: path.join(SHOTS, `panel_level_${w}${a.theme ? '_' + a.theme : ''}.png`),
});
await page.click('[data-system="drawing"] [data-group-toggle="parts"] .tree__n');
await settled(page);
await ok(
  async () => (await shown()) === nDr && (await page.innerText('#crumb')).includes('부품'),
  'pressing a group shows everything in that group',
);
await ok(
  async () => (await level()).includes('부품') && (await level()).includes(String(nDr)),
  'the panel names the group with its count',
);
await page.click('.cell[data-id="north-arrow"] .cell__pick');
await settled(page);
await page.click('.tree__row[data-topic="orient"]');
await settled(page);
await ok(
  async () => (await page.innerText('#props .insp__id h2')).includes('방위표'),
  'a view that holds the selected element keeps it',
);
await page.click('[data-sys-toggle="ui"] > span');
await settled(page);
await ok(
  async () =>
    (await page.locator('#props .insp__id').count()) === 0 &&
    (await level()).includes('UI 시스템') &&
    (await level()).includes(String(nUi)),
  'pressing another system drops it again',
);
await page.click('.tree__row[data-topic="form"]');
await settled(page);
await ok(
  async () =>
    (await page.locator('#props .insp__id').count()) === 0 &&
    (await level()).includes(String(await shown())),
  'a topic shows its name and count when nothing in it is selected',
);
await page.click('[data-sys-toggle="drawing"] > span');
await settled(page);
await page.click('[data-system="drawing"] [data-group-toggle="parts"] .tree__n');
await settled(page);
const before = await page.evaluate('location.hash');
await page.click('[data-sys-toggle="drawing"] svg', { force: true });
await settled(page);
await ok(
  async () =>
    (await page.evaluate('location.hash')) === before &&
    (await page.locator('[data-sys-toggle="drawing"]').getAttribute('aria-expanded')) === 'false',
  'the chevron only folds; the view stays',
);
await page.click('[data-sys-toggle="drawing"] svg', { force: true });
await settled(page);
// ---- the layout system: its count, and a template opened large ----
const nLay: number = await page.evaluate(
  "[...UI.items.values()].filter(i => i.system === 'layout').length",
);
await page.click('[data-sys-toggle="layout"] > span');
await settled(page);
await ok(
  async () =>
    nLay > 0 && (await shown()) === nLay && (await shown('[data-system="layout"]')) === nLay,
  `pressing 레이아웃 시스템 shows all its ${nLay} elements`,
);
await ok(
  async () => (await level()).includes('레이아웃 시스템') && (await level()).includes(String(nLay)),
  'and the panel names it with its count',
);
await ok(
  async () =>
    await page.evaluate(
      "[...document.querySelectorAll('.cell[data-system=layout]:not([hidden]) .layout-stage > .layout-page')].slice(0, 6).every(p => parseFloat(p.style.getPropertyValue('--_k')) > 0)",
    ),
  'its pages are fitted to their cells',
);
const tpl = page.locator('.cell[data-id="template-plan-key"]');
await tpl.scrollIntoViewIfNeeded();
await tpl.locator('[data-big]').click();
await settled(page);
const big = page.locator('dialog#big');
await ok(
  async () => (await big.isVisible()) && (await big.locator('.layout-page').count()) === 1,
  'a template cell opens large',
);
const frame = () => big.locator('.layout-page').getAttribute('data-frame');
const was = await frame();
await big.locator('#bigFrame [data-value="wide"]').click();
await settled(page);
await ok(
  async () => was === 'a3' && (await frame()) === 'wide',
  "the frame switch changes the page's frame",
);
await big.locator('[data-big-show="grid"]').click();
await settled(page);
await ok(
  async () =>
    ((await big.locator('.layout-page').getAttribute('data-show')) || '').includes('grid'),
  'the grid switch draws the columns',
);
await big.locator('[data-big-show="slots"]').click();
await settled(page);
await ok(
  async () => (await big.locator('.layout-overlay__slot').count()) > 0,
  'the slots switch names the slots',
);
await page.screenshot({
  path: path.join(SHOTS, `layout_big_${w}${a.theme ? '_' + a.theme : ''}.png`),
});
await page.keyboard.press('Escape');
await settled(page);
await ok(
  async () =>
    !(await big.isVisible()) &&
    !((await page.evaluate('location.hash')) as string).includes('big='),
  'Escape closes the large view',
);
// ---- a font on its way as WebKit can tell it (#490): `ready` is fulfilled already, the status stays "loading", and the
// face itself says "error". This browser never does, so it is played here. A page that asks for the status over and over
// without a turn in between is let go after MOST times: the fault is seen, and the check does not hang on it.
const MOST = 100;
const late = await page.evaluate<{ asked: number; early: boolean }>(`(async () => {
  const play = (on, name, get) => {
    const own = Object.getOwnPropertyDescriptor(on.prototype, name);
    Object.defineProperty(on.prototype, name, { configurable: true, get() { return get(own.get.call(this), this); } });
    return () => Object.defineProperty(on.prototype, name, own);
  };
  let asked = 0;
  const unused = Object.getOwnPropertyDescriptor(FontFace.prototype, 'status').get;
  const arrival = new Promise((done) => (window.fontArrives = done));
  const fulfilled = Promise.resolve(document.fonts);
  const back = [
    play(FontFaceSet, 'status', () => (++asked > ${MOST} ? 'loaded' : 'loading')),
    play(FontFaceSet, 'ready', () => fulfilled),
    play(FontFace, 'status', (now) => (now === 'unloaded' ? now : 'error')),
    play(FontFace, 'loaded', (own, face) => (unused.call(face) === 'unloaded' ? own : arrival)),
  ];
  arrival.then(() => back.forEach((undo) => undo()));
  const old = document.querySelector('.cell[data-id="template-flow"] .layout-stage'), fresh = old.cloneNode(true);
  fresh.querySelector('[data-mounted]').removeAttribute('data-mounted');
  old.replaceWith(fresh);
  UI.lay.watch(fresh.parentElement);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  return { asked, early: !!fresh.querySelector('[data-mounted]') };
})()`);
await ok(
  late.asked > 0 && late.asked <= MOST && !late.early,
  `a layout page waits for a font on its way and leaves the page its turns (status asked ${late.asked} times)`,
);
await page.evaluate('window.fontArrives()');
await ok(
  () =>
    page.evaluate(
      `!!document.querySelector('.cell[data-id="template-flow"] .layout-stage [data-mounted]')`,
    ),
  'and is set up once the font is in',
);
await page.click('.tree__row[data-topic="all"]');
await settled(page);
await ok(async () => (await shown()) === nUi + nDr + nLay, '전체 shows every system together');
await page.click('.cell[data-id="button"] .cell__pick');
await settled(page);
const radius =
  "getComputedStyle(document.querySelector('.cell[data-id=button] .ui-button')).borderRadius";
const own = page.locator('#props .scrub[data-path="radius/s"]');
await ok(
  async () => (await own.count()) === 1,
  'the pressed element shows the values it follows as sliders',
);
await own
  .locator('input[type=range]')
  .evaluate(fn("e => { e.value = 12; e.dispatchEvent(new Event('input', { bubbles: true })); }"));
await settled(page);
await ok(
  async () =>
    (await page.evaluate(radius)) === '12px' &&
    (await own.locator('[data-kind=num]').inputValue()) === '12',
  'dragging a slider re-draws the part and shows the number',
);
const box = await own.locator('input[type=range]').boundingBox();
if (!box) throw new Error('the slider has no box');
await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
await settled(page);
await ok(
  async () => (await page.evaluate(radius)) === '6px',
  'a press on the track sets the value there (a quarter of 0 to 24)',
);

// ---- values ----
await page.click('.tree__row[data-topic="values"]');
await settled(page);
const row = page.locator('#values .trow[data-path="radius/s"]');
await ok(
  async () => (await row.locator('[data-kind=num]').inputValue()) === '6',
  'the same value under the values tab follows',
);
await row.locator('[data-kind=num]').fill('0');
await settled(page);
await ok(
  async () =>
    (await page.evaluate(
      "getComputedStyle(document.querySelector('.cell[data-id=button] .ui-button')).borderRadius",
    )) === '0px',
  'editing a role re-draws the parts',
);
// the rail shows the digits; what is read is the button's name with the count's words
const railShown = () =>
  page.evaluate("document.querySelector('#railCount [aria-hidden]')?.textContent ?? ''");
await ok(
  async () => (await railShown()) === '1' && (await row.getAttribute('data-changed')) === 'true',
  'the change is counted',
);
await ok(
  async () =>
    (await page.locator('.rail__b[data-pane-go="changes"]').ariaSnapshot()).includes('"변경 1개"'),
  'the count is read with its words',
);
await page.click('.rail__b[data-pane-go="changes"]');
await ok(
  async () =>
    (await page.evaluate("document.querySelector('#chCount .ui-vh')?.textContent")) === ' 1개' &&
    (await page.evaluate("document.querySelector('#chCount [aria-hidden]')?.textContent")) === '1',
  'the changes pane head shows its count and reads it with its words',
);
await settled(page);
await ok(
  async () => (await page.locator('#changes .chg').count()) === 1,
  'and listed under changes',
);
await page.fill('#themeName', 'test-theme');
const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-export="css"]')]);
const css = fs.readFileSync(await d.path(), 'utf-8');
await ok(
  css.includes('data-theme="test-theme"') && css.includes('--radius-s: 0px'),
  'the theme file holds the change',
);
await page.reload();
await drawn(page);
await ok(async () => (await railShown()) === '1', 'a change survives a reload');
await page.click('.rail__b[data-pane-go="changes"]');
await page.click('[data-revert]');
await settled(page);
await page.click('.rail__b[data-pane-go="tree"]');
await page.click('.tree__row[data-topic="values"]');
await settled(page);
const ink = page.locator('#values .trow[data-path="color/cta"] [data-kind=hex]');
await ink.fill('#224488');
await settled(page);
await ok(
  async () =>
    (await page.evaluate(
      "getComputedStyle(document.querySelector('.cell[data-id=button] .ui-button[data-variant=primary]')).backgroundColor",
    )) === 'rgb(34, 68, 136)',
  'typing a colour re-draws the parts',
);
await page.click('.rail__b[data-pane-go="changes"]');
await page.click('[data-reset]');
await settled(page);
await ok(
  async () =>
    (await page.evaluate("document.querySelector('#railCount').textContent")) === '' &&
    /button "변경"( \[pressed\])?$/m.test(
      await page.locator('.rail__b[data-pane-go="changes"]').ariaSnapshot(),
    ) &&
    (await page.evaluate(
      "getComputedStyle(document.querySelector('.cell[data-id=button] .ui-button')).borderRadius",
    )) === '4px',
  'reverting restores the value',
);
await page.click('.rail__b[data-pane-go="tree"]');
await page.keyboard.press('/');
await ok(
  async () => (await page.evaluate('document.activeElement.id')) === 'q',
  'the slash key goes to search',
);
await page.keyboard.press('Escape');
await page.locator('body').click({ position: { x: 900, y: 5 } });

// ---- samples: basics ----
await stage('card').locator('.ui-card__action > .ui-button').click();
await ok(
  async () =>
    (await stage('card').locator('.ui-card__action > .ui-button').getAttribute('aria-pressed')) ===
    'true',
  'card: the bookmark toggles',
);
await stage('list').locator('.ui-list__row').nth(2).click();
await ok(
  async () => (await stage('list').locator('.ui-list__row[aria-current]').count()) === 1,
  'list: a row becomes current',
);
await stage('table').locator('th button').nth(1).click();
await ok(
  async () => (await stage('table').locator('tbody tr td').first().innerText()) === '모형',
  'table: a header sorts',
);
await stage('accordion').locator('summary').nth(1).click();
await settled(page);
await ok(
  async () =>
    (await stage('accordion').locator('details[open]').count()) === 1 &&
    (await stage('accordion').locator('details').nth(1).getAttribute('open')) !== null,
  'accordion: one opens, the other closes',
);
const c = stage('chip').locator('.ui-chip[data-type="filter"]').nth(1);
await c.click();
await ok(
  async () => (await c.getAttribute('aria-pressed')) === 'true',
  'chip: a filter chip toggles',
);
await stage('chip').locator('.ui-chip__remove').click();
await ok(
  async () => await stage('chip').locator('.ui-chip[data-type="add"]').isVisible(),
  'chip: the cross removes and offers to add back',
);

// ---- samples: form ----
await cell('text-field').scrollIntoViewIfNeeded();
await stage('text-area').locator('textarea').fill('가나다');
await ok(
  async () => (await stage('text-area').innerText()).includes('3'),
  'text area: the count follows',
);
await stage('checkbox').locator('label').nth(2).click();
await settled(page);
await ok(
  async () =>
    await stage('checkbox')
      .locator('input')
      .first()
      .evaluate(fn('e => e.checked && !e.indeterminate')),
  'checkbox: all children ticks the parent',
);
await stage('radio').locator('label').nth(1).click();
await ok(
  async () => (await stage('radio').locator('input:checked').count()) === 1,
  'radio: one of the group',
);
const sw = stage('switch').locator('input').nth(1);
await stage('switch').locator('label').nth(1).click();
await ok(async () => await sw.isChecked(), 'switch: turns on');
await stage('segmented-control').locator('[role="radio"]').nth(1).click();
await ok(
  async () =>
    (await stage('segmented-control')
      .locator('[role="radio"]')
      .nth(1)
      .getAttribute('aria-checked')) === 'true',
  'segmented control: picks one',
);
await stage('slider').locator('input').fill('70');
await settled(page);
await ok(
  async () => (await stage('slider').innerText()).includes('70'),
  'slider: the number follows',
);
await stage('number-stepper').locator('button').last().click();
await ok(
  async () => (await stage('number-stepper').locator('input').inputValue()) === '3',
  'number stepper: plus adds one',
);
await stage('select').locator('select, button').first().click();
await settled(page);
await page.keyboard.press('Escape');

// ---- samples: a required consent row stays on, whatever is pressed ----
await cell('consent-list').scrollIntoViewIfNeeded();
const consent = stage('consent-list');
const need = consent.locator('.ui-consent-list__item[data-required] input');
// force: the row says aria-disabled, which Playwright would wait on
await consent
  .locator('.ui-consent-list__item[data-required] .ui-consent-list__title')
  .click({ force: true });
await need.focus();
await page.keyboard.press('Space');
await consent.locator('.ui-consent-list__all').click();
await consent.locator('.ui-consent-list__all').click();
await settled(page);
await ok(async () => await need.isChecked(), 'consent list: a required row cannot be unticked');
await ok(
  async () =>
    await consent
      .locator('.ui-consent-list__all input')
      .evaluate(fn('e => !e.checked && e.indeterminate')),
  'consent list: clearing all keeps the required row, so allow-all shows some',
);

// ---- samples: the tree view is one Tab stop; the arrow keys move, open and close ----
await cell('tree-view').scrollIntoViewIfNeeded();
const tv = stage('tree-view').locator('.ui-tree-view');
const tvAt = async () =>
  String(
    await page.evaluate(
      "document.activeElement?.closest('.ui-tree-view') ? document.activeElement.querySelector('.ui-tree-view__name')?.textContent : ''",
    ),
  );
const tvRow = (name: string) =>
  tv.locator('.ui-tree-view__row', { has: page.locator(`.ui-tree-view__name:text-is("${name}")`) });
const tvStops = () => tv.locator('.ui-tree-view__row[tabindex="0"]').count();
await ok(
  async () =>
    (await tv.getAttribute('aria-label')) === '파일' &&
    (await tvStops()) === 1 &&
    (await tv.locator('[role=treeitem][aria-level="2"]').count()) > 0,
  'tree view: a named tree of treeitems with their levels, one Tab stop',
);
await eachInside('[data-ui="tree-view"]');
await tv.locator('.ui-tree-view__row[tabindex="0"]').focus();
const tvKeys: [string, string, string][] = [];
const tvSteps: [string, string][] = [
  ['ArrowDown', '평면도'],
  ['ArrowRight', '평면도'],
  ['ArrowRight', '1층 평면도'],
  ['ArrowLeft', '평면도'],
  ['ArrowLeft', '평면도'],
  ['End', '모형'],
  ['Home', '도면'],
  ['End', '모형'],
];
for (const [key, want] of tvSteps) {
  await page.keyboard.press(key);
  tvKeys.push([key, want, await tvAt()]);
}
await ok(
  async () =>
    tvKeys.every(([, want, got]) => want === got) &&
    (await tvRow('평면도').getAttribute('aria-expanded')) === 'false',
  'tree view: down, right, left, home and end move, open and close ' +
    tvKeys
      .filter(([, w, g]) => w !== g)
      .map(([k, w, g]) => `(${k}: ${g} not ${w})`)
      .join(' '),
);
// a first letter goes round the rows shown (도면, 평면도, 단면도, 모형), from 모형 back to 도면
const tvType = async (k: string) => {
  await page.evaluate(
    `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true, cancelable: true }))`,
  );
  return tvAt();
};
const tvKey = async (k: string) => {
  await page.keyboard.press(k);
  return tvAt();
};
await ok(
  // Windows: the E key with no Korean input running stands for ㄷ; macOS sends ㄷ itself
  (await tvKey('e')) === '도면' &&
    (await tvType('ㄷ')) === '단면도' &&
    (await tvType('ㄷ')) === '도면' &&
    (await tvType('ㅁ')) === '모형',
  'tree view: a first letter goes to the next row whose name starts with it',
);
await page.keyboard.press('Tab');
const tvLeft = (await tvAt()) === '';
await page.keyboard.press('Shift+Tab');
await ok(
  async () => tvLeft && (await tvAt()) === '모형' && (await tvStops()) === 1,
  'tree view: Tab leaves the tree, and Shift+Tab comes back to the row last reached',
);
await tvRow('모형').click();
await tvRow('1:200 모형').click();
await ok(
  async () =>
    (await tvRow('1:200 모형').getAttribute('aria-current')) === 'true' &&
    (await tvRow('1:200 모형').getAttribute('tabindex')) === '0' &&
    (await tvStops()) === 1,
  'tree view: a picked leaf is current and is the Tab stop',
);
await tvRow('모형').click();
await ok(
  async () => (await tvRow('모형').getAttribute('tabindex')) === '0' && (await tvStops()) === 1,
  'tree view: closing a branch over the Tab stop gives the stop to the branch',
);

// ---- samples: feedback ----
await cell('toast').scrollIntoViewIfNeeded();
await stage('toast').locator('.ui-button').click();
await settled(page);
await ok(async () => await vis('.ui-toast-region .ui-toast'), 'toast: appears');
await stage('snackbar').locator('.ui-button').click();
await settled(page);
await ok(async () => await vis('.ui-snackbar-region .ui-snackbar'), 'snackbar: appears');
await page.click('.ui-snackbar-region .ui-snackbar__action');
await settled(page);
await ok(
  async () => (await page.innerText('body')).includes('되돌렸습니다'),
  'snackbar: undo answers',
);
await stage('banner').locator('.ui-banner__close').click();
await settled(page);
await ok(
  async () =>
    !(await stage('banner').locator('.ui-banner').first().isVisible()) ||
    (await stage('banner').locator('button').count()) >= 1,
  'banner: closes',
);
await stage('tooltip').locator('button').first().hover();
await settled(page);
await ok(
  async () =>
    (await stage('tooltip')
      .locator('.ui-tooltip')
      .first()
      .evaluate(fn('e => getComputedStyle(e).opacity'))) === '1',
  'tooltip: shows on hover',
);
await stage('popover').locator('button').first().click();
await settled(page);
await ok(async () => await stage('popover').locator('.ui-popover').isVisible(), 'popover: opens');
await page.keyboard.press('Escape');
await settled(page);
await ok(
  async () => !(await stage('popover').locator('.ui-popover').isVisible()),
  'popover: Escape closes',
);
await stage('modal').locator('.ui-button[data-open]').first().click();
await settled(page);
await ok(async () => await vis('dialog.ui-modal[open]'), 'modal: opens');
const both = page.evaluate(`new Promise((done) => {
  const end = performance.now() + 10000;
  const look = () => {
    const shut = !document.querySelector('dialog.ui-modal[open]');
    const toast = !!document.querySelector('.ui-toast-region .ui-toast');
    if ((shut && toast) || performance.now() > end) done(shut && toast); else setTimeout(look, 20);
  };
  look();
})`);
await page.locator('dialog.ui-modal[open] .ui-button[data-variant=primary]').click();
await settled(page);
await ok(
  async () => (await page.locator('dialog.ui-modal[open]').count()) === 0,
  'modal: the main button closes it',
);
await ok(await both, 'modal: its toast is still visible after closing');
await stage('alert-dialog').locator('.ui-button[data-open]').first().click();
await settled(page);
await ok(async () => await vis('dialog.ui-alert-dialog[open]'), 'alert dialog: opens');
await page.keyboard.press('Escape');
await settled(page);
await stage('bottom-sheet').locator('.ui-button[data-open]').first().click();
await settled(page);
await ok(async () => await vis('dialog.ui-bottom-sheet[open]'), 'bottom sheet: opens');
await page.keyboard.press('Escape');
await settled(page);
await ok(
  async () => (await page.locator('dialog.ui-bottom-sheet[open]').count()) === 0,
  'bottom sheet: Escape closes',
);
// ---- samples: a like button reads its count, and a press moves what it shows and reads ----
await cell('like-button').scrollIntoViewIfNeeded();
const likeBtn = stage('like-button').locator('button.ui-like-button').first();
const likeRead = async () => Number((await likeBtn.ariaSnapshot()).match(/"좋아요 (\d+)개"/)?.[1]);
const liked = await likeRead();
await likeBtn.click();
await ok(
  async () =>
    (await likeRead()) === liked + 1 &&
    (await likeBtn.locator('.ui-like-button__count [aria-hidden]').textContent()) ===
      String(liked + 1),
  'like button: a press moves the count it shows and reads',
);

// ---- a review card's helpful button and the optimistic like read their counts with their words ----
for (const [id, sel, word] of [
  ['review-card', '.ui-review-card__help', '도움이 됨'],
  ['optimistic-update', '.demo-loading-opt__like', '좋아요'],
] as const) {
  await cell(id).scrollIntoViewIfNeeded();
  const btn = stage(id).locator(sel).first();
  const read = async () =>
    Number((await btn.ariaSnapshot()).match(new RegExp(`"${word} (\\d+)개"`))?.[1]);
  const before = await read();
  await btn.click();
  const after = await read();
  await ok(
    async () =>
      before > 0 &&
      after === before + 1 &&
      (await btn.locator('[aria-hidden="true"]:not(.ui-icon)').last().textContent()) ===
        String(after),
    `${id}: "${word}" reads its count with its words, and a press moves what it shows and reads`,
  );
  await btn.click();
  await ok(
    async () => (await read()) === before && (await btn.getAttribute('aria-pressed')) === 'false',
    `${id}: a second press takes it back`,
  );
}
// the optimistic like, when the server fails, takes the like back in what it shows and reads
{
  const opt = stage('optimistic-update');
  const like = opt.locator('.demo-loading-opt__like');
  const read = async () => Number((await like.ariaSnapshot()).match(/"좋아요 (\d+)개"/)?.[1]);
  /* the answer to the press before is in: with the box ticked it would fail too */
  await opt.locator('.demo-loading-opt__log li[data-state=ok]').nth(1).waitFor();
  const before = await read();
  await opt.locator('input[type=checkbox]').check();
  /* pressed and read in one go: the answer takes back what is read a moment later */
  const now = Number(
    await like.evaluate(
      fn(
        "e => { e.click(); return e.textContent.match(/(\\d+)개/)?.[1] ?? e.querySelector('b [aria-hidden]').textContent; }",
      ),
    ),
  );
  await ok(
    async () =>
      now === before + 1 &&
      (await read()) === before &&
      (await like.locator('b [aria-hidden]').textContent()) === String(before) &&
      (await like.getAttribute('aria-pressed')) === 'false',
    'optimistic like: a failed answer takes the like back, shown and read',
  );
  // the failure toast may cover the box; untick it directly
  await opt.locator('input[type=checkbox]').evaluate(fn('e => { e.checked = false; }'));
}

// ---- a rating reads its score and count in words; a distribution row reads its stars and reviews ----
await cell('rating-display').scrollIntoViewIfNeeded();
const ratingSnap = await stage('rating-display').ariaSnapshot();
await cell('rating-distribution').scrollIntoViewIfNeeded();
const spreadRow = stage('rating-distribution').locator('.ui-rating-distribution__row').first();
await ok(
  ratingSnap.includes('img "5점 중 4.6점, 리뷰 128개"') && !/\(\d+\)/.test(ratingSnap),
  'rating display: the score and count are read in words, not as bare numbers',
);
await ok(
  async () => /button "별 \d개, 리뷰 \d+개"/.test(await spreadRow.ariaSnapshot()),
  'rating distribution: a row reads its stars and its reviews',
);
await cell('review-card').scrollIntoViewIfNeeded();
await ok(
  async () => (await stage('review-card').ariaSnapshot()).includes('img "5점 중 4점"'),
  'review card: its head reads the score',
);

// ---- a reaction chip reads its word and count; a press moves both, a second takes it back ----
const reactions = stage('emoji-reactions');
const chip = reactions.locator('.ui-emoji-reactions__chip:not([data-add])').first();
const chipState = async () => {
  const m = (await chip.ariaSnapshot()).match(/"(\S+) (\d+)개"/);
  return {
    word: m?.[1],
    n: Number(m?.[2]),
    shown: await chip.locator('.ui-emoji-reactions__count [aria-hidden]').textContent(),
    pressed: await chip.getAttribute('aria-pressed'),
  };
};
const chip0 = await chipState();
await chip.click();
const chip1 = await chipState();
const step = chip0.pressed === 'true' ? -1 : 1;
await ok(
  !!chip0.word &&
    chip1.word === chip0.word &&
    chip1.n === chip0.n + step &&
    chip1.shown === String(chip1.n) &&
    chip1.pressed === String(chip0.pressed !== 'true'),
  'reaction chip: its name is its word and count, and a press moves what it shows and reads',
);
await chip.click();
const chip2 = await chipState();
await ok(
  chip2.n === chip0.n && chip2.shown === String(chip0.n) && chip2.pressed === chip0.pressed,
  'reaction chip: a second press takes it back',
);
// a face from the plus comes in as yours at one; taking it back removes it and focus stays
const chipsNow = () => reactions.locator('.ui-emoji-reactions__chip:not([data-add])').count();
const chipCount = await chipsNow();
await reactions.locator('[data-add]').click();
const face = reactions.locator('.ui-emoji-reactions__pick [role=menuitem]').first();
const faceWord = await face.getAttribute('data-t');
const faceG = await face.getAttribute('data-g');
const isNew =
  (await reactions.locator(`.ui-emoji-reactions__chip[data-g="${faceG}"]`).count()) === 0;
await face.click();
const added = reactions.locator(`.ui-emoji-reactions__chip[data-g="${faceG}"]`);
await ok(
  async () =>
    isNew &&
    (await chipsNow()) === chipCount + 1 &&
    (await added.getAttribute('aria-pressed')) === 'true' &&
    (await added.ariaSnapshot()).includes(`"${faceWord} 1개"`),
  'reaction picker: a new face comes in pressed and reads its word and one',
);
await added.focus();
await page.keyboard.press('Enter');
await ok(
  async () =>
    (await chipsNow()) === chipCount &&
    (await page.evaluate(
      "!!document.activeElement?.closest('.ui-emoji-reactions') && document.activeElement !== document.body",
    )),
  'reaction chip: taken back to zero it leaves, and keyboard focus stays in the reactions',
);

// ---- the double-tap sample's like reads its count (an aria-label hid it), before and after ----
await cell('double-tap').scrollIntoViewIfNeeded();
const tapLike = stage('double-tap').locator('.ui-double-tap__like');
await ok(
  async () => (await tapLike.ariaSnapshot()).includes('"좋아요 0개"'),
  'double tap: the like reads its count',
);
await tapLike.click();
const tapSnap = await tapLike.ariaSnapshot();
await ok(
  async () =>
    tapSnap.includes('"좋아요 1개"') &&
    tapSnap.includes('[pressed]') &&
    (await tapLike.locator('[data-n] [aria-hidden]').textContent()) === '1',
  'double tap: a press moves the count it shows and reads',
);
await tapLike.click();

// ---- the tree's and frames' counts keep their words when "쓰는 것만" rewrites them ----
const words = async (sel: string) =>
  String(await page.evaluate(`document.querySelector('${sel} > i > .ui-vh')?.textContent ?? ''`));
const digits = async (sel: string) =>
  String(
    await page.evaluate(`document.querySelector('${sel} > i > [aria-hidden]')?.textContent ?? ''`),
  );
const sysAll = await digits('.tree__sys[data-sys-toggle="ui"]');
await ok(
  async () =>
    / \d+개$/.test(await words('.frame__label')) &&
    (await words('.frame__label')) === ` ${await digits('.frame__label')}개`,
  'a frame heading shows its count and reads it with its words',
);
await page.click('.bar__used');
await settled(page);
await ok(
  async () =>
    / \d+개$/.test(await words('.tree__row[data-topic="form"]')) &&
    / \d+개$/.test(await words('.tree__head')) &&
    / \d+개$/.test(await words('.tree__row[data-topic="all"]')) &&
    / \d+개$/.test(await words('.frame__label')),
  'tree counts keep their words when only the used are shown',
);
const topicSum = Number(
  await page.evaluate(
    `[...document.querySelectorAll('.tree__s[data-system="ui"] .tree__row[data-topic]:not([data-topic="all"]) > i > [aria-hidden]')].reduce((a, i) => a + Number(i.textContent), 0)`,
  ),
);
await ok(
  async () =>
    Number(await digits('.tree__sys[data-sys-toggle="ui"]')) === topicSum &&
    / \d+개$/.test(await words('.tree__sys[data-sys-toggle="ui"]')),
  'a system row counts what its topics count when only the used are shown',
);
await page.click('.bar__used');
await settled(page);
await ok(
  async () => (await digits('.tree__sys[data-sys-toggle="ui"]')) === sysAll,
  'a system row counts everything again when all are shown',
);

await ok(
  async () =>
    (await page
      .locator(
        '#tourBtn, #status, #nmFigma, #insp [data-copy], [data-export=figma], #tabs:not(.cell), .more',
      )
      .count()) === 0,
  'removed chrome stays removed',
);
await b.close();

console.log('console:', !logs.length ? 'clean' : JSON.stringify(logs.slice(0, 6)));
const held = end();
process.exit(held && !logs.length ? 0 : 1);
