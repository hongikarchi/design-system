// Updates a copy of the packed macOS program as Sparkle does it for a person: an older copy finds a newer one in an
// update list, fetches it while it runs, and is the newer one after it was closed; with the window in Rust it becomes so
// by itself once it is closed into the menu bar and unused (docs/SPEC.md, "Installing and running"). With a key and a list of its own,
// served from this Mac; nothing of it reaches a release.
// Run by release.yml.
//
//   node scripts/program/build-mac.ts
//   node scripts/check/mac-update.ts
import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { appcast, signatureOf } from '../program/appcast.ts';

/** Seconds without a call that make a copy unused here, in place of the ten minutes. */
const QUIET = 8;
const BUILT = path.resolve(import.meta.dirname, '../../release/mac/Design System.app');
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-update-')));
const run = (command: string, ...args: string[]): string =>
  execFileSync(command, args, { encoding: 'utf8' }).trim();
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function until(what: () => boolean, seconds: number): Promise<boolean> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(500))
    if (what()) return true;
  return false;
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64');
const open = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');

let archive: Buffer;
let fetched = false;
const server = http
  .createServer((request, response) => {
    const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    if (request.url === '/appcast.xml')
      response.end(appcast('0.0.2', `${at}/new.zip`, archive.length, signatureOf(archive, seed)));
    else response.end(archive, () => (fetched = true));
  })
  .listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const feed = `http://127.0.0.1:${(server.address() as AddressInfo).port}/appcast.xml`;

/** A copy of the built program that says it is this version and looks at the list here. */
function copy(version: string): string {
  const app = path.join(temp, version, 'Design System.app');
  fs.mkdirSync(path.dirname(app));
  run('ditto', BUILT, app);
  const plist = path.join(app, 'Contents', 'Info.plist');
  for (const [key, value] of [
    // another program than the person's: when that one last looked for an update does not count here
    ['CFBundleIdentifier', 'com.hongikarchi.design-system.trial'],
    ['CFBundleVersion', version],
    ['CFBundleShortVersionString', version],
    ['SUFeedURL', feed],
    ['SUPublicEDKey', open],
  ])
    run('plutil', '-replace', key!, '-string', value!, plist);
  run('codesign', '--force', '--deep', '--sign', '-', app);
  return app;
}
const zip = path.join(temp, 'new.zip');
run('ditto', '-c', '-k', '--keepParent', copy('0.0.2'), zip);
archive = fs.readFileSync(zip);
const app = copy('0.0.1');
const version = (): string => {
  try {
    return run(
      'plutil',
      '-extract',
      'CFBundleVersion',
      'raw',
      path.join(app, 'Contents', 'Info.plist'),
    );
  } catch {
    return 'none, while it is put in place';
  }
};

/** The window in Swift is linked with Sparkle; the one in Rust loads it. */
const IN_RUST = !run('otool', '-L', path.join(app, 'Contents/MacOS/DesignSystem')).includes(
  'Sparkle',
);
const DATA = path.join(os.homedir(), 'Library/Application Support/design-system');
/** The version that comes back is started by Sparkle, which hands nothing on: it has a person's own places. */
if (IN_RUST) {
  if (!process.env.GITHUB_ACTIONS || fs.existsSync(DATA))
    throw new Error("for GitHub's machine: it takes a person's own places");
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(
    path.join(DATA, 'desktop.json'),
    JSON.stringify({ TrayHintShown: true, Unsaved: false }),
  );
}
/** Asks System Events of the program's process; '0' while none runs. */
const own = (what: string): string => {
  try {
    const pid = run('pgrep', '-f', `${app}/Contents/MacOS/DesignSystem`);
    const process = `(first process whose unix id is ${pid})`;
    return run('osascript', '-e', `tell application "System Events" to tell ${process} to ${what}`);
  } catch {
    return '0';
  }
};
/** Closed with nothing unsaved, it updates itself, and comes back in the menu bar with no window. */
async function byItself(): Promise<void> {
  await wait(QUIET * 2000);
  if (version() !== '0.0.1' || own('count windows') === '0')
    throw new Error('with its window open it did not stay');
  console.log('ok   with its window open it stays');
  own('click (first button of window 1 whose subrole is "AXCloseButton")');
  if (!(await until(() => version() === '0.0.2', 120)))
    throw new Error(`closed and unused it is ${version()}`);
  const answers = () =>
    spawnSync('curl', ['-sf', 'http://127.0.0.1:47180/api/v1/quiet']).status === 0;
  if (!(await until(answers, 60))) throw new Error('it did not come back');
  await wait(3000);
  const settings = JSON.parse(fs.readFileSync(path.join(DATA, 'desktop.json'), 'utf8')) as {
    Tried: string;
    UpdatedAt?: string;
  };
  if (own('count windows') !== '0') throw new Error('it came back with a window');
  if (settings.Tried !== '0.0.2' || !settings.UpdatedAt)
    throw new Error(`it does not know that it updated itself: ${JSON.stringify(settings)}`);
  console.log(
    `ok   closed and unused it became the newer one, in the menu bar: ${JSON.stringify(settings)}`,
  );
}

let ok = false;
try {
  run('open', '--env', `DESIGN_SYSTEM_QUIET=${QUIET}`, app);
  if (!(await until(() => fetched, 120))) throw new Error('the newer version was not fetched');
  await wait(20_000); // it is unpacked and checked while the program runs on
  if (version() !== '0.0.1') throw new Error('it was changed while it ran');
  if (IN_RUST) await byItself();
  else {
    run('osascript', '-e', `tell application "${app}" to quit`);
    if (!(await until(() => version() === '0.0.2', 90)))
      throw new Error(`after it was closed the version is ${version()}`);
    console.log('ok   an older copy became the newer one after it was closed');
  }
  ok = true;
  run('codesign', '--verify', '--deep', '--strict', app);
  const server = path.join(app, 'Contents', 'MacOS', 'design-system-server');
  console.log(run(process.execPath, path.join(import.meta.dirname, 'installed-preset.ts'), server));
} catch (error) {
  ok = false;
  console.log(`FAIL ${String(error)}`);
  console.log(
    run(
      'log',
      'show',
      '--last',
      '4m',
      '--style',
      'compact',
      '--predicate',
      'subsystem == "org.sparkle-project.Sparkle" OR process == "Autoupdate"',
    ).slice(-4000),
  );
} finally {
  if (IN_RUST) spawnSync(path.join(app, 'Contents/MacOS/DesignSystem'), ['--quit']);
  server.close();
  server.closeAllConnections();
}
process.exit(ok ? 0 : 1);
