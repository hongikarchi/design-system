// 모습, where a project's look is picked (issue #750): the four steps on sample content.
//   every look on the same example screen; the samples that dress no project have no button; one large; before saving
//   nothing is written, and what changes is told; after saving the project has the look, and it is taken back; a page
//   the program does not write into is said with what to do by hand, and there is nothing to save with; at 390 wide
//   no step has anything cut
// What is written into the files is held by tests/server/look.test.ts, that the pictures stand in the project's own
// values by server-drive.ts.
//
// node scripts/check/looks.ts        (about 20 s, and the build of the page)
import { launch } from './edge.ts';
import { page as served } from './served.ts';
import { checks } from './wait.ts';

const { ok, end } = checks();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));

const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
const sees = (text: string) => () => page.getByText(text).first().isVisible();
const shots = page.locator('.screen__shot iframe');
const pictures = () => page.frames().filter((frame) => frame.url().includes('/screens/'));
/** What the pictures show: each one's screen and look, once it is drawn. */
const drawn = () =>
  Promise.all(
    pictures().map((frame) =>
      frame.evaluate<string>(
        `document.querySelector('.ui-app-frame') ? location.pathname.split('/')[2] + ' ' + document.documentElement.dataset.theme : 'not yet'`,
      ),
    ),
  );
const show =
  (...what: string[]) =>
  async () =>
    (await drawn()).sort().join() === what.sort().join();
const open = async (sample = '') => {
  await page.goto('about:blank'); // the same address again would not load the page anew
  await page.goto(await served('catalog', `?sample=${sample}#project=office-site&screen=looks`));
  await shots.first().waitFor();
};
const large = () => page.locator('[data-look="neobrutalism"] button').click();
/** The step on a phone: nothing of it reaches past the window. */
const fits = async (step: string) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cut = () =>
    page.evaluate<string[]>(`[...document.querySelectorAll('.canvas *:not(iframe, [inert] *)')]
      .filter((el) => { const { left, right, width } = el.getBoundingClientRect(); return width && !el.closest('.ui-vh') && (left < 0 || right > innerWidth + 0.5); })
      .map((el) => el.className || el.tagName)`);
  await ok(async () => !(await cut()).length, `nothing is cut at 390: ${step}`);
  await page.setViewportSize({ width: 1440, height: 1000 });
};
const NOW = '[data-look]:has(.ui-tag)';

await open();
await ok(
  show('overview default', 'overview dark', 'overview neobrutalism', 'overview bento'),
  'every look is drawn on the same screen',
);
await ok(
  () => page.locator(`${NOW}[data-look="default"]`).isVisible(),
  'the look the project has now is said at its picture',
);
await ok(
  async () => (await page.locator('.look__samples :is(button, a):not([inert] *)').count()) === 0,
  'a sample that dresses no project has nothing to press',
);
await page.getByRole('radio', { name: '지표' }).click();
await ok(
  show('figures default', 'figures dark', 'figures neobrutalism', 'figures bento'),
  'the charts, in every look',
);
await page.getByRole('radio', { name: '문의' }).click();
await ok(
  show('questions default', 'questions dark', 'questions neobrutalism', 'questions bento'),
  'another example screen, in every look',
);
await fits('choose');

await large();
await ok(show('questions neobrutalism'), 'one large, on the screen that was chosen');
await ok(
  () => page.evaluate(`document.activeElement?.textContent === '크게 보기: 네오 브루탈리즘'`),
  'the keyboard goes on from the title of the step',
);
await fits('large');

await press('내 프로젝트에서 미리 보기');
await ok(
  show('questions default', 'questions neobrutalism'),
  'before saving: the look of now beside the new one',
);
await ok(sees('아직 저장하지 않았습니다.'), 'it says that nothing is written yet');
await ok(sees('첫머리 한 줄에 모습의 이름을 적습니다.'), 'and what is done to the page');
await fits('before saving');
await press('취소');
await press('모든 모습');
await ok(
  () => page.locator(`${NOW}[data-look="default"]`).isVisible(),
  'given up: the project has the look it had',
);

await large();
await press('내 프로젝트에서 미리 보기');
await press('프로젝트에 저장');
await ok(sees('모습을 바꿨습니다: 네오 브루탈리즘.'), 'after saving: it says what was done');
await fits('after saving');
await press('다른 모습 보기');
await ok(
  () => page.locator(`${NOW}[data-look="neobrutalism"]`).isVisible(),
  'the project has the new look',
);
await large();
await press('내 프로젝트에서 미리 보기');
await ok(sees('이미 이 모습입니다.'), 'the look it has: nothing to write');
await ok(
  async () => (await page.locator('[data-write]').count()) === 0,
  'and nothing to save with',
);

await open();
await page.locator('[data-look="dark"] button').click();
await press('내 프로젝트에서 미리 보기');
await press('프로젝트에 저장');
await press('저장 전으로 되돌리기');
await press('이전 상태로 되돌리기');
await ok(
  () => page.locator(`${NOW}[data-look="default"]`).isVisible(),
  'taken back: the project has the look it had',
);

await open('page-by-hand');
await large();
await press('내 프로젝트에서 미리 보기');
await ok(sees('직접 적고'), 'a page the program does not write into: what to do by hand');
await ok(
  async () => (await page.locator('[data-write]').count()) === 0,
  'and nothing to save with there',
);
await ok(errors.length === 0, `no error on the page ${errors.join('; ')}`);

await browser.close();
process.exit(end() ? 0 : 1);
