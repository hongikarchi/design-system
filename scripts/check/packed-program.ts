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
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { ROOT, SHOTS } from './edge.ts';
import { freePort } from './served.ts';
import { turn } from './turn.ts';

const given = process.argv.slice(2).find((one) => !one.startsWith('--'));
const exe = path.resolve(given ?? path.join(ROOT, 'release/windows/app/DesignSystem.exe'));
if (!fs.existsSync(exe))
  throw new Error(`${exe} is not there: node scripts/program/build-windows.ts`);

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
const powershell = (script: string, timeout?: number): string =>
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    windowsHide: true,
    timeout,
  }).trim();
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
const own = (): string[] => Object.keys(starts()).filter((name) => !(name in before));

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
/** The window's cross. */
const cross = () =>
  powershell(`
    Add-Type -Namespace Win -Name Close -MemberDefinition '[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w, int m, IntPtr a, IntPtr b);'
    $w = (Get-Process -Id ${program.pid}).MainWindowHandle
    [void][Win.Close]::PostMessage($w, 0x0112, [IntPtr]0xF060, [IntPtr]::Zero)
  `);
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
/** What the window itself says around or over its page. Escaped on its way, since a console may not have the letters.
    `press`: also presses the button among it. */
const says = (press = false): string =>
  decodeURIComponent(
    powershell(`
      Add-Type -Namespace Win -Name Says -MemberDefinition @'
        [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr window, int which);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr window, System.Text.StringBuilder text, int size);
        [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, int message, IntPtr w, IntPtr l);
'@
      $said = ''
      $part = [Win.Says]::GetWindow((Get-Process -Id ${program.pid}).MainWindowHandle, 5)
      while ($part -ne [IntPtr]::Zero) {
        $text = New-Object System.Text.StringBuilder 500
        [void][Win.Says]::GetWindowText($part, $text, 500)
        if ([Win.Says]::IsWindowVisible($part)) {
          $said += $text.ToString()
          if ($${press} -and $text.ToString().Contains('[')) { [void][Win.Says]::PostMessage($part, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) }
        }
        $part = [Win.Says]::GetWindow($part, 2)
      }
      [Uri]::EscapeDataString($said)
    `),
  );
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

let program = open();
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
  const added = await write('create_part', {
    project: 'trial-site',
    preset: 'office',
    part: 'link',
  });
  ok(
    Number(added) > 100 && fs.existsSync(path.join(root, 'src/components/link/Link.tsx')),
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

  // a second start
  const second = open();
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
    return own()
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
  cross();
  const closed = Date.now();
  ok(
    await until(async () => {
      if (
        program.exitCode !== null ||
        powershell(`(Get-Process -Id ${program.pid}).MainWindowHandle`) !== '0'
      )
        return false;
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

  // minimised before its page is there, as a shortcut may start it: the browser is told to use little memory all the
  // same, and what it needs once the window is open (issue #576). What it told is undone here by hand, to see that it is
  // told a second time while the window is away, and no more once it is open. Only the window knows what it told, so it
  // is made and asked here, without its program around it.
  const levels = powershell(`
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, 'minimised')}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    $env:DESIGN_SYSTEM_REST_AGAIN = '3'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $window = [Activator]::CreateInstance($type, [object[]]@($false, $null))
    $view = $type.GetField('view', [Reflection.BindingFlags]'Instance, NonPublic').GetValue($window)
    $window.WindowState = 'Minimized'
    $step = 0
    $began = Get-Date
    $look = New-Object Windows.Forms.Timer
    $look.add_Tick({
      $level = $view.CoreWebView2.MemoryUsageTargetLevel
      $passed = ((Get-Date) - $script:began).TotalSeconds
      if ($script:step -lt 2 -and $level -ne 'Low' -and $passed -lt 20) { return }
      if ($script:step -eq 2 -and $passed -lt 5) { return }
      Write-Host $level
      if ($script:step -eq 0) { $view.CoreWebView2.MemoryUsageTargetLevel = 'Normal' }
      if ($script:step -eq 1) { $window.ComeForward() }
      if ($script:step -eq 2) { $look.Stop(); $window.Quit() }
      $script:step++
      $script:began = Get-Date
    })
    $look.Start()
    [Windows.Forms.Application]::Run($window)
  `).split(/\s+/);
  ok(
    levels.join() === 'Low,Low,Normal',
    `started minimised its page rests, and once more, until the window opens: ${levels.join()}`,
  );

  // started in the tray, with Windows or after an update of its own: its menu says how the AI connection stands, though
  // the window was never opened. The menu's words come escaped, since a console may not have their letters.
  const words = decodeURIComponent(
    powershell(`
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, 'tray')}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $inside = [Reflection.BindingFlags]'Instance, NonPublic'
    $window = [Activator]::CreateInstance($type, [object[]]@($true, $null))
    [void]$window.Handle
    $menu = $type.GetField('tray', $inside).GetValue($window).ContextMenuStrip
    $item = $type.GetField('aiItem', $inside).GetValue($window)
    $first = $item.Text
    $began = Get-Date
    $look = New-Object Windows.Forms.Timer
    $look.add_Tick({
      if (-not $menu.Visible) { $menu.Show(0, 0) }
      if ($item.Text -eq $first -and ((Get-Date) - $began).TotalSeconds -lt 20) { return }
      $look.Stop()
      Write-Host ([Uri]::EscapeDataString($item.Text))
      $menu.Close()
      $window.Quit()
    })
    $look.Start()
    [Windows.Forms.Application]::Run()
  `),
  );
  ok(
    words === `AI 연결 켜짐 · ${port}`,
    `started in the tray and never opened, its menu knows the AI connection: ${words}`,
  );

  /** A window made and driven here, for moments nobody is quick enough for from outside: `tick` runs every 20 ms, with
      `$phase`, which begins as 'opening', and `$since`, the seconds it has lasted. Gives the words it wrote. */
  const driven = (name: string, before: string, tick: string): string =>
    powershell(
      `
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, name)}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    $env:DESIGN_SYSTEM_ENGINE_OFF = '1'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $inside = [Reflection.BindingFlags]'Instance, NonPublic'
    $window = [Activator]::CreateInstance($type, [object[]]@($false, $null))
    function Read-Field($name) { $type.GetField($name, $inside).GetValue($window) }
    function Test-Open { (Read-Field 'there') -and (Read-Field 'told') -and -not (Read-Field 'covered') }
    function Set-Phase($next) { $script:phase = $next; $script:began = Get-Date }
    Set-Phase 'opening'
    ${before}
    $look = New-Object Windows.Forms.Timer
    $look.Interval = 20
    $look.add_Tick({
      $since = ((Get-Date) - $script:began).TotalSeconds
      if ($since -gt 30) { Write-Host "stuck, $phase, $((Read-Field 'said').Text)"; $look.Stop(); $window.Quit(); return }
      ${tick}
    })
    $look.Start()
    [Windows.Forms.Application]::Run($window)
  `,
      120_000,
    )
      .split(/\s+/)
      .join();

  // its browser is ended and the window opened in the same moment, five times, once closed again before its page is
  // there; and it is quit with the browser ended. What is said over the page goes when something is drawn under it, and
  // the page stays as large as it was.
  const again = driven(
    'again',
    `
    $times = 0
    $drawn = 'performance.timeOrigin + (performance.getEntriesByName("first-contentful-paint")[0] || { startTime: NaN }).startTime'`,
    `
      if ($phase -eq 'opening' -and (Test-Open)) {
        $script:open = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $script:asked = (Read-Field 'view').CoreWebView2.ExecuteScriptAsync($drawn)
        Set-Phase 'asked'
      } elseif ($phase -eq 'asked' -and $asked.IsCompleted) {
        if ($asked.Result -eq 'null') { $script:asked = (Read-Field 'view').CoreWebView2.ExecuteScriptAsync($drawn); return }
        $early = [double]$asked.Result - $open
        Write-Host $(if ($early -lt 50) { 'drawn' } else { "empty:$early" })
        if ($times -eq 0) { (Read-Field 'view').ZoomFactor = 1.25 }
        if ($times -eq 4) { Write-Host (Read-Field 'view').ZoomFactor }
        $window.Close()
        Set-Phase 'closed'
      } elseif ($phase -eq 'closed' -and (Read-Field 'view').CoreWebView2 -eq $null) {
        $script:times++
        if ($times -eq 5) { $look.Stop(); $window.Quit(); return }
        $window.ComeForward()
        Write-Host (Read-Field 'said').Visible
        if ($times -eq 3) { $window.Close(); Set-Phase 'shut' } else { Set-Phase 'opening' }
      } elseif ($phase -eq 'shut' -and (Read-Field 'there')) {
        $window.ComeForward()
        Set-Phase 'opening'
      }`,
  );
  ok(
    again === 'drawn,True,drawn,True,drawn,True,drawn,True,drawn,1.25',
    `opened as its browser ends, it says that it opens until its page is drawn, as large as before: ${again}`,
  );
  ok(
    await until(() => !running().length, 20000),
    'quit with its browser ended, it leaves nothing running: ' + running().join(', '),
  );

  // its browser hangs, here because it is stopped: one that does not answer is not ended, and one that hangs as it ends
  // is killed. The window waits for neither longer than that.
  const hung = driven(
    'hung',
    `
    Add-Type -Namespace Win -Name Hang -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr p); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr p);'`,
    `
      if ($phase -eq 'opening' -and (Test-Open)) {
        $window.Close()
        $script:browser = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -like '*${path.join(temp, 'hung')}*' } | ForEach-Object { Get-Process -Id $_.ProcessId })
        $browser | ForEach-Object { [void][Win.Hang]::NtSuspendProcess($_.Handle) }
        $script:last = Get-Date
        $script:gap = 0
        Set-Phase 'hanging'
      } elseif ($phase -eq 'hanging') {
        $script:gap = [Math]::Max($gap, ((Get-Date) - $last).TotalSeconds)
        $script:last = Get-Date
        if ($since -lt 6) { return }
        Write-Host $(if ((Read-Field 'view').CoreWebView2 -eq $null) { 'ended' } elseif ($gap -gt 1) { "stood:$gap" } else { 'kept' })
        $from = Get-Date
        [void]$type.GetMethod('EndBrowser', $inside).Invoke($window, $null)
        $took = ((Get-Date) - $from).TotalSeconds
        Write-Host "killed:$([Math]::Round($took, 1))"
        $browser | Where-Object { -not $_.HasExited } | ForEach-Object { [void][Win.Hang]::NtResumeProcess($_.Handle) }
        $window.ComeForward()
        Set-Phase 'again'
      } elseif ($phase -eq 'again' -and (Test-Open)) {
        Write-Host 'open'
        $look.Stop()
        $window.Quit()
      }`,
  );
  ok(
    /^kept,killed:[3-5](\.\d)?,open$/.test(hung),
    `a browser that hangs does not hold the window, and its page comes again: ${hung}`,
  );
  ok(
    await until(() => !running().length, 20000),
    'and nothing of it stays: ' + running().join(', '),
  );
} catch (error) {
  ok(false, String(error).slice(0, 600));
  screen();
  const logs = path.join(data, 'logs');
  if (fs.existsSync(logs))
    for (const one of fs.readdirSync(logs))
      console.log(fs.readFileSync(path.join(logs, one), 'utf8'));
} finally {
  // the check's own start with Windows never outlives it
  for (const name of own()) powershell(`Remove-ItemProperty ${RUN} -Name '${name}'`);
  const after = starts();
  ok(
    Object.entries(before).every(([name, value]) => after[name] === value),
    'the start entries that were there before are as they were: ' + Object.keys(before).join(', '),
  );
  open('--quit');
  await until(() => !running().length, 20000);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
