// Drive the program on the catalogue page (ADR-008): a project chosen, its parts and values, and the writes shown
// before they are made. The catalogue with no project open is app-drive.ts's.
//   node scripts/check/program-drive.ts
import type { Page } from 'playwright';
import { launch } from './edge.ts';
import { page as served } from './served.ts';

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}

const b = await launch();
const logs: string[] = [];
/** The catalogue in a window of its own, with nothing kept from another. */
async function open(width: number, height: number, hash = ''): Promise<Page> {
  const phone = width < 600;
  const ctx = await b.newContext({
    viewport: { width, height },
    hasTouch: phone,
    isMobile: phone,
  });
  const p = await ctx.newPage();
  p.on('console', (m) => {
    if (m.type() === 'error') logs.push(m.text());
  });
  p.on('pageerror', (e) => logs.push(`pageerror: ${String(e.message ?? e)}`));
  await p.goto(await served('catalog', hash));
  await p.waitForSelector('.cell:visible');
  await p.waitForTimeout(500);
  return p;
}
const OPEN = '#projMenu [aria-haspopup]';
const choose = async (p: Page, id: string) => {
  await p.click(OPEN);
  await p.click(`#projMenu [data-value="${id}"]`);
  await p.waitForTimeout(250);
};
const pick = (p: Page, id: string) => p.click(`.cell[data-id="${id}"] .cell__pick`);
const props = (p: Page) => p.locator('#props').innerText();
const dialog = (p: Page) => p.locator('#root > .ui-modal');

// ---- no project: the catalogue, and the way into a project ----
let page = await open(1600, 900);
ok(
  (await page.locator('#projHead > b').innerText()) === '디자인 시스템' &&
    (await page.locator(OPEN).innerText()) === '프로젝트 고르기',
  'no project: the column keeps its name, beside 프로젝트 고르기',
);
ok(
  (await page.locator('.cell[data-inside], .proj__card, .proj__part').count()) === 0 &&
    (await page.locator('#themeFoot').getAttribute('hidden')) === null &&
    (await page.locator('#projFoot').getAttribute('hidden')) !== null,
  'no project: the cards and the changes pane say nothing of one',
);
const catalogueValues = await page.locator('#values .trow:visible').count();

// ---- a project chosen: 개요 ----
await choose(page, 'office-site');
ok(page.url().includes('project=office-site'), 'the address names the open project');
ok(
  (await page.locator(OPEN).innerText()).includes('사무실 웹사이트') &&
    (await page.evaluate("document.activeElement?.closest('#projMenu') !== null")),
  'the chooser shows the project and keeps the focus',
);
ok(
  /개요[\s\S]*web 틀[\s\S]*부품 10[\s\S]*쓰임 7 · 안 쓰임 3[\s\S]*글꼴/.test(
    (await props(page)).replace(/\n? ?(\d+)개?\n?\1?/g, ' $1 ').replace(/ +/g, ' '),
  ),
  '개요: the layout, the parts in use and not, the fonts',
);
ok(
  (await page.locator('.cell[data-id="button"]').getAttribute('data-inside')) === 'true' &&
    (await page.locator('.cell[data-id="link"]').getAttribute('data-inside')) === 'false',
  'a card says whether the project has the part',
);
ok(
  (await page.locator('#values .trow:visible').count()) < catalogueValues,
  'only the values the project declares are shown',
);
await page.click('[data-value-group="space"]');
ok(
  (await page.locator('.tree__row[data-topic="values"]').getAttribute('aria-current')) === 'true' &&
    (await props(page)).includes('--space-1'),
  '개요: a group opens 값 at its first value',
);

// ---- 부품: refused, added, deleted ----
await page.click('.tree__row[data-topic="all"]');
ok((await props(page)).startsWith('개요'), '전체 opens 개요 again');
await pick(page, 'button');
ok(
  /src\/components\/button[\s\S]*src\/pages\/Home\.tsx/.test(await props(page)),
  'a part says where it lies and which files use it',
);
await page.click('[data-part-delete]');
ok(
  (await dialog(page).innerText()).includes('지울 수 없습니다') &&
    (await page.locator('[data-write]').count()) === 0,
  '지우기 on a part in use is refused and lists its users',
);
await page.keyboard.press('/');
ok(
  (await page.evaluate("document.activeElement?.closest('[role=dialog]') !== null")) === true,
  'the page behind the dialog takes no keys',
);
await page.keyboard.press('Escape');
await pick(page, 'link');
await page.click('[data-part-add]');
await dialog(page).getByRole('button', { name: '취소' }).click();
ok((await page.locator('[data-part-add]').count()) === 1, '취소 adds nothing');
await page.click('[data-part-add]');
ok(
  (await dialog(page).innerText()).includes('src/components/link/Link.tsx'),
  '이 프로젝트에 추가 shows the files first',
);
await page.click('[data-write]');
await page.waitForTimeout(150);
ok(
  (await page.locator('.cell[data-id="link"] .ui-tag:visible').last().innerText()) === '안 쓰임' &&
    (await page.evaluate("document.activeElement?.matches('[data-part-delete]')")) === true,
  '쓰기 adds the part, and the focus goes to what stands in the place of the button',
);
await page.click('label:has(#usedSw)');
ok(
  (await page.locator('.cell:visible').count()) === 11,
  '이 프로젝트 것만 leaves the ten parts and the added one',
);
await page.click('label:has(#usedSw)');
await page.click('[data-part-delete]');
await page.click('[data-write]');
await page.waitForTimeout(150);
ok(
  (await page.locator('.cell[data-id="link"]').getAttribute('data-inside')) === 'false',
  'a part nothing uses is deleted',
);

// ---- 값: collected, previewed once, written ----
await page.click('.tree__row[data-topic="values"]');
const value = (path: string) => page.locator(`#values .trow[data-path="${path}"] .trow__v`);
await value('color/accent').fill('#c4553a');
await value('radius/s').fill('10');
await page.waitForTimeout(150);
ok(
  /--radius-s[\s\S]*tokens\.semantic\.css:\d+[\s\S]*같이 바뀌는 것/.test(await props(page)),
  'a value says where it is declared and what changes with it',
);
await page.click('#props [data-pane-go="changes"]');
ok(
  (await page.locator('#changes .chg').count()) === 2 &&
    (await page.locator('[data-export]').isVisible()) === false,
  'the two values wait under 변경, with 미리보기 in place of the theme file',
);
await page.click('[data-preview]');
const shown = await dialog(page).innerText();
ok(
  shown.includes('값 2개 바꾸기') &&
    shown.includes('--color-accent: #c4553a;') &&
    shown.includes('--radius-s: 10px;'),
  'one preview shows every value',
);
await page.click('[data-write]');
await page.waitForTimeout(150);
ok(
  (await page.locator('#changes .chg').count()) === 0 &&
    (await page.locator('[data-preview]').isDisabled()) &&
    (await value('color/accent').inputValue()) === '#c4553a',
  '쓰기 writes them all: nothing waits, and the values stay',
);
await page.click('.rail__b[data-pane-go="tree"]');
await value('color/accent').fill('#224488');
await value('color/accent').fill('#c4553a');
ok(
  (await page.evaluate("document.querySelector('#railCount').textContent")) === '',
  'a value typed back to what it was is no change',
);
await value('color/accent').fill('#224488');

// ---- search, another project, and back to the catalogue ----
await page.fill('#q', '--color-cta');
ok(
  (await page.locator('#values .trow:visible').count()) >= 1 &&
    (await page.locator('#none').isVisible()) === false,
  'search finds the values by their names',
);
await page.fill('#q', '');
await choose(page, 'competition');
ok(
  (await page.evaluate("document.querySelector('#railCount').textContent")) === '' &&
    (await value('color/accent').inputValue()) === '#d0664a',
  'another project has its own values and its own changes',
);
await choose(page, '');
ok(
  !page.url().includes('project=') &&
    (await page.locator('.cell[data-inside], .proj__card').count()) === 0 &&
    (await page.locator('#values .trow:visible').count()) === catalogueValues &&
    (await page.evaluate("document.querySelector('#railCount').textContent")) === '' &&
    (await page.locator('.cell.is-sel').getAttribute('data-id')) === 'button',
  '프로젝트 고르지 않음 gives the catalogue back as it was',
);

// ---- the chooser is inside the window, and the bars keep their height ----
for (const [w, h] of [
  [1600, 900],
  [1280, 800],
  [390, 844],
] as const) {
  page = await open(w, h, '#project=competition');
  if (w < 1024) {
    ok(
      !(await page.locator('#side').isVisible()) && !(await page.locator('#insp').isVisible()),
      `${w}: both columns start closed`,
    );
    await page.click('#sideBtn');
  }
  const box = (await page.locator(OPEN).boundingBox())!;
  const bar = (await page.locator('#bar').boundingBox())!;
  const head = (await page.locator('#projHead').boundingBox())!;
  ok(
    box.y >= head.y &&
      box.y + box.height <= head.y + head.height &&
      box.x >= 0 &&
      box.x + box.width <= w &&
      head.height === bar.height,
    `${w}: the chooser stands whole inside the head of its column`,
  );
  await page.click(OPEN);
  await page.waitForTimeout(250);
  const menu = (await page.locator('#projMenu [role=menu]').boundingBox())!;
  ok(
    menu.x >= 0 && menu.x + menu.width <= w && menu.y + menu.height <= h,
    `${w}: its menu opens inside the window`,
  );
  ok(
    await page.evaluate('document.documentElement.scrollWidth <= innerWidth'),
    `${w}: nothing is wider than the window`,
  );
}
await page.keyboard.press('Escape');
await page.click('.tree__row[data-topic="all"]');
ok(!(await page.locator('#side').isVisible()), '390: a press in the tree shows the cards');
await pick(page, 'button');
ok(
  (await page.locator('#insp').isVisible()) && (await props(page)).startsWith('버튼'),
  '390: a pressed card brings its panel up',
);

await b.close();
logs.forEach((l) => console.log('console: ' + l));
console.log(`${n - fails.length} of ${n} ok`);
fails.forEach((f) => console.log('FAIL ' + f));
process.exit(fails.length || logs.length ? 1 : 0);
