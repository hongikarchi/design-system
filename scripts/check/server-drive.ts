// Drive the program as a person uses it: the screens on the program's real server and a real folder (no sample).
// A small web project is made in a temporary folder, with a port and a settings folder of its own, and all of it goes
// when the check ends: no project of the person is touched.
//   node scripts/check/server-drive.ts [--shots]
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { launch, ROOT, SHOTS } from './edge.ts';

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const freePort = (): Promise<number> =>
  new Promise((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => done(port));
    });
  });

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
  { cwd: ROOT, env, stdio: 'ignore' },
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

  // link
  await p.click(menu);
  await p.waitForSelector('#projMenu [data-ask="link"]');
  await p.locator('#projMenu', { hasText: '연결한 프로젝트가 없습니다' }).waitFor();
  ok(true, 'no project yet');
  await p.click('#projMenu [data-ask="link"]');
  const link = dialog.getByRole('button', { name: '연결', exact: true });
  await dialog.locator('input').fill(path.join(temp, 'nowhere'));
  await link.click();
  await dialog.getByText('git 저장소 안에 있지 않습니다').waitFor();
  ok(true, 'a folder that is not there is refused at the field, in Korean');
  await dialog.locator('input').fill(root);
  await link.click();
  await p.locator('#projHead', { hasText: 'trial-site' }).waitFor();
  await p.getByRole('heading', { name: '개요' }).waitFor();
  await shot('overview');
  const overview = await p.locator('#insp').innerText();
  ok(
    overview.includes(root) && overview.includes('web 틀') && overview.includes(CSS),
    'linked: the overview says the folder, the layout and the value file',
  );
  ok((await p.locator('#projHead').innerText()).includes('main'), 'and the branch');

  // the cards wear the project's values, also a changed one that is not written yet
  const button = () =>
    p.evaluate(
      `getComputedStyle(document.querySelector('.cell[data-id="button"] .ui-button')).backgroundColor`,
    );
  ok((await button()) === 'rgb(10, 125, 79)', "a card's button has the project's own colour");
  await p.click('[data-topic="values"]');
  const cta = row('color/cta').locator('[data-kind=hex]');
  await cta.fill('#c01f5b');
  ok((await button()) === 'rgb(192, 31, 91)', 'and a changed one before it is written');
  await cta.fill('#0a7d4f');
  ok(
    (await button()) === 'rgb(10, 125, 79)' && !css().includes('#c01f5b'),
    'and not once taken back',
  );

  // values
  await p.evaluate(`location.hash = 'project=trial-site&topic=values'`);
  await p.reload();
  await row('color/accent').waitFor();
  await shot('values');
  ok(
    (await row('space/gutter').count()) === 1,
    "the project's own values are listed, whatever their names",
  );
  const field = row('color/accent').locator('input[type=text], .trow__v').first();
  await field.click();
  await field.fill('#336699');
  await field.press('Enter');
  ok(css().includes('#d0664a'), 'a typed value writes nothing yet');
  await p.click('.rail__b[data-pane-go="changes"]');
  await p
    .getByRole('button', { name: /미리보기/ })
    .first()
    .click();
  await dialog.locator('.ui-diff-view').waitFor();
  await shot('preview');
  const shown = await dialog.innerText();
  ok(
    shown.includes('--color-accent: #336699;') &&
      shown.includes('main') &&
      shown.includes('--color-focus'),
    'the preview shows the change, the branch and what changes with it',
  );
  ok(css().includes('#d0664a'), 'the preview writes nothing');
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  ok(css().includes('--color-accent: #336699;'), 'the write is in the file');
  ok(git('diff', '--name-only').trim() === CSS, 'and in no other file');

  // a change made elsewhere
  fs.writeFileSync(path.join(root, CSS), css().replace('24px', '32px'));
  await p.waitForFunction(
    `document.querySelector('#values .trow[data-path="space/gutter"] .trow__v')?.value.startsWith('32')`,
    null,
    { timeout: 5000 },
  );
  ok(true, 'a change made in the folder shows by itself');

  // a part of the preset, with the choice of a value file once the project has several
  const add = async () => {
    await p.goto(url + '#project=trial-site&open=link');
    await p.reload();
    await p.locator('#props [data-part-add]').click();
  };
  await add();
  await dialog.locator('.ui-accordion').first().waitFor();
  await shot('part');
  ok(
    (await dialog.innerText()).includes('src/components/link'),
    'a part only the preset has: the preview names its folder',
  );
  const folder = dialog.locator('.ui-accordion', { hasText: 'src/components/link' }).first();
  await folder.locator('summary').first().click();
  await folder.locator('summary', { hasText: 'Link.tsx' }).click();
  await folder.locator('.ui-diff-view').waitFor();
  await shot('part-file');
  ok(
    (await folder.innerText()).includes('export function Link'),
    'and a file opens with its lines',
  );
  await dialog.locator('[data-write]').click();
  await dialog.waitFor({ state: 'detached' });
  await p.locator('#props [data-part-delete]').waitFor();
  ok(
    fs.existsSync(path.join(root, 'src/components/link/Link.tsx')),
    'written, and the card says the project has it',
  );

  // the activity
  await p.click('[data-screen-go="activity"]');
  await p.locator('.screen tbody tr').first().waitFor();
  await shot('activity');
  ok(
    (await p.locator('.screen tbody').innerText()).includes('--color-accent'),
    'the activity lists the write',
  );

  // unlink
  await p.click('.rail__b[data-pane-go="tree"]');
  await p.click(menu);
  await p.click('#projMenu [data-ask="unlink"]');
  await p.locator('#dialogs').getByRole('button', { name: /끊기/ }).click();
  await p.waitForFunction(`!document.querySelector('#dialogs > *')`);
  await p.click(menu);
  ok(
    (await p.locator('#projMenu').innerText()).includes('연결한 프로젝트가 없습니다'),
    'unlinked: the list is empty',
  );
  ok(css().includes('#336699') && css().includes('32px'), 'and the folder is as it was');
  ok(!errors.length, 'no error on the page: ' + errors.join('; '));
} catch (error) {
  ok(false, String(error).slice(0, 400));
} finally {
  await b.close();
  vite.kill();
  await wait(1000); // the server ends with it
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
