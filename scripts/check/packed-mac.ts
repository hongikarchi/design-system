// Opens the packed macOS program with the window in Rust and drives it as a person does: what packed-program.ts looks at
// on Windows, as far as a script reaches it there. Nothing speaks to WebKit's page from outside, so the page has a script
// of this check's in it, which runs what it is given; the window itself is read and pressed through System Events.
//
// It presses and reads what is on the screen, and saves into 다운로드: for GitHub's machine only.
//
//   node scripts/program/build-mac.ts --rust-window
//   node scripts/check/packed-mac.ts
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { COMPARE, COMPARED, comparedSite } from './compared-in-window.ts';
import { freePort } from './served.ts';

if (!process.env.GITHUB_ACTIONS) throw new Error("for GitHub's machine: it uses the screen");
const BUILT = path.resolve(import.meta.dirname, '../../release/mac/Design System.app');
/** Seconds after which a closed window lets its page go: 30 minutes for a person. */
const DRAWN_FOR = 4;

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (what: () => unknown, ms = 30_000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(200))
    if (await what()) return true;
  return false;
};
const run = (command: string, ...args: string[]): string =>
  execFileSync(command, args, { encoding: 'utf8' }).trim();

// ---- the copy, with this check's script in its page ----
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-packed-')));
const app = path.join(temp, 'Design System.app');
run('ditto', BUILT, app);
const inside = (...parts: string[]) => path.join(app, 'Contents', ...parts);
const page = inside('Resources', 'page');
/** Runs /do-<n>.js once it is told of a new n, and tells what that gave as a value it asks to preview, since the page may
    speak to its own server only. */
const DRIVEN = `
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const told = async () => (await fetch('/trial.json', { cache: 'no-store' })).json();
  let done;
  for (;;) {
    try {
      const { n, project, answered } = await told();
      if (done === undefined) done = answered;
      if (n !== done) {
        let said;
        try { said = { is: await (await import('/do-' + n + '.js')).default() }; }
        catch (error) { said = { failed: String(error) }; }
        const value = '"' + n + '|' + encodeURIComponent(JSON.stringify(said)) + '"';
        const asked = await fetch('/api/v1/update_value', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ project, changes: [{ name: '--said', value }], dry_run: true }),
        });
        if (asked.ok) done = n;
      }
    } catch {}
    await wait(150);
  }`;
fs.writeFileSync(path.join(page, 'trial.js'), DRIVEN);
const index = path.join(page, 'index.html');
fs.writeFileSync(
  index,
  fs
    .readFileSync(index, 'utf8')
    .replace('</head>', '<script type="module" src="/trial.js"></script></head>'),
);
// another program than the person's, which looks for no updates
const plist = inside('Info.plist');
run('plutil', '-replace', 'CFBundleIdentifier', '-string', 'com.hongikarchi.trial', plist);
run('plutil', '-replace', 'SUEnableAutomaticChecks', '-bool', 'NO', plist);
run('codesign', '--force', '--deep', '--sign', '-', app);

const probe = path.join(temp, 'probe');
fs.mkdirSync(path.join(probe, 'src/tokens'), { recursive: true });
fs.writeFileSync(path.join(probe, 'src/tokens/tokens.css'), ':root {\n  --said: "0|";\n}\n');
for (const args of [
  ['init', '-q', '-b', 'main'],
  ['add', '-A'],
  ['-c', 'user.name=check', '-c', 'user.email=check@example.com', 'commit', '-qm', 'start'],
])
  run('git', '-C', probe, ...args);

// ---- the program ----
const port = await freePort();
let program!: ChildProcess;
let data = '';
const exe = inside('MacOS', 'DesignSystem');
/** The numbers of all that was started here. */
const ours = new Set<number>();
const launch = (args: string[] = [], more: NodeJS.ProcessEnv = {}): ChildProcess => {
  const one = spawn(exe, args, {
    env: {
      ...process.env,
      DESIGN_SYSTEM_PORT: String(port),
      DESIGN_SYSTEM_DATA: data,
      DESIGN_SYSTEM_ENGINE_OFF: String(DRAWN_FOR),
      ...more,
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  ours.add(one.pid!);
  return one;
};
const ask = async (name: string, input: object = {}): Promise<any> =>
  (
    await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', connection: 'close' },
      body: JSON.stringify(input),
    })
  ).json();
const serves = () =>
  fetch(`http://127.0.0.1:${port}/api/v1/quiet`).then(
    (answer) => answer.ok,
    () => false,
  );
const desktop = () => JSON.parse(fs.readFileSync(path.join(data, 'desktop.json'), 'utf8'));
const processes = () =>
  run('ps', '-xo', 'pid=,ppid=,comm=') // the person's own, not those of the sign-in screen
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line)!)
    .map(([, pid, parent, name]) => ({ pid: Number(pid), parent: Number(parent), name: name! }));
const WEB = 'com.apple.WebKit.WebContent';
/** The program each of them draws for, which the system names by its number. macOS draws with them too, for its notice
    of an update, which comes at any time. One whose program cannot be read counts as ours. */
const drawsFor = new Map<number, number>();
function isOurs(pid: number): boolean {
  if (!drawsFor.has(pid)) {
    const { stdout } = spawnSync('sudo', ['-n', 'launchctl', 'procinfo', String(pid)], {
      encoding: 'utf8',
    });
    const owner = /domain = pid\/(\d+)/.exec(stdout)?.[1];
    if (!owner) return processes().some((one) => one.pid === pid);
    drawsFor.set(pid, Number(owner));
  }
  return ours.has(drawsFor.get(pid)!);
}
const drawing = () => processes().filter((one) => one.name.includes(WEB) && isOurs(one.pid));
/** What is left of them, for the line of a check that failed. */
const left = () => drawing().map((one) => `${one.pid} for ${drawsFor.get(one.pid) ?? 'unknown'}`);
const servers = () => processes().filter((one) => one.name.startsWith(inside('MacOS', 'design-')));
const running = () => processes().filter((one) => one.name.startsWith(inside('MacOS')));

/** Starts it with settings of its own, and links what the page speaks through. */
async function start(
  name: string,
  args: string[] = [],
  settings: object = {},
  more: NodeJS.ProcessEnv = {},
): Promise<void> {
  data = path.join(temp, name);
  if (!fs.existsSync(data)) {
    fs.mkdirSync(data);
    const file = path.join(data, 'desktop.json');
    fs.writeFileSync(file, JSON.stringify({ TrayHintShown: true, ...settings }));
  }
  tell(count);
  program = launch(args, more);
  if (!(await until(serves, 60_000))) throw new Error('its server does not answer');
  const known = (await ask('list_projects')) as { id: string; root: string }[];
  project = (
    known.find((one) => one.root.endsWith('probe')) ??
    ((await ask('create_project', { path: probe })) as { id: string })
  ).id;
  tell(count);
}
const gone = () => program.exitCode !== null || program.signalCode !== null;
async function end(): Promise<void> {
  launch(['--quit']);
  ok(
    (await until(gone, 20_000)) && (await until(() => !running().length && !drawing().length)),
    `--quit ends it, and nothing of it runs on: ${[...running().map((one) => one.name), ...left()].join()}`,
  );
}

let project = '';
let count = 0;
/** The last that was answered: a page that comes later begins after it. */
let answered = 0;
const tell = (n: number) =>
  fs.writeFileSync(path.join(page, 'trial.json'), JSON.stringify({ n, project, answered }));
/** Runs a function's body in the page, and gives what it comes to. */
async function js<T = unknown>(body: string, ms = 40_000): Promise<T> {
  count += 1;
  fs.writeFileSync(
    path.join(page, `do-${count}.js`),
    `export default async () => {\n${body}\n};\n`,
  );
  tell(count);
  let said: { is: T; failed?: string } | undefined;
  await until(async () => {
    const all = JSON.stringify(await ask('list_activity', { project }).catch(() => []));
    const found = new RegExp(`--said: \\\\"${count}\\|([^"\\\\]*)`).exec(all);
    if (found) said = JSON.parse(decodeURIComponent(found[1]!));
    return said;
  }, ms);
  if (!said) throw new Error(`the page does not answer: ${body.slice(0, 80)}`);
  answered = count;
  tell(count);
  if (said.failed) throw new Error(said.failed);
  return said.is;
}
/** The page runs and is read. */
const there = () => js<string>('return location.pathname + location.search', 60_000);
const word = (what: string) => js(`webkit.messageHandlers.shell.postMessage('${what}')`);

// ---- what a person sees and presses ----
const osa = (...lines: string[]): string => {
  const own = `(first process whose unix id is ${program.pid})`;
  const all = ['tell application "System Events"', `tell ${own}`, ...lines, 'end tell', 'end tell'];
  const { status, stdout, stderr } = spawnSync(
    'osascript',
    ['-s', 'h', ...all.flatMap((line) => ['-e', line])],
    { encoding: 'utf8', timeout: 20_000 },
  );
  return status === 0 ? stdout.trim() : `! ${stderr.trim()}`;
};
const shows = () => osa('count windows') !== '0';
/** What the window says itself, around or over its page. */
const says = () =>
  osa(
    'set said to ""',
    'repeat with one in (UI elements of window 1)',
    'set sort to role of one',
    'if sort is "AXStaticText" then set said to said & (value of one) & "|"',
    'if sort is "AXButton" then set said to said & (title of one) & "|"',
    'if sort is "AXGroup" then',
    'repeat with part in (static texts of one)',
    'set said to said & (value of part) & "|"',
    'end repeat',
    'end if',
    'end repeat',
    'return said',
  ).replace(/missing value\|/g, '');
/** What the sheet over the window says and offers; presses the button of this name. */
const sheet = (press = '') =>
  osa(
    'set said to ""',
    'set parts to entire contents of sheet 1 of window 1',
    'repeat with n from 1 to count parts',
    'try',
    'set one to item n of parts',
    'set sort to role of one',
    'if sort is "AXStaticText" then set said to said & (value of one) & "|"',
    'if sort is "AXButton" then',
    'set said to said & (name of one) & "|"',
    `if name of one is "${press}" then`,
    'click one',
    'exit repeat',
    'end if',
    'end if',
    'end try',
    'end repeat',
    'return said',
  );
const cross = () => osa('click (first button of window 1 whose subrole is "AXCloseButton")');
/** The menu of its icon in the menu bar. */
const ICON = 'menu 1 of menu bar item 1 of menu bar (count of menu bars)';
const LOST = '저장하지 않은 내용은 사라졌습니다';
const picture = (name: string) =>
  spawnSync('screencapture', ['-x', path.resolve(`window-packed-${name}.png`)]);

try {
  // ---- a first start, and closed for the first time ----
  // the person's terminal takes its time, and what it starts holds its output for good: the window waits for neither
  const shell = path.join(temp, 'shell');
  fs.writeFileSync(
    shell,
    `#!/bin/sh\nsleep 300 &\nsleep 4\nexport PATH="$PATH:${temp}/own"\nexec /bin/sh -c "$2"\n`,
    { mode: 0o755 },
  );
  const opens = start('first', [], { TrayHintShown: false }, { SHELL: shell });
  let words = '';
  await until(() => (words ||= /여는 중입니다/.exec(says())?.[0] ?? ''), 15_000);
  const early = !servers().length;
  ok(words && early, `it says that it opens before its server runs: ${words} ${early}`);
  await opens;
  ok(
    run('ps', 'eww', '-o', 'command=', '-p', String(servers()[0]?.pid)).includes(`${temp}/own`),
    "and the server finds programs where the person's terminal does",
  );
  ok((await there()) === '/', 'the window shows the page');
  ok(await until(() => !says().includes('여는 중')), `and no words over it: ${says()}`);
  picture('open');
  const menu = osa(`return name of every menu item of ${ICON}`);
  ok(
    ['Design System 열기', '설정', '시작 시 실행', '업데이트', `AI 연결 켜짐 · ${port}`].every(
      (one) => menu.includes(one),
    ),
    `the menu of its icon: ${menu}`,
  );
  const wide = await js<number>('return innerWidth');
  osa(
    'set frontmost to true',
    'click menu item "확대" of menu 1 of menu bar item "보기" of menu bar 1',
  );
  await wait(1000);
  const less = await js<number>('return innerWidth');
  ok(less < wide, `보기 > 확대 makes the page larger: ${wide} wide, then ${less}`);
  osa('click menu item "실제 크기" of menu 1 of menu bar item "보기" of menu bar 1');
  await wait(1000);
  ok((await js<number>('return innerWidth')) === wide, 'and 실제 크기 as before');

  await word('pick-folder');
  let dialog = '';
  await until(() => (dialog = sheet()).includes('이 폴더 고르기'));
  ok(
    dialog.includes('이 폴더 고르기') && dialog.includes('연결할 프로젝트 폴더'),
    `the folder dialog comes over the window: ${dialog}`,
  );
  await js(
    `window.folder = 'nothing yet'; addEventListener('shell', ({ data }) => data.type === 'folder' && (window.folder = data.folder))`,
  );
  picture('folder');
  sheet('이 폴더 고르기');
  let folder = '';
  await until(
    async () => (folder = String(await js('return window.folder'))) !== 'nothing yet',
    10_000,
  );
  ok(path.isAbsolute(folder) && fs.statSync(folder).isDirectory(), `and gives a folder: ${folder}`);

  // a file the page gives lands in 다운로드, as the theme's export does it
  const saved = path.join(os.homedir(), 'Downloads', 'trial-theme.css');
  await js(`const link = document.createElement('a');
    link.download = 'trial-theme.css';
    link.href = URL.createObjectURL(new Blob([':root {}'], { type: 'text/css' }));
    link.click();`);
  ok(
    await until(
      () => fs.existsSync(saved) && fs.readFileSync(saved, 'utf8') === ':root {}',
      10_000,
    ),
    'a file the page gives is saved to 다운로드',
  );
  ok((await there()) === '/', 'and the page stays');

  cross();
  let hint = '';
  await until(() => (hint = sheet()).includes('메뉴 막대'), 10_000);
  ok(
    hint.includes('계속 실행됩니다'),
    `closed for the first time it says that it runs on: ${hint}`,
  );
  sheet('확인');
  ok(await until(() => !shows(), 10_000), 'and then it is closed');
  ok((await serves()) && !gone(), 'its server answers on');
  ok(
    osa('return background only') === 'true' || osa('return visible') === 'false',
    'it has left the Dock',
  );
  await end();

  // ---- 설정, pressed while there is no page yet ----
  await start('settings', ['--background']);
  osa(`click menu item "설정" of ${ICON}`);
  let opened = '';
  const settings = async () =>
    (opened = await js<string>('return location.hash', 60_000)).includes('screen=settings');
  ok(
    (await until(settings, 10_000)) && shows(),
    `설정 in its menu opens the window on that screen: ${opened}`,
  );
  await end();

  // ---- the page rests, is let go of, and comes back ----
  await start('main', ['--background']);
  await wait(3000);
  ok(!shows() && !drawing().length, 'with --background no window comes, and nothing draws');
  launch();
  ok(
    (await until(shows)) && (await there()) === '/',
    'a second start opens the window of the first',
  );
  ok(running().length === 2, `one program runs, with its server: ${running().length}`);
  osa('set position of window 1 to {60, 60}', 'set size of window 1 to {900, 600}');
  const place = () => osa('return {position of window 1, size of window 1}');
  const stood = place();
  await js(`window.told = []; document.addEventListener('visibilitychange', () => told.push(document.visibilityState));
    history.replaceState(null, '', '/templates?trial=1');`);
  await word('unsaved');
  cross();
  await until(() => !shows());
  await wait(DRAWN_FOR * 3000);
  ok(drawing().length > 0, 'closed with something unsaved its page stays');
  launch();
  await until(shows);
  const told = await js<string>('return told.join()');
  ok(told.startsWith('hidden,visible'), `the page was told that nobody saw it: ${told}`);
  await word('saved');
  cross();
  ok(
    await until(() => !drawing().length),
    `closed with nothing unsaved, what draws the page ends: ${left().join()}`,
  );
  ok((await serves()) && !gone(), 'and the program and its server run on');
  launch();
  await until(shows);
  ok((await there()) === '/templates?trial=1', 'opened again it is at the same place');
  ok((await js('return typeof told')) === 'undefined', 'with its page read anew');

  // ---- what ends by itself ----
  await js(`window.typed = 'here'`);
  await word('unsaved');
  process.kill(servers()[0]!.pid, 'SIGKILL');
  await wait(1000);
  ok(await until(serves), 'its server ended, it is started again');
  ok((await js('return window.typed')) === 'here', 'and the page is the same, with what was typed');
  for (const one of drawing()) process.kill(one.pid, 'SIGKILL');
  ok((await there()) === '/templates?trial=1', 'what draws its page ended, and it is there again');
  await word('saved');
  ok(await until(() => says().includes(LOST), 5000), `and says what was lost: ${says()}`);
  picture('lost');
  osa('click (first button of window 1 whose title contains "닫기")');
  ok(await until(() => !says().includes(LOST), 5000), 'until that is pressed away');
  let times = 0;
  const STOPPED = '이 창을 닫고 다시 열어 보세요';
  await until(() => {
    for (const one of drawing()) {
      process.kill(one.pid, 'SIGKILL');
      times += 1;
    }
    return says().includes(STOPPED);
  });
  ok(says().includes(STOPPED), `it dies again and again, ${times} times more: ${says()}`);
  cross();
  await until(() => !shows());
  launch();
  ok((await there()) === '/templates?trial=1', 'closed and opened, the page is there again');
  await word('saved');
  const was = place();
  ok(was === stood, `the window has not moved: ${stood}, ${was}`);
  await end();
  await start('main');
  await there();
  ok(place() === stood, `and stands there after the next start: ${place()}`);

  // ---- addresses ----
  const asked: string[] = [];
  const elsewhere = http.createServer((request, response) => {
    asked.push(request.url!);
    response.end('outside');
  });
  await new Promise<void>((done) => elsewhere.listen(0, '127.0.0.1', done));
  const away = `http://127.0.0.1:${(elsewhere.address() as AddressInfo).port}`;
  const screen = await comparedSite(path.join(temp, 'compared-site'), port, away);
  await js(`setTimeout(() => (location.href = ${JSON.stringify(screen)}), 300)`);
  await wait(2000);
  const here = await there();
  ok(here.includes('screen=activity'), `the screen with the write: ${here}`);
  const listed = await js<string>(`return ${COMPARE}`, 60_000);
  ok(listed.includes(COMPARED), `화면 비교 opens the pages of both sides: ${listed}`);
  picture('compared');
  await wait(2000);
  const state = await js<{ autostart: boolean; version: string }>(`return new Promise((done) => {
    addEventListener('shell', ({ data }) => data.type === 'state' && done(data));
    webkit.messageHandlers.shell.postMessage('state');
  })`);
  ok(
    state.version && !state.autostart,
    `the window has heard nothing of them: ${JSON.stringify(state)}`,
  );
  ok(!asked.length && (await there()) === here, `and nothing opens outside: ${asked}`);
  await js(`setTimeout(() => location.reload(), 300)`);
  await wait(2000);
  await there();
  for (const other of ['file:///etc/hosts', 'mailto:a@example.com', 'data:text/html,no'])
    await js(`setTimeout(() => (location.href = '${other}'), 100)`);
  ok((await there()) === here, 'it goes to no other kind of address');
  const own = new Set(drawing().map((one) => one.pid));
  await js(`setTimeout(() => (location.href = '${away}/link'), 100)`);
  ok(
    (await until(() => asked.includes('/link'))) && (await there()) === here,
    `another address opens in the person's browser: ${asked}`,
  );
  elsewhere.close();
  elsewhere.closeAllConnections();
  ok(desktop().TrayHintShown === true, `its settings are whole: ${JSON.stringify(desktop())}`);
  program.kill('SIGKILL');
  ok(await until(() => !running().length), 'killed, it takes its server with it');
  ok(await until(() => !drawing().some((one) => own.has(one.pid))), 'and what drew its page');

  // ---- another program has the port ----
  const other = net.createServer((socket) => socket.end()).listen(port, '127.0.0.1');
  await wait(300);
  data = path.join(temp, 'taken');
  program = launch();
  ok(
    await until(() =>
      osa(`return name of every menu item of ${ICON}`).includes(
        `AI 연결 꺼짐: 다른 프로그램이 ${port} 포트를 씁니다`,
      ),
    ),
    `with the port taken it opens all the same and says so: ${osa(`return name of every menu item of ${ICON}`)}`,
  );
  other.close();
  await end();
} catch (error) {
  ok(false, String((error as Error).stack ?? error).slice(0, 900));
  picture('failed');
  console.log(
    `     the window: ${says()} ${osa('return entire contents of window 1').slice(0, 1500)}`,
  );
} finally {
  (program as ChildProcess | undefined)?.kill('SIGKILL');
  await wait(1000);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
