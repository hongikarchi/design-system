// Whether the released program, whose window is in Swift, brings a person to the window in Rust by its own update, and
// that one to the next (docs/adr/ADR-013-one-window-in-rust.md). The program is taken from its release; the newer ones
// are its files with the window of `desktop/` in the place of the old one. All of them are given a key and an update list
// of this check and signed anew, since the release's key is nobody's to see: so what is tried is the released program's
// code and not that the real key signs what the real one takes.
//
// It takes the person's own places (the bundle id, the settings, the port): for GitHub's machine only.
//
//   node scripts/program/build-mac.ts --rust-window
//   node scripts/check/from-released-mac.ts
import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { appcast, signatureOf } from '../program/appcast.ts';

if (!process.env.GITHUB_ACTIONS)
  throw new Error("for GitHub's machine: it takes a person's own places");
const RELEASED = '0.30.0';
const ARCHIVE = `https://github.com/hongikarchi/design-system/releases/download/v${RELEASED}/DesignSystem-mac.zip`;
const ROOT = path.resolve(import.meta.dirname, '../..');
const WINDOW = path.join(ROOT, 'release/mac/Design System.app/Contents/MacOS/DesignSystem');
const DATA = path.join(os.homedir(), 'Library/Application Support/design-system');
const APP = '/Applications/Design System.app';
const ID = 'com.hongikarchi.design-system';
const API = 'http://127.0.0.1:47180';
const GOOD = '99.0.0';
const NEXT = '99.1.0';
const BROKEN = '99.2.0';

if (fs.existsSync(APP) || fs.existsSync(DATA)) throw new Error('the program is installed here');
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-window-')));
const run = (command: string, ...args: string[]): string =>
  execFileSync(command, args, { encoding: 'utf8' }).trim();
const tried = (command: string, ...args: string[]): string => {
  const { stdout, stderr } = spawnSync(command, args, { encoding: 'utf8' });
  return `${stdout}${stderr}`.trim();
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function until(what: () => unknown, seconds: number): Promise<boolean> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(500))
    if (await what()) return true;
  return false;
}
const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64');
const open = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
const archives = new Map<string, Buffer>();
let given = GOOD;
const fetched: string[] = [];
/** What the page of a trial tells. */
const said: string[] = [];
const server = http
  .createServer((request, response) => {
    const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    if (request.url === '/appcast.xml') {
      const archive = archives.get(given)!;
      response.end(
        appcast(given, `${at}/${given}.zip`, archive.length, signatureOf(archive, seed)),
      );
    } else if (request.url!.startsWith('/said/')) {
      said.push(decodeURIComponent(request.url!.slice(6)));
      response.end();
    } else {
      const version = path.basename(request.url!, '.zip');
      response.end(archives.get(version), () => fetched.push(version));
    }
  })
  .listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

// ---- the released program, and the newer ones ----
const zip = path.join(temp, 'released.zip');
run('curl', '-fsSL', '--retry', '5', '-o', zip, ARCHIVE);
run('ditto', '-x', '-k', zip, path.join(temp, 'released'));
const FROM = path.join(temp, 'released', 'Design System.app');
ok(
  run('plutil', '-extract', 'CFBundleVersion', 'raw', path.join(FROM, 'Contents/Info.plist')) ===
    RELEASED,
  `the program of the release ${RELEASED}`,
);
/** What the page does besides: keeps a word in the view's storage, or tells whether it is there. */
const page = `
  const kept = localStorage.getItem('trial');
  if (!kept) localStorage.setItem('trial', 'kept');
  // the page's own rules let it ask no other address; one it goes to opens in the person's browser
  setTimeout(() => (location.href = '${at}/said/' + encodeURIComponent(kept + ' ' + location.href)), 2000);
  if (!kept) webkit.messageHandlers.shell.postMessage('autostart-on');`;
function made(version: string, window?: string): string {
  const app = path.join(temp, version, 'Design System.app');
  fs.mkdirSync(path.dirname(app));
  run('ditto', FROM, app);
  const inside = (...parts: string[]) => path.join(app, 'Contents', ...parts);
  if (window) fs.copyFileSync(window, inside('MacOS', 'DesignSystem'));
  fs.writeFileSync(inside('Resources/page/trial.js'), page);
  const index = inside('Resources/page/index.html');
  fs.writeFileSync(
    index,
    fs.readFileSync(index, 'utf8').replace('</body>', '<script src="/trial.js"></script></body>'),
  );
  for (const [key, value] of [
    ['CFBundleVersion', version],
    ['CFBundleShortVersionString', version],
    ['SUFeedURL', `${at}/appcast.xml`],
    ['SUPublicEDKey', open],
  ])
    run('plutil', '-replace', key!, '-string', value!, inside('Info.plist'));
  run('codesign', '--force', '--deep', '--sign', '-', app);
  return app;
}
const broken = path.join(temp, 'broken');
fs.writeFileSync(path.join(temp, 'broken.c'), 'int main(void) { return 1; }\n');
run('cc', '-o', broken, path.join(temp, 'broken.c'));
for (const [version, window] of [
  [GOOD, WINDOW],
  [NEXT, WINDOW],
  [BROKEN, broken],
]) {
  const file = path.join(temp, `${version}.zip`);
  run('ditto', '-c', '-k', '--keepParent', made(version!, window), file);
  archives.set(version!, fs.readFileSync(file));
}
run('ditto', made(RELEASED), APP);
console.log(
  `     the window: ${fs.statSync(path.join(FROM, 'Contents/MacOS/DesignSystem')).size} before, ${fs.statSync(WINDOW).size} in Rust`,
);

const version = (): string => {
  const { stdout, status } = spawnSync(
    'plutil',
    ['-extract', 'CFBundleVersion', 'raw', path.join(APP, 'Contents/Info.plist')],
    { encoding: 'utf8' },
  );
  return status ? 'none, while it is put in place' : stdout.trim();
};
const answers = () =>
  fetch(`${API}/api/v1/quiet`).then(
    () => true,
    () => false,
  );
const api = async (operation: string, input: object = {}): Promise<any> =>
  (
    await fetch(`${API}/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).json();
const running = () => tried('pgrep', '-fl', 'MacOS/(DesignSystem|design-system-server)');
const quit = () => tried('osascript', '-e', `tell application "${APP}" to quit`);
/** What macOS starts of ours; its place in the list and how often it was written are macOS's own. */
const loginItems = () =>
  tried('sudo', '-n', 'sfltool', 'dumpbtm')
    .split(/\n(?= #\d+:)/)
    .filter((one) => one.includes(ID))
    .map((one) =>
      one
        .replace(/^\s*#\d+:|Generation: \d+/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 600),
    )
    .join('\n');
const agent = () =>
  fetch(`${API}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  }).then(
    async (answer) => (await answer.text()).includes('list_projects'),
    () => false,
  );

try {
  run('open', APP);
  ok(await until(answers, 60), `${RELEASED} is opened`);
  const site = path.join(temp, 'site');
  fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, 'package.json'), '{ "devDependencies": { "vite": "8" } }\n');
  run('git', '-C', site, 'init', '-q', '-b', 'main');
  run('git', '-C', site, 'add', '-A');
  run(
    'git',
    '-C',
    site,
    '-c',
    'user.name=check',
    '-c',
    'user.email=check@example.com',
    'commit',
    '-qm',
    'start',
  );
  await api('create_project', { path: site });
  const projects = fs.readFileSync(path.join(DATA, 'projects.json'), 'utf8');
  ok(await until(() => said.length, 30), `its page is shown and keeps a word: ${said.at(-1)}`);
  ok(await agent(), 'an agent is connected');

  const starts = loginItems();
  ok(/Disposition: \[enabled/.test(starts), `it starts with the Mac: ${starts}`);

  let from = RELEASED;
  for (const next of [GOOD, NEXT]) {
    given = next;
    if (from !== RELEASED) {
      // Sparkle looks again only after hours: the next look is made due
      quit();
      await until(() => !running(), 30);
      run('defaults', 'delete', ID, 'SULastCheckTime');
      run('open', APP);
      await until(answers, 60);
    }
    ok(await until(() => fetched.includes(next), 120), `${from} finds ${next} and fetches it`);
    await wait(15_000); // it is unpacked and checked while the program runs on
    ok(version() === from && (await answers()), 'while it runs it stays');
    ok(await agent(), 'and the agent is answered');
    quit();
    ok(await until(() => version() === next, 90), `after it was closed it is ${version()}`);
    ok(await until(() => !running(), 30), `and nothing of it runs on ${running()}`);
    ok(
      fs
        .readFileSync(path.join(APP, 'Contents/MacOS/DesignSystem'))
        .equals(
          fs.readFileSync(path.join(temp, next, 'Design System.app/Contents/MacOS/DesignSystem')),
        ),
      'its window is the one in Rust',
    );
    ok(!tried('codesign', '--verify', '--deep', '--strict', APP), 'its signature holds');
    const told = said.length;
    run('open', APP);
    ok(await until(answers, 60), 'opened again, its server answers');
    ok(await until(() => said.length > told, 30), 'its page is shown');
    ok(said.at(-1)!.startsWith('kept '), `and finds what it kept: ${said.at(-1)}`);
    ok(await agent(), 'the agent is answered at the same address');
    ok(
      fs.readFileSync(path.join(DATA, 'projects.json'), 'utf8') === projects &&
        (await api('list_projects')).length === 1,
      'the linked project is untouched',
    );
    ok(running().split('\n').length === 2, `one copy runs: ${running().replaceAll('\n', ', ')}`);
    // before the browser, which the page has opened
    run('open', APP);
    await wait(3000);
    run('screencapture', '-x', path.join(ROOT, `window-${next}.png`));
    from = next;
  }
  const later = loginItems();
  ok(later === starts, `it still starts with the Mac, the same entry: ${later}`);
  console.log(
    `     beside it in its folder: ${tried('ls', '-A', '/Applications')
      .split('\n')
      .filter((one) => /design/i.test(one))
      .join()}`,
  );
  console.log(
    `     Sparkle's own: ${tried('ls', '-RA', path.join(os.homedir(), 'Library/Caches', ID))
      .replaceAll('\n', ' ')
      .slice(0, 400)}`,
  );

  // ---- a version that does not start ----
  given = BROKEN;
  quit();
  await until(() => !running(), 30);
  run('defaults', 'delete', ID, 'SULastCheckTime');
  run('open', APP);
  await until(() => fetched.includes(BROKEN), 120);
  await wait(15_000);
  quit();
  ok(
    await until(() => version() === BROKEN, 90),
    `a version that does not start is put in place: ${version()}`,
  );
  tried('open', APP);
  await wait(5000);
  ok(!(await answers()) && !running(), 'then nothing opens, and it does not come back by itself');
  fs.rmSync(APP, { recursive: true });
  run('ditto', path.join(temp, NEXT, 'Design System.app'), APP);
  run('open', APP);
  ok(await until(answers, 60), 'the app copied over it by hand puts it right');
  ok((await api('list_projects')).length === 1, 'with the same project');
} catch (error) {
  ok(false, String((error as Error).stack ?? error).slice(0, 900));
} finally {
  quit();
  await until(() => !running(), 30);
  if (fails.length)
    console.log(
      tried(
        'log',
        'show',
        '--last',
        '6m',
        '--style',
        'compact',
        '--predicate',
        'subsystem == "org.sparkle-project.Sparkle" OR process == "Autoupdate" OR (process == "DesignSystem" AND messageType >= 16)',
      ).slice(-7000),
    );
  server.close();
  server.closeAllConnections();
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
