// Whether the released program, whose window is in C#, brings a person to the window in Rust by its own update, and that
// one to the next (docs/adr/ADR-013-one-window-in-rust.md). The program a person has is taken from its release as it is;
// the newer ones are its files with the window of `desktop/` in the place of the old one, packed as a release is, and
// told of by an update list on this PC. Looked at on the way: the settings, the linked project, what the page keeps, the
// start with Windows, the links, the list of programs, the files left, an agent that is connected.
//
//   cargo build --release --locked        (in desktop/)
//   node scripts/check/from-released-windows.ts [--installed]
//
// --installed runs the real installer. It writes where a person's program lies, so it is refused where there is one:
// GitHub's machine is for it. Without it the copies are out of the released zip, in a temporary folder.
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { ROOT } from './edge.ts';
import { freePort } from './served.ts';
import { turn } from './turn.ts';

const RELEASED = '0.30.0';
const RELEASE = `https://github.com/hongikarchi/design-system/releases/download/v${RELEASED}`;
const INSTALLED = process.argv.includes('--installed');
const SHELL = path.join(ROOT, 'desktop', 'windows');
const WINDOW = path.join(ROOT, '.build', 'window', 'release', 'DesignSystem.exe');
const LOCAL = process.env.LOCALAPPDATA!;
const UNINSTALL = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\DesignSystem.App';
const RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
/** Seconds without a call that make a copy unused here, in place of the ten minutes. */
const QUIET = 8;

const reg = (...args: string[]): string =>
  spawnSync('reg', args, { encoding: 'utf8', windowsHide: true }).stdout.trim();
if (INSTALLED && (fs.existsSync(path.join(LOCAL, 'DesignSystem.App')) || reg('query', UNINSTALL)))
  throw new Error('the program is installed here already: run this on a machine without it');

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (what: () => unknown, ms = 60000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(250))
    if (await what()) return true;
  return false;
};
const powershell = (script: string): string =>
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    windowsHide: true,
  }).trim();
const sha = (file: string): string =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const filesOf = (folder: string): string[] =>
  (fs.readdirSync(folder, { recursive: true, withFileTypes: true }) as fs.Dirent[])
    .filter((one) => one.isFile())
    .map((one) => path.relative(folder, path.join(one.parentPath, one.name)))
    .sort();

await turn();
const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-window-')),
);
const at = (...parts: string[]): string => path.join(temp, ...parts);
const tar = path.join(process.env.SystemRoot!, 'System32', 'tar.exe');

// ---- the released program, and the newer ones ----
async function released(name: string): Promise<string> {
  const kept = path.join(ROOT, '.build', 'released', RELEASED, name);
  if (!fs.existsSync(kept)) {
    const answer = await fetch(`${RELEASE}/${name}`);
    if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
    fs.mkdirSync(path.dirname(kept), { recursive: true });
    fs.writeFileSync(kept, Buffer.from(await answer.arrayBuffer()));
  }
  return kept;
}
const full = `DesignSystem.App-${RELEASED}-full.nupkg`;
const [portable, , setup] = await Promise.all([
  released('DesignSystem.App-win-Portable.zip'),
  released(full),
  INSTALLED ? released('DesignSystem.App-win-Setup.exe') : '',
]);
fs.mkdirSync(at('was'));
execFileSync(tar, ['-xf', portable, '-C', at('was')]);
const app = at('app');
fs.mkdirSync(app);
for (const one of ['program', 'THIRD-PARTY-NOTICES.txt'])
  fs.cpSync(at('was', 'current', one), path.join(app, one), { recursive: true });

const GOOD = '99.0.0';
const NEXT = '99.1.0';
const BROKEN = '99.2.0';
const MENDED = '99.3.0';
const packs = at('packs');
fs.mkdirSync(packs);
// as a release is made: with the one before it at hand, for the small update
fs.copyFileSync(await released(full), path.join(packs, full));
execFileSync('dotnet', ['tool', 'restore'], { cwd: SHELL, stdio: 'ignore' });
function pack(version: string, window: string, ...more: string[]): void {
  fs.copyFileSync(window, path.join(app, 'DesignSystem.exe'));
  execFileSync(
    'dotnet',
    [
      ...['vpk', 'pack', '--packId', 'DesignSystem.App', '--packVersion', version],
      ...['--packDir', app, '--mainExe', 'DesignSystem.exe', '--runtime', 'win-x64'],
      ...['--packTitle', 'Design System', '--packAuthors', 'hongikarchi'],
      ...['--icon', path.join(SHELL, 'assets', 'app.ico'), '--outputDir', packs],
      ...more,
    ],
    { cwd: SHELL, stdio: ['ignore', 'ignore', 'inherit'] },
  );
}
/** A program that does not start: it ends at once with an error, whatever it is asked. */
const broken = at('broken.exe');
powershell(
  `Add-Type -OutputType WindowsApplication -OutputAssembly '${broken}' -TypeDefinition 'static class No { static int Main() { return 1; } }'`,
);
pack(GOOD, WINDOW);
pack(NEXT, WINDOW);
if (INSTALLED) {
  // vpk looks into a .NET program for the call of its library, and would refuse this one
  pack(BROKEN, broken, '--skipVeloAppCheck');
  pack(MENDED, WINDOW);
}
const list = JSON.parse(fs.readFileSync(path.join(packs, 'releases.win.json'), 'utf8')) as {
  Assets: { Version: string; Type: string; Size: number }[];
};
for (const one of list.Assets) console.log(`     ${one.Version} ${one.Type} ${one.Size}`);
const packed = filesOf(app);

// ---- the update list: of each copy its own, with the versions given out to it so far ----
const given = new Map<string, string>();
const asked: string[] = [];
const feed = http
  .createServer((request, response) => {
    const [, who = '', file = ''] = new URL(request.url!, 'http://x').pathname.split('/');
    asked.push(`${who}/${file}`);
    if (file === 'releases.win.json')
      return response.end(
        JSON.stringify({ Assets: list.Assets.filter((one) => one.Version === given.get(who)) }),
      );
    fs.createReadStream(path.join(packs, path.basename(file)))
      .on('error', () => response.writeHead(404).end())
      .pipe(response);
  })
  .listen(0, '127.0.0.1');
await new Promise((done) => feed.once('listening', done));

// ---- a copy ----
interface Copy {
  root: string;
  data: string;
  env: NodeJS.ProcessEnv;
  port: number;
}
const copies: Copy[] = [];
async function copy(name: string, own: Partial<Copy> = {}, more: NodeJS.ProcessEnv = {}) {
  const port = own.port ?? (await freePort());
  const data = own.data ?? at(`${name}-settings`);
  const root = own.root ?? at(name);
  if (!own.root) {
    fs.mkdirSync(root);
    execFileSync(tar, ['-xf', portable, '-C', root]);
  }
  const env = {
    ...process.env,
    DESIGN_SYSTEM_UPDATES: `http://127.0.0.1:${(feed.address() as AddressInfo).port}/${name}/`,
    DESIGN_SYSTEM_QUIET: String(QUIET),
    ...(own.data ? {} : { DESIGN_SYSTEM_DATA: data, DESIGN_SYSTEM_PORT: String(port) }),
    ...more,
  };
  const one = { root, data, env, port };
  copies.push(one);
  const api = async (operation: string, input: object = {}): Promise<any> =>
    (
      await fetch(`http://127.0.0.1:${port}/api/v1/${operation}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    ).json();
  return {
    ...one,
    api,
    answers: () =>
      fetch(`http://127.0.0.1:${port}/api/v1/quiet`).then(
        () => true,
        () => false,
      ),
    open: (...args: string[]): ChildProcess =>
      spawn(path.join(root, 'current', 'DesignSystem.exe'), args, { env, stdio: 'ignore' }),
    version: (): string => {
      try {
        const said = fs.readFileSync(path.join(root, 'current', 'sq.version'), 'utf8');
        return /<version>([^<]+)/.exec(said)![1]!;
      } catch {
        return 'none, while it is put in place';
      }
    },
    inRust: () => sha(path.join(root, 'current', 'DesignSystem.exe')) === sha(WINDOW),
    desktop: () => JSON.parse(fs.readFileSync(path.join(data, 'desktop.json'), 'utf8')),
    running: () => running(root),
    /** Whether a window of it shows. */
    shows: () => windows(root).length > 0,
    /** As its cross does it. A bare WM_CLOSE is the task manager's to the window in C#, which then ends. A menu that a
        person's Alt opened is left first (WM_CANCELMODE), since it would keep the cross from being heard. */
    close: () => {
      for (const one of windows(root))
        powershell(
          `${WINDOWS}[void][Trial.Windows]::PostMessage([IntPtr]${one}, 0x1F, [IntPtr]::Zero, [IntPtr]::Zero)
          [void][Trial.Windows]::PostMessage([IntPtr]${one}, 0x112, [IntPtr]0xF060, [IntPtr]::Zero)`,
        );
    },
  };
}
const WINDOWS = `Add-Type -Namespace Trial -Name Windows -MemberDefinition '
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string kind, string title);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr what, IntPtr where);'
`;
/** The windows of a copy that show, by their title: tao keeps a tiny one besides, which Windows takes for the main one. */
const windows = (root: string): string[] =>
  powershell(
    `${WINDOWS}$own = @(Get-Process DesignSystem -EA Ignore | Where-Object { $_.Path -like '${root}\\*' }).Id
    $one = [IntPtr]::Zero; $process = 0
    while (($one = [Trial.Windows]::FindWindowEx([IntPtr]::Zero, $one, [NullString]::Value, 'Design System')) -ne [IntPtr]::Zero) {
      [void][Trial.Windows]::GetWindowThreadProcessId($one, [ref]$process)
      if ($own -contains $process -and [Trial.Windows]::IsWindowVisible($one)) { "$one" }
    }`,
  )
    .split(/\r?\n/)
    .filter(Boolean);
const running = (root: string): string[] =>
  powershell(
    `Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${root}\\*' } | ForEach-Object { "$($_.Name) $($_.ProcessId)" }`,
  )
    .split(/\r?\n/)
    .filter(Boolean);
/** What an update may not leave behind, nor lose. */
function clean(one: { root: string }, version: string): void {
  const now = filesOf(path.join(one.root, 'current')).filter((file) => file !== 'sq.version');
  const more = now.filter((file) => !packed.includes(file));
  const less = packed.filter((file) => !now.includes(file));
  ok(!more.length && !less.length, `its folder holds what was packed: +[${more}] -[${less}]`);
  const beside = fs.readdirSync(one.root).filter((name) => name !== '.portable');
  ok(
    beside.sort().join() === 'Design System.exe,Update.exe,current,packages',
    `and nothing lies beside it: ${beside.join()}`,
  );
  const kept = fs.readdirSync(path.join(one.root, 'packages')).filter((name) => /nupkg/.test(name));
  ok(kept.join() === `DesignSystem.App-${version}-full.nupkg`, `one package is kept: ${kept}`);
}
function site(name: string): string {
  const root = at(name);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'package.json'), '{ "devDependencies": { "vite": "8" } }\n');
  for (const args of [
    ['init', '-q', '-b', 'main'],
    ['add', '-A'],
    ['-c', 'user.name=check', '-c', 'user.email=check@example.com', 'commit', '-q', '-m', 'start'],
  ])
    execFileSync('git', ['-C', root, ...args]);
  return root;
}

/** Nobody touches the program: it updates itself in the tray, twice. */
async function byItself(): Promise<void> {
  const debug = await freePort();
  const one = await copy(
    'itself',
    INSTALLED
      ? {
          root: path.join(LOCAL, 'DesignSystem.App'),
          data: path.join(LOCAL, 'design-system'),
          port: 47180,
        }
      : {},
    { WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${debug}` },
  );
  const link = path.join(
    process.env.APPDATA!,
    'Microsoft\\Windows\\Start Menu\\Programs\\Design System.lnk',
  );
  if (INSTALLED) {
    // CI runs as an administrator, where WebView2 takes its arguments from the machine's policy
    const policy =
      'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments';
    reg('add', policy, '/f', '/v', 'DesignSystem.exe', '/d', `--remote-debugging-port=${debug}`);
    execFileSync(setup, ['--silent'], { env: one.env });
  }
  /** As a person opens it: by its link, or the launcher the link leads to. */
  const press = () =>
    INSTALLED
      ? void spawnSync('cmd', ['/c', 'start', '', link], { env: one.env, windowsHide: true })
      : void spawn(path.join(one.root, 'Design System.exe'), { env: one.env, stdio: 'ignore' });
  const links = () =>
    powershell(`$s = New-Object -ComObject WScript.Shell
      foreach ($f in [Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop')) {
        Get-ChildItem $f -Filter 'Design System*.lnk' | ForEach-Object { $l = $s.CreateShortcut($_.FullName); "$($_.Name) > $($l.TargetPath) $($l.Arguments) $($l.IconLocation)" } }`);
  const startsWith = () =>
    reg('query', RUN)
      .split(/\r?\n/)
      .filter((line) => line.includes(one.root))
      .map((line) => line.trim())
      .join();
  const page = async <T>(what: (page: Page) => Promise<T>): Promise<T> => {
    let browser: Browser | undefined;
    await until(async () => {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${debug}`).catch(() => undefined);
      return browser;
    });
    try {
      const pages = () => browser!.contexts().flatMap((context) => context.pages());
      await until(() => pages().some((one) => one.url().startsWith('http://127.0.0.1')));
      const page = pages().find((one) => one.url().startsWith('http://127.0.0.1'))!;
      await page.waitForSelector('#root > *');
      return await what(page);
    } finally {
      await browser?.close();
    }
  };

  press();
  ok(await until(one.answers), `${RELEASED} is opened`);
  const { id: project } = await one.api('create_project', { path: site('site') });
  await page(async (page) => {
    await page.goto(new URL(`?project=${project}`, page.url()).href);
    await page.evaluate("localStorage.setItem('trial', 'kept')");
    await page.evaluate("chrome.webview.postMessage('autostart-on')");
  });
  await until(startsWith);
  const before = {
    projects: fs.readFileSync(path.join(one.data, 'projects.json'), 'utf8'),
    links: links(),
    starts: startsWith(),
    listed: INSTALLED ? reg('query', UNINSTALL) : '',
  };
  console.log(`     ${before.links}\n     ${before.starts}\n     ${before.listed}`);
  ok(before.starts.includes('--background'), 'it starts with Windows');

  const agent = () =>
    fetch(`http://127.0.0.1:${one.port}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    }).then(
      async (answer) => (await answer.text()).includes('list_projects'),
      () => false,
    );
  ok(await agent(), 'an agent is connected');

  let from = RELEASED;
  for (const version of [GOOD, NEXT]) {
    given.set('itself', version);
    // the program looks a minute after its start; the next look would be hours away
    ok(
      await until(() => asked.some((what) => what.includes(`-${version}-`)), 100_000),
      `${from} finds ${version} and fetches it: ${asked.filter((what) => what.includes(version)).at(-1)}`,
    );
    ok(
      await until(() =>
        fs.existsSync(path.join(one.root, 'packages', `DesignSystem.App-${version}-full.nupkg`)),
      ),
      'whole',
    );
    if (!one.shows()) press();
    await until(one.shows);
    await wait(QUIET * 2000);
    ok(one.version() === from && one.shows(), 'with its window open it stays');
    one.close();
    ok(await until(() => !one.shows()), 'its window is closed into the tray');
    ok(
      await until(() => one.version() === version, 90_000),
      `it becomes ${one.version()} by itself`,
    );
    ok(await until(one.answers), 'and its server answers again');
    ok(one.inRust(), 'its window is the one in Rust');
    ok(!one.shows(), 'no window came');
    ok(await agent(), 'the agent is answered at the same address');
    ok(
      fs.readFileSync(path.join(one.data, 'projects.json'), 'utf8') === before.projects &&
        (await one.api('list_projects')).length === 1,
      'the linked project is untouched',
    );
    const { Autostart, Tried, UpdatedAt } = one.desktop();
    ok(
      Autostart === true && Tried === version && UpdatedAt,
      `the settings go on: ${JSON.stringify(one.desktop())}`,
    );
    ok(startsWith() === before.starts, `it still starts with Windows: ${startsWith()}`);
    ok(links() === before.links, 'the links lead where they led');
    if (INSTALLED) {
      const now = reg('query', UNINSTALL);
      ok(
        now.replaceAll(version, RELEASED).replace(/EstimatedSize.*|InstallDate.*/g, '') ===
          before.listed.replace(/EstimatedSize.*|InstallDate.*/g, ''),
        `Windows' list names it once, with its version:\n${now}`,
      );
    }
    clean(one, version);
    press();
    ok(await until(one.shows), 'a press on its link opens the window');
    await page(async (page) => {
      ok(page.url().includes(`project=${project}`), `at the page it had: ${page.url()}`);
      ok(
        (await page.evaluate("localStorage.getItem('trial')")) === 'kept',
        'and the page finds what it kept',
      );
    });
    ok(one.running().length === 2, `one copy runs: ${one.running().join()}`);
    from = version;
  }

  if (!INSTALLED) return;
  // ---- a version that does not start ----
  given.set('itself', BROKEN);
  one.open('--quit');
  await until(() => !one.running().length);
  press();
  await until(one.shows);
  one.close();
  ok(
    await until(() => one.version() === BROKEN, 150_000),
    `a version that does not start is put in place: ${one.version()}`,
  );
  await wait(15_000);
  ok(!(await one.answers()) && !one.running().length, 'then nothing runs');
  press();
  await wait(5000);
  ok(!(await one.answers()), 'nor does a press open anything: it does not come back by itself');
  execFileSync(
    fs.existsSync(path.join(packs, 'DesignSystem.App-win-Setup.exe'))
      ? path.join(packs, 'DesignSystem.App-win-Setup.exe')
      : setup,
    ['--silent'],
    { env: one.env },
  );
  ok(one.version() === MENDED, `the installer of a mended version puts it right: ${one.version()}`);
  press();
  ok(await until(one.answers), 'it opens');
  ok(
    fs.readFileSync(path.join(one.data, 'projects.json'), 'utf8') === before.projects &&
      startsWith() === before.starts &&
      links() === before.links,
    'with the same project, links and start with Windows',
  );

  // ---- removed ----
  one.open('--quit');
  await until(() => !one.running().length);
  spawnSync(path.join(one.root, 'Update.exe'), ['--uninstall', '--silent'], { env: one.env });
  ok(
    await until(() => !fs.existsSync(path.join(one.root, 'current'))),
    'removed, its folder is gone',
  );
  ok(
    !startsWith() && !reg('query', UNINSTALL) && !links(),
    'with its start, its entry and its links',
  );
  ok(fs.existsSync(path.join(one.data, 'projects.json')), 'and the settings stay');
}

/** 지금 업데이트 is pressed with the window open. */
async function pressed(): Promise<void> {
  const one = await copy('pressed');
  given.set('pressed', GOOD);
  const page = path.join(one.root, 'current/program/page');
  fs.writeFileSync(path.join(page, 'index.html'), '<script src="/says.js"></script>');
  fs.writeFileSync(
    path.join(page, 'says.js'),
    "setInterval(() => chrome.webview.postMessage('update-now'), 3000)",
  );
  one.open();
  ok(
    await until(() => one.version() === GOOD, 90_000),
    `지금 업데이트 is pressed in ${RELEASED}: ${one.version()}`,
  );
  ok(
    (await until(one.shows)) && (await until(one.answers)) && one.inRust(),
    'its window opens again',
  );
  clean(one, GOOD);
}

/** 종료 is pressed once the newer version is fetched. */
async function ended(): Promise<void> {
  const one = await copy('ended');
  given.set('ended', GOOD);
  one.open();
  await until(one.shows);
  ok(
    await until(
      () => fs.existsSync(path.join(one.root, 'packages', `DesignSystem.App-${GOOD}-full.nupkg`)),
      120_000,
    ),
    'fetched',
  );
  one.open('--quit');
  ok(await until(() => one.version() === GOOD), `ended, ${RELEASED} becomes ${one.version()}`);
  // Velopack still clears the older version away, and then starts the program, which finds that nobody pressed
  await until(() => !one.running().length);
  await wait(3000);
  ok(!one.running().length, `and stays ended: ${one.running()}`);
  one.open();
  ok((await until(one.shows)) && (await until(one.answers)), 'the next start opens it');
  clean(one, GOOD);
}

try {
  if (INSTALLED) {
    await byItself();
    // the policy is the machine's: these copies would share its port
    await Promise.all([pressed(), ended()]);
  } else await Promise.all([byItself(), pressed(), ended()]);
} catch (error) {
  ok(false, String((error as Error).stack ?? error).slice(0, 900));
} finally {
  for (const { root } of copies)
    for (const one of running(root)) {
      try {
        process.kill(Number(one.split(' ').at(-1)));
      } catch {
        // it ended meanwhile
      }
    }
  if (fails.length)
    console.log(
      fs
        .readFileSync(path.join(LOCAL, 'velopack', 'velopack_DesignSystem.App.log'), 'utf8')
        .split('\n')
        .filter((line) => /\[update:|WARN|ERROR|Warning|Error/.test(line))
        .slice(-120)
        .join('\n'),
    );
  // the entries of the trial's own start with Windows
  for (const { root } of copies)
    for (const line of reg('query', RUN).split(/\r?\n/))
      if (line.includes(root)) reg('delete', RUN, '/f', '/v', line.trim().split(/ {2,}/)[0]!);
  feed.close();
  feed.closeAllConnections();
  await wait(3000);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
