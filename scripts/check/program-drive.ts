// Drive the program on the catalogue page (ADR-008): a project chosen, its parts and values, and the writes shown
// before they are made. The catalogue with no project open is app-drive.ts's.
// Presses through the program on the catalogue (ADR-008): choosing a project and leaving it, 개요, a part added,
// deleted and refused, values collected, previewed and written, search over values; a value added and deleted, a
// change under the dark theme; the screens of the rail; projects linked and unlinked; the states the sample
// content can show; the chooser inside the window at 1600, 1280 and 390, and the columns as drawers at 390; the
// columns' edges: drag, keys, limits, remembered after a reload; the theme menu offers light and dark; the tables
// of 활동, 코드에서 찾기 and Figma 변수 fit at 1440 and 390 and keep their heads at the edge, 사이트맵 at 1440; that the
// program's window hears of what is unsaved, and of nothing where no one typed (#576).
// Also how much style is worked out when a project is opened.
//   node scripts/check/program-drive.ts
import type { Page } from 'playwright';
import { launch } from './edge.ts';
import { piece } from './part.ts';
import { page as served } from './served.ts';
import { checks, drawn, settled, until, unhurried } from './wait.ts';

const { ok, end } = checks();

const b = await launch();
const logs: string[] = [];
let shut = async () => {};
/** The catalogue in a window of its own, with nothing kept from another. The one before it is closed: four hundred
    live samples in each would slow every next one. */
async function open(width: number, height: number, hash = '', init = ''): Promise<Page> {
  await shut();
  const phone = width < 600;
  const ctx = await b.newContext({
    viewport: { width, height },
    hasTouch: phone,
    isMobile: phone,
  });
  shut = () => ctx.close();
  await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.on('console', (m) => {
    if (m.type() === 'error') logs.push(m.text());
  });
  p.on('pageerror', (e) => logs.push(`pageerror: ${String(e.message ?? e)}`));
  await p.goto(await served('catalog', hash));
  await drawn(p, false);
  return p;
}
const OPEN = '#projMenu [aria-haspopup]';
const choose = async (p: Page, id: string) => {
  await p.click(OPEN);
  await p.click(`#projMenu [data-value="${id}"]`);
  /* the project is read before its cards say anything of it */
  await p.waitForFunction(
    `!!document.querySelector('.cell[data-inside]') === ${!!id} && document.querySelector('#projMenu').dataset.open === '${!!id}'`,
  );
  await settled(p);
};
const pick = (p: Page, id: string) => p.click(`.cell[data-id="${id}"] .cell__pick`);
const props = (p: Page) => p.locator('#props').innerText();
const dialog = (p: Page) => p.locator('#dialogs > .ui-modal');

let page!: Page;
const value = (path: string) => page.locator(`#values .trow[data-path="${path}"] .trow__v`);
const rail = (id: string) => page.click(`.rail__b[data-screen-go="${id}"]`);
const screen = () => page.locator('#screen').innerText();
const said = () => page.locator('.insp--screen').innerText();
const button = (name: string | RegExp) => dialog(page).getByRole('button', { name });
/** The computer sleeps for a day, and the page is shown again. */
const aDayLater = () =>
  page.evaluate(`(() => {
    const now = Date.now;
    Date.now = () => now() + 24 * 60 * 60 * 1000;
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
/** A project's page, with what is wrong in the sample content. */
const at = (hash: string, sample = '', w = 1600) =>
  open(w, 900, `${sample ? `?sample=${sample}` : ''}#${hash}`);

if (piece(1)) {
  // ---- no project: the catalogue, and the way into a project ----
  page = await open(1600, 900);
  await ok(
    async () =>
      (await page.locator('#projHead > b').innerText()) === '디자인 시스템' &&
      (await page.locator(OPEN).innerText()) === '프로젝트 고르기',
    'no project: the column keeps its name, beside 프로젝트 고르기',
  );
  await ok(
    async () =>
      (await page.locator('.cell[data-inside], .proj__card, .proj__part').count()) === 0 &&
      (await page.locator('#themeFoot').getAttribute('hidden')) === null &&
      (await page.locator('#projFoot').getAttribute('hidden')) !== null,
    'no project: the cards and the changes pane say nothing of one',
  );
  const catalogueValues = await page.locator('#values .trow:visible').count();

  // ---- a project chosen: 개요 ----
  // how many elements have their style worked out on the way, in whole pages: one costly selector makes every change of
  // the page work out all of it (8 pages as it should be, 51 with a `:has()` inside `:is()`). Counted, not timed: a slow
  // machine counts the same.
  await b.startTracing(page, { categories: ['devtools.timeline'] });
  await choose(page, 'office-site');
  const { traceEvents } = JSON.parse(String(await b.stopTracing())) as {
    traceEvents: { name: string; args: { elementCount?: number } }[];
  };
  const styled = traceEvents
    .filter((e) => e.name === 'UpdateLayoutTree')
    .reduce((n, e) => n + (e.args.elementCount ?? 0), 0);
  const pages = Math.round(styled / (await page.locator('*').count()));
  await ok(
    pages > 0 && pages <= 20,
    `opening a project works out the style of the page a few times, not at every change (${pages} times)`,
  );
  await ok(() => page.url().includes('project=office-site'), 'the address names the open project');
  await ok(
    async () =>
      (await page.locator(OPEN).innerText()).includes('사무실 웹사이트') &&
      (await page.evaluate("document.activeElement?.closest('#projMenu') !== null")),
    'the chooser shows the project and keeps the focus',
  );
  await ok(
    async () =>
      /개요[\s\S]*web 틀[\s\S]*부품 10[\s\S]*쓰임 7 · 안 쓰임 3[\s\S]*글꼴/.test(
        (await props(page)).replace(/\n? ?(\d+)개?\n?\1?/g, ' $1 ').replace(/ +/g, ' '),
      ),
    '개요: the layout, the parts in use and not, the fonts',
  );
  await ok(
    async () =>
      (await page.locator('.cell[data-id="button"]').getAttribute('data-inside')) === 'true' &&
      (await page.locator('.cell[data-id="link"]').getAttribute('data-inside')) === 'false',
    'a card says whether the project has the part',
  );
  await ok(
    async () => (await page.locator('#values .trow:visible').count()) < catalogueValues,
    'only the values the project declares are shown',
  );
  await page.click('[data-value-group="space"]');
  await ok(
    async () =>
      (await page.locator('.tree__row[data-topic="values"]').getAttribute('aria-current')) ===
        'true' && (await props(page)).includes('--space-1'),
    '개요: a group opens 값 at its first value',
  );

  // ---- 부품: refused, added, deleted ----
  await page.click('.tree__row[data-topic="all"]');
  await ok(async () => (await props(page)).startsWith('개요'), '전체 opens 개요 again');
  await pick(page, 'button');
  await ok(
    async () => /src\/components\/button[\s\S]*src\/pages\/Home\.tsx/.test(await props(page)),
    'a part says where it lies and which files use it',
  );
  await page.click('[data-part-delete]');
  await ok(
    async () =>
      (await dialog(page).innerText()).includes('지울 수 없습니다') &&
      (await page.locator('[data-write]').count()) === 0,
    '지우기 on a part in use is refused and lists its users',
  );
  await page.keyboard.press('/');
  await ok(
    async () =>
      (await page.evaluate("document.activeElement?.closest('[role=dialog]') !== null")) === true,
    'the page behind the dialog takes no keys',
  );
  await page.keyboard.press('Escape');
  await pick(page, 'link');
  await page.click('[data-part-add]');
  await dialog(page).getByRole('button', { name: '취소' }).click();
  await ok(async () => (await page.locator('[data-part-add]').count()) === 1, '취소 adds nothing');
  await page.click('[data-part-add]');
  await ok(
    async () => /src\/components\/link\/\s*Link\.tsx/.test(await dialog(page).innerText()),
    '이 프로젝트에 추가 shows the files first',
  );
  await ok(
    async () => await dialog(page).getByRole('button', { name: '프로젝트에 저장' }).isEnabled(),
    'adding a part has the same save action',
  );
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await page.locator('.cell[data-id="link"] .ui-tag:visible').last().innerText()) ===
        '안 쓰임' &&
      (await page.evaluate("document.activeElement?.matches('[data-part-delete]')")) === true,
    '프로젝트에 저장 adds the part, and the focus goes to what stands in the place of the button',
  );
  await page.click('label:has(#usedSw)');
  await ok(
    async () => (await page.locator('.cell:visible').count()) === 11,
    '이 프로젝트 것만 leaves the ten parts and the added one',
  );
  await page.click('label:has(#usedSw)');
  await page.click('[data-part-delete]');
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await page.locator('.cell[data-id="link"]').getAttribute('data-inside')) === 'false',
    'a part nothing uses is deleted',
  );

  // ---- 값: collected, previewed once, written ----
  await page.click('.tree__row[data-topic="values"]');
  await value('color/accent').fill('#c4553a');
  await value('radius/s').fill('10');
  await settled(page);
  await ok(
    async () =>
      /--radius-s[\s\S]*tokens\.semantic\.css:\d+[\s\S]*같이 바뀌는 것/.test(await props(page)),
    'a value says where it is declared and what changes with it',
  );
  await ok((await props(page)).includes('변경 2개 확인'), 'the inspector names all pending edits');
  await page.click('#props [data-pane-go="changes"]');
  await ok(
    async () =>
      (await page.locator('#changes .chg').count()) === 2 &&
      (await page.locator('[data-export]').isVisible()) === false,
    'the two values wait under 변경, with 미리보기 in place of the theme file',
  );
  await page.click('[data-preview]');
  const shown = await dialog(page).innerText();
  await ok(
    shown.includes('값 2개 바꾸기') &&
      shown.includes('프로젝트에 저장') &&
      shown.includes('--color-accent: #c4553a;') &&
      shown.includes('--radius-s: 10px;'),
    'one preview shows every value',
  );
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await page.locator('#changes .chg').count()) === 0 &&
      (await page.locator('[data-preview]').isDisabled()) &&
      (await value('color/accent').inputValue()) === '#c4553a',
    '프로젝트에 저장 writes them all: nothing waits, and the values stay',
  );
  await page.click('.rail__b[data-pane-go="tree"]');
  await value('color/accent').fill('#224488');
  await value('color/accent').fill('#c4553a');
  await ok(
    async () => (await page.evaluate("document.querySelector('#railCount').textContent")) === '',
    'a value typed back to what it was is no change',
  );
  await value('color/accent').fill('#224488');

  // ---- search, another project, and back to the catalogue ----
  await page.fill('#q', '--color-cta');
  await ok(
    async () =>
      (await page.locator('#values .trow:visible').count()) >= 1 &&
      (await page.locator('#none').isVisible()) === false,
    'search finds the values by their names',
  );
  await page.fill('#q', '');
  await choose(page, 'competition');
  await ok(
    async () =>
      (await page.evaluate("document.querySelector('#railCount').textContent")) === '' &&
      (await value('color/accent').inputValue()) === '#d0664a',
    'another project has its own values and its own changes',
  );
  await choose(page, '');
  await ok(
    async () =>
      !page.url().includes('project=') &&
      (await page.locator('.cell[data-inside], .proj__card').count()) === 0 &&
      (await page.locator('#values .trow:visible').count()) === catalogueValues &&
      (await page.evaluate("document.querySelector('#railCount').textContent")) === '' &&
      (await page.locator('.cell.is-sel').getAttribute('data-id')) === 'button',
    '프로젝트 고르지 않음 gives the catalogue back as it was',
  );

  // ---- the columns' edges ----
  const edge = (p: Page, w: string) => p.locator(`.edge[data-edge="${w}"]`);
  const widthOf = async (p: Page, id: string) =>
    Math.round((await p.locator('#' + id).boundingBox())!.width);
  async function drag(p: Page, w: string, by: number): Promise<void> {
    const r = (await edge(p, w).boundingBox())!;
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + by / 2, y);
    await p.mouse.move(x + by, y);
    await p.mouse.up();
  }
  const [side0, insp0] = [await widthOf(page, 'side'), await widthOf(page, 'insp')];
  await drag(page, 'side', 80);
  await drag(page, 'insp', -60);
  await ok(
    async () =>
      (await widthOf(page, 'side')) === side0 + 80 && (await widthOf(page, 'insp')) === insp0 + 60,
    'an edge dragged makes its column wider, with no project open',
  );
  await edge(page, 'side').press('ArrowLeft');
  await edge(page, 'insp').press('ArrowLeft');
  await ok(
    async () =>
      (await widthOf(page, 'side')) === side0 + 64 &&
      (await widthOf(page, 'insp')) === insp0 + 76 &&
      (await edge(page, 'side').getAttribute('aria-valuenow')) === String(side0 + 64),
    'the arrow keys move an edge by 16, and it says its width',
  );
  await page.reload();
  await drawn(page, false);
  await choose(page, 'office-site');
  await ok(
    async () =>
      (await widthOf(page, 'side')) === side0 + 64 && (await widthOf(page, 'insp')) === insp0 + 76,
    'the widths are there after a reload, and with a project open',
  );
  await drag(page, 'side', -900);
  const least = await widthOf(page, 'side');
  await drag(page, 'side', 1300);
  await drag(page, 'insp', -1300);
  await ok(
    async () =>
      least === 200 &&
      (await widthOf(page, 'side')) === 480 &&
      (await widthOf(page, 'insp')) === 640 &&
      (await widthOf(page, 'canvas')) >= 340,
    'a column stops at its limits',
  );
  await page.setViewportSize({ width: 1100, height: 800 });
  await settled(page);
  await ok(
    async () => (await widthOf(page, 'canvas')) >= 340,
    'a narrower window keeps room for the cards',
  );
  await page.setViewportSize({ width: 1024, height: 800 });
  await settled(page);
  await ok(
    async () =>
      await page.evaluate(`(() => {
    const r = [...document.querySelectorAll('#bar > :not(.bar__gap)')].map((x) => x.getBoundingClientRect()).filter((x) => x.width);
    const n = document.querySelector('#crumb i')?.getBoundingClientRect();
    const sw = document.querySelector('.bar__used').getBoundingClientRect();
    return r.every((x, i) => !i || x.left >= r[i - 1].right) && (!n || !n.width || n.right <= sw.left);
  })()`),
    'at the narrowest nothing in the bar lies over another',
  );
  await page.setViewportSize({ width: 1600, height: 900 });
  await settled(page);
  await edge(page, 'side').press('Home');
  await edge(page, 'insp').press('Home');
  await ok(
    async () => (await widthOf(page, 'side')) === side0 && (await widthOf(page, 'insp')) === insp0,
    'Home gives a column its own width back',
  );
  await page.click('#sideBtn');
  await ok(
    async () => !(await edge(page, 'side').isVisible()) && (await edge(page, 'insp').isVisible()),
    'a closed column has no edge',
  );
  await page.click('#sideBtn');

  // a tablet: a finger takes the edge from the margins beside it, and nothing pressed lies under it
  const tablet = await (
    await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true })
  ).newPage();
  await tablet.goto(await served('catalog', '#project=office-site&topic=values'));
  await drawn(tablet, false);
  await tablet.waitForSelector('.cell[data-inside]', { state: 'attached' });
  await settled(tablet);
  const taken = (await tablet.evaluate(`(() => {
  const out = [];
  for (const e of document.querySelectorAll('.edge')) {
    const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    let from = x, to = x;
    while (document.elementFromPoint(from - 1, y) === e) from -= 1;
    while (document.elementFromPoint(to + 1, y) === e) to += 1;
    const over = [...document.querySelectorAll('button, input, a[href], summary')].filter((b) => {
      if (!b.checkVisibility()) return false;
      const q = b.getBoundingClientRect();
      return q.width && q.right > from && q.left < to && q.bottom > r.top && q.top < r.bottom;
    });
    out.push([to - from, over.length]);
  }
  return out;
})()`)) as [number, number][];
  await tablet.context().close();
  await ok(
    taken.length === 2 && taken.every(([wide, over]) => wide >= 23 && over === 0),
    `a finger has 24 px of each edge, over no control (${JSON.stringify(taken)})`,
  );

  // ---- the themes a person chooses between ----
  await page.click('#themeBtn');
  await ok(
    async () =>
      (await page.locator('#themes [role=menuitemradio]').allInnerTexts()).join() ===
      '밝게,어둡게,네오 브루탈리즘,벤토',
    'the theme menu offers light, dark and the two looks',
  );
  await page.keyboard.press('Escape');
}
if (piece(2)) {
  page = await open(1600, 900, '?theme=sample');
  await ok(
    async () =>
      (await page.evaluate('document.documentElement.dataset.theme')) === 'default' &&
      (await page.locator('#themeBtn').innerText()).includes('밝게'),
    'an address that still names the sample theme opens light',
  );

  // ---- the screens in the rail ----
  page = await at('', 'no-projects');
  await ok(
    async () =>
      (await page.locator('#firstUse').innerText()).includes('프로젝트 파일에 저장') &&
      (await page.locator('#firstUse').isVisible()) &&
      (await page.locator('#projHead [data-ask="link"]').isVisible()),
    'first use explains the outcome beside the link action',
  );
  await ok(
    async () => (await page.locator('[data-screen-go]:visible').count()) === 1,
    'no project: the rail has what the catalogue has, and 설정',
  );
  page = await at('', 'no-projects', 390);
  await page.locator('#firstUse').getByRole('button', { name: '프로젝트 연결' }).click();
  await ok(
    async () => await dialog(page).getByLabel('폴더').isVisible(),
    'the first action is available even with the tree closed',
  );
  page = await at('project=office-site');
  await ok(
    async () =>
      !(await page.locator('#firstUse').isVisible()) &&
      (await page.locator('[data-screen-go]:visible').count()) === 6,
    'a project: five screens more, and 설정',
  );
  await rail('settings');
  await ok(
    async () =>
      /도구 준비됨[\s\S]*AI 연결 켜짐[\s\S]*사무실 웹사이트[\s\S]*AI 연결됨[\s\S]*새 대화/.test(
        await screen(),
      ),
    '설정 says what reaches the program, and which projects name it',
  );
  await page
    .locator('.screen li', { hasText: '공모전 제출 페이지' })
    .getByRole('button', { name: '이 프로젝트에 AI 연결' })
    .click();
  await ok(
    async () => (await dialog(page).innerText()).includes('[mcp_servers.design-system]'),
    '이 프로젝트에 AI 연결 shows the two files first',
  );
  await page.click('[data-write]');
  await ok(
    async () =>
      (await page.locator('.screen li', { hasText: '공모전 제출 페이지' }).innerText()).includes(
        '연결됨',
      ),
    'and once they are written the project is connected',
  );
  await rail('from-code');
  await ok(
    async () =>
      page.url().includes('screen=from-code') &&
      (await page.locator('#sheet').isHidden()) &&
      (await page.locator('#insp').isHidden()) &&
      /#666666[\s\S]*비슷한 값[\s\S]*쓴 곳[\s\S]*index\.html/.test(await said()),
    '코드에서 찾기 takes the middle, and the right column says the chosen value, its near ones and where it is used',
  );
  const apart = page.locator('[data-found="scripts"]');
  await ok(
    async () =>
      (await apart.innerText()).includes('스크립트에서 찾음') &&
      (await apart.locator('tbody tr').count()) === 1 &&
      (await page.locator('.screen tbody').first().innerText()).includes('#666666') &&
      !(await page.locator('.screen tbody').first().innerText()).includes('#2e7d32'),
    'what only a script has is listed apart',
  );
  await ok(
    async () =>
      (await page.getByLabel('#666666 고르기').isChecked()) &&
      !(await page.getByLabel('#2e7d32 고르기').isChecked()),
    'the values used often come ticked, what a script has does not',
  );
  // only two: the point colour and a type size
  for (const all of await page
    .locator('.screen thead input[aria-label="모두 고르기"]:visible')
    .all())
    await all.uncheck({ force: true });
  for (const v of ['#d9481c', '13px']) await page.getByLabel(`${v} 고르기`).check();
  await page.locator('.screen tbody tr', { hasText: '#d9481c' }).locator('th button').click();
  await ok(async () => (await said()).includes('#d94a1e'), 'a press on a row chooses it');
  await ok(
    async () =>
      (await screen()).includes('이미 있는 이름입니다') &&
      (await page.locator('.screen__head button').isDisabled()),
    'a suggested name the project has is said at its field, and nothing is asked yet',
  );
  await page.getByLabel('#d9481c의 이름').fill('--color-point');
  await page.locator('.insp--screen').getByRole('radio', { name: '합치기' }).first().click();
  await page.locator('.screen__head button').click();
  await settled(page);
  await ok(
    async () =>
      (await button('프로젝트에 저장').isEnabled()) &&
      /값 2개 저장[\s\S]*합쳐서 조금 달라지는 곳[\s\S]*#d94a1e[\s\S]*바뀌는 파일/.test(
        await dialog(page).innerText(),
      ),
    'one dialog: what shifts, then the files',
  );
  await button('합치지 않기').click();
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('그대로'),
    '합치지 않기 takes it out',
  );
  await dialog(page).locator('tbody th button').first().click();
  await ok(
    async () => (await dialog(page).locator('.ui-diff-view').count()) === 1,
    'a file pressed shows its lines',
  );
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await dialog(page).count()) === 0 && (await screen()).includes('저장 전으로 되돌리기'),
    '프로젝트에 저장 writes once, and 화면 비교 follows',
  );
  await page.locator('.screen__head').getByRole('button', { name: '마치기' }).click();
  await ok(
    async () => !(await screen()).includes('#d9481c') && (await screen()).includes('#666666'),
    'what was put in is gone from the list',
  );
  await page.locator('.screen [role=tab]').nth(1).click();
  await ok(
    async () => (await screen()).includes('NewsCard'),
    'the second tab lists the components',
  );

  await rail('figma');
  await ok(
    async () =>
      (await screen()).includes('color/point') &&
      (await page.locator('.insp:visible').count()) === 0,
    'Figma 변수 has the values just kept, and no right column',
  );
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('.screen__head button').click();
  await settled(page);
  await ok(
    async () =>
      String(await page.evaluate('navigator.clipboard.readText()')).includes('"color/point"'),
    '복사 puts the variables on the clipboard as JSON',
  );

  await rail('activity');
  await ok(
    async () =>
      (await page.locator('.screen tbody tr').first().innerText()).includes('--color-point') &&
      (await said()).includes('--color-point: #d9481c;'),
    '활동 has the last write first, with its diff at the right',
  );
  await ok(
    async () => (await page.locator('.tree__row[aria-current]').count()) === 0,
    'on a screen the tree marks no place of its own',
  );
  // Previewing undo creates another activity entry, so inspect the original write first.
  await page.locator('.insp--screen').getByRole('button', { name: '화면 비교' }).click();
  await page.locator('.screen__head').getByRole('button', { name: '저장 전으로 되돌리기' }).click();
  await dialog(page).locator('[data-write]').waitFor();
  await ok(
    (await dialog(page).innerText()).includes('이전 상태로 되돌리기'),
    'undo names the outcome',
  );
  await dialog(page).getByRole('button', { name: '취소' }).click();
  await aDayLater();
  await ok(
    async () => (await page.locator('.screen__head').innerText()).includes('코드에서 찾기'),
    'a day after the write, 화면 비교 gives way to 코드에서 찾기',
  );
  await rail('activity');
  await page.locator('.screen tbody tr', { hasText: '저장됨' }).first().click();
  await ok(
    async () =>
      (await said()).includes('되돌리려면 Git을 쓰세요') &&
      (await page.locator('.insp--screen').getByRole('button', { name: '화면 비교' }).count()) ===
        0,
    'and 활동 offers it no more',
  );
  await page.locator('.screen tbody th button', { hasText: '--color-accent' }).focus();
  await page.keyboard.press('Enter');
  await ok(
    async () => (await said()).includes('아무것도 저장하지 않았습니다'),
    'a refused write says that it wrote nothing',
  );

  await page.click('.rail__b[data-pane-go="tree"]');
  await ok(
    async () => await page.locator('.cell[data-id="button"]').isVisible(),
    '탐색 brings the cards back',
  );
  await rail('activity');
  await page.click('.tree__row[data-topic="values"]');
  await ok(
    async () => (await page.locator('#values').isVisible()) && !page.url().includes('screen='),
    'a press in the tree leaves a screen',
  );

  // ---- a value added and deleted ----
  await page.click('[data-value-add]');
  await ok(
    async () => await button('미리보기').isDisabled(),
    '값 추가 waits for a name and a value',
  );
  await dialog(page).getByLabel('이름').fill('--color-highlight');
  await dialog(page).getByLabel('값', { exact: true }).fill('yellowish');
  await button('미리보기').click();
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('색이 아닙니다'),
    'what is no colour is said at once',
  );
  await dialog(page).getByLabel('값', { exact: true }).fill('#ffd84a');
  await unhurried(page);
  await button('미리보기').click();
  await page.locator('[data-write]').waitFor(); // the preview stands over the form, which has a 취소 too
  await button('취소').click();
  await ok(
    async () => (await dialog(page).getByLabel('이름').inputValue()) === '--color-highlight',
    '취소 in the preview goes back to what was typed',
  );
  await button('미리보기').click();
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await value('color/highlight').inputValue()) === '#ffd84a' &&
      (await props(page)).includes('--color-highlight'),
    'the added value is in the list, and chosen',
  );
  await value('color/highlight').fill('#ffd800');
  await ok(
    async () => (await page.locator('#railCount').innerText()).includes('1'),
    'a value the catalogue does not know is changed like the others',
  );
  await page.click('[data-value-delete]');
  await page.click('[data-write]');
  await settled(page);
  await ok(async () => (await value('color/highlight').count()) === 0, 'and deleted');
  await value('color/accent').click();
  await page.click('[data-value-delete]');
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('지울 수 없습니다'),
    'a value in use is not deleted',
  );
  await dialog(page).getByText('--color-accent-muted').click();
  await ok(
    async () => (await props(page)).includes('--color-accent-muted'),
    'one that uses it opens from the list',
  );

  // ---- a change under the dark theme ----
  await page.click('#themeBtn');
  await page.click('#themes [data-value="dark"]');
  await value('color/accent').fill('#ff0000');
  await page.click('.rail__b[data-pane-go="changes"]');
  await ok(
    async () => (await page.locator('#changes').innerText()).includes('어둡게'),
    'a change made under the dark theme is the dark value',
  );
  await page.click('[data-preview]');
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('dark.css'),
    'and goes into the theme file',
  );
  await page.click('[data-write]');
  await settled(page);
  await page.click('#themeBtn');
  await page.click('#themes [data-value="default"]');
  await ok(
    async () => (await value('color/accent').inputValue()) === '#d0664a',
    'the light value is as it was',
  );
}
if (piece(3)) {
  // ---- 디자인 파일 위치 ----
  page = await at('project=competition&screen=map');
  const save = page.locator('.screen__head button');
  await ok(
    async () => await save.isDisabled(),
    '디자인 파일 위치: nothing to save until a row changes',
  );
  await page.getByRole('button', { name: '시스템 줄 추가' }).click();
  await page.getByLabel('시스템: 프로젝트의 경로').fill('src/lib/ui');
  await save.click();
  await ok(
    async () => (await screen()).includes('빈 칸이 있는 줄'),
    'a half-filled row is said before anything else',
  );
  await page.getByLabel('시스템: 기준 위치').fill('ui');
  await save.click();
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('"src/lib/ui": "ui"'),
    '저장 shows the line',
  );
  await page.click('[data-write]');
  await settled(page);
  await ok(async () => await save.isDisabled(), 'and once written there is nothing left to save');
  await page.click('.rail__b[data-pane-go="tree"]');
  await page.click('.cell[data-own="entry-panel"] .cell__pick');
  await ok(
    async () => (await props(page)).includes('src/components/EntryPanel'),
    'a part only the project has stands among the cards',
  );

  // ---- projects: linked, unlinked, and what is wrong with them ----
  page = await at('project=archive');
  await ok(
    async () =>
      (await screen()).includes('프로젝트 폴더가 없습니다') &&
      (await page.locator('#tree').isHidden()),
    'a project whose folder is gone says so in place of every screen',
  );
  await page.locator('.screen').getByRole('button', { name: '연결 끊기' }).click();
  await page
    .locator('[role=alertdialog][aria-modal]')
    .getByRole('button', { name: '연결 끊기' })
    .click();
  await until(() => !page.url().includes('project='));
  await settled(page);
  await page.click(OPEN);
  await ok(
    async () =>
      !(await page.locator('#projMenu [role=menu]').innerText()).includes('자료실') &&
      !page.url().includes('project='),
    '연결 끊기 takes it off the list and goes back to the catalogue',
  );
  await page.click('#projMenu [data-ask="link"]');
  const folder = dialog(page).getByLabel('폴더');
  await ok(
    async () => (await dialog(page).innerText()).includes('Git으로 관리'),
    'the Git requirement is visible before linking',
  );
  await folder.fill('/work/notes');
  await button('연결').click();
  await ok(
    async () => (await dialog(page).innerText()).includes('git 저장소 안에 있지 않습니다'),
    'a wrong folder is said at the field',
  );
  await folder.fill('/work/office-site/web');
  await button('연결').click();
  await ok(
    async () => (await dialog(page).innerText()).includes('이미 연결한'),
    'a linked one offers to open it',
  );
  await folder.fill('/work/museum');
  await button('연결').click();
  await dialog(page).getByRole('radio', { name: 'web/' }).check();
  await button('연결').click();
  await settled(page);
  await ok(
    async () =>
      page.url().includes('project=museum-web') &&
      (await screen()).includes('Git에 등록된 파일') &&
      (await screen()).includes('코드에 있는 값으로 시작하세요') &&
      (await page.locator('.screen').getByRole('button', { name: '넣을 값 고르기' }).isVisible()),
    'a new project opens with one way in recommended, and the others under it',
  );
  await page.locator('.screen').getByRole('button', { name: '파일 지정하기' }).click();
  await ok(
    async () =>
      (await screen()).includes('파일은 옮기지 않습니다') &&
      (await page.getByLabel('값: 기준 위치').isVisible()),
    'one leads to 디자인 파일 위치',
  );
  await page.click('.rail__b[data-pane-go="tree"]');
  await page.locator('.screen').getByRole('button', { name: '프리셋 보기' }).click();
  await ok(
    async () =>
      (await dialog(page).locator('.cell__stage').count()) > 0 &&
      (await page.locator('[data-write]').count()) === 0,
    'the appearance comes before any file preview',
  );
  const preset = (await button('프리셋 적용').boundingBox())!;
  const [x, y] = [preset.x + preset.width / 2, preset.y + preset.height / 2];
  await page.evaluate(
    "document.addEventListener('click', (e) => (window.wrote ||= !!e.target.closest('[data-write]')), true)",
  );
  await page.mouse.click(x, y);
  await page.waitForTimeout(150);
  await page.mouse.click(x, y);
  await ok(
    () =>
      page.evaluate(`!!document.elementFromPoint(${x}, ${y}).closest('[data-write]') && !wrote`),
    '프리셋 적용 pressed twice in haste does not press 프로젝트에 저장, which comes up in its place (#461)',
  );
  await unhurried(page);
  await button('프로젝트에 저장').click();
  await settled(page);
  await ok(
    async () =>
      (await page.locator('.cell[data-id="button"]').getAttribute('data-inside')) === 'true' &&
      (await page.locator('#tree').isVisible()),
    'one takes the whole preset, and the cards stand in their place',
  );
}
if (piece(4)) {
  // ---- what the sample content does when something is wrong ----
  page = await at('project=office-site', 'loading');
  await ok(
    async () =>
      (await screen()).includes('읽고 있습니다') &&
      !(await page.locator('#bar').innerText()).includes('0'),
    'while a project is read nothing is called empty',
  );
  page = await at('project=office-site', 'reading-parts');
  await ok(
    async () =>
      (await page.locator('#insp').innerText()).includes('부품과 쓰는 곳을 읽고 있습니다') &&
      (await page.locator('#values .trow').count()) > 0 &&
      (await page.locator('.cell[data-inside]').count()) === 0 &&
      (await page.locator('#usedSw').isDisabled()),
    'its values are there before its parts, and no card says yet whether the project has it',
  );
  page = await at('project=office-site', 'unreadable');
  await ok(
    async () => (await screen()).includes('tokens.semantic.css:41'),
    'an unreadable file is named with its line',
  );
  page = await at('project=nowhere');
  await page.locator('.screen button').click();
  await ok(
    async () => await page.locator('#projMenu [role=menu]').isVisible(),
    'a project not linked leads to the list',
  );
  page = await at('project=office-site&open=link', 'stale');
  await page.click('[data-part-add]');
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () =>
      (await page.locator('[data-write]').count()) === 0 &&
      (await button('다시 미리보기').isVisible()),
    'a stale preview cannot be written, only made again',
  );
  page = await at('project=office-site&open=link', 'failed');
  await page.click('[data-part-add]');
  await page.click('[data-write]');
  await settled(page);
  await ok(
    async () => (await dialog(page).innerText()).includes('아무것도 저장하지 않았습니다'),
    'a write that fails says that nothing was written',
  );
  page = await at('project=office-site&topic=values', 'outside');
  await settled(page);
  await ok(
    async () =>
      (await page.locator('.trow[data-path="color/accent"]').innerText()).includes('밖에서 바뀜'),
    'a value changed outside is marked',
  );
  await page.click('.tree__row[data-topic="all"]');
  await page.click('.tree__row[data-topic="values"]');
  await ok(
    async () =>
      !(await page.locator('.trow[data-path="color/accent"]').innerText()).includes('밖에서 바뀜'),
    'until the person has left the place',
  );
  page = await at('project=competition', 'agent');
  await settled(page);
  await page.getByRole('button', { name: '활동에서 보기' }).click();
  await ok(
    async () =>
      await page.evaluate(
        "((all) => all.length > 0 && all.every((x) => x.scrollWidth <= x.clientWidth))([...document.querySelectorAll('.insp--screen .ui-diff-view__name')])",
      ),
    'the changed file is named whole in the right column, beside its mark',
  );
  await ok(
    () => page.url().includes('project=office-site') && page.url().includes('screen=activity'),
    "an agent's preview is announced, and leads to 활동",
  );
  await ok(
    async () => (await page.locator('[data-preset-update]').count()) === 0,
    'with the version of now there is nothing to bring',
  );
  page = await at('project=office-site', 'newer');
  await ok(
    async () => (await page.locator('#insp').innerText()).includes('프리셋에 새 버전이 있습니다'),
    '개요 says that the preset has a newer version',
  );
  await ok(
    async () => /새 부품 5개: 숫자 줄/.test(await page.locator('#insp').innerText()),
    'and names the parts that are new in it',
  );
  await pick(page, 'link');
  await page.click('#props [data-part-add]');
  await dialog(page).getByRole('button', { name: '프리셋 새 버전 받기' }).waitFor();
  await ok(
    async () =>
      (await dialog(page).innerText()).includes('src/lib/ui/ui.css') &&
      (await page.locator('[data-write]').count()) === 0,
    'a part that needs the newer version is not added, and the dialog leads to it',
  );
  await dialog(page).getByRole('button', { name: '프리셋 새 버전 받기' }).click();
  await page.locator('[data-kept]').waitFor();
  const bringing = await dialog(page).innerText();
  await ok(
    bringing.indexOf('그대로 두는 파일 1') > 0 &&
      bringing.indexOf('그대로 두는 파일 1') < bringing.indexOf('바뀌는 파일 3') &&
      bringing.includes(
        '직접 고친 값과 파일은 그대로 남습니다. 손대지 않은 프리셋 파일이 바뀌어 화면 모양이 달라질 수 있습니다.',
      ) &&
      !bringing.includes('padded = true'),
    "what stays the project's own comes first, folded, and is said not to be written",
  );
  await ok(
    bringing.indexOf('두 번 불러오게') > 0 &&
      bringing.includes('index.html:8') &&
      bringing.indexOf('두 번 불러오게') < bringing.indexOf('새 부품 5') &&
      bringing.indexOf('새 부품 5') < bringing.indexOf('그대로 두는 파일 1'),
    'fonts loaded twice and new parts are told before the files',
  );
  await page.locator('[data-kept] summary').click();
  await ok(
    async () => (await dialog(page).innerText()).includes('padded = true'),
    'and opens with what differs',
  );
  await page.click('[data-write]');
  await page.waitForFunction(
    `document.querySelector('#dialogs > .ui-modal')?.innerText.includes('링크 추가')`,
  );
  await ok(true, 'once it is written the part is asked for again');
  await page.locator('[data-write]:not(:disabled)').click();
  await page.locator('#props [data-part-delete]').waitFor();
  await ok(
    async () => (await page.locator('[data-preset-update]').count()) === 0,
    'and the newer version is in',
  );
  await page.click('.tree__row[data-topic="all"]');
  await page.locator('[data-preset-undo]').waitFor();
  await aDayLater();
  await ok(
    async () => (await page.locator('[data-preset-undo]').count()) === 0,
    '개요 offers the undo of the update for a day',
  );
  page = await at('project=office-site', 'ai-off');
  await ok(
    async () => (await page.locator('#canvas').innerText()).includes('47180 포트'),
    'AI access off is said, with the port',
  );
}
if (piece(5)) {
  // ---- the chooser is inside the window, and the bars keep their height ----
  for (const [w, h] of [
    [1600, 900],
    [1280, 800],
    [390, 844],
  ] as const) {
    page = await open(w, h, '#project=competition');
    await page.waitForFunction(
      `document.querySelector('#projHead').textContent.includes('공모전')`,
    );
    if (w < 1024) {
      await ok(
        async () =>
          !(await page.locator('#side').isVisible()) && !(await page.locator('#insp').isVisible()),
        `${w}: both columns start closed`,
      );
      await ok(
        async () => (await page.locator('.edge:visible').count()) === 0,
        `${w}: no edge to drag`,
      );
      await page.click('#sideBtn');
    }
    const box = (await page.locator(OPEN).boundingBox())!;
    const bar = (await page.locator('#bar').boundingBox())!;
    const head = (await page.locator('#projHead').boundingBox())!;
    await ok(
      box.y >= head.y &&
        box.y + box.height <= head.y + head.height &&
        box.x >= 0 &&
        box.x + box.width <= w &&
        head.height === bar.height,
      `${w}: the chooser stands whole inside the head of its column`,
    );
    await page.click(OPEN);
    await settled(page);
    const menu = (await page.locator('#projMenu [role=menu]').boundingBox())!;
    await ok(
      menu.x >= 0 && menu.x + menu.width <= w && menu.y + menu.height <= h,
      `${w}: its menu opens inside the window`,
    );
    await ok(
      async () => await page.evaluate('document.documentElement.scrollWidth <= innerWidth'),
      `${w}: nothing is wider than the window`,
    );
  }
  await page.keyboard.press('Escape');
  await page.click('.tree__row[data-topic="all"]');
  await ok(
    async () => !(await page.locator('#side').isVisible()),
    '390: a press in the tree shows the cards',
  );
  await pick(page, 'button');
  await ok(
    async () => (await page.locator('#insp').isVisible()) && (await props(page)).startsWith('버튼'),
    '390: a pressed card brings its panel up',
  );

  // ---- the tables of the screens: this low a window puts even the sample's few rows under the edge ----
  /** Whether every table shown fits its frame and, `edge` given, the heads of the first stay there at its last row. */
  const kept = (edge?: string) =>
    page.evaluate(`(() => {
    const wraps = [...document.querySelectorAll('.ui-table-wrap')].filter((e) => e.checkVisibility());
    const at = (e) => e.getBoundingClientRect(), last = [...wraps[0].querySelectorAll('tbody tr')].at(-1);
    last.scrollIntoView({ block: 'center' });
    const from = ${edge};
    return wraps.every((e) => e.scrollWidth <= e.clientWidth) && (from === undefined ||
      (at(wraps[0]).top < from && Math.abs(at(wraps[0].querySelector('thead')).top - from) < 1));
  })()`);
  const CANVAS = "at(document.querySelector('#canvas')).top";
  for (const w of [1440, 390]) {
    page = await open(w, 180, '#project=office-site');
    await rail('activity');
    // under 42rem its rows are lines of their own, with no heads
    await ok(() => kept(w < 600 ? undefined : CANVAS), `${w}: 활동 fits, its heads stay in view`);
    await rail('from-code');
    await ok(
      () => kept(CANVAS),
      `${w}: 코드에서 찾기, its values: they fit, the heads stay in view`,
    );
    await page.locator('.screen [role=tab]').nth(1).click();
    await ok(() => kept(CANVAS), `${w}: 코드에서 찾기, its components: the same`);
    await rail('figma');
    await ok(() => kept(CANVAS), `${w}: Figma 변수 fits, its heads stay in view`);
  }
  await page.setViewportSize({ width: 1440, height: 180 });
  await page.goto(await served('catalog', 'sitemap'));
  await ok(
    () => kept("at(document.querySelector('main > .ui-sticky-header')).bottom"),
    '1440: 사이트맵 fits, its heads stay under the name of the table',
  );

  // ---- what the program's window on Windows hears of unsaved work: it does not update by itself meanwhile ----
  // the sample's change from outside comes when the check says so
  page = await open(
    1600,
    900,
    '?sample=outside#topic=values',
    `window.heard = [];
  window.chrome = { ...window.chrome, webview: {
    postMessage: (m) => /^(changed|unsaved|saved)$/.test(m) && window.heard.push(m),
    addEventListener() {}, removeEventListener() {},
  } };
  const wait = window.setTimeout;
  window.setTimeout = (act, ms, ...more) =>
    ms === 1500 ? ((window.outside = act), 0) : wait(act, ms, ...more);`,
  );
  const hears = (what: string, when: string) =>
    ok(async () => (await page.evaluate('heard.at(-1)')) === what, `${when}: ${what}`);
  await value('color/accent').fill('#c4553a');
  await hears('saved', 'a value changed with no project, which has nowhere to be saved');
  await choose(page, 'office-site');
  await hears('saved', 'a project opened');
  await page.click('.tree__row[data-topic="values"]');
  await value('color/accent').fill('#c4');
  await hears('unsaved', 'text in a field that is no value yet');
  await value('color/accent').fill('#c4553a');
  await page.reload();
  await drawn(page, false);
  await hears('changed', 'a changed value, after the page was opened anew');
  await page.click('.rail__b[data-pane-go="changes"]');
  await page.click('[data-reset]:visible');
  await hears('saved', 'the changes taken back');
  await page.click('.rail__b[data-pane-go="tree"]');
  await page.click('#projMenu [aria-haspopup]');
  await page.click('#projMenu [data-ask="link"]');
  await hears('unsaved', 'an open dialog');
  await page.keyboard.press('Escape');
  await hears('saved', 'and closed');
  await rail('from-code');
  await page.getByLabel('#2e7d32 고르기').check();
  await hears('unsaved', 'a value ticked in 코드에서 찾기');
  await page.getByLabel('#2e7d32 고르기').press('Space');
  await hears('saved', 'and the tick taken back');
  await page.getByLabel('#2e7d32 고르기').check();
  await rail('map');
  await hears('saved', 'and the screen left');
  await page.getByRole('button', { name: '시스템 줄 추가' }).click();
  await page.getByLabel('시스템: 프로젝트의 경로').fill('src/lib/ui');
  await hears('unsaved', 'a row begun in 디자인 파일 위치');
  await page.evaluate('outside()');
  await ok(
    async () =>
      (await page.getByLabel('시스템: 프로젝트의 경로').last().inputValue()) === 'src/lib/ui',
    'which stays when the map is written elsewhere',
  );
  await page.getByRole('button', { name: 'src/lib/ui 지우기' }).click();
  await ok(
    async () =>
      (await page.getByLabel('공개 파일: 프로젝트의 경로').inputValue()) === 'public/logo.svg',
    'taken out, the rows are those of the map as it is now',
  );
  await hears('saved', 'and nothing is unsaved');
}
await b.close();
logs.forEach((l) => console.log('console: ' + l));
const held = end();
process.exit(held && !logs.length ? 0 : 1);
