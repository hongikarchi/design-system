// 화면 비교 on the program as it is given out: the server serves the built page with its policy, and the compared pages at
// an address of their own (docs/rust-server.md, "The address of compared pages"). A small site is made in a temporary
// folder and one near colour merged: each page's differences are those written down here, also of a page that draws
// itself with a script and of one that lets no script run; a page that does not tell what it is is shown all the same.
// No frame can be read from the program's page.
//   node scripts/check/compared-pages.ts [--shots]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Page } from 'playwright';
import type { Preview, Project } from '../../contracts/operations.ts';
import { launch, ROOT, SHOTS } from './edge.ts';
import { ownServer } from './own-server.ts';
import { checks } from './wait.ts';

const { ok, end } = checks();
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-compared-')));
const root = path.join(temp, 'site');

/** A page of the site; its second line of text has the colour that is merged. */
const pageOf = (name: string, head = '', body = '') => `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">${head}
  <title>${name}</title>
  <link rel="stylesheet" href="css/site.css">
  <style>
    .lead { color: #676767; }
    .note { color: #666666; }
  </style>
</head>
<body>
  <h1>${name}</h1>
  <p class="lead">관람 안내</p>
  <p class="note">쉬는 날</p>
  <a class="seal" href="plain.html">인</a>${body}
</body>
</html>
`;
const FILES: Record<string, string> = {
  'css/site.css': `body { margin: 0; font: 16px sans-serif; color: #1a1a1a; }
.seal { display: block; width: 48px; height: 48px; background: url(../img/seal.svg); }
`,
  'img/seal.svg':
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="24"/></svg>\n',
  'js/draw.js': `export const draw = (at) => {
  for (const name of ['하나', '둘']) {
    const card = document.createElement('p');
    card.className = 'lead';
    card.textContent = name;
    at.append(card);
  }
};
`,
  'plain.html': pageOf('plain'),
  'drawn.html': pageOf(
    'drawn',
    '',
    `
  <script type="module">
    import { draw } from './js/draw.js';
    draw(document.body);
  </script>`,
  ),
  'strict.html': pageOf(
    'strict',
    `
  <meta http-equiv="content-security-policy" content="script-src 'none'">`,
  ),
  // written anew once it has loaded, so that nothing of what it was given is left to answer
  'anew.html': pageOf(
    'anew',
    '',
    `
  <script>
    addEventListener('load', () => {
      const page = document.documentElement.outerHTML.replace(/<script>[^]*?<\\/script>/, '');
      document.open();
      document.write(page);
      document.close();
    });
  </script>`,
  ),
};
for (const [file, text] of Object.entries(FILES)) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', root, ...args],
    { stdio: 'ignore' },
  );
git('init', '-q', '-b', 'main');
git('-c', 'core.autocrlf=false', 'add', '-A');
git('commit', '-q', '-m', 'start');

/** The groups of the right column, and each page's close-ups with how many places are outlined. */
const LISTED =
  '비교한 화면 조금 달라진 화면 3 drawn drawn.html plain plain.html strict strict.html 눈으로 비교할 화면 1 anew.html anew.html';
const DIFFER: Record<string, string> = {
  'plain.html': '‘관람 안내’ 글자 색 #676767 → #666666 | 2',
  'drawn.html':
    '‘관람 안내’ 글자 색 #676767 → #666666 | ‘하나’ 글자 색 #676767 → #666666 | ‘둘’ 글자 색 #676767 → #666666 | 6',
  'strict.html': '‘관람 안내’ 글자 색 #676767 → #666666 | 2',
  'anew.html': '0',
};

const built = path.join(temp, 'page');
const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const args = [vite, 'build', '--outDir', built, '--logLevel', 'error'];
execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
const server = await ownServer(temp, { DESIGN_SYSTEM_PAGE: built });
const browser = await launch();
try {
  const { id: project } = await server.ask<Project>('create_project', { path: root });
  const color = { kind: 'color', group: 'color' };
  const input = {
    project,
    values: [{ ...color, value: '#666666', name: '--color-soft', merge: ['#676767'] }],
  };
  const { preview } = await server.ask<Preview>('create_values_from_code', {
    ...input,
    dry_run: true,
  });
  await server.ask('create_values_from_code', { ...input, preview });

  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const compared = page.locator('.screen');
  const side = page.locator('.insp--screen');
  /** Opens the comparison, and waits for its end. */
  const compare = async (on: Page = page) => {
    await on.goto(`${server.url}/?project=${project}&screen=activity`, { waitUntil: 'load' });
    await on.locator('.screen tbody tr', { hasText: '저장됨' }).first().click();
    await on.locator('.insp--screen').getByRole('button', { name: '화면 비교' }).click();
    await on.locator('.insp--screen .ui-list__row').first().waitFor({ timeout: 60_000 });
    await on.locator('.ui-progress-bar').waitFor({ state: 'detached', timeout: 60_000 });
  };
  /** What stands of a page: its close-ups, and how many places are outlined on each side. */
  const shown = async (name: string) => {
    await side.locator('.ui-list__row', { hasText: name }).click();
    await compared.getByRole('heading', { name }).waitFor();
    const all = await compared.locator('h3').allInnerTexts();
    const places = await compared.locator('.screen__shot i').count();
    return [...all.slice(1), `${places}`].join(' | ').replace(/\s+/g, ' ');
  };

  // what is opened out of sight is gone when the comparison ends: each frame is asked as it has loaded
  await page.addInitScript(`
    globalThis.read = [];
    document.addEventListener('load', ({ target }) => {
      if (target.localName === 'iframe') read.push(target.contentDocument);
    }, true);
  `);
  await compare();
  await ok(
    async () =>
      (await page.evaluate('read.length >= 8 && read.every((one) => one === null)')) === true,
    'a page opened out of sight cannot be read from here',
  );
  await ok(
    async () => (await side.innerText()).replace(/\s+/g, ' ') === LISTED,
    `the pages stand in their groups: ${(await side.innerText()).replace(/\s+/g, ' ')}`,
  );
  for (const [name, differ] of Object.entries(DIFFER)) {
    const is = await shown(name);
    await ok(is === differ, `${name}: ${is}`);
  }
  await ok(
    async () =>
      (await compared.innerText()).includes('달라진 곳을 찾아 보여 줄 수 없는 화면: anew.html'),
    'one that does not tell what it is is named so',
  );
  await ok(
    async () =>
      (await page
        .evaluate(
          `[...document.querySelectorAll('.screen__shot iframe')].map((one) => one.contentDocument)`,
        )
        .then((all) => JSON.stringify(all))) === '[null,null]',
    'and shown, before and after, also not to be read from here',
  );
  await ok(errors.length === 0, `no error on the page: ${errors.join('; ')}`);
  if (process.argv.includes('--shots')) {
    fs.mkdirSync(SHOTS, { recursive: true });
    await shown('drawn.html');
    for (const [width, scheme] of [
      [1600, 'default'],
      [1600, 'dark'],
      [390, 'default'],
      [390, 'dark'],
    ] as const) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.evaluate(`document.documentElement.dataset.theme = '${scheme}'`);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOTS, `compared-${width}-${scheme}.png`) });
    }
  }
} finally {
  await browser.close();
  await server.end();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(end() ? 0 : 1);
