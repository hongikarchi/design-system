// Drive the program as a person uses it: the screens on the program's real server and a real folder (no sample).
// A small web project is made in a temporary folder, with a port and a settings folder of its own, and all of it goes
// when the check ends: no project of the person is touched.
// `npm run dev`'s one start, a folder refused and linked, its values read and worn by the cards, one changed,
// previewed and written into the file, a change made outside shown, the activity, 화면 비교 with a page gone, unlinked.
//   node scripts/check/server-drive.ts [--shots]
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BUILD, ENV, FOLDER } from '../program/rust-server.ts';
import { launch, ROOT, SHOTS } from './edge.ts';
import { freePort } from './served.ts';
import { turn } from './turn.ts';
import { checks } from './wait.ts';

const { ok, end } = checks();
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

await turn(); // before anything is started, not only before the browser
// here and not while the page waits: the command below then finds it built
execFileSync('cargo', BUILD, { cwd: FOLDER, env: ENV, stdio: 'inherit' });

// ---- the project ----
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-drive-')));
const root = path.join(temp, 'trial-site');
const CSS = 'src/tokens/tokens.css';
const put = (file: string, text: string): void => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
const css = (): string => fs.readFileSync(path.join(root, CSS), 'utf8');
const git = (...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', root, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
put(
  CSS,
  `:root {
  --color-accent: #d0664a;
  --color-focus: var(--color-accent);
  --color-cta: #0a7d4f;
  --space-gutter: 24px;
  --type-body-font-size: 16px;
}
`,
);
put('src/components/button/Button.css', '.button {\n  color: var(--color-focus);\n}\n');
put(
  'src/components/button/Button.tsx',
  `import './Button.css';\nexport const Button = () => null;\n`,
);
put(
  'src/pages/Home.tsx',
  `import { Button } from '../components/button/Button';\nexport { Button };\n`,
);
git('init', '-q', '-b', 'main');
git('add', '-A');
git('commit', '-q', '-m', 'start');

// ---- the program: one command starts the screens and the server ----
const page = await freePort();
const env = {
  ...process.env,
  DESIGN_SYSTEM_PORT: String(await freePort()),
  DESIGN_SYSTEM_DATA: path.join(temp, 'settings'),
};
const vite = spawn(
  process.execPath,
  [
    path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
    ...['--host', '127.0.0.1', '--port', String(page), '--strictPort', '--bypass-lock'],
  ],
  // Vite ends when its input does: the pipe closes with this process, also when that is killed
  { cwd: ROOT, env, stdio: ['pipe', 'ignore', 'ignore'] },
);
const url = `http://127.0.0.1:${page}/`;
for (let i = 0; i < 100; i += 1) {
  if (
    await fetch(url).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  await wait(200);
}

const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(String(e.message ?? e)));
  const shot = async (name: string) => {
    if (process.argv.includes('--shots')) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await p.screenshot({ path: path.join(SHOTS, `server-${name}.png`) });
    }
  };
  const menu = '#projMenu [aria-haspopup]';
  const dialog = p.locator('#dialogs > .ui-modal');
  const row = (name: string) => p.locator(`#values .trow[data-path="${name}"]`);
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForSelector('#projHead *', { timeout: 60000 });

  /** What the program itself looks like: its own places, as they are drawn. */
  const program = () =>
    p.evaluate(`['body', '#rail .rail__b', '#side', '#bar', '.cell', '.cell__name', '.trow__n', '#insp h2', '#themeBtn']
      .map((one) => {
        const el = document.querySelector(one), c = el && getComputedStyle(el);
        return c ? [one, c.color, c.backgroundColor, c.fontSize, c.fontFamily, c.borderRadius].join(' | ') : one;
      }).join('\\n')`);
  /** The first of the program's places that is not as it was. */
  const differs = async (was: unknown) => {
    const now = String(await program()).split('\n');
    return now.find((line, i) => line !== String(was).split('\n')[i]) ?? 'nothing differs';
  };
  const theme = async (id: string) => {
    await p.click('#themeBtn');
    await p.click(`#themes [data-value="${id}"]`);
  };
  const styleOf = (selector: string, what: string) =>
    p.evaluate(`getComputedStyle(document.querySelector('${selector}')).${what}`);
  const light = await program();
  await theme('dark');
  const dark = await program();
  await theme('default');

  // link
  const firstLink = p.locator('#projMenu > [data-ask="link"]');
  await firstLink.waitFor();
  await ok(
    (await p.locator('#projHead > b').innerText()) === '사무실 기본',
    'first link beside the preset name',
  );
  await firstLink.click();
  const link = dialog.getByRole('button', { name: '연결', exact: true });
  await dialog.locator('input').fill(path.join(temp, 'nowhere'));
  await link.click();
  await dialog.getByText('git 저장소 안에 있지 않습니다').waitFor();
  await ok(true, 'a folder that is not there is refused at the field, in Korean');
  await dialog.locator('input').fill(root);
  await link.click();
  await p.locator('#projHead', { hasText: 'trial-site' }).waitFor();
  await p.getByRole('heading', { name: '개요' }).waitFor();
  await shot('overview');
  await ok(
    /* the value file comes with the details, which are read after the overview is there */
    async () => {
      const overview = await p.locator('#insp').innerText();
      return overview.includes(root) && overview.includes('web 틀') && overview.includes(CSS);
    },
    'linked: the overview says the folder, the layout and the value file',
  );
  await ok(
    async () => (await p.locator('#projHead').innerText()).includes('main'),
    'and the branch',
  );

  // the cards wear the project's values, also a changed one that is not written yet
  const button = () =>
    p.evaluate(
      `getComputedStyle(document.querySelector('.cell[data-id="button"] .ui-button')).backgroundColor`,
    );
  await ok(
    async () => (await button()) === 'rgb(10, 125, 79)',
    "a card's button has the project's own colour",
  );
  // and so does an example screen, as 모습 shows it
  const example = await b.newPage();
  const project = new URLSearchParams(new URL(p.url()).hash.slice(1)).get('project');
  await example.goto(`${url}screens/overview?theme=dark&project=${project}`);
  await example.waitForSelector('.ui-app-frame');
  await ok(
    async () =>
      (await example.evaluate(
        `getComputedStyle(document.documentElement).getPropertyValue('--color-cta').trim()`,
      )) === '#0a7d4f',
    "an example screen stands in the project's own values",
  );
  console.log('DBG', p.url(), await example.evaluate(`document.documentElement.outerHTML.slice(-900) + getComputedStyle(document.documentElement).getPropertyValue('--color-cta')`));
  if (process.env.DBG) process.exit(1);
  await example.close();
  await p.click('[data-topic="values"]');
  const cta = row('color/cta').locator('[data-kind=hex]');
  await cta.fill('#c01f5b');
  await ok(
    async () => (await button()) === 'rgb(192, 31, 91)',
    'and a changed one before it is written',
  );
  await cta.fill('#0a7d4f');
  await ok(
    async () => (await button()) === 'rgb(10, 125, 79)' && !css().includes('#c01f5b'),
    'and not once taken back',
  );

  // a project nobody could read: one colour for everything, in letters too large
  const good = css();
  const GREY = 'rgb(119, 119, 119)';
  put(
    CSS,
    good.replace(
      ':root {',
      `:root {
  ${['ink', 'ink-2', 'ink-3', 'ground', 'ground-2', 'surface', 'line'].map((name) => `--color-${name}: #777777;`).join('\n  ')}
  --type-body: 40px;
  --radius-l: 60px;
  --screen-side: 900px;`,
    ) +
      `:root[data-theme='dark'] {
  --color-ink: #333333;
  --color-ground-2: #333333;
}
`,
  );
  const STAGE = '.cell[data-id="button"] .cell__stage';
  await p.waitForFunction(
    `getComputedStyle(document.querySelector('${STAGE}')).color === '${GREY}'`,
    null,
    { timeout: 15000 },
  );
  await p.click('[data-topic="all"]');
  await shot('unreadable');
  await ok(
    async () =>
      (await styleOf(STAGE, 'backgroundColor')) === GREY &&
      (await styleOf(STAGE, 'fontSize')) === '40px',
    'an unreadable project is unreadable on its cards',
  );
  await ok(
    async () => (await program()) === light,
    'and the program around them is as it was: ' + (await differs(light)),
  );
  await theme('dark');
  await shot('unreadable-dark');
  await ok(
    async () =>
      (await styleOf(STAGE, 'backgroundColor')) === 'rgb(51, 51, 51)' && (await program()) === dark,
    'in the dark the cards have its dark values, and the program its own: ' + (await differs(dark)),
  );
  await theme('default');
  const cell = (id: string) => p.locator(`.cell[data-id="${id}"]`);
  await cell('dropdown-menu').scrollIntoViewIfNeeded();
  await cell('dropdown-menu').locator('[aria-haspopup]').first().click();
  await ok(
    async () =>
      (await styleOf('.cell[data-id="dropdown-menu"] [role=menu]', 'backgroundColor')) === GREY,
    "a sample's open menu is the project's",
  );
  await p.keyboard.press('Escape');
  await cell('toast').scrollIntoViewIfNeeded();
  await cell('toast').locator('.cell__stage button').first().click();
  await ok(
    async () => (await p.locator('.ui-toast.is-worn').count()) > 0,
    'and so is a message a sample gives',
  );
  await cell('modal').scrollIntoViewIfNeeded();
  await cell('modal').locator('.cell__stage button').first().click();
  await ok(
    async () => (await styleOf('dialog.ui-layer[open]', 'backgroundColor')) === GREY,
    'and its dialog',
  );
  await p.keyboard.press('Escape');
  await p.waitForFunction(`!document.querySelector('dialog[open]')`);
  fs.writeFileSync(path.join(root, CSS), good);
  await p.waitForFunction(
    `getComputedStyle(document.querySelector('${STAGE}')).color !== '${GREY}'`,
    null,
    { timeout: 15000 },
  );
  await theme('dark');
  await ok(
    async () => (await styleOf(STAGE, 'colorScheme')) === 'light' && (await program()) === dark,
    'a project without dark values stays as it is while the program is dark',
  );
  await theme('default');

  // values
  await p.evaluate(`location.hash = 'project=trial-site&topic=values'`);
  await p.reload();
  await row('color/accent').waitFor();
  await shot('values');
  await ok(
    async () => (await row('space/gutter').count()) === 1,
    "the project's own values are listed, whatever their names",
  );
  const field = row('color/accent').locator('input[type=text], .trow__v').first();
  await field.click();
  await field.fill('#336699');
  await field.press('Enter');
  await ok(css().includes('#d0664a'), 'a typed value writes nothing yet');
  await p.click('.rail__b[data-pane-go="changes"]');
  await p
    .getByRole('button', { name: /미리보기/ })
    .first()
    .click();
  await dialog.locator('.ui-diff-view').waitFor();
  await shot('preview');
  const shown = await dialog.innerText();
  await ok(
    shown.includes('--color-accent: #336699;') &&
      shown.includes('main') &&
      shown.includes('--color-focus'),
    'the preview shows the change, the branch and what changes with it',
  );
  await ok(css().includes('#d0664a'), 'the preview writes nothing');
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  await ok(css().includes('--color-accent: #336699;'), 'the write is in the file');
  await ok(git('diff', '--name-only').trim() === CSS, 'and in no other file');

  // a change made elsewhere
  fs.writeFileSync(path.join(root, CSS), css().replace('24px', '32px'));
  await p.waitForFunction(
    `document.querySelector('#values .trow[data-path="space/gutter"] .trow__v')?.value.startsWith('32')`,
    null,
    { timeout: 5000 },
  );
  await ok(true, 'a change made in the folder shows by itself');

  // the values as Figma variables, with what was just written
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.click('[data-screen-go="figma"]');
  await p.locator('.screen tbody tr').first().waitFor();
  await shot('figma');
  await p.locator('.screen__head button').click();
  await p.locator('.ui-toast', { hasText: '복사했습니다' }).waitFor();
  const copied = JSON.parse(String(await p.evaluate('navigator.clipboard.readText()'))) as {
    name: string;
    variables: { name: string; type: string; value: string | number; alias?: string }[];
  }[];
  const variable = (name: string) =>
    JSON.stringify(copied.flatMap((c) => c.variables).find((one) => one.name === name));
  await ok(
    variable('color/focus') ===
      '{"name":"color/focus","type":"COLOR","value":"#336699","alias":"color/accent"}' &&
      variable('space/gutter') === '{"name":"space/gutter","type":"FLOAT","value":32}',
    'the values as Figma variables have what was written, a reference as an alias',
  );

  // a part of the preset, with the choice of a value file once the project has several
  const add = async () => {
    await p.goto(url + '#project=trial-site&open=link');
    await p.reload();
    await p.locator('#props [data-part-add]').click();
  };
  await add();
  await dialog.locator('.ui-accordion').first().waitFor();
  await shot('part');
  await ok(
    async () =>
      (await dialog.innerText()).includes('src/components/link') &&
      (await dialog.innerText()).includes('함께 저장합니다'),
    'the part preview names its folder and explains the supporting files',
  );
  const folder = dialog.locator('.ui-accordion', { hasText: 'src/components/link' }).first();
  await folder.locator('summary').first().click();
  await folder.locator('summary', { hasText: 'Link.tsx' }).click();
  await folder.locator('.ui-diff-view').waitFor();
  await shot('part-file');
  await ok(
    async () => (await folder.innerText()).includes('export function Link'),
    'and a file opens with its lines',
  );
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  await p.locator('#props [data-part-delete]').waitFor();
  await ok(
    fs.existsSync(path.join(root, 'src/components/link/Link.tsx')),
    'written, and the card says the project has it',
  );

  // a newer version of the preset: the record says an older one, of which one file was changed here
  const LINK = 'src/components/link/Link.tsx';
  const TEST = 'src/components/link/Link.test.tsx';
  const link2 = fs.readFileSync(path.join(root, LINK), 'utf8');
  const RECORD = 'design-system.json';
  const record = JSON.parse(fs.readFileSync(path.join(root, RECORD), 'utf8')) as {
    source: { commit: string };
    files: Record<string, { sha256: string }>;
  };
  const sha = (text: string) => createHash('sha256').update(text).digest('hex');
  record.source.commit = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD~1'], {
    encoding: 'utf8',
  }).trim();
  record.files[LINK]!.sha256 = sha('// an older one\n');
  record.files[TEST]!.sha256 = sha('// an older test\n');
  put(LINK, '// an older one\n');
  put(TEST, "// the project's own test\n");
  put(RECORD, JSON.stringify(record, null, 2) + '\n');
  await p.goto(url + '#project=trial-site');
  await p.reload();
  await p.locator('[data-preset-update]').click();
  await p.locator('[data-kept]').waitFor();
  await p.locator('[data-kept] summary').first().click();
  await shot('update');
  const bringing = await dialog.innerText();
  await ok(
    bringing.includes('직접 고친 값과 파일은 그대로 남습니다.') &&
      bringing.includes(TEST) &&
      bringing.includes("// the project's own test"),
    'a newer version: the file changed here is shown first, as one that stays',
  );
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  await ok(
    fs.readFileSync(path.join(root, LINK), 'utf8') === link2 &&
      fs.readFileSync(path.join(root, TEST), 'utf8') === "// the project's own test\n",
    'written: the older file is the new one, and the one changed here is as it was',
  );
  await p.waitForFunction(`!document.querySelector('[data-preset-update]')`);
  await p.locator('[data-preset-undo]').click();
  await dialog.locator('[data-write]').waitFor();
  await ok(
    (await dialog.innerText()).includes('이전 상태로 되돌리기'),
    'the overview offers undo through the change dialog',
  );
  await dialog.getByRole('button', { name: '취소' }).click();
  await dialog.waitFor({ state: 'detached' });

  // the activity
  await p.click('[data-screen-go="activity"]');
  await p.locator('.screen tbody tr').first().waitFor();
  await shot('activity');
  await ok(
    async () => (await p.locator('.screen tbody').innerText()).includes('--color-accent'),
    'the activity lists the write',
  );

  await p
    .locator('.screen tbody tr')
    .filter({ hasText: '프리셋 새 버전 받기' })
    .filter({ hasText: '저장됨' })
    .first()
    .click();
  await p.locator('.insp--screen').getByRole('button', { name: '저장 전으로 되돌리기' }).click();
  await ok(
    (await dialog.innerText()).includes('저장 전으로 되돌리기'),
    'the activity opens the undo dialog',
  );
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  await ok(
    fs.readFileSync(path.join(root, LINK), 'utf8') === '// an older one\n',
    '활동 undoes the update',
  );

  // 화면 비교 of a write one of whose pages was deleted since: it opens the others, and keeps no page it opened out of
  // sight (issue #576)
  for (const name of ['stays', 'goes'])
    put(
      `${name}.html`,
      `<!doctype html>\n<html lang="ko">\n<head>\n  <meta charset="utf-8">\n  <title>${name}</title>\n  <style>\n    p { color: #123456; }\n  </style>\n</head>\n<body>\n  <p>쪽</p>\n</body>\n</html>\n`,
    );
  git('add', '-A');
  git('commit', '-q', '-m', 'pages');
  await p.evaluate(`(async () => {
    const ask = (name, input) => fetch('/api/v1/' + name, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }).then((r) => r.json());
    const [{ id: project }] = await ask('list_projects', {});
    const input = { project, values: [{ kind: 'color', value: '#123456', name: '--color-page', group: 'color' }] };
    const { preview } = await ask('create_values_from_code', { ...input, dry_run: true });
    await ask('create_values_from_code', { ...input, preview });
  })()`);
  fs.rmSync(path.join(root, 'goes.html'));
  await p
    .locator('.screen tbody tr')
    .filter({ hasText: '코드에서 찾은 값 저장' })
    .filter({ hasText: '저장됨' })
    .first()
    .click();
  await p.locator('.insp--screen').getByRole('button', { name: '화면 비교' }).click();
  await p.locator('.screen').getByText('열지 못한 화면: goes.html').waitFor();
  await p.locator('.insp--screen').getByRole('button', { name: 'stays.html' }).click();
  await ok(
    async () =>
      (await p.locator('.screen__shot iframe').count()) > 0 &&
      (await p.locator('body > iframe').count()) === 0,
    '화면 비교 with a page deleted since shows the other, and leaves no page open out of sight',
  );

  // unlink
  await p.click('.rail__b[data-pane-go="tree"]');
  await p.click(menu);
  await p.click('#projMenu [data-ask="unlink"]');
  await p.locator('#dialogs').getByRole('button', { name: /끊기/ }).click();
  await p.waitForFunction(`!document.querySelector('#dialogs > *')`);
  await ok(async () => firstLink.isVisible(), 'unlinked: the list is empty');
  await ok(css().includes('#336699') && css().includes('32px'), 'and the folder is as it was');
  await ok(!errors.length, 'no error on the page: ' + errors.join('; '));
} catch (error) {
  await ok(false, String(error).slice(0, 400));
  // what the screen showed and what the server says at that moment: 프리셋 새 버전 받기 once did not come, and left no trace
  const now = b.contexts()[0]?.pages()[0];
  const answer = now?.evaluate(`(async () => {
    const ask = (name, input) => fetch('/api/v1/' + name, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }).then((r) => r.json());
    const [first] = await ask('list_projects', {});
    return JSON.stringify({ at: location.hash, column: document.querySelector('#insp')?.innerText.slice(0, 600),
      project: first && (await ask('get_project', { project: first.id })) });
  })()`);
  console.log('then: ' + (await answer?.catch(String)));
} finally {
  await b.close();
  vite.kill();
  await wait(1000); // the server ends with it
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(end() ? 0 : 1);
