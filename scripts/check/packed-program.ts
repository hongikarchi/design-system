// Opens the packed Windows program as a person does and drives its window: the page, a project linked through the
// system's folder dialog, a value written, a second start, 설정's start with Windows, a window closed into the tray, a
// taken port, an end that leaves nothing running, also when the window is killed, a window that starts minimised, and
// one whose browser ends in the tray and comes back, and the menu of a program that started in the tray.
// Ports and settings are the check's own, so that the person's program is not touched.
// Also: its window without Node on the PC, a part written, what an older preset held, its page resting in the tray
// and up to date afterwards (#576), what draws its page ended half an hour after it was closed and back with the
// window, also when it hangs (#612), a port taken by another program, and the same page again after its server (#619) or
// what draws it (#621) ended by itself.
//
//   node scripts/program/build-windows.ts
//   node scripts/check/packed-program.ts [<DesignSystem.exe>] [--shots]
//
// release.yml gives it the program as it comes out of the installer's package, which is not the build folder: an
// installer leaves out what it has no use for, empty folders among it.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { COMPARE, COMPARED, comparedSite } from './compared-in-window.ts';
import { ROOT, SHOTS } from './edge.ts';
import { oldWindow } from './old-window.ts';
import { freePort } from './served.ts';
import { powershell, shellWindow } from './shell-window.ts';
import { turn } from './turn.ts';

const given = process.argv.slice(2).find((one) => !one.startsWith('--'));
const exe = path.resolve(given ?? path.join(ROOT, 'release/windows/app/DesignSystem.exe'));
if (!fs.existsSync(exe))
  throw new Error(`${exe} is not there: node scripts/program/build-windows.ts`);

/** The window in C# has its settings file beside it. */
const IN_RUST = !fs.existsSync(`${exe}.config`);

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (what: () => unknown, ms = 30000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(200))
    if (await what()) return true;
  return false;
};
/* Windows' list of what starts with it: the check takes away only the entries it made, whatever stood there before
   (a person's own program, another trial) is left as it was (issue #324) */
const RUN = `'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'`;
const starts = (): Record<string, string> =>
  JSON.parse(
    powershell(
      `$o = @{}; (Get-ItemProperty ${RUN} -EA SilentlyContinue).PSObject.Properties | Where-Object { $_.Name -like 'DesignSystem*' } | ForEach-Object { $o[$_.Name] = [string]$_.Value }; $o | ConvertTo-Json -Compress`,
    ) || '{}',
  );
const before = starts();
/** the start entries this check made: new names only */
const added = (): string[] => Object.keys(starts()).filter((name) => !(name in before));

// the long names, as the folder dialog gives them: CI's temporary folder comes as RUNNER~1
const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-packed-')),
);
const root = path.join(temp, '한글 폴더', 'trial-site');
const data = path.join(temp, 'settings');
const CSS = path.join(root, 'src/tokens/tokens.css');
fs.mkdirSync(path.dirname(CSS), { recursive: true });
fs.writeFileSync(CSS, ':root {\n  --color-accent: #d0664a;\n}\n');
const git = (...args: string[]) =>
  execFileSync('git', [
    '-c',
    'user.name=check',
    '-c',
    'user.email=check@example.com',
    '-C',
    root,
    ...args,
  ]);
git('init', '-q', '-b', 'main');
git('add', '-A');
git('commit', '-q', '-m', 'start');

await turn(); // before anything is started
const port = await freePort();
const debug = await freePort();
/** Seconds after which a window closed into the tray ends the browser that draws its page: 30 minutes for a person. */
const DRAWN_FOR = 4;
/** Without Node, npm or anything of this repository on the way programs are looked for. */
const env: NodeJS.ProcessEnv = {
  ...process.env,
  PATH: (process.env.PATH ?? '')
    .split(';')
    .filter((one) => !/nodejs|node_modules|npm/i.test(one))
    .join(';'),
  DESIGN_SYSTEM_PORT: String(port),
  DESIGN_SYSTEM_DATA: data,
  DESIGN_SYSTEM_ENGINE_OFF: String(DRAWN_FOR),
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${debug}`,
};
// CI runs as an administrator, where WebView2 takes its arguments from the machine's policy and not from the environment.
if (process.env.GITHUB_ACTIONS)
  execFileSync('reg', [
    ...[
      'add',
      'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments',
      '/f',
    ],
    ...['/v', path.basename(exe), '/t', 'REG_SZ', '/d', `--remote-debugging-port=${debug}`],
  ]);
const open = (...args: string[]): ChildProcess => spawn(exe, args, { env, stdio: 'ignore' });
/** The processes of this copy: the window, its server and the browser of this check's settings. */
const running = (): string[] =>
  powershell(
    `Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${path.dirname(exe)}\\*' -or $_.CommandLine -like '*${temp}*' } | Where-Object { $_.ProcessId -ne $PID -and $_.Name -ne 'powershell.exe' } | ForEach-Object { $_.Name }`,
  )
    .split(/\r?\n/)
    .filter(Boolean);
const draws = (): boolean => running().includes('msedgewebview2.exe');
async function attach(): Promise<{ browser: Browser; page: Page }> {
  let browser: Browser | undefined;
  await until(async () => {
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${debug}`).catch(() => undefined);
    return browser;
  }, 90000);
  if (!browser) throw new Error(`no page to drive; running: ${running().join(', ') || 'nothing'}`);
  const context = browser.contexts()[0]!;
  await until(() => context.pages().some((one) => one.url().startsWith('http://127.0.0.1')));
  const page = context.pages().find((one) => one.url().startsWith('http://127.0.0.1'))!;
  await page.waitForSelector('#projHead *', { timeout: 30000 });
  return { browser, page };
}
/** Ends one kind of the program's own processes, by number, as a crash would; gives how many. */
const crash = (what: 'server' | 'browser' | 'renderer'): number =>
  Number(
    powershell(`
      $all = Get-CimInstance Win32_Process
      $own = @($all | Where-Object { $_.ParentProcessId -eq ${program.pid} })
      $browser = @($own | Where-Object { $_.Name -eq 'msedgewebview2.exe' })
      $gone = @(switch ('${what}') {
        'server' { $own | Where-Object { $_.Name -eq 'design-system-server.exe' } }
        'browser' { $browser }
        'renderer' { $all | Where-Object { $_.ParentProcessId -in $browser.ProcessId -and $_.CommandLine -like '*--type=renderer*' } }
      })
      $gone | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      $gone.Count
    `),
  );
/** Stops everything that draws its page, as a browser that hangs, or lets it go on. */
const hang = (stop: boolean): void =>
  void powershell(`
    Add-Type -Namespace Win -Name Hang -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr p); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr p);'
    Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object CommandLine -like '*${temp}*' | ForEach-Object { [void][Win.Hang]::${stop ? 'NtSuspendProcess' : 'NtResumeProcess'}((Get-Process -Id $_.ProcessId).Handle) }
  `);
/** The whole screen of the CI machine when something failed: a window that never came has no page to take a picture of. */
function screen(): void {
  if (!process.env.GITHUB_ACTIONS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  try {
    powershell(`
      Add-Type -AssemblyName System.Windows.Forms, System.Drawing
      $area = [Windows.Forms.SystemInformation]::VirtualScreen
      $picture = New-Object Drawing.Bitmap $area.Width, $area.Height
      [Drawing.Graphics]::FromImage($picture).CopyFromScreen($area.Location, [Drawing.Point]::Empty, $area.Size)
      $picture.Save('${path.join(SHOTS, 'packed-failed.png')}')
    `);
  } catch {
    console.log('     no picture of the screen');
  }
}
const shot = async (page: Page, name: string) => {
  if (!process.argv.includes('--shots')) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  // a window behind others may not be drawn: the picture is for a person, the check goes on without it
  await page
    .screenshot({ path: path.join(SHOTS, `packed-${name}.png`), timeout: 8000 })
    .catch(() => console.log(`     no picture of ${name}`));
};

/** When Windows last took a notice of the program's, in its own count. */
const noticed = (): number =>
  Number(
    powershell(
      `(Get-ChildItem HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings -EA SilentlyContinue | Where-Object PSChildName -like '*DesignSystem*' | ForEach-Object { $_.GetValue('LastNotificationAddedTime') } | Measure-Object -Maximum).Maximum`,
    ),
  );
const WINDOWS = `Add-Type -Namespace Win -Name Front -MemberDefinition '
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint how, IntPtr more);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();'`;
const inFront = (): string => powershell(`${WINDOWS}; "$([Win.Front]::GetForegroundWindow())"`);
/** Another program in front, in which the last key was pressed. On a person's PC theirs is. */
async function another(): Promise<() => void> {
  if (!process.env.GITHUB_ACTIONS) return () => {};
  const press =
    'foreach ($how in 0, 2) { [Win.Front]::keybd_event(0x87, 0, $how, [IntPtr]::Zero) }';
  const one = spawn('powershell', [
    '-NoProfile',
    '-Command',
    `${WINDOWS}; Add-Type -AssemblyName System.Windows.Forms; $form = New-Object Windows.Forms.Form
    $form.Add_Shown({ ${press}; $form.Activate(); "$($form.Handle)"; ${press} }); [void]$form.ShowDialog()`,
  ]);
  let said = '';
  one.stdout.on('data', (more) => (said += more));
  const there = await until(() => said && inFront() === said.trim(), 20000);
  if (!there) console.log(`     the other program is not in front: ${said}`);
  return () => void one.kill();
}

/** One more start of the program with settings of its own, for a moment that needs a fresh one. */
function start(name: string, args: string[] = [], more: NodeJS.ProcessEnv = {}) {
  const own = { ...env, DESIGN_SYSTEM_DATA: path.join(temp, name), ...more };
  const again = (...args: string[]) => spawn(exe, args, { env: own, stdio: 'ignore' });
  program = again(...args);
  quit = () => again('--quit');
  return {
    open: again,
    end: async () => {
      again('--quit');
      ok(
        (await until(() => program.exitCode !== null, 20000)) &&
          (await until(() => !running().length, 20000)),
        `ended, it leaves nothing running: ${running().join(', ')}`,
      );
    },
  };
}
const serves = () =>
  fetch(`http://127.0.0.1:${port}/api/v1/quiet`).then(
    (answer) => answer.ok,
    () => false,
  );
/** The memory of what draws its page, in MB. */
const drawnWith = (): number =>
  Number(
    powershell(
      `[int]((Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object CommandLine -like '*${temp}*' | Measure-Object WorkingSetSize -Sum).Sum / 1MB)`,
    ),
  );

/** What is looked at in the window in Rust with a program of its own each. */
async function alone(): Promise<void> {
  // started in the tray, with Windows or after an update of its own: its menu says how the AI connection stands, though
  // the window was never opened
  const tray = start('tray', ['--background']);
  await until(serves);
  const words = own().menu();
  ok(
    words.join('|') ===
      `Design System 열기|설정||Windows 시작 시 실행||업데이트 없음 (설치본 아님)|AI 연결 켜짐 · ${port}||종료` &&
      own().shows() === '0' &&
      !draws(),
    `started in the tray it shows no window, and its menu knows the AI connection: ${words.join('|')}`,
  );
  await tray.end();

  // minimised, its page gives memory back, and it is there at once when the window comes again (issue #576)
  const small = start('small');
  let { browser, page } = await attach();
  await wait(5000); // what it takes to start is given back by itself
  const open = drawnWith();
  own().minimise();
  ok(
    await until(() => drawnWith() < open * 0.7, 20000),
    `minimised its page rests: ${open} MB, then ${drawnWith()}`,
  );
  small.open();
  ok(
    await until(async () => (await page.evaluate('document.visibilityState')) === 'visible'),
    'and opened again it is seen',
  );
  // moved and made smaller, it stands there again after the next start
  own().place(60, 50, 1300, 800);
  await wait(500);
  const place = own().place();
  await browser.close();
  await small.end();
  const placed = start('small');
  ({ browser, page } = await attach());
  ok(own().place() === place, `it stands where it stood: ${place}, then ${own().place()}`);

  // no address but the program's own shows in it, and only http and https are opened outside
  const at = page.url();
  for (const other of ['file:///C:/Windows/win.ini', 'mailto:a@example.com', 'data:text/html,no'])
    await page.evaluate(`void (location.href = '${other}')`);
  await page.evaluate("void window.open('file:///C:/Windows/win.ini')");
  await wait(1500);
  ok(
    page.url() === at && browser.contexts()[0]!.pages().length === 1,
    `it stays at its page: ${page.url()}`,
  );
  if (process.env.GITHUB_ACTIONS) {
    // on a person's PC a browser would come up
    const asked: string[] = [];
    const site = http.createServer((request, response) => {
      asked.push(request.url!);
      response.end('outside');
    });
    await new Promise<void>((done) => site.listen(0, '127.0.0.1', done));
    const outside = `http://127.0.0.1:${(site.address() as net.AddressInfo).port}`;
    await page.evaluate(`void (location.href = '${outside}/link')`);
    await page.evaluate(`void window.open('${outside}/window')`);
    ok(
      (await until(() => asked.includes('/link') && asked.includes('/window'))) &&
        page.url() === at,
      `another address opens in the person's browser: ${asked.join()}`,
    );
    site.close();
    site.closeAllConnections();
  }
  await browser.close();
  await placed.end();

  // 화면 비교 shows its pages, from their own address; what they ask the window for is not heard, and where they go is
  // neither shown nor opened
  const compares = start('compares');
  ({ browser, page } = await attach());
  const left: string[] = [];
  const elsewhere = http.createServer((request, response) => {
    left.push(request.url!);
    response.end();
  });
  await new Promise<void>((done) => elsewhere.listen(0, '127.0.0.1', done));
  const away = `http://127.0.0.1:${(elsewhere.address() as net.AddressInfo).port}`;
  const screenAt = await comparedSite(path.join(temp, 'compared-site'), port, away);
  await page.goto(`http://127.0.0.1:${port}${screenAt}`);
  const listed = String(await page.evaluate(COMPARE));
  ok(listed.includes(COMPARED), `화면 비교 opens the pages of both sides: ${listed}`);
  await wait(2000);
  ok(
    !left.length && !added().length && page.url().includes('screen=activity'),
    `and they reach neither the window nor another address: ${[...left, ...added()].join()} ${page.url()}`,
  );
  elsewhere.close();
  await browser.close();
  await compares.end();

  // opened as its browser ends, again and again: it says that it opens until its page is drawn, as large as before
  const quick = start('quick', [], { DESIGN_SYSTEM_ENGINE_OFF: '1' });
  ({ browser, page } = await attach());
  const larger = async () => Number(await page.evaluate('devicePixelRatio'));
  if (process.env.GITHUB_ACTIONS) {
    // keys, which on a person's PC would reach the person's own window
    const ratio = await larger();
    // The browser that the check before opened stands in front of it until now: the keyboard has to reach the page all
    // the same. Windows lets the one that pressed a key last put a window in front.
    const front = powershell(`
      Add-Type -Namespace Win -Name Keys -MemberDefinition '
        [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint how, IntPtr more);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();'
      foreach ($how in 0, 2) { [Win.Keys]::keybd_event(0x87, 0, $how, [IntPtr]::Zero) }
      [void][Win.Keys]::SetForegroundWindow([IntPtr]${own().shows()}); Start-Sleep 1
      "$([Win.Keys]::GetForegroundWindow())"
      foreach ($one in (0x11, 0), (0xBB, 0), (0xBB, 2), (0x11, 2)) { [Win.Keys]::keybd_event($one[0], 0, $one[1], [IntPtr]::Zero) }`);
    ok(
      await until(async () => (await larger()) > ratio, 5000),
      `Ctrl and + make it larger: ${ratio}, then ${await larger()}; in front: ${front} of ${own().shows()}`,
    );
  }
  const zoomed = await larger();
  await wait(500);
  for (let time = 1; time <= 3; time++) {
    await browser.close();
    cross();
    const heard = own().hears();
    await until(() => !draws());
    quick.open();
    ({ browser, page } = await attach());
    await until(() => !says());
    const words = await heard;
    const drawn = await page.evaluate(
      'performance.getEntriesByName("first-contentful-paint").length',
    );
    ok(
      words.includes('여는 중') && drawn === 1 && (await larger()) === zoomed,
      `opened as its browser ends, time ${time}: ${words} Then the page (${drawn}), as large as before: ${await larger()}`,
    );
  }

  // its browser hangs, here because it is stopped: one that does not answer is not ended, and one that hangs as the
  // program ends is killed. The window waits for neither.
  await browser.close();
  cross();
  hang(true);
  let answered = 0;
  for (const end = Date.now() + 6000; Date.now() < end;) answered += Number(own().answers());
  ok(answered > 2 && draws(), `a browser that hangs does not hold the window: ${answered} answers`);
  hang(false);
  quick.open();
  ({ browser, page } = await attach());
  ok(await until(() => !says(), 5000), 'and its page comes again');
  await browser.close();
  hang(true);
  quick.open('--quit');
  ok(await until(() => program.exitCode !== null, 15000), 'and the program ends without it');
  hang(false); // what it had started goes once it runs
  ok(await until(() => !running().length, 20000), `with all of it: ${running().join(', ')}`);
}

let program = open();
/** Ends the program that runs now. */
let quit = () => open('--quit');
/** The window of the program that runs now. */
const own = () => shellWindow(String(program.pid));
const says = (press = false) => own().says(press);
const cross = () => own().cross();
try {
  let { browser, page } = await attach();
  ok(
    page.url() === `http://127.0.0.1:${port}/`,
    'the window shows the program, without Node on the PC',
  );
  const width = Number(await page.evaluate('innerWidth'));
  ok(width >= 1024, `it is wide enough for the columns: ${width}`);
  ok(
    (await page.evaluate(`fetch('/mcp', { method: 'POST' }).then((r) => r.status)`)) !== 404,
    'agents reach it at the same address',
  );
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.reload();
  // the folder dialog, answered as a person would
  await page.click('#projMenu > [data-ask="link"]');
  await page.getByRole('button', { name: '폴더 고르기' }).click();
  powershell(`
    Add-Type -Namespace Win -Name Dialog -MemberDefinition @'
      [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string type, string title);
      [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
      [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr dialog, int id);
      [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr window, int message, IntPtr w, string text);
      [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr window, int message, IntPtr w, System.Text.StringBuilder text);
      [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, int message, IntPtr w, IntPtr l);
      [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
'@
    $dialog = [IntPtr]::Zero
    for ($i = 0; $i -lt 60 -and $dialog -eq [IntPtr]::Zero; $i++) { Start-Sleep -Milliseconds 250; $dialog = [Win.Dialog]::FindWindow('#32770', '연결할 프로젝트 폴더') }
    $owner = 0; [void][Win.Dialog]::GetWindowThreadProcessId($dialog, [ref]$owner)
    if ($owner -ne ${program.pid}) { throw 'no folder dialog of this program' }
    # OK only once the dialog is showing and its name box holds our folder: while it opens it fills the box with the
    # folder Windows remembers from the person's own use, a real project, and gives that one (issue #337)
    $name = [Win.Dialog]::GetDlgItem($dialog, 1152)
    for ($i = 0; $i -lt 60 -and -not ([Win.Dialog]::IsWindowVisible($dialog) -and [Win.Dialog]::IsWindowVisible($name)); $i++) { Start-Sleep -Milliseconds 250 }
    Start-Sleep -Milliseconds 500
    $held = ''
    for ($i = 0; $i -lt 40 -and $held -ne '${root}'; $i++) {
      Start-Sleep -Milliseconds 250
      $name = [Win.Dialog]::GetDlgItem($dialog, 1152)
      if ($name -eq [IntPtr]::Zero) { continue }
      [void][Win.Dialog]::SendMessage($name, 0x000C, [IntPtr]::Zero, '${root}')
      $text = New-Object System.Text.StringBuilder 1024
      [void][Win.Dialog]::SendMessage($name, 0x000D, [IntPtr]1024, $text)
      $held = $text.ToString()
    }
    if ($held -ne '${root}') { throw 'the folder dialog did not take the trial folder' }
    [void][Win.Dialog]::PostMessage([Win.Dialog]::GetDlgItem($dialog, 1), 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)
  `);
  const field = page.locator('#dialogs input');
  const chosen = await until(async () => (await field.inputValue()) === root, 10000);
  /* any other folder may be a person's real project: stop before it is linked or written (issue #337) */
  if (!chosen)
    throw new Error(
      'the folder dialog gave a folder that is not the trial one; stopped before linking it',
    );
  ok(chosen, 'the system dialog gives the chosen folder, Korean names included: ' + root);
  await page.locator('#dialogs').getByRole('button', { name: '연결', exact: true }).click();
  await page.locator('#projHead', { hasText: 'trial-site' }).waitFor();
  await shot(page, 'overview');

  // a write, and a part of the preset it brought with it
  const api = (name: string, input: object) =>
    page.evaluate(
      `fetch('/api/v1/${name}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(input))} }).then((r) => r.json())`,
    ) as Promise<{ preview: string; files: unknown[]; code?: string; version?: string }>;
  const write = async (name: string, input: object) => {
    const { preview, code } = await api(name, { ...input, dry_run: true });
    return code ?? (await api(name, { ...input, preview })).files.length;
  };
  const changes = [{ name: '--color-accent', value: '#336699' }];
  await write('update_value', { project: 'trial-site', changes });
  ok(fs.readFileSync(CSS, 'utf8').includes('#336699'), 'a value is written into the folder');
  const files = await write('create_part', {
    project: 'trial-site',
    preset: 'office',
    part: 'link',
  });
  ok(
    Number(files) > 100 && fs.existsSync(path.join(root, 'src/components/link/Link.tsx')),
    'a part comes from the preset inside the program',
  );
  const [preset] = (await api('list_presets', {})) as unknown as { version: string }[];
  ok(
    /^[\da-f]{40}$/.test(preset!.version),
    `the preset knows its version: ${preset!.version.slice(0, 7)}`,
  );

  // an older version of the preset: its values are packed with it (pack-preset.ts)
  const older = execFileSync(
    'git',
    ['-C', ROOT, 'log', '-2', '--format=%H', '--', 'src/tokens/ui/tokens.raw.css'],
    { encoding: 'utf8' },
  ).split('\n')[1]!;
  const held = execFileSync(
    'git',
    [
      '-C',
      path.join(path.dirname(exe), 'program/preset'),
      'show',
      `refs/versions/${older}:src/tokens/ui/tokens.raw.css`,
    ],
    { encoding: 'utf8' },
  );
  ok(held.includes('--raw-'), `and what an older one held (${older.slice(0, 7)})`);
  // a project that took that version: the program knows the preset it came from, and that it is behind
  const RECORD = path.join(root, 'design-system.json');
  const record = JSON.parse(fs.readFileSync(RECORD, 'utf8')) as { source: { commit: string } };
  record.source.commit = older;
  const asTaken = fs.readFileSync(RECORD, 'utf8');
  fs.writeFileSync(RECORD, JSON.stringify(record));
  const behind = (await api('get_project', { project: 'trial-site' })) as unknown as {
    preset: { id: string | null };
  };
  fs.writeFileSync(RECORD, asTaken);
  ok(behind.preset.id === 'office', 'the preset of a project that took that older one is known');
  ok(!errors.length, 'no error on the page: ' + errors.join('; ').slice(0, 300));

  // a second start, from behind another program and with the window minimised
  const leave = await another();
  own().minimise();
  await wait(1000);
  const was = inFront();
  const second = open();
  ok(
    await until(() => inFront() === own().shows(), 5000),
    `minimised, it comes to the front: ${was}, then ${inFront()} of ${own().shows()}`,
  );
  leave();
  ok(await until(() => second.exitCode !== null, 15000), 'a second start ends at once');
  ok(running().filter((one) => one === 'DesignSystem.exe').length === 1, 'and one program runs');

  // 설정: what the window says of itself, and the start with Windows, on and off
  const said = (await page.evaluate(`new Promise((done) => {
    const take = (e) => e.data?.type === 'state' && (chrome.webview.removeEventListener('message', take), done(e.data));
    chrome.webview.addEventListener('message', take);
    chrome.webview.postMessage('state');
  })`)) as { version: string; update: string; autostart: boolean };
  ok(
    /^\d+\.\d+\.\d+$/.test(said.version) && said.autostart === false,
    `설정 reads the window: ${JSON.stringify(said)}`,
  );
  const run = () => {
    const now = starts();
    return added()
      .map((name) => now[name])
      .join('\n');
  };
  await page.evaluate(`chrome.webview.postMessage('autostart-on')`);
  ok(
    await until(() => run().includes('--background')),
    'PC를 켤 때 같이 켜기 writes its start: ' + run(),
  );
  const background = open('--background');
  // it waits 15 seconds, in case the program that runs is just ending
  ok(
    await until(() => background.exitCode !== null, 30000),
    'which, with the program running, starts nothing',
  );
  await page.evaluate(`chrome.webview.postMessage('autostart-off')`);
  ok(await until(() => !run()), 'and off takes it away');

  // closed as by the window's cross, with something typed that is not saved: it stays in the tray, agents still reach
  // it, and the page is told that nobody sees it (issue #576)
  await page.click('.tree__row[data-topic="values"]');
  await page.click('#projMenu [aria-haspopup]');
  await page.click('#projMenu [data-ask="link"]');
  await page.locator('#dialogs input').fill('아직 연결하지 않은 폴더');
  await page.evaluate(
    `window.told = []; document.addEventListener('visibilitychange', () => told.push(document.visibilityState))`,
  );
  await browser.close();
  const last = noticed();
  cross();
  const closed = Date.now();
  ok(
    await until(async () => {
      if (program.exitCode !== null || own().shows() !== '0') return false;
      return (
        await fetch(`http://127.0.0.1:${port}/api/v1/list_projects`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        }).catch(() => null)
      )?.ok;
    }, 20000),
    'closing the window keeps the program, and agents reach it',
  );
  ok(
    await until(() => noticed() > last, 5000),
    `and a notice says so, the first time: ${last}, then ${noticed()}`,
  );
  const agent = async (input: object) =>
    (
      await fetch(`http://127.0.0.1:${port}/api/v1/update_value`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          project: 'trial-site',
          changes: [{ name: '--color-accent', value: '#225577' }],
          ...input,
        }),
      })
    ).json() as Promise<{ preview: string }>;
  const { preview } = await agent({ dry_run: true });
  await agent({ preview });
  ok(fs.readFileSync(CSS, 'utf8').includes('#225577'), 'an agent writes a value meanwhile');
  // asked every DRAWN_FOR seconds: three times by then
  await wait(Math.max(0, closed + DRAWN_FOR * 4000 - Date.now()));
  ok(draws(), 'with something unsaved its page stays, however long it is closed');
  open();
  ({ browser, page } = await attach());
  const told = (await page.evaluate('told.join()')) as string;
  ok(told === 'hidden,visible', `the page rested in the tray, and is back: ${told}`);
  ok(
    (await page.locator('#dialogs input').inputValue()) === '아직 연결하지 않은 폴더',
    'with what was typed',
  );
  const accent = () => page.locator('#values .trow[data-path="color/accent"] .trow__v');
  ok(
    await until(async () => (await accent().inputValue()) === '#225577', 5000),
    `and that value: ${await accent().inputValue()}`,
  );

  // closed again, with nothing unsaved: what draws the page ends, and the page is there when the window opens again
  // (issue #612)
  await page.keyboard.press('Escape');
  await page.locator('#dialogs > *').waitFor({ state: 'detached' });
  const place = page.url();
  await browser.close();
  cross();
  ok(
    await until(() => !draws()),
    'closed with nothing unsaved, what draws the page ends: ' + running().join(', '),
  );
  ok(
    (await fetch(`http://127.0.0.1:${port}/api/v1/quiet`)).ok && program.exitCode === null,
    'and the program and its server run on',
  );
  open();
  ({ browser, page } = await attach());
  ok(page.url() === place, `opened again it is at the same place: ${page.url()}`);
  ok(
    (await page.evaluate('typeof told')) === 'undefined' &&
      (await until(async () => (await accent().inputValue()) === '#225577', 5000)),
    'with its page read anew',
  );

  // what the window runs on ends by itself, and the same page of the same project is there again
  const type = async () => {
    await page.click('#projMenu [aria-haspopup]');
    await page.click('#projMenu [data-ask="link"]');
    await page.locator('#dialogs input').fill('아직 연결하지 않은 폴더');
    await wait(500); // the page tells the window
  };
  const LOST = '저장하지 않은 내용은 사라졌습니다';
  const answers = () =>
    fetch(`http://127.0.0.1:${port}/api/v1/quiet`).then(
      (r) => r.ok,
      () => false,
    );
  // its server (issue #619)
  await type();
  ok(crash('server') === 1 && (await until(answers)), 'its server ended, it is started again');
  await wait(2000); // a window that went elsewhere would do so now
  ok(
    page.url() === place &&
      (await page.locator('#dialogs input').inputValue()) === '아직 연결하지 않은 폴더',
    `and the window is where it was, with what was typed: ${page.url()}`,
  );
  // the part of the browser that draws the page, with that still typed (issue #621)
  await browser.close();
  ok(crash('renderer') > 0, 'what draws its page ended');
  ({ browser, page } = await attach());
  ok(page.url() === place, `the page is there again: ${page.url()}`);
  ok(
    await until(() => says().includes(LOST), 5000),
    `and what was typed is said to be lost: ${says()}`,
  );
  says(true);
  ok(await until(() => !says().includes(LOST), 5000), 'until that is pressed away');
  // the whole browser, with a changed value: that is kept, so nothing is said to be lost
  await accent().fill('#884422');
  await accent().press('Enter');
  await wait(8000); // the browser writes it to the disk after some seconds
  await browser.close();
  ok(crash('browser') === 1, 'its whole browser ended, with a value changed');
  ({ browser, page } = await attach());
  ok(
    page.url() === place &&
      (await until(async () => (await accent().inputValue()) === '#884422', 5000)),
    `the page is there again with that value: ${await accent().inputValue()}`,
  );
  await wait(1000);
  ok(!says(), `and nothing is said to be lost: ${says()}`);
  await accent().fill('#225577');
  await accent().press('Enter');
  // both at once
  await wait(8000);
  await browser.close();
  ok(crash('browser') === 1 && crash('server') === 1, 'its browser and its server ended');
  ({ browser, page } = await attach());
  ok(page.url() === place, `the page is there again: ${page.url()}`);
  await browser.close();
  // again and again: it stops trying, and says what the person can do
  let times = 0;
  const STOPPED = '이 창을 닫고 다시 열어 보세요';
  await until(() => {
    times += crash('browser');
    return says().includes(STOPPED);
  });
  ok(says().includes(STOPPED), `it dies again and again, ${times} times more: ${says()}`);
  await wait(3000);
  ok(!draws(), 'and it is not started any more');
  cross();
  await wait(1000);
  open();
  ({ browser, page } = await attach());
  ok(page.url() === place, `closed and opened, the page is there again: ${page.url()}`);
  // in the tray: only the next opening starts it
  await type();
  await browser.close();
  cross();
  await wait(1000);
  ok(crash('browser') === 1, 'its browser ended in the tray');
  await wait(3000);
  ok(!draws() && program.exitCode === null, 'where it stays ended, and the program runs on');
  open();
  ({ browser, page } = await attach());
  ok(page.url() === place, `opened, the page is there again: ${page.url()}`);
  ok(await until(() => says().includes(LOST), 5000), `and says what was lost: ${says()}`);

  await browser.close();
  open('--quit');
  ok(await until(() => program.exitCode !== null, 20000), "its tray menu's 종료 ends it");
  ok(
    await until(() => !running().length, 20000),
    'and leaves nothing running: ' + running().join(', '),
  );

  // another program has the port
  const other = net.createServer((socket) => socket.end()).listen(port, '127.0.0.1');
  await wait(300);
  program = open();
  ({ browser, page } = await attach());
  await page.getByText('AI 연결이 꺼져 있습니다').first().waitFor();
  await shot(page, 'port-taken');
  ok(
    (await page.locator('#canvas').innerText()).includes(`${port} 포트`),
    'with the port taken the window opens all the same and says why',
  );
  await browser.close();
  other.close();

  // killed, not closed
  program.kill('SIGKILL');
  ok(
    await until(() => !running().length, 20000),
    'killed, it takes its server with it: ' + running().join(', '),
  );

  if (IN_RUST) await alone();
  else await oldWindow({ exe, temp, port, ok, until, running });
} catch (error) {
  ok(false, String(error).slice(0, 600));
  screen();
  const logs = path.join(data, 'logs');
  if (fs.existsSync(logs))
    for (const one of fs.readdirSync(logs))
      console.log(fs.readFileSync(path.join(logs, one), 'utf8'));
} finally {
  // the check's own start with Windows never outlives it
  for (const name of added()) powershell(`Remove-ItemProperty ${RUN} -Name '${name}'`);
  const after = starts();
  ok(
    Object.entries(before).every(([name, value]) => after[name] === value),
    'the start entries that were there before are as they were: ' + Object.keys(before).join(', '),
  );
  quit();
  await until(() => !running().length, 20000);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
